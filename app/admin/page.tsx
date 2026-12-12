import { requireAdmin } from '@/lib/admin-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { AdminConsole } from './console'

export const metadata = { title: '管理画面｜おもちつみあげ' }

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin()
  const { tab } = await searchParams
  const db = createAdminClient()
  const [{ data: teams }, { data: users }, { data: locks }, { data: posts }, { data: settings }, { data: ranking }, { data: adjustments }] =
    await Promise.all([
      db.from('teams').select('id, name, color, sort_order').order('sort_order'),
      db.from('profiles').select('id, nickname, team_id').is('deleted_at', null).order('created_at'),
      db.from('login_attempts').select('nickname, locked_until').gt('locked_until', new Date().toISOString()),
      db
        .from('posts')
        .select('id, mochi_points, created_at, profiles!posts_user_id_fkey(nickname), tasks(title)')
        .is('deleted_at', null)
        .order('id', { ascending: false })
        .limit(100),
      db.from('settings').select('period_start, period_end').eq('id', 1).single(),
      db.rpc('team_ranking', { p_period: 'all' }),
      db.from('mochi_adjustments').select('team_id, delta'),
    ])

  const lockedSet = new Set((locks ?? []).map((l) => l.nickname))
  const totals = new Map<number, number>((ranking ?? []).map((r: { team_id: number; total: number }) => [r.team_id, Number(r.total)]))
  const adjSum = (id: number) => (adjustments ?? []).filter((a) => a.team_id === id).reduce((s, a) => s + a.delta, 0)

  return (
    <AdminConsole
      initialTab={tab === 'teams' || tab === 'posts' || tab === 'period' ? tab : 'users'}
      teams={(teams ?? []).map((t) => ({ ...t, total: totals.get(t.id) ?? 0, adjusted: adjSum(t.id) }))}
      users={(users ?? []).map((u) => ({ id: u.id, nickname: u.nickname, teamId: u.team_id, locked: lockedSet.has(u.nickname) }))}
      posts={(posts ?? []).map((p) => ({
        id: p.id,
        points: p.mochi_points,
        createdAt: p.created_at,
        user: (p.profiles as unknown as { nickname: string } | null)?.nickname ?? '',
        task: (p.tasks as unknown as { title: string } | null)?.title ?? '',
      }))}
      period={{ start: settings?.period_start ?? '', end: settings?.period_end ?? '' }}
    />
  )
}
