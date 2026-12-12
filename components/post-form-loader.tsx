import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/data'
import { todayJst } from '@/lib/time'
import { PostForm, type PostTask } from './post-form'

export async function PostFormLoader({ asSheet }: { asSheet: boolean }) {
  const me = await getMe()
  const supabase = await createClient()
  const today = todayJst()
  const [{ data: tasks }, { data: mine }, { data: settings }] = await Promise.all([
    supabase.from('tasks').select('id, title, difficulty').eq('team_id', me.teamId).is('deleted_at', null).order('difficulty').order('id'),
    // 削除した投稿も「今日は投稿ずみ」に数える
    supabase.from('posts').select('task_id').eq('user_id', me.id).eq('posted_date', today),
    supabase.from('settings').select('period_start, period_end, points_by_difficulty').eq('id', 1).single(),
  ])
  const done = new Set((mine ?? []).map((p) => p.task_id))
  const points: number[] = settings?.points_by_difficulty ?? [1, 2, 3, 4, 5]
  const list: PostTask[] = (tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    difficulty: t.difficulty,
    points: points[t.difficulty - 1],
    done: done.has(t.id),
  }))
  const outOfPeriod =
    (!!settings?.period_start && today < settings.period_start) || (!!settings?.period_end && today > settings.period_end)

  return <PostForm asSheet={asSheet} tasks={list} meId={me.id} team={me.team} outOfPeriod={outOfPeriod} />
}
