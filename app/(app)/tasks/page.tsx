import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getMe, getTeams } from '@/lib/data'
import { todayJst } from '@/lib/time'
import { IconPencil, IconPlus } from '@/components/icons'

export const metadata = { title: 'タスク｜おもちつみあげ' }

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const sp = await searchParams
  const [me, teams] = await Promise.all([getMe(), getTeams()])
  const teamId = teams.some((t) => String(t.id) === sp.team) ? Number(sp.team) : me.teamId
  const own = teamId === me.teamId
  const supabase = await createClient()
  const [{ data: tasks }, { data: settings }, { data: mine }] = await Promise.all([
    supabase.from('tasks').select('id, title, description, difficulty').eq('team_id', teamId).is('deleted_at', null).order('difficulty').order('id'),
    supabase.from('settings').select('points_by_difficulty').eq('id', 1).single(),
    supabase.from('posts').select('task_id').eq('user_id', me.id).eq('posted_date', todayJst()),
  ])
  const points: number[] = settings?.points_by_difficulty ?? [1, 2, 3, 4, 5]
  const done = new Set((mine ?? []).map((p) => p.task_id))
  // 自分のチームを先頭に
  const tabs = [...teams].sort((a, b) => (a.id === me.teamId ? -1 : b.id === me.teamId ? 1 : a.sort_order - b.sort_order))

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex flex-col gap-3 px-5 pt-[18px] pb-2.5">
        <div className="flex items-center justify-between">
          <h1 className="m-0 font-maru text-[22px] font-bold">タスク</h1>
          <Link href="/tasks/new" className="btn-primary h-11 px-4 text-sm no-underline" style={{ boxShadow: 'inset 0 -3px 0 #3E1D1D', fontFamily: 'inherit' }}>
            <IconPlus />
            タスクを追加
          </Link>
        </div>
        <nav aria-label="チーム" className="grid gap-1 rounded-full bg-sand p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((t) => {
            const sel = t.id === teamId
            const label = t.name.replace(/チーム$/, '') + (t.id === me.teamId ? '（自分）' : '')
            return (
              <Link
                key={t.id}
                href={`/tasks?team=${t.id}`}
                replace
                aria-current={sel ? 'page' : undefined}
                className={`flex h-10 items-center justify-center rounded-full text-sm font-bold no-underline ${sel ? 'bg-white text-azuki' : 'text-muted'}`}
              >
                {label}
              </Link>
            )
          })}
        </nav>
        {!own && <p className="m-0 text-xs text-muted">ほかのチームのタスクは見るだけです（編集・投稿はできません）</p>}
      </header>

      <div className="flex grow flex-col gap-2.5 px-5 pt-1 pb-[100px]">
        {(tasks ?? []).length === 0 && (
          <p className="mt-8 text-center text-sm leading-[1.8] text-muted">
            まだタスクがありません。
            {own && <><br />「タスクを追加」から作ってみよう。</>}
          </p>
        )}
        {(tasks ?? []).map((t) => {
          const pts = points[t.difficulty - 1]
          const posted = done.has(t.id)
          return (
            <article key={t.id} className="card flex items-center gap-3 rounded-[20px] py-3.5 pr-3.5 pl-4">
              <div className="flex grow flex-col gap-1.5">
                <span className="font-maru text-base font-bold">{t.title}</span>
                {t.description && <span className="text-xs leading-[1.6] text-muted">{t.description}</span>}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex gap-[3px]" role="img" aria-label={`難易度 ${t.difficulty} / 5`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span
                        key={i}
                        className="h-2.5 w-3.5 rounded-full border-[1.5px]"
                        style={{ background: i <= t.difficulty ? '#E9C46A' : '#fff', borderColor: i <= t.difficulty ? '#C9A24A' : '#E2D5BF' }}
                      />
                    ))}
                  </span>
                  <span className="text-xs font-bold">+{pts}こ</span>
                  {own && (
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-bold"
                      style={{ background: posted ? '#F1E8D8' : '#E2F2E8', color: posted ? '#6B5F55' : '#1A5C38' }}
                    >
                      {posted ? '今日は投稿ずみ' : 'まだ投稿していません'}
                    </span>
                  )}
                </div>
              </div>
              {own && (
                <Link
                  href={`/tasks/${t.id}/edit`}
                  aria-label={`${t.title}を編集`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line text-muted"
                >
                  <IconPencil />
                </Link>
              )}
            </article>
          )
        })}
      </div>
    </main>
  )
}
