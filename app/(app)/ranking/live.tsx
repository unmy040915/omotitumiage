'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

/**
 * ランキングを開いたままでも、だれかが投稿・削除したら数を取り直す。
 * 日付の変わり目は合図が来ないので、画面に戻ってきたときと、1分ごとにも取り直す。
 */
export function RankingLive() {
  const router = useRouter()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const supabase = createClient()
    // 投稿がまとめて来ても、取り直しは1回にまとめる
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => router.refresh(), 600)
    }
    // 投稿・削除・管理画面の補正などがあると、DB から 'ranking' に合図が来る（中身は空）
    const ch = supabase
      .channel('ranking')
      .on('broadcast', { event: 'changed' }, refresh)
      .subscribe()

    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    const every = setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000)

    return () => {
      supabase.removeChannel(ch)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(every)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [router])

  return null
}

/** 数が変わったときに、前の数から数え上げて、少し光らせる */
export function LiveCount({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value)
  const [flash, setFlash] = useState(false)
  const from = useRef(value)

  useEffect(() => {
    const start = from.current
    from.current = value
    if (start === value) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const t0 = performance.now()
    const dur = reduce ? 0 : 700
    const step = (now: number) => {
      const k = dur === 0 ? 1 : Math.min(1, (now - t0) / dur)
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    const on = setTimeout(() => setFlash(true), 0)
    const off = setTimeout(() => setFlash(false), 1200)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(on)
      clearTimeout(off)
    }
  }, [value])

  return (
    <span
      className={`${className ?? ''} rounded-md transition-colors duration-700`}
      style={{ background: flash ? '#F6E3A8' : 'transparent' }}
    >
      {shown}
    </span>
  )
}
