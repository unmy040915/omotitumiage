import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/data'
import { TaskForm } from '@/components/task-form'

export const metadata = { title: 'タスクを追加｜おもちつみあげ' }

export default async function NewTaskPage() {
  const me = await getMe()
  const supabase = await createClient()
  const { data } = await supabase.from('settings').select('points_by_difficulty').eq('id', 1).single()
  return <TaskForm team={me.team} points={data?.points_by_difficulty ?? [1, 2, 3, 4, 5]} />
}
