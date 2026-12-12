'use client'

import { useActionState } from 'react'
import { login, type LoginState } from '@/actions/auth'

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null)
  const error = state && !state.ok ? state.message : null

  return (
    <form action={action} className="card flex flex-col gap-[18px] rounded-3xl p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="nick" className="text-sm font-bold">ニックネーム</label>
        <input id="nick" name="nickname" type="text" placeholder="もちこ" autoComplete="username" required className="field bg-paper" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="bday" className="text-sm font-bold">誕生日（8桁）</label>
        <input
          id="bday"
          name="birthday"
          type="password"
          inputMode="numeric"
          pattern="\d{8}"
          maxLength={8}
          placeholder="20010915"
          autoComplete="current-password"
          required
          aria-describedby="bday-hint"
          className="field bg-paper tracking-[0.1em]"
        />
        <span id="bday-hint" className="text-xs text-muted">年・月・日をつなげて入力します</span>
      </div>
      {error && (
        <p role="alert" className="m-0 rounded-xl bg-[#FBE7E2] px-3.5 py-2.5 text-[13px] leading-[1.7] text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary mt-1 h-[54px] text-[17px]">
        {pending ? 'ログイン中…' : 'ログイン'}
      </button>
    </form>
  )
}
