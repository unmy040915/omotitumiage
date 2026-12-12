-- ランキングを開いている画面に「数が変わった」と知らせる。
-- posts の postgres_changes だけだと、削除された投稿は RLS で本人以外に見えなくなるため
-- 削除の知らせが届かない。管理画面の補正・リセット・チーム名の変更も参加者には届かない。
-- そこで、DB から中身のない合図だけをブロードキャストする（だれが何をしたかは送らない）。

create or replace function public.notify_ranking_changed ()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  perform realtime.send ('{}'::jsonb, 'changed', 'ranking', false);
  return null;
end
$$;

revoke execute on function public.notify_ranking_changed () from public, anon, authenticated;

create trigger posts_ranking_changed
  after insert or update of deleted_at on public.posts
  for each statement execute function public.notify_ranking_changed ();

create trigger adjustments_ranking_changed
  after insert or update or delete on public.mochi_adjustments
  for each statement execute function public.notify_ranking_changed ();

create trigger settings_ranking_changed
  after update of reset_at on public.settings
  for each statement execute function public.notify_ranking_changed ();

create trigger teams_ranking_changed
  after update of name, color on public.teams
  for each statement execute function public.notify_ranking_changed ();
