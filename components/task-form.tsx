'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { createTask, deleteTask, updateTask } from '@/actions/tasks'
import { ERROR_MESSAGES } from '@/lib/errors'
import type { Team } from '@/lib/types'
import { ConfirmDialog } from './confirm-dialog'
import { ErrorText } from './error-text'
import { IconBack, IconLock } from './icons'

type Initial = { id: number; title: string; description: string; difficulty: number; postCount: number }

export function TaskForm({ team, points, initial }: { team: Team; points: number[]; initial?: Initial }) {
  const editing = !!initial
  const locked = (initial?.postCount ?? 0) > 0
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? 3)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [pending, start] = useTransition()

  function save() {
    setError(null)
    start(async () => {
      const input = { title, description, difficulty }
      try {
        const res = editing ? await updateTask(initial.id, input) : await createTask(input)
        if (res && !res.ok) setError(res.message)
      } catch (e) {
        // redirect は例外として届くので、そのまま投げ直す
        if (e && typeof e === 'object' && 'digest' in e) throw e
        setError(ERROR_MESSAGES.NETWORK)
      }
    })
  }

  function remove() {
    start(async () => {
      try {
        const res = await deleteTask(initial!.id)
        if (res && !res.ok) {
          setConfirming(false)
          setError(res.message)
        }
      } catch (e) {
        if (e && typeof e === 'object' && 'digest' in e) throw e
        setConfirming(false)
        setError(ERROR_MESSAGES.NETWORK)
      }
    })
  }

  const pts = points[difficulty - 1]

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 px-3 pt-3.5 pb-2">
        <Link href="/tasks" aria-label="タスク一覧に戻る" className="flex h-11 w-11 items-center justify-center text-ink">
          <IconBack />
        </Link>
        <h1 className="m-0 font-maru text-xl font-bold">{editing ? 'タスクを編集' : 'タスクを追加'}</h1>
        <span className="mr-2 ml-auto rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: team.color }}>{team.name}</span>
      </header>

      <form
        onSubmit={(e) => { e.preventDefault(); save() }}
        className="flex grow flex-col gap-[22px] px-5 pt-2 pb-5"
        id="task-form"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="title" className="text-sm font-bold">タイトル</label>
          <input id="title" type="text" value={title} maxLength={40} required onChange={(e) => setTitle(e.target.value)} placeholder="例：朝6時に起きる" className="field" />
          <span className="text-right text-xs text-muted">{title.length} / 40</span>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="desc" className="text-sm font-bold">説明（任意）</label>
          <textarea
            id="desc"
            rows={3}
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="クリアの条件などを書いておくと迷いません"
            className="box-border resize-none rounded-2xl border-[1.5px] border-line-2 bg-white px-3.5 py-3 text-[15px] leading-[1.7] text-ink"
          />
        </div>

        <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="mb-2.5 p-0 text-sm font-bold">難易度</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => {
              const sel = n === difficulty
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDifficulty(n)}
                  aria-pressed={sel}
                  disabled={locked}
                  className="flex h-[76px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-ink disabled:cursor-not-allowed"
                  style={{
                    border: sel ? '2px solid #5B2C2C' : '1.5px solid #EADFCB',
                    background: sel ? '#FFF8EC' : '#fff',
                    opacity: locked && !sel ? 0.45 : 1,
                  }}
                >
                  <span className="font-maru text-[22px] leading-none font-black">{n}</span>
                  <span className="text-[11px] font-bold">{points[n - 1]}こ</span>
                </button>
              )
            })}
          </div>
          <div className="card flex items-center gap-3 rounded-2xl px-3.5 py-3">
            <div className="flex flex-col-reverse items-center" aria-hidden="true">
              <div className="-mt-[3px] h-2 w-[52px] rounded-[3px]" style={{ background: team.color }} />
              {Array.from({ length: Math.min(pts, 6) }, (_, i) => (
                <div key={i} className="mochi -mb-1.5 h-[18px]" style={{ width: 40 - i * 4, zIndex: 10 - i, boxShadow: 'inset 0 -3px 0 #F3ECDF' }} />
              ))}
            </div>
            <p className="m-0 text-[13px] leading-[1.7]">クリアすると<strong>おもちが {pts}こ</strong>積み上がります</p>
          </div>
          {locked && (
            <div className="flex items-start gap-2 rounded-[14px] bg-sand px-3 py-2.5 text-muted">
              <span className="mt-[3px] shrink-0"><IconLock /></span>
              <p className="m-0 text-xs leading-[1.7] text-ink-2">
                このタスクはもう投稿されている（{initial!.postCount}件）ので、難易度は変えられません。タイトルと説明は変えられます。
              </p>
            </div>
          )}
          <p className="m-0 text-xs leading-[1.7] text-muted">難易度はチームのみんなで相談して決めましょう。</p>
        </fieldset>

        <ErrorText>{error}</ErrorText>

        {editing && (
          <button type="button" onClick={() => setConfirming(true)} className="h-11 cursor-pointer self-center border-0 bg-transparent px-4 text-sm font-bold text-danger">
            このタスクを削除
          </button>
        )}
      </form>

      <div className="sticky bottom-0 flex gap-2.5 border-t-[1.5px] border-line bg-white px-5 pt-3" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
        <Link href="/tasks" className="btn-outline h-[54px] px-5 text-[15px] no-underline">やめる</Link>
        <button type="submit" form="task-form" disabled={pending} className="btn-primary h-[54px] grow text-[17px]">
          {pending ? '保存中…' : editing ? '保存する' : '追加する'}
        </button>
      </div>

      {confirming && initial && (
        <ConfirmDialog title="このタスクを削除しますか？" busy={pending} onCancel={() => setConfirming(false)} onConfirm={remove}>
          <p className="m-0 text-sm leading-[1.7]">
            「{initial.title}」は一覧と投稿フォームから消えます。これまでの投稿とおもちはそのまま残ります。
          </p>
        </ConfirmDialog>
      )}
    </main>
  )
}
