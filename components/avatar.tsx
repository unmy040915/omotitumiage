import { tint } from '@/lib/team-color'

export function Avatar({
  name,
  color,
  url,
  size = 36,
  ring = false,
}: {
  name: string
  color: string
  url?: string | null
  size?: number
  ring?: boolean
}) {
  const style: React.CSSProperties = {
    width: size,
    height: size,
    background: tint(color),
    color,
    border: ring ? `${size > 60 ? 3 : 2}px solid ${color}` : undefined,
    fontSize: Math.round(size * 0.4),
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold box-border"
      style={style}
      aria-hidden="true"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  )
}
