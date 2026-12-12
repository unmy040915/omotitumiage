import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

export const MAX_FAILURES = 5
export const LOCK_MINUTES = 10

/** ロック中なら残り分数、そうでなければ 0 */
export async function lockedMinutes(key: string): Promise<number> {
  const db = createAdminClient()
  const { data } = await db.from('login_attempts').select('locked_until').eq('nickname', key).maybeSingle()
  if (!data?.locked_until) return 0
  const ms = new Date(data.locked_until).getTime() - Date.now()
  return ms > 0 ? Math.ceil(ms / 60000) : 0
}

/** 失敗を1回数える。5回目でロックして回数を0に戻す。残りの回数を返す（ロックしたら0）。 */
export async function recordFailure(key: string): Promise<number> {
  const db = createAdminClient()
  const { data } = await db.from('login_attempts').select('failed_count, locked_until').eq('nickname', key).maybeSingle()
  const expiredLock = data?.locked_until && new Date(data.locked_until).getTime() <= Date.now()
  const count = (expiredLock ? 0 : (data?.failed_count ?? 0)) + 1
  if (count >= MAX_FAILURES) {
    await db.from('login_attempts').upsert({
      nickname: key,
      failed_count: 0,
      locked_until: new Date(Date.now() + LOCK_MINUTES * 60000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    return 0
  }
  await db.from('login_attempts').upsert({
    nickname: key,
    failed_count: count,
    locked_until: null,
    updated_at: new Date().toISOString(),
  })
  return MAX_FAILURES - count
}

export async function clearFailures(key: string) {
  await createAdminClient().from('login_attempts').delete().eq('nickname', key)
}
