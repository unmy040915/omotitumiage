'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/data'
import { codeFromDbError, fail, type ActionResult } from '@/lib/errors'

export async function setAvatar(path: string): Promise<ActionResult> {
  const me = await getMe()
  if (!path.startsWith(`${me.id}/`)) return fail('IMAGE_TYPE')
  const supabase = await createClient()
  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', me.id)
  if (error) return fail(codeFromDbError(error))
  if (me.avatarPath && me.avatarPath !== path) {
    await supabase.storage.from('avatars').remove([me.avatarPath])
  }
  revalidatePath('/', 'layout')
  return { ok: true }
}
