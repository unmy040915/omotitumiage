import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/data'
import { TaskForm } from '@/components/task-form'

export const metadata = { title: 'タスクを編集｜おもちつみあげ' }

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const taskId = Number(id)
  if (!Number.isInteger(taskId)) notFound()
  const me = await getMe()
  const supabase = await createClient()
  const [{ data: task }, { count }, { data: settings }] = await Promise.all([
    supabase.from('tasks').select('id, title, description, difficulty, team_id').eq('id', taskId).is('deleted_at', null).maybeSingle(),
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('task_id', taskId).is('deleted_at', null),
    supabase.from('settings').select('points_by_difficulty').eq('id', 1).single(),
  ])
  // 他チームのタスクは編集画面を出さない
  if (!task || task.team_id !== me.teamId) notFound()
  return (
    <TaskForm
      team={me.team}
      points={settings?.points_by_difficulty ?? [1, 2, 3, 4, 5]}
      initial={{ id: task.id, title: task.title, description: task.description ?? '', difficulty: task.difficulty, postCount: count ?? 0 }}
    />
  )
}
