'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createPost } from '@/actions/posts'
import { createClient } from '@/lib/supabase/client'
import { checkImage, ImageReadError, shrinkImage } from '@/lib/image'
import { ERROR_MESSAGES, messageOf } from '@/lib/errors'
import type { Team } from '@/lib/types'
import { ErrorText } from './error-text'
import { IconClose, IconPhoto } from './icons'

export type PostTask = { id: number; title: string; difficulty: number; points: number; done: boolean }

export function PostForm({
  asSheet,
  tasks: initialTasks,
  meId,
  team,
  outOfPeriod: initialOutOfPeriod,
}: {
  asSheet: boolean
  tasks: PostTask[]
  meId: string
  team: Team
  outOfPeriod: boolean
}) {
  const router = useRouter()
  // 送ったあとに「もう投稿ずみ」「削除された」とわかったタスクを画面に反映するため、手元に持つ
  const [tasks, setTasks] = useState(initialTasks)
  const [outOfPeriod, setOutOfPeriod] = useState(initialOutOfPeriod)
  const [picked, setPicked] = useState<number | null>(() => initialTasks.find((t) => !t.done)?.id ?? null)
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const dialogRef = useRef<HTMLElement>(null)
  const task = tasks.find((t) => t.id === picked && !t.done)
  const allDone = tasks.length > 0 && tasks.every((t) => t.done)
  const dirty = body.trim().length > 0 || !!file

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function close() {
    // 送信中は閉じない（アップロードの途中で消えると、写真だけ残ってしまう）
    if (sending.current) return
    if (dirty && !window.confirm('書いた内容は消えます。閉じますか？')) return
    if (asSheet) router.back()
    else router.push('/')
  }
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })

  useEffect(() => {
    if (!asSheet) return
    // 開いたらシートにフォーカスを移す（キーボードや読み上げで操作できるように）
    dialogRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [asSheet])

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const bad = checkImage(f)
    if (bad) {
      setError(ERROR_MESSAGES[bad])
      return
    }
    setError(null)
    setFile(f)
    // HEIC はブラウザで表示できないことがあるので、プレビューは表示できたときだけ
    setPreview(URL.createObjectURL(f))
  }

  /** 失敗の理由に合わせて、画面の状態も直す */
  function applyFailure(code: string, message: string) {
    setError(message)
    if (code === 'ALREADY_POSTED' && task) {
      setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, done: true } : t)))
      setPicked(tasks.find((t) => !t.done && t.id !== task.id)?.id ?? null)
    } else if (code === 'TASK_GONE' && task) {
      setTasks((list) => list.filter((t) => t.id !== task.id))
      setPicked(tasks.find((t) => !t.done && t.id !== task.id)?.id ?? null)
    } else if (code === 'OUT_OF_PERIOD') {
      setOutOfPeriod(true)
    }
  }

  async function submit() {
    if (!task || sending.current) return
    const text = body.trim()
    if (text.length < 1 || text.length > 200) {
      setError(ERROR_MESSAGES.BODY_LENGTH)
      return
    }
    // ref で二重送信を防ぐ（state は次の描画まで変わらないので、連打に間に合わない）
    sending.current = true
    setBusy(true)
    setError(null)
    const supabase = createClient()
    let imagePath: string | null = null
    try {
      if (file) {
        const blob = await shrinkImage(file, { maxSide: 1280 })
        imagePath = `${meId}/${crypto.randomUUID()}.jpg`
        const { error: upErr } = await supabase.storage.from('post-images').upload(imagePath, blob, { contentType: 'image/jpeg' })
        if (upErr) {
          imagePath = null
          throw upErr
        }
      }
      const res = await createPost({ taskId: task.id, body: text, imagePath })
      if (!res.ok) {
        if (imagePath) await supabase.storage.from('post-images').remove([imagePath]).catch(() => {})
        applyFailure(res.code, res.message)
        sending.current = false
        setBusy(false)
        return
      }
      router.replace(`/post/${res.data!.postId}/stacked`)
    } catch (e) {
      if (imagePath) await supabase.storage.from('post-images').remove([imagePath]).catch(() => {})
      // 写真が読めなかったときは、写真の問題だと伝える
      setError(e instanceof ImageReadError ? ERROR_MESSAGES.IMAGE_TYPE : messageOf('NETWORK'))
      sending.current = false
      setBusy(false)
    }
  }

  const buttonLabel = busy
    ? 'つみあげ中…'
    : outOfPeriod
      ? '開催期間の外です'
      : task
        ? `おもちを +${task.points}こ つみあげる`
        : allDone
          ? '今日のタスクはぜんぶ投稿ずみです'
          : 'タスクをえらんでください'

  const inner = (
    <>
      <header className="grid grid-cols-[1fr_auto_1fr] items-center px-3 pt-1 pb-2">
        {asSheet ? (
          <button type="button" onClick={close} disabled={busy} className="cursor-pointer justify-self-start border-0 bg-transparent px-2 py-3 text-[15px] font-bold text-azuki disabled:opacity-40">
            キャンセル
          </button>
        ) : (
          <button type="button" onClick={close} disabled={busy} className="cursor-pointer justify-self-start border-0 bg-transparent px-2 py-3 text-[15px] font-bold text-azuki disabled:opacity-40">
            キャンセル
          </button>
        )}
        <h1 id="sheet-title" className="m-0 font-maru text-lg font-bold">投稿する</h1>
        <span />
      </header>

      <div className="flex grow flex-col gap-5 overflow-y-auto px-5 pt-1 pb-5">
        <section className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-sm font-bold">クリアしたタスク</h2>
            <span className="text-xs text-muted">{team.name}のタスク</span>
          </div>
          {tasks.length === 0 && (
            <p className="m-0 rounded-2xl bg-sand px-4 py-3 text-[13px] leading-[1.7] text-ink-2">
              まだタスクがありません。<Link href="/tasks/new" className="font-bold text-azuki">タスクを追加</Link>してから投稿しよう。
            </p>
          )}
          {tasks.map((t) => {
            const sel = t.id === picked && !t.done
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => !t.done && setPicked(t.id)}
                disabled={t.done || busy}
                aria-pressed={sel}
                className="flex min-h-[58px] cursor-pointer items-center gap-3 rounded-[18px] px-3.5 py-2.5 text-left text-ink disabled:cursor-default"
                style={{
                  border: sel ? '2px solid #5B2C2C' : '1.5px solid #EADFCB',
                  background: t.done ? '#F4EEE3' : sel ? '#FFF8EC' : '#fff',
                  opacity: t.done ? 0.6 : 1,
                }}
              >
                <span
                  className="box-border flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2"
                  style={{ borderColor: sel ? '#5B2C2C' : '#D9CCB6' }}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: sel ? '#5B2C2C' : 'transparent' }} />
                </span>
                <span className="flex grow flex-col gap-1">
                  <span className="font-maru text-[15px] font-bold">{t.title}</span>
                  <span className="text-xs text-muted">{t.done ? '今日はもう投稿ずみです' : `難易度 ${t.difficulty} / 5`}</span>
                </span>
                <span className="shrink-0 rounded-full bg-kinako px-2.5 py-1 text-[13px] font-bold">+{t.points}こ</span>
              </button>
            )
          })}
        </section>

        <section className="flex flex-col gap-2">
          <label htmlFor="body" className="text-sm font-bold">ひとこと</label>
          <textarea
            id="body"
            rows={3}
            maxLength={200}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={busy}
            placeholder="どうだった？ がんばったことを書いてみよう"
            className="box-border resize-none rounded-2xl border-[1.5px] border-line-2 bg-white px-3.5 py-3 text-[15px] leading-[1.7] text-ink"
          />
          <span className="text-right text-xs text-muted">{body.length} / 200</span>
        </section>

        <section className="flex flex-col gap-2">
          <span className="text-sm font-bold">写真（任意・1枚まで）</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif" className="hidden" onChange={onPick} />
          {file ? (
            <>
              <div className="relative flex h-[170px] items-center justify-center overflow-hidden rounded-[18px] bg-[#FBE7E2] text-[#C8402E]">
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="選んだ写真のプレビュー" className="absolute inset-0 h-full w-full object-cover" onError={() => setPreview(null)} />
                )}
                {!preview && <IconPhoto size={40} />}
                <button
                  type="button"
                  onClick={() => { setFile(null); setPreview(null) }}
                  disabled={busy}
                  aria-label="写真をはずす"
                  className="absolute top-2 right-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-[rgba(42,36,32,0.7)] text-white"
                >
                  <IconClose />
                </button>
              </div>
              <span className="text-xs text-muted">JPEG・PNG・HEIC（10MBまで）。送るときに小さくして、位置情報は消します</span>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="flex h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] border-2 border-dashed border-line-2 bg-paper text-sm text-muted"
            >
              <IconPhoto />
              写真をえらぶ
            </button>
          )}
        </section>
      </div>

      {/* エラーはボタンのすぐ上に出す（スクロールの下に出すと、押しても何も起きないように見える） */}
      <div
        className={`flex flex-col gap-2.5 border-t-[1.5px] border-line bg-white px-5 pt-3 ${asSheet ? '' : 'sticky bottom-0'}`}
        style={{ paddingBottom: 'max(26px, env(safe-area-inset-bottom))' }}
      >
        {outOfPeriod && !error && <ErrorText>{ERROR_MESSAGES.OUT_OF_PERIOD}</ErrorText>}
        <ErrorText>{error}</ErrorText>
        <button type="button" onClick={submit} disabled={!task || busy || outOfPeriod} className="btn-primary h-14 w-full text-[17px]">
          {buttonLabel}
        </button>
      </div>
    </>
  )

  if (!asSheet) {
    return <main className="flex min-h-dvh flex-col">{inner}</main>
  }

  return (
    <div className="fixed inset-0 z-40 mx-auto max-w-[480px]">
      <div className="dim absolute inset-0 bg-[rgba(42,36,32,0.45)]" onClick={close} aria-hidden="true" />
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="sheet absolute inset-x-0 top-[52px] bottom-0 flex flex-col overflow-hidden rounded-t-[26px] bg-cream outline-none"
      >
        <div className="flex justify-center pt-2" aria-hidden="true">
          <span className="h-[5px] w-[38px] rounded-full bg-line-2" />
        </div>
        {inner}
      </section>
    </div>
  )
}
