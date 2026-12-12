'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  adminDeletePost,
  registerUser,
  removeUser,
  resetMochi,
  savePeriod,
  saveTeams,
  unlockUser,
  updateUser,
} from '@/actions/admin'
import { adminLogout } from '@/actions/admin-auth'
import { ERROR_MESSAGES, type ActionResult } from '@/lib/errors'
import { TEAM_PALETTE } from '@/lib/team-color'
import { relativeTime } from '@/lib/time'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorText } from '@/components/error-text'
import { IconPencil } from '@/components/icons'

type Tab = 'users' | 'teams' | 'posts' | 'period'
type TeamRow = { id: number; name: string; color: string; sort_order: number; total: number; adjusted: number }
type UserRow = { id: string; nickname: string; teamId: number; locked: boolean }
type PostRow = { id: number; points: number; createdAt: string; user: string; task: string }

const TABS: [Tab, string][] = [['users', '参加者'], ['teams', 'チーム'], ['posts', '投稿'], ['period', '期間']]

export function AdminConsole(props: {
  initialTab: Tab
  teams: TeamRow[]
  users: UserRow[]
  posts: PostRow[]
  period: { start: string; end: string }
}) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>(props.initialTab)
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function run(fn: () => Promise<ActionResult>, ok?: string, after?: () => void) {
    setError(null)
    setNotice(null)
    start(async () => {
      const res = await fn().catch(() => ({ ok: false as const, code: 'NETWORK' as const, message: ERROR_MESSAGES.NETWORK }))
      if (!res.ok) setError(res.message)
      else {
        if (ok) setNotice(ok)
        after?.()
        router.refresh()
      }
    })
  }

  function pick(t: Tab) {
    setTab(t)
    setError(null)
    setNotice(null)
    window.history.replaceState(null, '', `/admin?tab=${t}`)
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#F4EFE6]">
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-ink px-3 pt-3.5 pb-2.5 text-white">
        <div className="flex items-center gap-2">
          <h1 className="m-0 ml-3 font-maru text-xl font-bold">管理画面</h1>
          <form action={adminLogout} className="mr-1 ml-auto">
            <button type="submit" className="flex h-11 cursor-pointer items-center border-0 bg-transparent px-3 text-[13px] font-bold text-[#E9DCC8]">
              ログアウト
            </button>
          </form>
        </div>
        <div role="tablist" aria-label="管理メニュー" className="mx-2 grid grid-cols-4 gap-1 rounded-full bg-[#463C35] p-1">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => pick(id)}
              className="h-10 cursor-pointer rounded-full border-0 text-sm font-bold"
              style={{ background: tab === id ? '#FBF6EC' : 'transparent', color: tab === id ? '#2A2420' : '#E9DCC8' }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-col gap-2.5 px-5 pt-4">
        <ErrorText>{error}</ErrorText>
        {notice && <p role="status" className="m-0 rounded-xl bg-[#E2F2E8] px-3.5 py-2.5 text-[13px] font-bold text-[#1A5C38]">{notice}</p>}
      </div>

      {tab === 'users' && <UsersTab {...props} run={run} pending={pending} />}
      {tab === 'teams' && <TeamsTab teams={props.teams} run={run} pending={pending} />}
      {tab === 'posts' && <PostsTab posts={props.posts} run={run} pending={pending} />}
      {tab === 'period' && <PeriodTab period={props.period} run={run} pending={pending} />}
    </main>
  )
}

type RunProps = { run: (fn: () => Promise<ActionResult>, ok?: string, after?: () => void) => void; pending: boolean }

function UsersTab({ users, teams, run, pending }: { users: UserRow[]; teams: TeamRow[] } & RunProps) {
  const [sheet, setSheet] = useState<UserRow | 'new' | null>(null)
  const [removing, setRemoving] = useState<UserRow | null>(null)
  const team = (id: number) => teams.find((t) => t.id === id)

  return (
    <div className="flex grow flex-col gap-2.5 px-5 pt-3 pb-6">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-muted">参加者 {users.length}人</span>
        <button type="button" onClick={() => setSheet('new')} className="h-11 cursor-pointer rounded-full border-0 bg-azuki px-4 text-sm font-bold text-white">
          + 参加者を登録
        </button>
      </div>
      {users.map((u) => (
        <div key={u.id} className="card flex items-center gap-3 rounded-2xl px-3 py-2.5">
          <div className="flex grow flex-col gap-0.5">
            <span className="text-[15px] font-bold">{u.nickname}</span>
            <span className="text-xs font-bold" style={{ color: team(u.teamId)?.color }}>{team(u.teamId)?.name}</span>
          </div>
          {u.locked && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => unlockUser(u.nickname), `${u.nickname}さんのロックを解除しました`)}
              className="h-10 cursor-pointer rounded-full border-[1.5px] border-[#C8402E] bg-[#FBE7E2] px-3 text-xs font-bold text-danger"
            >
              ロック中・解除
            </button>
          )}
          <button
            type="button"
            onClick={() => setSheet(u)}
            aria-label={`${u.nickname}を編集`}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-line bg-white text-muted"
          >
            <IconPencil />
          </button>
        </div>
      ))}
      {sheet && (
        <UserSheet
          key={sheet === 'new' ? 'new' : sheet.id}
          user={sheet === 'new' ? null : sheet}
          teams={teams}
          pending={pending}
          onClose={() => setSheet(null)}
          onRemove={(u) => { setSheet(null); setRemoving(u) }}
          onSave={(v) =>
            run(
              () => (sheet === 'new' ? registerUser(v) : updateUser({ ...v, id: sheet.id })),
              sheet === 'new' ? `${v.nickname}さんを登録しました` : `${v.nickname}さんを更新しました`,
              () => setSheet(null),
            )
          }
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`${removing.nickname}さんを外しますか？`}
          confirmLabel="外す"
          busy={pending}
          onCancel={() => setRemoving(null)}
          onConfirm={() => run(() => removeUser(removing.id), `${removing.nickname}さんを外しました`, () => setRemoving(null))}
        >
          <p className="m-0 text-sm leading-[1.7]">ログインできなくなります。これまでの投稿とおもちは残ります。</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function UserSheet({
  user,
  teams,
  pending,
  onClose,
  onSave,
  onRemove,
}: {
  user: UserRow | null
  teams: TeamRow[]
  pending: boolean
  onClose: () => void
  onSave: (v: { nickname: string; birthday: string; teamId: number }) => void
  onRemove: (u: UserRow) => void
}) {
  const [nickname, setNickname] = useState(user?.nickname ?? '')
  const [birthday, setBirthday] = useState('')
  const [teamId, setTeamId] = useState(user?.teamId ?? teams[0]?.id ?? 1)

  return (
    <>
      <div className="dim fixed inset-0 z-50 bg-[rgba(42,36,32,0.45)]" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-title"
        className="sheet fixed bottom-0 left-1/2 z-[51] flex w-full max-w-[480px] -translate-x-1/2 flex-col gap-3.5 rounded-t-[26px] bg-cream px-5 pt-2 pb-7"
      >
        <div className="flex justify-center" aria-hidden="true"><span className="h-[5px] w-[38px] rounded-full bg-line-2" /></div>
        <h2 id="user-title" className="m-0 font-maru text-lg font-bold">{user ? '参加者を編集' : '参加者を登録'}</h2>
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          ニックネーム（ほかの人と重ならない名前）
          <input type="text" value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} placeholder="例：もちこ" className="field h-12" />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          {user ? '誕生日（8桁・変えるときだけ入力）' : '誕生日（8桁）'}
          <input
            type="text"
            inputMode="numeric"
            value={birthday}
            maxLength={8}
            onChange={(e) => setBirthday(e.target.value.replace(/\D/g, ''))}
            placeholder="20010915"
            className="field h-12 tracking-[0.1em]"
          />
        </label>
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[13px] font-bold">チーム</legend>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))` }}>
            {teams.map((t) => {
              const sel = t.id === teamId
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTeamId(t.id)}
                  aria-pressed={sel}
                  className="h-11 cursor-pointer rounded-full border-2 text-sm font-bold"
                  style={{ borderColor: t.color, background: sel ? t.color : '#fff', color: sel ? '#fff' : t.color }}
                >
                  {t.name.replace(/チーム$/, '')}
                </button>
              )
            })}
          </div>
        </fieldset>
        {user && (
          <button type="button" onClick={() => onRemove(user)} className="h-10 cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] font-bold text-danger">
            この参加者を外す
          </button>
        )}
        <div className="mt-1 flex gap-2.5">
          <button type="button" onClick={onClose} className="btn-outline h-[52px] px-5 text-[15px]">やめる</button>
          <button
            type="button"
            disabled={pending || !nickname.trim() || (!user && birthday.length !== 8)}
            onClick={() => onSave({ nickname, birthday, teamId })}
            className="btn-primary h-[52px] grow text-base"
          >
            {pending ? '保存中…' : user ? '保存する' : '登録する'}
          </button>
        </div>
      </section>
    </>
  )
}

function TeamsTab({ teams, run, pending }: { teams: TeamRow[] } & RunProps) {
  const [draft, setDraft] = useState(() => teams.map((t) => ({ id: t.id, name: t.name, color: t.color, delta: 0 })))
  const set = (id: number, patch: Partial<(typeof draft)[number]>) => setDraft((d) => d.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  return (
    <div className="flex grow flex-col gap-3 px-5 pt-3 pb-6">
      <p className="m-0 text-[13px] leading-[1.7] text-muted">チーム名と色は開催中でも変更できます。</p>
      {draft.map((t) => {
        const base = teams.find((x) => x.id === t.id)!
        return (
          <div key={t.id} className="card flex flex-col gap-2.5 rounded-[18px] p-3.5">
            <label className="text-xs font-bold text-muted">
              チーム名
              <input
                type="text"
                value={t.name}
                maxLength={20}
                onChange={(e) => set(t.id, { name: e.target.value })}
                className="field mt-1.5 block h-[46px] font-bold"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`${t.name}の色`}>
              <span className="mr-1 text-xs font-bold text-muted">色</span>
              {TEAM_PALETTE.map((p) => {
                const sel = p.color === t.color
                return (
                  <button
                    key={p.color}
                    type="button"
                    aria-label={`${p.label}色`}
                    aria-pressed={sel}
                    onClick={() => set(t.id, { color: p.color })}
                    className="h-9 w-9 cursor-pointer rounded-full border-[3px]"
                    style={{ background: p.color, borderColor: sel ? '#fff' : p.color, boxShadow: `0 0 0 1.5px ${sel ? '#2A2420' : 'transparent'}` }}
                  />
                )
              })}
            </div>
            <div className="flex items-center gap-2 border-t-[1.5px] border-sand pt-2.5">
              <span className="grow text-xs font-bold text-muted">
                おもちの補正
                <br />
                <span className="font-normal">
                  いま {base.total}こ{base.adjusted !== 0 && `（うち補正 ${base.adjusted > 0 ? '+' : ''}${base.adjusted}こ）`}
                </span>
              </span>
              <button
                type="button"
                aria-label={`${t.name}のおもちを1こ減らす`}
                onClick={() => set(t.id, { delta: t.delta - 1 })}
                className="h-10 w-10 cursor-pointer rounded-full border-[1.5px] border-line-2 bg-white text-lg font-bold text-ink"
              >
                −
              </button>
              <span className="min-w-9 text-center font-maru text-lg font-black" aria-live="polite">{t.delta > 0 ? `+${t.delta}` : t.delta}</span>
              <button
                type="button"
                aria-label={`${t.name}のおもちを1こ増やす`}
                onClick={() => set(t.id, { delta: t.delta + 1 })}
                className="h-10 w-10 cursor-pointer rounded-full border-[1.5px] border-line-2 bg-white text-lg font-bold text-ink"
              >
                ＋
              </button>
            </div>
          </div>
        )
      })}
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => saveTeams(draft), '変更を保存しました', () => setDraft((d) => d.map((t) => ({ ...t, delta: 0 }))))}
        className="btn-primary h-[52px] text-base"
      >
        {pending ? '保存中…' : '変更を保存'}
      </button>
    </div>
  )
}

function PostsTab({ posts, run, pending }: { posts: PostRow[] } & RunProps) {
  const [target, setTarget] = useState<PostRow | null>(null)
  return (
    <div className="flex grow flex-col gap-2.5 px-5 pt-3 pb-6">
      <p className="m-0 text-[13px] leading-[1.7] text-muted">削除すると、その投稿のおもちもチームから差し引かれます。（新しい順に100件）</p>
      {posts.map((p) => (
        <div key={p.id} className="card flex items-center gap-3 rounded-2xl px-3 py-2.5">
          <div className="flex min-w-0 grow flex-col gap-0.5">
            <span className="text-sm font-bold">{p.task}</span>
            <span className="text-xs text-muted">{p.user}・{relativeTime(p.createdAt)}・+{p.points}こ</span>
          </div>
          <button
            type="button"
            onClick={() => setTarget(p)}
            className="h-10 cursor-pointer rounded-full border-[1.5px] border-danger bg-white px-3.5 text-[13px] font-bold text-danger"
          >
            削除
          </button>
        </div>
      ))}
      {target && (
        <ConfirmDialog
          title="この投稿を削除しますか？"
          busy={pending}
          onCancel={() => setTarget(null)}
          onConfirm={() => run(() => adminDeletePost(target.id), '投稿を削除しました', () => setTarget(null))}
        >
          <p className="m-0 text-sm leading-[1.7]">
            {target.user}さんの「{target.task}」を削除すると、チームのおもちが <strong>{target.points}こ</strong> 減ります。
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function PeriodTab({ period, run, pending }: { period: { start: string; end: string } } & RunProps) {
  const [startDate, setStart] = useState(period.start)
  const [endDate, setEnd] = useState(period.end)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="flex grow flex-col gap-3.5 px-5 pt-3 pb-6">
      <section className="card flex flex-col gap-3 rounded-[18px] p-4">
        <h2 className="m-0 text-[15px] font-bold">開催期間</h2>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          はじまり
          <input type="date" value={startDate} onChange={(e) => setStart(e.target.value)} className="field h-12" />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          おわり
          <input type="date" value={endDate} onChange={(e) => setEnd(e.target.value)} className="field h-12" />
        </label>
        <p className="m-0 text-xs leading-[1.7] text-muted">期間の外は投稿できなくなります。日付は日本時間です。</p>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => savePeriod(startDate, endDate), '期間を保存しました')}
          className="h-12 cursor-pointer rounded-full border-0 bg-azuki text-[15px] font-bold text-white disabled:opacity-50"
        >
          期間を保存
        </button>
      </section>
      <section className="flex flex-col gap-2.5 rounded-[18px] border-[1.5px] border-danger-line bg-white p-4">
        <h2 className="m-0 text-[15px] font-bold text-danger">おもちをリセット</h2>
        <p className="m-0 text-[13px] leading-[1.7]">
          全チーム・全員のおもちを0こに戻します。投稿は消えません。元に戻せないので、次の開催の前だけ使ってください。
        </p>
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="h-12 cursor-pointer rounded-full border-[1.5px] border-danger bg-white text-[15px] font-bold text-danger"
        >
          リセットする…
        </button>
      </section>
      {confirm && (
        <ConfirmDialog
          title="おもちをリセットしますか？"
          confirmLabel="リセットする"
          busy={pending}
          onCancel={() => setConfirm(false)}
          onConfirm={() => run(resetMochi, 'おもちをリセットしました', () => setConfirm(false))}
        >
          <p className="m-0 text-sm leading-[1.7]">全チーム・全員のおもちが0こになります。元に戻せません。</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
