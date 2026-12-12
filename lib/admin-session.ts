import 'server-only'
import { SignJWT } from 'jose'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { ADMIN_COOKIE_NAME as ADMIN_COOKIE } from '@/lib/constants'
import { verifyAdminTokenEdge } from '@/lib/admin-token'
export { ADMIN_COOKIE }
const MAX_AGE_SEC = 12 * 60 * 60

function secret() {
  const s = process.env.ADMIN_SESSION_SECRET
  if (!s || s.length < 32) throw new Error('ADMIN_SESSION_SECRET を32文字以上で設定してください')
  return new TextEncoder().encode(s)
}

export async function createAdminSession() {
  const token = await new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(secret())
  const store = await cookies()
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/admin',
    maxAge: MAX_AGE_SEC,
  })
}

export const verifyAdminToken = verifyAdminTokenEdge

export async function isAdmin(): Promise<boolean> {
  const store = await cookies()
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value)
}

/** 管理者でなければ /admin/login へ。Server Action と管理画面の頭で必ず呼ぶ。 */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin/login')
}

export async function destroyAdminSession() {
  const store = await cookies()
  store.delete({ name: ADMIN_COOKIE, path: '/admin' })
}
