import type { Metadata, Viewport } from 'next'
import { Noto_Sans_JP, Zen_Maru_Gothic } from 'next/font/google'
import './globals.css'

const noto = Noto_Sans_JP({ weight: ['400', '500', '700'], subsets: ['latin'], variable: '--font-noto', preload: false })
const zen = Zen_Maru_Gothic({ weight: ['500', '700', '900'], subsets: ['latin'], variable: '--font-zen', preload: false })

export const metadata: Metadata = {
  title: 'おもちつみあげ',
  description: 'タスクをクリアして、チームのおもちを積み上げよう',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FBF6EC',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className={`${noto.variable} ${zen.variable}`}>
      <body>
        <div className="relative mx-auto min-h-dvh max-w-[480px] bg-cream">{children}</div>
      </body>
    </html>
  )
}
