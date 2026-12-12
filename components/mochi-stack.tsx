'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { tint } from '@/lib/team-color'

const W = 342 // 山を描く幅
const BASE_Y = 250 // いちばん下の段の top
const MAX_DRAWN = 300 // これより多いときは、1こ＝複数こ として描く
const AUTO_BACK_MS = 2000

type Mochi = { x: number; y: number; w: number; h: number; z: number; isNew: boolean; delay: number }

/** 下の段から詰めるピラミッド。最後の newCount こが新しいおもち。 */
function layout(total: number, newCount: number) {
  const n = Math.max(total, newCount)
  let base = 16
  while ((base * (base + 1)) / 2 < n) base++
  const s = Math.min(20, (W - 4) / base) // 横の間隔
  const w = s * 1.2
  const h = s * 0.65
  const rowH = s * 0.5
  const old = n - newCount
  const step = Math.min(0.012, 1.6 / Math.max(old, 1))
  const lead = 0.3
  const oldEnd = lead + old * step + 0.6
  const newAt = Array.from({ length: newCount }, (_, k) => oldEnd + 0.15 + k * 0.5)

  const mochi: Mochi[] = []
  let i = 0
  for (let r = 0, per = base; i < n && per > 0; r++, per--) {
    const inRow = Math.min(per, n - i)
    const x0 = (W - (inRow * s + (w - s))) / 2
    for (let c = 0; c < inRow; c++, i++) {
      const jx = ((i * 37) % 7) - 3
      const jy = ((i * 53) % 5) - 2
      const isNew = i >= old
      mochi.push({
        x: Math.round(x0 + c * s + jx * (s / 20)),
        y: Math.round(BASE_Y - r * rowH + jy),
        w,
        h,
        z: r * 60 + c,
        isNew,
        delay: isNew ? newAt[i - old] : lead + i * step,
      })
    }
  }
  return { mochi, newAt, step, lead, old, end: (newAt.at(-1) ?? oldEnd) + 1 }
}

export function MochiStack({
  teamName,
  color,
  taskTitle,
  difficulty,
  points,
  total,
}: {
  teamName: string
  color: string
  taskTitle: string
  difficulty: number
  points: number
  total: number
}) {
  const router = useRouter()
  const scale = total > MAX_DRAWN ? Math.ceil(total / MAX_DRAWN) : 1
  const drawnTotal = Math.ceil(total / scale)
  const drawnNew = Math.min(points, drawnTotal)
  const plan = useMemo(() => layout(drawnTotal, drawnNew), [drawnTotal, drawnNew])
  const before = total - points

  const [run, setRun] = useState(0)
  const [count, setCount] = useState(before)
  const [reduce, setReduce] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  const back = useRef<ReturnType<typeof setTimeout>>(undefined)

  const kick = useRef<ReturnType<typeof setTimeout>>(undefined)

  const begin = useCallback(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setReduce(reduced)
    if (reduced) {
      setCount(total)
      back.current = setTimeout(() => router.replace('/'), AUTO_BACK_MS + 1000)
      return
    }
    setCount(0)
    const t0 = Date.now()
    timer.current = setInterval(() => {
      const t = (Date.now() - t0) / 1000
      const oldShown = Math.max(0, Math.min(plan.old, Math.floor((t - plan.lead - 0.45) / plan.step)))
      const fresh = plan.newAt.filter((d) => t > d + 0.6).length
      // 描いた数を本当の数に引き直す
      const shown = Math.min(before, oldShown * scale) + Math.round((fresh / Math.max(drawnNew, 1)) * points)
      setCount(shown)
      if (t > plan.end) {
        clearInterval(timer.current)
        setCount(total)
        back.current = setTimeout(() => router.replace('/'), AUTO_BACK_MS)
      }
    }, 40)
  }, [plan, before, scale, drawnNew, points, total, router])

  useEffect(() => {
    // 状態の更新はタイマーの中で行う（effect の中で直接 setState しない）
    kick.current = setTimeout(begin, 0)
    return () => {
      clearTimeout(kick.current)
      clearInterval(timer.current)
      clearTimeout(back.current)
    }
  }, [begin, run])

  const confetti = difficulty >= 4 && !reduce
  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: (i * 53) % 100,
        dx: ((i * 29) % 80) - 40,
        delay: (plan.newAt.at(-1) ?? 0) + 0.5 + ((i * 7) % 10) / 25,
        color: ['#E9C46A', '#E8892B', color, '#ffffff'][i % 4],
      })),
    [plan, color],
  )

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center justify-between overflow-hidden px-6 pt-14 pb-8"
      style={{ background: tint(color) }}
    >
      <div className="relative z-[2] flex flex-col items-center gap-2 text-center">
        <span className="rounded-full px-3.5 py-1.5 text-[13px] font-bold text-white" style={{ background: color }}>{teamName}</span>
        <h1 className="m-0 font-maru text-[34px] leading-[1.3] font-black">+{points}こ つみあげた！</h1>
        <p className="m-0 text-sm text-ink-2">{taskTitle}</p>
      </div>

      <div
        className="relative h-[300px] w-[342px] shrink-0"
        role="img"
        aria-label={`${teamName}のおもち${total}こが山になり、新しい${points}こが上から落ちてくる`}
      >
        <div key={run}>
          {plan.mochi.map((m, i) => (
            <div
              key={i}
              className={`sm ${m.isNew ? 'new big' : 'fall'}`}
              style={{ left: m.x, top: m.y, width: m.w, height: m.h, zIndex: m.z, animationDelay: `${m.delay.toFixed(3)}s` }}
            />
          ))}
          {plan.mochi
            .filter((m) => m.isNew)
            .map((m, k) => (
              <span
                key={`p${k}`}
                className="pop absolute z-[2000] font-maru text-base font-black text-danger"
                style={{ left: m.x + 2, top: m.y - 22, animationDelay: `${(plan.newAt[k] + 0.6).toFixed(2)}s` }}
              >
                +{scale > 1 ? Math.round(points / drawnNew) : 1}
              </span>
            ))}
          {confetti &&
            confettiPieces.map((c, i) => (
              <span
                key={`c${i}`}
                className="confetti absolute top-[-40px] z-[2001] h-2.5 w-1.5 rounded-sm"
                style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay.toFixed(2)}s`, ['--dx' as string]: `${c.dx}px` }}
              />
            ))}
        </div>
        <div className="absolute inset-x-0 top-[262px] h-4 rounded-md" style={{ background: color, boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.2)' }} />
      </div>

      <div className="relative z-[2] flex w-full flex-col items-center gap-3.5">
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-xs font-bold text-muted">{teamName}のおもち</span>
          <span className="font-maru text-[52px] leading-none font-black" aria-live="off">
            {count}
            <span className="ml-1 text-xl">こ</span>
          </span>
          {scale > 1 && <span className="mt-1 text-[11px] text-muted">※ 絵のおもち1こ＝{scale}こ</span>}
        </div>
        <p className="m-0 text-[13px] text-muted">まもなくホームに戻ります</p>
        <div className="flex w-full gap-2.5">
          <button type="button" onClick={() => setRun((r) => r + 1)} className="btn-outline h-[52px] px-[18px] text-sm">
            もう一度見る
          </button>
          <Link href="/" replace className="btn-primary h-[52px] grow text-base no-underline">
            ホームへ
          </Link>
        </div>
      </div>
    </main>
  )
}
