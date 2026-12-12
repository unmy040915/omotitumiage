'use client'

import { useEffect, useRef } from 'react'

export function ConfirmDialog({
  title,
  children,
  confirmLabel = '削除する',
  busy = false,
  onCancel,
  onConfirm,
}: {
  title: string
  children: React.ReactNode
  confirmLabel?: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="dim fixed inset-0 z-50 flex items-center justify-center bg-[rgba(42,36,32,0.45)] p-6">
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="flex w-full max-w-[420px] flex-col gap-3 rounded-3xl bg-cream p-[22px]">
        <h2 id="confirm-title" className="m-0 font-maru text-lg font-bold">{title}</h2>
        {children}
        <div className="mt-1.5 flex gap-2.5">
          <button ref={cancelRef} type="button" onClick={onCancel} className="btn-outline h-[50px] flex-1 text-[15px]">
            やめる
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-[50px] flex-1 cursor-pointer rounded-full border-0 bg-danger text-[15px] font-bold text-white disabled:opacity-60"
          >
            {busy ? '処理中…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
