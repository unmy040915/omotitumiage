import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe, getTeamRanking } from '@/lib/data'
import { MochiStack } from '@/components/mochi-stack'

export default async function StackedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const postId = Number(id)
  if (!Number.isInteger(postId)) notFound()
  const me = await getMe()
  const supabase = await createClient()
  const { data: post } = await supabase
    .from('posts')
    .select('id, mochi_points, team_id, tasks(title, difficulty)')
    .eq('id', postId)
    .eq('user_id', me.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!post) notFound()

  const ranking = await getTeamRanking('all')
  const team = ranking.find((t) => t.teamId === post.team_id)
  const task = post.tasks as unknown as { title: string; difficulty: number } | null
  const after = Math.max(team?.total ?? 0, post.mochi_points)

  return (
    <MochiStack
      teamName={team?.name ?? me.team.name}
      color={team?.color ?? me.team.color}
      taskTitle={task?.title ?? ''}
      difficulty={task?.difficulty ?? 1}
      points={post.mochi_points}
      total={after}
    />
  )
}
