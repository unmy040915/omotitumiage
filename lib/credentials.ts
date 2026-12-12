import 'server-only'
import { createHmac } from 'node:crypto'
import { INTERNAL_EMAIL_DOMAIN } from '@/lib/constants'

export function internalEmail(userId: string) {
  return `${userId}@${INTERNAL_EMAIL_DOMAIN}`
}

/**
 * Supabase Auth に渡すパスワード。誕生日そのものは使わず、秘密鍵で HMAC を取る。
 * こうすると、公開キーで Auth に直接ログインを試されても、誕生日だけでは通らない
 * （ロックの仕組みを素通りされない）。
 */
export function derivePassword(userId: string, birthday: string) {
  const secret = process.env.LOGIN_SECRET
  if (!secret || secret.length < 32) throw new Error('LOGIN_SECRET を32文字以上で設定してください')
  return createHmac('sha256', secret).update(`${userId}:${birthday}`).digest('base64url')
}
