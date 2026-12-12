'use client'

import { useActionState } from 'react'
import { adminLogin, type AdminLoginState } from '@/actions/admin-auth'

export function AdminLoginForm() {
  const [state, action, pending] = useActionState<AdminLoginState, FormData>(adminLogin, null)
  const error = state && !state.ok ? state.message : null
  return (
    <form action={action} className="card flex flex-col gap-4 rounded-3xl p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="pw" className="text-sm font-bold">パスワード</label>
        <input id="pw" name="password" type="password" autoComplete="current-password" required className="field" />
      </div>
      {error && (
        <p role="alert" className="m-0 rounded-xl bg-[#FBE7E2] px-3.5 py-2.5 text-[13px] leading-[1.7] text-danger">{error}</p>
      )}
      <button type="submit" disabled={pending} className="btn-primary h-[54px] text-[17px]">
        {pending ? '確認中…' : 'ログイン'}
      </button>
    </form>
  )
}
