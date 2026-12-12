import { jwtVerify } from 'jose'

/** proxy と サーバーの両方で使う、管理者トークンの確認 */
export async function verifyAdminTokenEdge(token: string | undefined): Promise<boolean> {
  const s = process.env.ADMIN_SESSION_SECRET
  if (!token || !s || s.length < 32) return false
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(s))
    return payload.role === 'admin'
  } catch {
    return false
  }
}
