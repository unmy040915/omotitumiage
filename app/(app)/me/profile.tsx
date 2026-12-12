'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { setAvatar } from '@/actions/profile'
import { createClient } from '@/lib/supabase/client'
import { checkImage, shrinkImage } from '@/lib/image'
import { ERROR_MESSAGES } from '@/lib/errors'
import type { Team } from '@/lib/types'
import { Avatar } from '@/components/avatar'
import { ErrorText } from '@/components/error-text'
import { IconCamera } from '@/components/icons'

export function MyProfile({
  meId,
  nickname,
  team,
  avatarUrl,
  total,
  rank,
  count,
}: {
  meId: string
  nickname: string
  team: Team
  avatarUrl: string | null
  total: number
  rank: number | null
  count: number
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const bad = checkImage(f)
    if (bad) return setError(ERROR_MESSAGES[bad])
    setBusy(true)
    setError(null)
    const supabase = createClient()
    const path = `${meId}/${crypto.randomUUID()}.jpg`
    try {
      const blob = await shrinkImage(f, { square: 256 })
      const { error: up } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' })
      if (up) throw up
      const res = await setAvatar(path)
      if (!res.ok) {
        await supabase.storage.from('avatars').remove([path])
        setError(res.message)
      } else router.refresh()
    } catch {
      setError(ERROR_MESSAGES.NETWORK)
    } finally {
      setBusy(false)
    }
  }

  const stat = (value: React.ReactNode, unit: string, label: string) => (
    <div className="flex flex-col items-center gap-0.5">
      <span className="font-maru text-2xl font-black">
        {value}
        <span className="ml-0.5 text-xs">{unit}</span>
      </span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  )

  return (
    <section className="card flex flex-col items-center gap-3 rounded-3xl p-5">
      <div className="relative">
        <Avatar name={nickname} color={team.color} url={avatarUrl} size={84} ring />
        <input ref={input} type="file" accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif" className="hidden" onChange={onPick} />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label="アイコン画像を変更"
          className="absolute -right-1.5 -bottom-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-azuki text-white disabled:opacity-60"
        >
          <IconCamera />
        </button>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="font-maru text-[22px] font-black">{nickname}</span>
        <span className="rounded-full px-3 py-[3px] text-xs font-bold text-white" style={{ background: team.color }}>{team.name}</span>
      </div>
      {busy && <p className="m-0 text-xs text-muted" role="status">アイコンを更新しています…</p>}
      <ErrorText>{error}</ErrorText>
      <div className="mt-1 grid w-full grid-cols-3 border-t-[1.5px] border-sand pt-3.5">
        {stat(total, 'こ', 'おもち')}
        {stat(rank ?? '-', '位', '個人順位')}
        {stat(count, '件', '投稿')}
      </div>
    </section>
  )
}
