'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isValidBirthday } from '@/lib/birthday'
import { derivePassword, internalEmail } from '@/lib/credentials'
import { clearFailures, lockedMinutes, recordFailure } from '@/lib/login-lock'
import { ERROR_MESSAGES, fail, type ActionResult } from '@/lib/errors'

export type LoginState = ActionResult | null

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const nickname = String(formData.get('nickname') ?? '').trim()
  const birthday = String(formData.get('birthday') ?? '').trim()

  if (!nickname) return fail('LOGIN_FAILED')
  if (!isValidBirthday(birthday)) return fail('BIRTHDAY_FORMAT')

  const wait = await lockedMinutes(nickname)
  if (wait > 0) {
    return fail('LOGIN_LOCKED', `まちがいが続いたので、あと${wait}分待ってから試してください。急ぎのときは運営に声をかけてください。`)
  }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('nickname', nickname)
    .is('deleted_at', null)
    .maybeSingle()

  let ok = false
  if (profile) {
    const supabase = await createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: internalEmail(profile.id),
      password: derivePassword(profile.id, birthday),
    })
    ok = !error
  }

  if (!ok) {
    const left = await recordFailure(nickname)
    if (left === 0) {
      return fail('LOGIN_LOCKED', 'まちがいが続いたので、あと10分待ってから試してください。急ぎのときは運営に声をかけてください。')
    }
    return fail('LOGIN_FAILED', `${ERROR_MESSAGES.LOGIN_FAILED}あと${left}回まちがえると10分間ログインできません。`)
  }

  await clearFailures(nickname)
  redirect('/')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
