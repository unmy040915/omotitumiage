'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/data'
import { codeFromDbError, fail, type ActionResult } from '@/lib/errors'

type TaskInput = { title: string; description: string; difficulty: number }

function check(input: TaskInput): ActionResult | null {
  const title = input.title.trim()
  if (title.length < 1 || title.length > 40) return fail('TITLE_LENGTH')
  if (input.description.trim().length > 200) return fail('DESCRIPTION_LENGTH')
  if (!Number.isInteger(input.difficulty) || input.difficulty < 1 || input.difficulty > 5) return fail('NETWORK')
  return null
}

export async function createTask(input: TaskInput): Promise<ActionResult> {
  const bad = check(input)
  if (bad) return bad
  const me = await getMe()
  const supabase = await createClient()
  const { error } = await supabase.from('tasks').insert({
    team_id: me.teamId,
    title: input.title.trim(),
    description: input.description.trim() || null,
    difficulty: input.difficulty,
  })
  if (error) return fail(error.code === '42501' ? 'NOT_OWN_TEAM' : codeFromDbError(error))
  revalidatePath('/tasks')
  redirect('/tasks')
}

export async function updateTask(id: number, input: TaskInput): Promise<ActionResult> {
  const bad = check(input)
  if (bad) return bad
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tasks')
    .update({ title: input.title.trim(), description: input.description.trim() || null, difficulty: input.difficulty })
    .eq('id', id)
    .is('deleted_at', null)
    .select('id')
  if (error) return fail(codeFromDbError(error))
  if (!data?.length) return fail('NOT_OWN_TEAM')
  revalidatePath('/tasks')
  redirect('/tasks')
}

export async function deleteTask(id: number): Promise<ActionResult> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tasks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .is('deleted_at', null)
    .select('id')
  if (error) return fail(codeFromDbError(error))
  if (!data?.length) return fail('NOT_OWN_TEAM')
  revalidatePath('/tasks')
  redirect('/tasks')
}
