'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { loadFeed, setLike } from '@/actions/posts'
import { createClient } from '@/lib/supabase/client'
import { relativeTime } from '@/lib/time'
import { tint } from '@/lib/team-color'
import type { FeedPost, Team } from '@/lib/types'
import { Avatar } from '@/components/avatar'
import { IconArrowUp, IconCheck, IconClose, IconHeart } from '@/components/icons'

export function Feed({
  initial,
  initialCursor,
  teams,
  userId,
  filter,
  meId,
}: {
  initial: FeedPost[]
  initialCursor: number | null
  teams: Team[]
  userId: string | null
  filter: { nickname: string; total: number; count: number } | null
  meId: string
}) {
  const [posts, setPosts] = useState(initial)
  const [cursor, setCursor] = useState(initialCursor)
  const [fresh, setFresh] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [, startTransition] = useTransition()
  const sentinel = useRef<HTMLDivElement>(null)
  const teamOf = (id: number) => teams.find((t) => t.id === id)

  // サーバーで描き直されたら（投稿・削除のあと）一覧を入れ替える
  const [seen, setSeen] = useState(initial)
  if (seen !== initial) {
    setSeen(initial)
    setPosts(initial)
    setCursor(initialCursor)
  }

  // 新しい投稿が来たら件数だけ数える（勝手に一覧を動かさない）
  useEffect(() => {
    if (userId) return
    const supabase = createClient()
    const ch = supabase
      .channel('posts-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload: { new: unknown }) => {
        if ((payload.new as { user_id?: string }).user_id !== meId) setFresh((n) => n + 1)
      })
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [userId, meId])

  const loadMore = useCallback(async () => {
    if (!cursor || loading) return
    setLoading(true)
    setLoadError(false)
    try {
      const res = await loadFeed(cursor, userId)
      setPosts((p) => [...p, ...res.posts.filter((x) => !p.some((y) => y.id === x.id))])
      setCursor(res.nextCursor)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [cursor, loading, userId])

  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver((es) => es[0].isIntersecting && loadMore(), { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [loadMore])

  async function showFresh() {
    setFresh(0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    const res = await loadFeed(null, null)
    setPosts(res.posts)
    setCursor(res.nextCursor)
  }

  function toggleLike(p: FeedPost) {
    const on = !p.likedByMe
    const apply = (liked: boolean) =>
      setPosts((list) => list.map((x) => (x.id === p.id ? { ...x, likedByMe: liked, likes: x.likes + (liked === x.likedByMe ? 0 : liked ? 1 : -1) } : x)))
    apply(on)
    startTransition(async () => {
      const res = await setLike(p.id, on).catch(() => ({ ok: false }))
      if (!res.ok) apply(!on)
    })
  }

  return (
    <>
      <div className="sticky top-[76px] z-20 flex flex-col gap-3 px-5">
        {fresh > 0 && !userId && (
          <button
            type="button"
            onClick={showFresh}
            className="flex h-9 cursor-pointer items-center gap-1.5 self-center rounded-full border-0 bg-ink px-4 text-[13px] font-bold text-white shadow-[0_4px_12px_rgba(42,36,32,0.2)]"
          >
            <IconArrowUp />
            新しい投稿が{fresh}件あります
          </button>
        )}
        {filter && (
          <div className="card mb-1 flex items-center gap-2.5 rounded-2xl py-2.5 pr-1 pl-3">
            <div className="flex grow flex-col">
              <span className="text-sm font-bold">{filter.nickname} さんの投稿</span>
              <span className="text-xs text-muted">合計 {filter.total}こ・{filter.count}件</span>
            </div>
            <Link href="/" aria-label="絞り込みを解除" className="flex h-11 w-11 items-center justify-center text-muted">
              <IconClose size={18} />
            </Link>
          </div>
        )}
      </div>

      <div className="flex grow flex-col gap-3 px-5 pt-1 pb-[110px]">
        {posts.length === 0 && (
          <p className="mt-10 text-center text-sm leading-[1.8] text-muted">
            まだ投稿がありません。
            <br />
            右下の ＋ から、最初のおもちを積み上げよう！
          </p>
        )}
        {posts.map((p) => {
          const team = teamOf(p.teamId)
          const color = team?.color ?? '#6B5F55'
          return (
            <article key={p.id} className="card flex flex-col gap-2.5 rounded-[20px] p-3.5">
              <div className="flex items-center gap-2.5">
                <Avatar name={p.nickname} color={color} url={p.avatarUrl} />
                <Link
                  href={`/?user=${p.userId}`}
                  className="flex min-h-11 grow flex-col justify-center text-ink no-underline"
                >
                  <span className="text-sm font-bold underline decoration-line-2 underline-offset-[3px]">{p.nickname}</span>
                  <span className="text-xs text-muted">
                    {team?.name}・<time dateTime={p.createdAt} suppressHydrationWarning>{relativeTime(p.createdAt)}</time>
                  </span>
                </Link>
                <span className="shrink-0 rounded-full bg-kinako px-2.5 py-1 text-[13px] font-bold">+{p.points}こ</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-[14px] bg-sand-2 px-3 py-2.5">
                <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-azuki text-white" aria-hidden="true">
                  <IconCheck />
                </span>
                <span className="min-w-0 font-maru text-base font-bold">
                  <span className="sr-only">クリアしたタスク：</span>
                  {p.taskTitle}
                </span>
              </div>
              <p className="mx-0.5 my-0 text-sm leading-[1.7] whitespace-pre-wrap text-ink-2">{p.body}</p>
              {p.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.imageUrl}
                  alt={`${p.nickname}さんの投稿の写真`}
                  loading="lazy"
                  className="max-h-[360px] w-full rounded-[14px] object-cover"
                  style={{ background: tint(color) }}
                />
              )}
              <div className="-mx-1 -mt-0.5 -mb-1 flex items-center">
                <button
                  type="button"
                  onClick={() => toggleLike(p)}
                  aria-pressed={p.likedByMe}
                  aria-label={`いいね ${p.likes}件`}
                  className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-3 text-[13px] font-bold"
                  style={{
                    borderColor: p.likedByMe ? '#C8402E' : '#EADFCB',
                    background: p.likedByMe ? '#FBE7E2' : '#fff',
                    color: p.likedByMe ? '#C8402E' : '#6B5F55',
                  }}
                >
                  <IconHeart filled={p.likedByMe} />
                  {p.likes}
                </button>
              </div>
            </article>
          )
        })}
        <div ref={sentinel} />
        {cursor && (
          <p className="mt-1 text-center text-xs text-muted">
            {loading ? '読み込み中…' : loadError ? (
              <button type="button" onClick={loadMore} className="cursor-pointer border-0 bg-transparent text-xs font-bold text-azuki underline">
                読み込めませんでした。もう一度読み込む
              </button>
            ) : '下までスクロールすると続きを読み込みます'}
          </p>
        )}
      </div>
    </>
  )
}
