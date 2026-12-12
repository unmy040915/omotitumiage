import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getMe, getTeamRanking, getTeams, getUserRanking, signUrls } from '@/lib/data'
import { shade, tint } from '@/lib/team-color'
import type { Period } from '@/lib/types'
import { Avatar } from '@/components/avatar'
import { LiveCount, RankingLive } from './live'

export const metadata = { title: 'ランキング｜おもちつみあげ' }

const PERIODS: [Period, string][] = [['all', '全期間'], ['week', '今週'], ['day', '今日']]

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ tab?: string; period?: string }> }) {
  const sp = await searchParams
  const tab = sp.tab === 'person' ? 'person' : 'team'
  const period: Period = sp.period === 'week' || sp.period === 'day' ? sp.period : 'all'
  const href = (t: string, p: string) => `/ranking?tab=${t}&period=${p}`

  const me = await getMe()

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex flex-col gap-3 px-5 pt-[18px] pb-2.5">
        <h1 className="m-0 font-maru text-[22px] font-bold">ランキング</h1>
        <nav aria-label="ランキングの種類" className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1">
          {[['team', 'チーム'], ['person', '個人']].map(([id, label]) => (
            <Link
              key={id}
              href={href(id, period)}
              replace
              aria-current={tab === id ? 'page' : undefined}
              className={`flex h-10 items-center justify-center rounded-full text-sm font-bold no-underline ${tab === id ? 'bg-white text-azuki' : 'text-muted'}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div role="group" aria-label="期間" className="flex gap-1.5">
          {PERIODS.map(([id, label]) => (
            <Link
              key={id}
              href={href(tab, id)}
              replace
              aria-current={period === id ? 'true' : undefined}
              className="flex h-[34px] items-center rounded-full border-[1.5px] px-3.5 text-[13px] font-bold no-underline"
              style={{
                borderColor: period === id ? '#5B2C2C' : '#EADFCB',
                background: period === id ? '#5B2C2C' : '#fff',
                color: period === id ? '#fff' : '#6B5F55',
              }}
            >
              {label}
            </Link>
          ))}
        </div>
      </header>
      {tab === 'team' ? <TeamTab period={period} /> : <PersonTab period={period} meId={me.id} />}
      <RankingLive />
    </main>
  )
}

async function TeamTab({ period }: { period: Period }) {
  const supabase = await createClient()
  const [ranking, { data: profiles }] = await Promise.all([
    getTeamRanking(period),
    supabase.from('profiles').select('team_id').is('deleted_at', null),
  ])
  const members = (id: number) => (profiles ?? []).filter((p) => p.team_id === id).length
  const max = Math.max(...ranking.map((t) => t.total), 0)
  // 0こ（またはマイナス補正）のチームには、おもちを描かない。1こでもあれば最低1段は描く
  const height = (total: number) => (total <= 0 || max <= 0 ? 0 : Math.max(1, Math.round((total / max) * 9)))
  // 表彰台の並び：2位・1位・3位
  const podium = ranking.length === 3 ? [ranking[1], ranking[0], ranking[2]] : ranking

  return (
    <div className="flex grow flex-col gap-3.5 px-5 pt-1 pb-[100px]">
      <section className="card rounded-3xl px-2.5 py-[18px]" aria-label="チームのおもちタワー">
        <div className="grid items-end gap-1" style={{ gridTemplateColumns: `repeat(${podium.length}, minmax(0, 1fr))` }}>
          {podium.map((t) => {
            const n = height(t.total)
            const first = t.rank === 1
            return (
              <div key={t.teamId} className="flex flex-col items-center gap-2">
                <span
                  className="rounded-full px-3 py-1 text-[13px] font-bold"
                  style={{ background: first ? '#E8892B' : tint(t.color), color: first ? '#2A2420' : shade(t.color) }}
                >
                  {t.rank}位
                </span>
                <div className="flex h-[300px] flex-col items-center justify-end" role="img" aria-label={`${t.name} ${t.total}こ、${t.rank}位`}>
                  {first && <div className="relative z-30 -mb-1 h-5 w-[22px] rounded-full bg-mikan" />}
                  {Array.from({ length: n }, (_, i) => (
                    <div key={i} className="mochi -mt-[9px] h-7" style={{ width: 62 + i * 3, zIndex: 25 - i }} />
                  ))}
                  <div className="-mt-[5px] h-3 w-24 rounded" style={{ background: t.color }} />
                </div>
                <span className="font-maru text-[30px] leading-none font-black">
                  <LiveCount value={t.total} />
                  <span className="ml-0.5 text-[13px]">こ</span>
                </span>
                <span className="text-[13px] font-bold" style={{ color: t.color }}>{t.name}</span>
              </div>
            )
          })}
        </div>
      </section>
      {ranking.map((t) => (
        <div key={t.teamId} className="card flex items-center gap-3 rounded-2xl px-3.5 py-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full font-maru text-base font-black"
            style={{ background: t.rank === 1 ? '#E8892B' : '#F1E8D8' }}
          >
            {t.rank}
          </span>
          <div className="flex grow flex-col">
            <span className="text-sm font-bold" style={{ color: t.color }}>{t.name}</span>
            <span className="text-xs text-muted">{members(t.teamId)}人</span>
          </div>
        </div>
      ))}
      <p className="m-0 text-center text-xs text-muted">タワーの高さはおもちの数に合わせて伸びます</p>
    </div>
  )
}

async function PersonTab({ period, meId }: { period: Period; meId: string }) {
  const [rows, teams] = await Promise.all([getUserRanking(period), getTeams()])
  // 0こ の人は同率でたくさん並んでしまうので、一覧には出さない（自分だけは下のバーに出す）
  const top = rows.filter((r) => r.total > 0 && r.rank <= 10)
  const me = rows.find((r) => r.userId === meId)
  const meInTop = !!me && top.some((r) => r.userId === me.userId)
  // 画像の URL は、画面に出す人の分だけ作る
  const shown = me && !meInTop ? [...top, me] : top
  const avatars = await signUrls('avatars', shown.map((r) => r.avatarPath))
  const urlOf = new Map(shown.map((r, i) => [r.userId, avatars[i]]))
  const team = (id: number) => teams.find((t) => t.id === id)
  // 10位以内に入るのに必要な数。10位までの枠が埋まっていなければ、1こつめば入れる
  const last = top.at(-1)
  const need = me && last && top.length >= 10 ? Math.max(1, last.total - me.total) : 1

  return (
    <>
      <div className="flex grow flex-col gap-1.5 px-5 pt-1 pb-[170px]">
        <p className="m-0 mb-1.5 text-xs text-muted">上位10位までと、あなたの順位を表示しています</p>
        {top.length === 0 && (
          <p className="m-0 rounded-2xl bg-sand px-4 py-6 text-center text-[13px] leading-[1.7] text-ink-2">
            {period === 'day' ? '今日は' : period === 'week' ? '今週は' : ''}まだだれもおもちをつみあげていません。
            <br />
            いちばん乗りをめざそう！
          </p>
        )}
        {top.map((p) => {
          const t = team(p.teamId)
          const isMe = p.userId === meId
          return (
            <div
              key={p.userId}
              className="flex items-center gap-3 rounded-2xl border-[1.5px] px-3 py-2"
              style={{ background: isMe ? '#FFF8EC' : '#fff', borderColor: isMe ? '#5B2C2C' : '#EADFCB' }}
            >
              <span className="w-7 text-center font-maru text-lg font-black" style={{ color: p.rank === 1 ? '#B5641A' : '#2A2420' }}>{p.rank}</span>
              <Avatar name={p.nickname} color={t?.color ?? '#6B5F55'} url={urlOf.get(p.userId)} size={32} />
              <div className="flex grow flex-col">
                <span className="text-sm font-bold">{p.nickname}{isMe && '（あなた）'}</span>
                <span className="text-xs text-muted">{t?.name}</span>
              </div>
              <span className="font-maru text-lg font-black">
                <LiveCount value={p.total} />
                <span className="ml-0.5 text-xs">こ</span>
              </span>
            </div>
          )
        })}
      </div>
      {me && !meInTop && (
        <div className="fixed bottom-[92px] left-1/2 z-20 flex w-[calc(100%-24px)] max-w-[456px] -translate-x-1/2 items-center gap-3 rounded-[18px] border-2 border-azuki bg-[#FFF8EC] px-3.5 py-2.5">
          {/* 0こ のときは順位をつけない（全員同率になってしまうため） */}
          <span className="w-7 text-center font-maru text-lg font-black">{me.total > 0 ? me.rank : '−'}</span>
          <Avatar name={me.nickname} color={team(me.teamId)?.color ?? '#6B5F55'} url={urlOf.get(me.userId)} size={32} />
          <div className="flex grow flex-col">
            <span className="text-sm font-bold">{me.nickname}（あなた）</span>
            <span className="text-xs text-muted">
              {team(me.teamId)?.name}
              {`・10位まであと${need}こ`}
            </span>
          </div>
          <span className="font-maru text-lg font-black">
            <LiveCount value={me.total} />
            <span className="ml-0.5 text-xs">こ</span>
          </span>
        </div>
      )}
    </>
  )
}
