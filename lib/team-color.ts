/** チーム色を白に寄せた薄い色（背景用） */
export function tint(hex: string, amount = 0.86): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** 白い文字に対するコントラスト比 */
export function contrastWithWhite(hex: string): number {
  return 1.05 / (luminance(hex) + 0.05)
}

/** 管理画面で選べるチーム色。白い文字とのコントラスト4.5:1以上のものだけ。 */
export const TEAM_PALETTE = [
  { color: '#C8402E', label: '紅' },
  { color: '#2B5FB8', label: '藍' },
  { color: '#23794A', label: '若竹' },
  { color: '#B5641A', label: '柿' },
  { color: '#6A4C9C', label: '藤' },
  { color: '#A23C6B', label: '牡丹' },
  { color: '#3D6B73', label: '青磁' },
].filter((c) => contrastWithWhite(c.color) >= 4.5)

/** チーム色を黒に寄せた濃い色（薄い背景の上の文字用） */
export function shade(hex: string, amount = 0.25): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c * (1 - amount))
  return `#${((1 << 24) | (mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255)).toString(16).slice(1)}`
}
