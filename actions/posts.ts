'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getFeed, getMe } from '@/lib/data'
import { codeFromDbError, fail, type ActionResult } from '@/lib/errors'
import type { FeedPost } from '@/lib/types'

export async function createPost(input: {
  taskId: number
  body: string
  imagePath: string | null
}): Promise<ActionResult<{ postId: number }>> {
  const body = input.body.trim()
  if (body.length < 1 || body.length > 200) return fail('BODY_LENGTH')
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_post', {
    p_task_id: input.taskId,
    p_body: body,
    p_image_path: input.imagePath,
  })
  if (error) return fail(codeFromDbError(error))
  const row = Array.isArray(data) ? data[0] : data
  revalidatePath('/', 'layout')
  return { ok: true, data: { postId: Number(row.post_id) } }
}

export async function deletePost(postId: number): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: path, error } = await supabase.rpc('delete_post', { p_post_id: postId })
  if (error) return fail(codeFromDbError(error))
  if (path) await supabase.storage.from('post-images').remove([path as string])
  revalidatePath('/', 'layout')
  return { ok: true }
}

export async function setLike(postId: number, like: boolean): Promise<ActionResult> {
  const supabase = await createClient()
  const me = await getMe()
  const { error } = like
    ? await supabase.from('reactions').upsert({ post_id: postId }, { onConflict: 'post_id,user_id', ignoreDuplicates: true })
    : await supabase.from('reactions').delete().eq('post_id', postId).eq('user_id', me.id)
  if (error) return fail(codeFromDbError(error))
  return { ok: true }
}

export async function loadFeed(before: number | null, userId: string | null): Promise<{ posts: FeedPost[]; nextCursor: number | null }> {
  const me = await getMe()
  return getFeed({ before, userId, meId: me.id })
}
