/** 8桁の数字で、実在する日付か */
export function isValidBirthday(v: string): boolean {
  if (!/^\d{8}$/.test(v)) return false
  const y = Number(v.slice(0, 4))
  const m = Number(v.slice(4, 6))
  const d = Number(v.slice(6, 8))
  const date = new Date(Date.UTC(y, m - 1, d))
  return (
    y >= 1900 &&
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  )
}
