import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getMe, getUserRanking } from '@/lib/data'
import { IconBack } from '@/components/icons'
import { logout } from '@/actions/auth'
import { MyProfile } from './profile'
import { MyPosts } from './my-posts'

export const metadata = { title: 'マイページ｜おもちつみあげ' }

export default async function MyPage() {
  const me = await getMe()
  const supabase = await createClient()
  const [ranking, { data: posts }] = await Promise.all([
    getUserRanking('all'),
    supabase
      .from('posts')
      .select('id, mochi_points, created_at, tasks(title)')
      .eq('user_id', me.id)
      .is('deleted_at', null)
      .order('id', { ascending: false }),
  ])
  const mine = ranking.find((r) => r.userId === me.id)
  const list = (posts ?? []).map((p) => ({
    id: p.id,
    points: p.mochi_points,
    createdAt: p.created_at,
    task: (p.tasks as unknown as { title: string } | null)?.title ?? '',
  }))

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 px-3 pt-3.5 pb-1">
        <Link href="/" aria-label="ホームに戻る" className="flex h-11 w-11 items-center justify-center text-ink">
          <IconBack />
        </Link>
        <h1 className="m-0 font-maru text-xl font-bold">マイページ</h1>
      </header>
      <div className="flex grow flex-col gap-[18px] px-5 pt-2 pb-7">
        <MyProfile
          meId={me.id}
          nickname={me.nickname}
          team={me.team}
          avatarUrl={me.avatarUrl}
          total={mine?.total ?? 0}
          rank={mine?.rank ?? null}
          count={list.length}
        />
        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-[15px] font-bold">自分の投稿</h2>
          <MyPosts posts={list} teamName={me.team.name} />
        </section>
        <form action={logout}>
          <button type="submit" className="card h-[52px] w-full cursor-pointer rounded-full border-line-2 text-[15px] font-bold text-muted">
            ログアウト
          </button>
        </form>
      </div>
    </main>
  )
}
