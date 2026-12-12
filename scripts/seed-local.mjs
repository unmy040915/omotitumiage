// ローカル確認用のテストデータを入れる。
// 使い方: node --env-file=.env.local scripts/seed-local.mjs
// 参加者はみんな誕生日 20010915 でログインできる（ローカル専用）。
import { createHmac, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error('ローカルの Supabase 以外には入れません')
  process.exit(1)
}
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const BIRTHDAY = '20010915'
const pw = (id) => createHmac('sha256', process.env.LOGIN_SECRET).update(`${id}:${BIRTHDAY}`).digest('base64url')

const people = [
  ['もちこ', 1], ['いそべ', 1], ['さくら', 1],
  ['あんこ', 2], ['ずんだ', 2], ['ごま', 2],
  ['きなこ', 3], ['くるみ', 3], ['みたらし', 3],
]
const tasks = {
  1: [['朝6時に起きる', 3], ['英単語を30個覚える', 4], ['部屋を片付ける', 2], ['5km走る', 5], ['日記を書く', 1]],
  2: [['ストレッチを10分する', 1], ['本を1章読む', 3], ['料理を1品つくる', 2], ['10km走る', 5]],
  3: [['早寝する（23時まで）', 2], ['問題集を10ページ解く', 4], ['ゴミ拾いをする', 3]],
}

const ids = {}
for (const [nickname, team] of people) {
  const { data: exist } = await db.from('profiles').select('id').eq('nickname', nickname).maybeSingle()
  if (exist) { ids[nickname] = exist.id; continue }
  const id = randomUUID()
  const { error } = await db.auth.admin.createUser({ id, email: `${id}@users.omochi.invalid`, password: pw(id), email_confirm: true })
  if (error) throw error
  await db.from('profiles').insert({ id, nickname, team_id: team })
  ids[nickname] = id
}

const { count } = await db.from('tasks').select('id', { count: 'exact', head: true })
if (!count) {
  for (const [team, list] of Object.entries(tasks)) {
    await db.from('tasks').insert(list.map(([title, difficulty]) => ({ team_id: Number(team), title, difficulty, created_by: null })))
  }
}

const { count: postCount } = await db.from('posts').select('id', { count: 'exact', head: true })
if (!postCount) {
  const { data: all } = await db.from('tasks').select('id, team_id, difficulty, title')
  const bodies = ['寒かったけど起きられました！', 'あと少しで1冊終わります。', 'すっきりしました。', '川沿いを走ってきました。', '3日続いています。']
  const rows = []
  let n = 0
  for (const [nickname, team] of people) {
    if (nickname === 'もちこ') continue // もちこは自分で投稿して確かめる
    const mine = all.filter((t) => t.team_id === team)
    for (let d = 1; d <= 6; d++) {
      for (const t of mine.slice(0, 1 + (n % mine.length))) {
        const date = new Date(Date.now() - d * 86400000)
        rows.push({
          user_id: ids[nickname], team_id: team, task_id: t.id, body: bodies[n % bodies.length],
          mochi_points: t.difficulty, posted_date: date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }),
          created_at: date.toISOString(),
        })
        n++
      }
    }
  }
  rows.sort((a, b) => a.created_at.localeCompare(b.created_at))
  const { error } = await db.from('posts').insert(rows)
  if (error) throw error
}
console.log('テストデータを入れました（参加者', people.length, '人）')
