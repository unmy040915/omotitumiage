'use server'

import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { createAdminSession, destroyAdminSession } from '@/lib/admin-session'
import { clearFailures, lockedMinutes, recordFailure } from '@/lib/login-lock'
import { ADMIN_LOCK_KEY } from '@/lib/constants'
import { fail, type ActionResult } from '@/lib/errors'

export type AdminLoginState = ActionResult | null

function adminHash() {
  // .env では $ が展開されるので、base64 で持つこともできるようにする
  const raw = process.env.ADMIN_PASSWORD_HASH ?? ''
  if (raw.startsWith('$2')) return raw
  try {
    return Buffer.from(raw, 'base64').toString('utf8')
  } catch {
    return ''
  }
}

export async function adminLogin(_prev: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const password = String(formData.get('password') ?? '')

  const wait = await lockedMinutes(ADMIN_LOCK_KEY)
  if (wait > 0) return fail('LOGIN_LOCKED', `まちがいが続いたので、あと${wait}分待ってから試してください。`)

  const hash = adminHash()
  const ok = !!hash && !!password && (await bcrypt.compare(password, hash))
  if (!ok) {
    const left = await recordFailure(ADMIN_LOCK_KEY)
    if (left === 0) return fail('LOGIN_LOCKED', 'まちがいが続いたので、あと10分待ってから試してください。')
    return fail('ADMIN_LOGIN_FAILED', `パスワードがちがいます。あと${left}回まちがえると10分間ログインできません。`)
  }

  await clearFailures(ADMIN_LOCK_KEY)
  await createAdminSession()
  redirect('/admin')
}

export async function adminLogout() {
  await destroyAdminSession()
  redirect('/admin/login')
}
