/** 詳細設計書 8章のエラーコードと画面に出す文言 */
export const ERROR_MESSAGES = {
  LOGIN_FAILED: 'ニックネームか誕生日がちがいます。',
  LOGIN_LOCKED: 'まちがいが続いたので、少し待ってから試してください。急ぎのときは運営に声をかけてください。',
  BIRTHDAY_FORMAT: '誕生日は年・月・日をつなげて8桁で入れてください（例：20010915）。',
  ALREADY_POSTED: 'このタスクは今日はもう投稿ずみです。また明日！',
  OUT_OF_PERIOD: 'いまは開催期間の外なので、投稿できません。',
  TASK_GONE: 'このタスクは削除されました。ほかのタスクを選んでください。',
  BODY_LENGTH: 'ひとことは1〜200字で書いてください。',
  IMAGE_TOO_LARGE: '写真は10MBまでです。',
  IMAGE_TYPE: 'この形式の写真は使えません（JPEG・PNG・HEIC）。',
  DIFFICULTY_LOCKED: 'もう投稿されているので、難易度は変えられません。',
  NOT_OWN_TEAM: '自分のチームのタスクだけ操作できます。',
  NICKNAME_TAKEN: 'このニックネームはもう使われています。',
  ADMIN_LOGIN_FAILED: 'パスワードがちがいます。',
  TITLE_LENGTH: 'タイトルは1〜40字で入れてください。',
  DESCRIPTION_LENGTH: '説明は200字までです。',
  NICKNAME_LENGTH: 'ニックネームは1〜20字で入れてください。',
  TEAM_NAME_LENGTH: 'チーム名は1〜20字で入れてください。',
  NOT_FOUND: '見つかりませんでした。画面を読み込み直してください。',
  NOT_AUTHENTICATED: 'ログインが切れました。もう一度ログインしてください。',
  NETWORK: 'つながらなかったので、もう一度お試しください。入力した内容は残っています。',
} as const

export type ErrorCode = keyof typeof ERROR_MESSAGES

export function messageOf(code: string): string {
  return (ERROR_MESSAGES as Record<string, string>)[code] ?? ERROR_MESSAGES.NETWORK
}

/** DB 関数が raise したコードを取り出す（例：'ALREADY_POSTED'） */
export function codeFromDbError(error: { message?: string } | null | undefined): ErrorCode {
  const m = error?.message ?? ''
  const hit = (Object.keys(ERROR_MESSAGES) as ErrorCode[]).find((k) => m.includes(k))
  if (hit) return hit
  if (m.includes('posts_once_a_day')) return 'ALREADY_POSTED'
  console.error('[db]', m)
  return 'NETWORK'
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; code: ErrorCode; message: string }

export function fail(code: ErrorCode, message?: string): { ok: false; code: ErrorCode; message: string } {
  return { ok: false, code, message: message ?? ERROR_MESSAGES[code] }
}
