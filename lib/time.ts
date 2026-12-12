const TZ = 'Asia/Tokyo'

/** 「10分前」「昨日」「12/10」のような短い表示 */
export function relativeTime(iso: string, now = new Date()): string {
  const t = new Date(iso)
  const diff = (now.getTime() - t.getTime()) / 1000
  if (diff < 60) return 'たった今'
  if (diff < 3600) return `${Math.floor(diff / 60)}分前`
  const day = (d: Date) => d.toLocaleDateString('ja-JP', { timeZone: TZ })
  if (day(t) === day(now)) return `${Math.floor(diff / 3600)}時間前`
  const y = new Date(now.getTime() - 86400000)
  if (day(t) === day(y)) return '昨日'
  return t.toLocaleDateString('ja-JP', { timeZone: TZ, month: 'numeric', day: 'numeric' })
}

/** 「12/10 19:30」 */
export function shortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: TZ,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayJst(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: TZ })
}
