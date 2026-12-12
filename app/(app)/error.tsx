'use client'

import { useEffect } from 'react'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
      <h1 className="m-0 font-maru text-xl font-bold">うまく表示できませんでした</h1>
      <p className="m-0 text-sm leading-[1.8] text-muted">つながらなかったので、もう一度お試しください。</p>
      <button type="button" onClick={reset} className="btn-primary h-12 px-8 text-base">
        もう一度読み込む
      </button>
    </main>
  )
}
