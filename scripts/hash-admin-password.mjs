// 使い方: node scripts/hash-admin-password.mjs 'パスワード'
// 出力された1行を .env.local に貼る（$ を避けるため base64 にしている）
import bcrypt from 'bcryptjs'

const pw = process.argv[2]
if (!pw || pw.length < 12) {
  console.error('12文字以上のパスワードを渡してください')
  process.exit(1)
}
const hash = await bcrypt.hash(pw, 12)
console.log(`ADMIN_PASSWORD_HASH=${Buffer.from(hash).toString('base64')}`)
