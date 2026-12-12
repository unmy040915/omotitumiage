export type Team = { id: number; name: string; color: string; sort_order: number }

export type FeedPost = {
  id: number
  body: string
  imageUrl: string | null
  points: number
  createdAt: string
  userId: string
  nickname: string
  avatarUrl: string | null
  teamId: number
  taskTitle: string
  likes: number
  likedByMe: boolean
}

export type Period = 'all' | 'week' | 'day'
