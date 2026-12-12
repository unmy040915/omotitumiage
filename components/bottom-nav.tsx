'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/', label: 'ホーム', icon: <path d="M3 11l9-7 9 7v9H3z" /> },
  { href: '/ranking', label: 'ランキング', icon: <path d="M6 20V10M12 20V4M18 20v-7" /> },
  { href: '/tasks', label: 'タスク', icon: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /> },
]

/** 下部メニューを出す画面（マイページや編集画面では出さない） */
const SHOW_ON = ['/', '/ranking', '/tasks']

export function BottomNav() {
  const pathname = usePathname()
  if (!SHOW_ON.includes(pathname)) return null
  return (
    <nav
      aria-label="下部メニュー"
      className="fixed bottom-0 left-1/2 z-30 grid h-20 w-full max-w-[480px] -translate-x-1/2 grid-cols-3 border-t-[1.5px] border-line bg-white px-2 pt-2 pb-[18px]"
      style={{ paddingBottom: 'max(18px, env(safe-area-inset-bottom))' }}
    >
      {items.map((it) => {
        const active = pathname === it.href
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] no-underline ${active ? 'font-bold text-azuki' : 'text-muted'}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {it.icon}
            </svg>
            {it.label}
          </Link>
        )
      })}
    </nav>
  )
}
