'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { isValidBirthday } from '@/lib/birthday'
import { derivePassword, internalEmail } from '@/lib/credentials'
import { TEAM_PALETTE } from '@/lib/team-color'
import { codeFromDbError, fail, type ActionResult } from '@/lib/errors'

function done(): ActionResult {
  revalidatePath('/admin')
  revalidatePath('/', 'layout')
  return { ok: true }
}

async function nicknameTaken(nickname: string, exceptId?: string) {
  const db = createAdminClient()
  let q = db.from('profiles').select('id').eq('nickname', nickname)
  if (exceptId) q = q.neq('id', exceptId)
  const { data } = await q.limit(1)
  return !!data?.length
}

export async function registerUser(input: { nickname: string; birthday: string; teamId: number }): Promise<ActionResult> {
  await requireAdmin()
  const nickname = input.nickname.trim()
  if (nickname.length < 1 || nickname.length > 20) return fail('NICKNAME_LENGTH')
  if (!isValidBirthday(input.birthday)) return fail('BIRTHDAY_FORMAT')
  if (await nicknameTaken(nickname)) return fail('NICKNAME_TAKEN')

  const db = createAdminClient()
  const id = randomUUID()
  const { error: authErr } = await db.auth.admin.createUser({
    id,
    email: internalEmail(id),
    password: derivePassword(id, input.birthday),
    email_confirm: true,
  })
  if (authErr) return fail(codeFromDbError(authErr))
  const { error } = await db.from('profiles').insert({ id, nickname, team_id: input.teamId })
  if (error) {
    await db.auth.admin.deleteUser(id)
    return fail(error.code === '23505' ? 'NICKNAME_TAKEN' : codeFromDbError(error))
  }
  return done()
}

export async function updateUser(input: { id: string; nickname: string; teamId: number; birthday: string }): Promise<ActionResult> {
  await requireAdmin()
  const nickname = input.nickname.trim()
  if (nickname.length < 1 || nickname.length > 20) return fail('NICKNAME_LENGTH')
  if (input.birthday && !isValidBirthday(input.birthday)) return fail('BIRTHDAY_FORMAT')
  if (await nicknameTaken(nickname, input.id)) return fail('NICKNAME_TAKEN')
  const db = createAdminClient()
  const { error } = await db.from('profiles').update({ nickname, team_id: input.teamId }).eq('id', input.id)
  if (error) return fail(error.code === '23505' ? 'NICKNAME_TAKEN' : codeFromDbError(error))
  if (input.birthday) {
    const { error: pwErr } = await db.auth.admin.updateUserById(input.id, { password: derivePassword(input.id, input.birthday) })
    if (pwErr) return fail(codeFromDbError(pwErr))
  }
  return done()
}

/** 参加者を外す。投稿とおもちは残し、ログインだけできなくする。 */
export async function removeUser(id: string): Promise<ActionResult> {
  await requireAdmin()
  const db = createAdminClient()
  const { data: prof } = await db.from('profiles').select('nickname').eq('id', id).single()
  const { error } = await db
    .from('profiles')
    .update({ deleted_at: new Date().toISOString(), nickname: `${prof?.nickname ?? ''}#${id.slice(0, 6)}`.slice(0, 20) })
    .eq('id', id)
  if (error) return fail(codeFromDbError(error))
  await db.auth.admin.updateUserById(id, { ban_duration: '876000h' })
  return done()
}

export async function unlockUser(nickname: string): Promise<ActionResult> {
  await requireAdmin()
  await createAdminClient().from('login_attempts').delete().eq('nickname', nickname)
  return done()
}

export async function saveTeams(input: { id: number; name: string; color: string; delta: number }[]): Promise<ActionResult> {
  await requireAdmin()
  const db = createAdminClient()
  for (const t of input) {
    const name = t.name.trim()
    if (name.length < 1 || name.length > 20) return fail('TEAM_NAME_LENGTH')
    if (!TEAM_PALETTE.some((p) => p.color === t.color)) return fail('NETWORK')
  }
  for (const t of input) {
    const { error } = await db.from('teams').update({ name: t.name.trim(), color: t.color, updated_at: new Date().toISOString() }).eq('id', t.id)
    if (error) return fail(codeFromDbError(error))
    if (t.delta !== 0) {
      const { error: adjErr } = await db.from('mochi_adjustments').insert({ team_id: t.id, delta: t.delta, reason: '管理画面から補正' })
      if (adjErr) return fail(codeFromDbError(adjErr))
    }
  }
  return done()
}

export async function adminDeletePost(id: number): Promise<ActionResult> {
  await requireAdmin()
  const db = createAdminClient()
  const { data, error } = await db
    .from('posts')
    .update({ deleted_at: new Date().toISOString(), deleted_by: null })
    .eq('id', id)
    .is('deleted_at', null)
    .select('image_path')
  if (error) return fail(codeFromDbError(error))
  const path = data?.[0]?.image_path
  if (path) await db.storage.from('post-images').remove([path])
  return done()
}

export async function savePeriod(start: string, end: string): Promise<ActionResult> {
  await requireAdmin()
  const re = /^\d{4}-\d{2}-\d{2}$/
  if ((start && !re.test(start)) || (end && !re.test(end)) || (start && end && start > end)) {
    return fail('NETWORK', 'はじまりは、おわりより前の日にしてください。')
  }
  const { error } = await createAdminClient()
    .from('settings')
    .update({ period_start: start || null, period_end: end || null })
    .eq('id', 1)
  if (error) return fail(codeFromDbError(error))
  return done()
}

export async function resetMochi(): Promise<ActionResult> {
  await requireAdmin()
  const { error } = await createAdminClient().from('settings').update({ reset_at: new Date().toISOString() }).eq('id', 1)
  if (error) return fail(codeFromDbError(error))
  return done()
}
