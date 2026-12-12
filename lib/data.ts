import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PAGE_SIZE } from '@/lib/constants'
import type { FeedPost, Team } from '@/lib/types'

export const getTeams = cache(async (): Promise<Team[]> => {
  const supabase = await createClient()
  const { data } = await supabase.from('teams').select('id, name, color, sort_order').order('sort_order')
  return (data ?? []) as Team[]
})

export type Me = { id: string; nickname: string; teamId: number; avatarPath: string | null; avatarUrl: string | null; team: Team }

/** ログイン中の参加者。いなければ /login へ。 */
export const getMe = cache(async (): Promise<Me> => {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub
  if (!uid) redirect('/login')
  const { data } = await supabase
    .from('profiles')
    .select('id, nickname, team_id, avatar_path')
    .eq('id', uid)
    .is('deleted_at', null)
    .maybeSingle()
  if (!data) redirect('/auth/signout')
  const teams = await getTeams()
  const [avatarUrl] = await signUrls('avatars', [data.avatar_path])
  return {
    id: data.id,
    nickname: data.nickname,
    teamId: data.team_id,
    avatarPath: data.avatar_path,
    avatarUrl,
    team: teams.find((t) => t.id === data.team_id)!,
  }
})

/** 非公開バケットの画像に、6時間だけ使える URL（ホームを開きっぱなしでも切れにくいように） を付ける */
export async function signUrls(bucket: 'avatars' | 'post-images', paths: (string | null)[]): Promise<(string | null)[]> {
  const want = [...new Set(paths.filter((p): p is string => !!p))]
  if (want.length === 0) return paths.map(() => null)
  const supabase = await createClient()
  const { data } = await supabase.storage.from(bucket).createSignedUrls(want, 60 * 60 * 6)
  const map = new Map((data ?? []).map((d) => [d.path, d.signedUrl]))
  return paths.map((p) => (p ? (map.get(p) ?? null) : null))
}

type Row = {
  id: number
  body: string
  image_path: string | null
  mochi_points: number
  created_at: string
  user_id: string
  team_id: number
  profiles: { nickname: string; avatar_path: string | null } | null
  tasks: { title: string } | null
  reactions: { user_id: string }[]
}

/** フィード。before より古い投稿を20件。userId を渡すとその人だけ。 */
export async function getFeed(opts: { before?: number | null; userId?: string | null; meId: string }) {
  const supabase = await createClient()
  let q = supabase
    .from('posts')
    .select('id, body, image_path, mochi_points, created_at, user_id, team_id, profiles!posts_user_id_fkey(nickname, avatar_path), tasks(title), reactions(user_id)')
    .is('deleted_at', null)
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1)
  if (opts.before) q = q.lt('id', opts.before)
  if (opts.userId) q = q.eq('user_id', opts.userId)
  const { data, error } = await q
  if (error) throw error
  const rows = (data ?? []) as unknown as Row[]
  const hasMore = rows.length > PAGE_SIZE
  const page = rows.slice(0, PAGE_SIZE)
  const [images, avatars] = await Promise.all([
    signUrls('post-images', page.map((r) => r.image_path)),
    signUrls('avatars', page.map((r) => r.profiles?.avatar_path ?? null)),
  ])
  const posts: FeedPost[] = page.map((r, i) => ({
    id: r.id,
    body: r.body,
    imageUrl: images[i],
    points: r.mochi_points,
    createdAt: r.created_at,
    userId: r.user_id,
    nickname: r.profiles?.nickname ?? '（退会した人）',
    avatarUrl: avatars[i],
    teamId: r.team_id,
    taskTitle: r.tasks?.title ?? '',
    likes: r.reactions.length,
    likedByMe: r.reactions.some((x) => x.user_id === opts.meId),
  }))
  return { posts, nextCursor: hasMore ? page[page.length - 1].id : null }
}

export type RankingRow = { userId: string; nickname: string; teamId: number; avatarPath: string | null; total: number; rank: number }

export async function getUserRanking(period: 'all' | 'week' | 'day'): Promise<RankingRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('user_ranking', { p_period: period })
  if (error) throw error
  return (data ?? []).map((r: { user_id: string; nickname: string; team_id: number; avatar_path: string | null; total: number; rank: number }) => ({
    userId: r.user_id,
    nickname: r.nickname,
    teamId: r.team_id,
    avatarPath: r.avatar_path,
    total: Number(r.total),
    rank: Number(r.rank),
  }))
}

export type TeamRankingRow = { teamId: number; name: string; color: string; total: number; rank: number }

export async function getTeamRanking(period: 'all' | 'week' | 'day'): Promise<TeamRankingRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('team_ranking', { p_period: period })
  if (error) throw error
  return (data ?? []).map((r: { team_id: number; name: string; color: string; total: number; rank: number }) => ({
    teamId: r.team_id,
    name: r.name,
    color: r.color,
    total: Number(r.total),
    rank: Number(r.rank),
  }))
}
