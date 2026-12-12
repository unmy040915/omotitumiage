import Link from 'next/link'
import { getFeed, getMe, getTeams } from '@/lib/data'
import { createClient } from '@/lib/supabase/server'
import { Avatar } from '@/components/avatar'
import { IconPlus } from '@/components/icons'
import { Feed } from './feed'

export default async function HomePage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  const { user } = await searchParams
  const me = await getMe()
  const supabase = await createClient()

  // 絞り込み：存在しない人の ID なら絞り込まない
  let userId: string | null = null
  let filter: { nickname: string; total: number; count: number } | null = null
  if (user && /^[0-9a-f-]{36}$/i.test(user)) {
    const [{ data: prof }, { data: theirs }] = await Promise.all([
      supabase.from('profiles').select('nickname').eq('id', user).maybeSingle(),
      // フィードに出ている投稿と数を合わせる（削除済みは数えない）
      supabase.from('posts').select('mochi_points').eq('user_id', user).is('deleted_at', null),
    ])
    if (prof) {
      userId = user
      filter = {
        nickname: prof.nickname,
        total: (theirs ?? []).reduce((sum, p) => sum + p.mochi_points, 0),
        count: (theirs ?? []).length,
      }
    }
  }
  const [teams, feed] = await Promise.all([getTeams(), getFeed({ userId, meId: me.id })])

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-cream px-5 pt-[18px] pb-2.5">
        <div className="flex items-center justify-between">
          <h1 className="m-0 font-maru text-[22px] font-black">おもちつみあげ</h1>
          <Link href="/me" aria-label="マイページ" className="no-underline">
            <Avatar name={me.nickname} color={me.team.color} url={me.avatarUrl} size={44} ring />
          </Link>
        </div>
      </header>
      <Feed
        key={userId ?? 'all'}
        initial={feed.posts}
        initialCursor={feed.nextCursor}
        teams={teams}
        userId={userId}
        filter={filter}
        meId={me.id}
      />
      <Link
        href="/post"
        aria-label="投稿する"
        className="fixed bottom-[100px] z-30 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-azuki text-white no-underline"
        style={{ right: 'max(20px, calc(50vw - 240px + 20px))', boxShadow: 'inset 0 -4px 0 #3E1D1D, 0 6px 16px rgba(91,44,44,0.25)' }}
      >
        <IconPlus size={28} />
      </Link>
    </main>
  )
}
