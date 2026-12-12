-- おもち積み上げタスクアプリ 初期スキーマ
-- 詳細設計書 4章（データベース）・5章（権限）・6章（処理）に対応する。

-- ---------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------

create table public.teams (
  id smallint primary key,
  name text not null check (char_length(name) between 1 and 20),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order smallint not null,
  updated_at timestamptz not null default now()
);

insert into public.teams (id, name, color, sort_order) values
  (1, '紅チーム', '#C8402E', 1),
  (2, '藍チーム', '#2B5FB8', 2),
  (3, '若竹チーム', '#23794A', 3);

create table public.profiles (
  id uuid primary key references auth.users (id),
  team_id smallint not null references public.teams (id),
  nickname text not null unique check (char_length(nickname) between 1 and 20),
  avatar_path text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ログイン失敗の回数とロック期限。管理者分は nickname = '__admin__'。
create table public.login_attempts (
  nickname text primary key,
  failed_count int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id bigint generated always as identity primary key,
  team_id smallint not null references public.teams (id),
  title text not null check (char_length(title) between 1 and 40),
  description text check (description is null or char_length(description) <= 200),
  difficulty smallint not null check (difficulty between 1 and 5),
  created_by uuid default auth.uid () references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id),
  team_id smallint not null references public.teams (id),
  task_id bigint not null references public.tasks (id),
  body text not null check (char_length(body) between 1 and 200),
  image_path text,
  mochi_points smallint not null check (mochi_points >= 0),
  posted_date date not null default ((now() at time zone 'Asia/Tokyo')::date),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- 空なら管理者による削除
  deleted_by uuid,
  -- 同じタスクは1人1日1回。削除済みの投稿も数える。
  constraint posts_once_a_day unique (user_id, task_id, posted_date)
);

create table public.reactions (
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid () references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.mochi_adjustments (
  id bigint generated always as identity primary key,
  team_id smallint not null references public.teams (id),
  delta int not null,
  reason text,
  created_at timestamptz not null default now()
);

create table public.settings (
  id smallint primary key default 1 check (id = 1),
  period_start date,
  period_end date,
  points_by_difficulty smallint[] not null default '{1,2,3,4,5}'
    check (array_length(points_by_difficulty, 1) = 5),
  reset_at timestamptz not null default '1970-01-01T00:00:00Z'
);

insert into public.settings (id) values (1);

-- ---------------------------------------------------------------
-- インデックス
-- ---------------------------------------------------------------

create index posts_feed_idx on public.posts (created_at desc, id desc) where deleted_at is null;
create index posts_user_idx on public.posts (user_id, created_at desc) where deleted_at is null;
create index posts_task_idx on public.posts (task_id) where deleted_at is null;
create index tasks_team_idx on public.tasks (team_id) where deleted_at is null;

-- ---------------------------------------------------------------
-- 関数
-- ---------------------------------------------------------------

-- ログイン中の参加者のチーム
create or replace function public.my_team_id ()
returns smallint
language sql stable security definer
set search_path = public
as $$
  select team_id from public.profiles where id = auth.uid () and deleted_at is null
$$;

-- 集計の開始時刻。リセットより前は数えない。week は日本時間の月曜0時から。
create or replace function public.period_start_at (p_period text)
returns timestamptz
language sql stable
set search_path = public
as $$
  select greatest(
    (select reset_at from public.settings where id = 1),
    case p_period
      when 'day' then ((now() at time zone 'Asia/Tokyo')::date)::timestamp at time zone 'Asia/Tokyo'
      when 'week' then date_trunc('week', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
      else '-infinity'::timestamptz
    end
  )
$$;

create or replace function public.team_ranking (p_period text default 'all')
returns table (team_id smallint, name text, color text, total bigint, rank bigint)
language sql stable security definer
set search_path = public
as $$
  with since as (select public.period_start_at (p_period) as at),
  totals as (
    select
      t.id,
      coalesce((
        select sum(p.mochi_points) from public.posts p, since
        where p.team_id = t.id and p.deleted_at is null and p.created_at >= since.at
      ), 0)
      + case when p_period = 'all' then coalesce((
        select sum(a.delta) from public.mochi_adjustments a, since
        where a.team_id = t.id and a.created_at >= since.at
      ), 0) else 0 end as total
    from public.teams t
  )
  select t.id, t.name, t.color, totals.total::bigint, rank() over (order by totals.total desc)
  from public.teams t
  join totals on totals.id = t.id
  order by 5, t.sort_order
$$;

create or replace function public.user_ranking (p_period text default 'all')
returns table (
  user_id uuid, nickname text, team_id smallint, avatar_path text,
  total bigint, post_count bigint, rank bigint
)
language sql stable security definer
set search_path = public
as $$
  with since as (select public.period_start_at (p_period) as at),
  totals as (
    select pr.id, pr.nickname, pr.team_id, pr.avatar_path,
      coalesce(sum(p.mochi_points), 0)::bigint as total,
      count(p.id)::bigint as post_count
    from public.profiles pr
    cross join since
    left join public.posts p
      on p.user_id = pr.id and p.deleted_at is null and p.created_at >= since.at
    where pr.deleted_at is null
    group by pr.id
  )
  select id, nickname, team_id, avatar_path, total, post_count,
    rank() over (order by total desc)
  from totals
  order by 7, nickname
$$;

-- 投稿。点数は DB 側で決め、画面からは送らせない。
create or replace function public.create_post (
  p_task_id bigint,
  p_body text,
  p_image_path text default null
)
returns table (post_id bigint, points int, before_total bigint, after_total bigint)
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid ();
  v_team smallint;
  v_task public.tasks%rowtype;
  v_set public.settings%rowtype;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_body text := btrim(coalesce(p_body, ''));
  v_points int;
  v_before bigint;
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select p.team_id into v_team from public.profiles p where p.id = v_uid and p.deleted_at is null;
  if v_team is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_set from public.settings where id = 1;
  if (v_set.period_start is not null and v_today < v_set.period_start)
     or (v_set.period_end is not null and v_today > v_set.period_end) then
    raise exception 'OUT_OF_PERIOD';
  end if;

  select * into v_task from public.tasks where id = p_task_id;
  if not found or v_task.deleted_at is not null then
    raise exception 'TASK_GONE';
  end if;
  if v_task.team_id <> v_team then
    raise exception 'NOT_OWN_TEAM';
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 200 then
    raise exception 'BODY_LENGTH';
  end if;

  if p_image_path is not null and p_image_path not like v_uid::text || '/%' then
    raise exception 'IMAGE_TYPE';
  end if;

  v_points := v_set.points_by_difficulty[v_task.difficulty];

  select r.total into v_before from public.team_ranking ('all') r where r.team_id = v_team;

  begin
    insert into public.posts (user_id, team_id, task_id, body, image_path, mochi_points, posted_date)
    values (v_uid, v_team, p_task_id, v_body, p_image_path, v_points, v_today)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'ALREADY_POSTED';
  end;

  return query select v_id, v_points, v_before, v_before + v_points;
end
$$;

-- 自分の投稿の削除（論理削除）。消した画像のパスを返す。
create or replace function public.delete_post (p_post_id bigint)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_path text;
begin
  update public.posts
     set deleted_at = now(), deleted_by = auth.uid ()
   where id = p_post_id and user_id = auth.uid () and deleted_at is null
  returning image_path into v_path;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return v_path;
end
$$;

-- タスクの守り：投稿のあるタスクは難易度を変えられない。チームは移せない。
create or replace function public.tasks_guard ()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.team_id <> old.team_id then
    raise exception 'NOT_OWN_TEAM';
  end if;
  if new.difficulty <> old.difficulty
     and exists (select 1 from public.posts where task_id = old.id and deleted_at is null) then
    raise exception 'DIFFICULTY_LOCKED';
  end if;
  new.updated_at := now();
  return new;
end
$$;

create trigger tasks_guard before update on public.tasks
for each row execute function public.tasks_guard ();

-- ---------------------------------------------------------------
-- 権限（RLS）
-- ---------------------------------------------------------------

alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.login_attempts enable row level security;
alter table public.tasks enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.mochi_adjustments enable row level security;
alter table public.settings enable row level security;

-- 未ログイン（anon）には何も見せない
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;

-- いったん全部取り上げてから、必要な列だけ渡す
revoke all on all tables in schema public from authenticated;

grant select on public.teams, public.profiles, public.tasks, public.posts, public.reactions, public.settings to authenticated;
grant update (avatar_path) on public.profiles to authenticated;
grant insert (team_id, title, description, difficulty) on public.tasks to authenticated;
grant update (title, description, difficulty, deleted_at) on public.tasks to authenticated;
grant insert (post_id), delete on public.reactions to authenticated;

create policy "teams: 参加者は読める" on public.teams
  for select to authenticated using (true);

create policy "profiles: 参加者は読める" on public.profiles
  for select to authenticated using (true);
create policy "profiles: 自分のアイコンだけ変えられる" on public.profiles
  for update to authenticated using (id = auth.uid ()) with check (id = auth.uid ());

create policy "tasks: 参加者は読める" on public.tasks
  for select to authenticated using (true);
create policy "tasks: 自チームだけ作れる" on public.tasks
  for insert to authenticated with check (team_id = public.my_team_id ());
create policy "tasks: 自チームだけ変えられる" on public.tasks
  for update to authenticated
  using (team_id = public.my_team_id () and deleted_at is null)
  with check (team_id = public.my_team_id ());

-- 自分の投稿は削除済みも見える（今日投稿済みかの判定に使う）
create policy "posts: 参加者は読める" on public.posts
  for select to authenticated using (deleted_at is null or user_id = auth.uid ());

create policy "reactions: 参加者は読める" on public.reactions
  for select to authenticated using (true);
create policy "reactions: 自分のいいねだけ付けられる" on public.reactions
  for insert to authenticated with check (user_id = auth.uid ());
create policy "reactions: 自分のいいねだけ外せる" on public.reactions
  for delete to authenticated using (user_id = auth.uid ());

create policy "settings: 参加者は読める" on public.settings
  for select to authenticated using (true);

-- login_attempts と mochi_adjustments はポリシーなし＝サーバー（サービスロール）のみ

grant execute on function public.my_team_id () to authenticated;
grant execute on function public.period_start_at (text) to authenticated;
grant execute on function public.team_ranking (text) to authenticated;
grant execute on function public.user_ranking (text) to authenticated;
grant execute on function public.create_post (bigint, text, text) to authenticated;
grant execute on function public.delete_post (bigint) to authenticated;

-- ---------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('post-images', 'post-images', false, 10485760, array['image/jpeg', 'image/png']),
  ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "storage: 参加者は画像を読める" on storage.objects
  for select to authenticated
  using (bucket_id in ('post-images', 'avatars'));

create policy "storage: 自分のフォルダにだけ置ける" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('post-images', 'avatars')
    and (storage.foldername (name))[1] = auth.uid ()::text
  );

create policy "storage: 自分のフォルダだけ消せる" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('post-images', 'avatars')
    and (storage.foldername (name))[1] = auth.uid ()::text
  );

-- ---------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------

alter publication supabase_realtime add table public.posts;
