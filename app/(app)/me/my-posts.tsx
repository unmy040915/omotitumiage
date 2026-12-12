'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deletePost } from '@/actions/posts'
import { relativeTime } from '@/lib/time'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorText } from '@/components/error-text'

type P = { id: number; points: number; createdAt: string; task: string }

export function MyPosts({ posts, teamName }: { posts: P[]; teamName: string }) {
  const router = useRouter()
  const [target, setTarget] = useState<P | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function doDelete() {
    if (!target) return
    setBusy(true)
    const res = await deletePost(target.id).catch(() => ({ ok: false as const, message: 'つながらなかったので、もう一度お試しください。' }))
    setBusy(false)
    setTarget(null)
    if (!res.ok) setError(res.message)
    else {
      setError(null)
      router.refresh()
    }
  }

  return (
    <>
      <ErrorText>{error}</ErrorText>
      {posts.length === 0 && <p className="m-0 text-[13px] text-muted">まだ投稿がありません。</p>}
      {posts.map((p) => (
        <div key={p.id} className="card flex items-center gap-3 rounded-2xl py-2.5 pr-3 pl-3.5">
          <div className="flex min-w-0 grow flex-col gap-0.5">
            <span className="font-maru text-[15px] font-bold">{p.task}</span>
            <span className="text-xs text-muted">{relativeTime(p.createdAt)}・+{p.points}こ</span>
          </div>
          <button
            type="button"
            onClick={() => setTarget(p)}
            aria-label={`「${p.task}」の投稿を削除`}
            className="h-10 cursor-pointer rounded-full border-[1.5px] border-danger-line bg-white px-3.5 text-[13px] font-bold text-danger"
          >
            削除
          </button>
        </div>
      ))}
      {target && (
        <ConfirmDialog title="この投稿を削除しますか？" busy={busy} onCancel={() => setTarget(null)} onConfirm={doDelete}>
          <p className="m-0 text-sm leading-[1.7]">
            「{target.task}」の投稿を削除すると、{teamName}のおもちが <strong>{target.points}こ</strong> 減ります。
          </p>
          <p className="m-0 text-xs leading-[1.7] text-muted">削除しても、このタスクを今日もう一度投稿することはできません。</p>
        </ConfirmDialog>
      )}
    </>
  )
}
