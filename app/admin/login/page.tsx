import { AdminLoginForm } from './form'

export const metadata = { title: '管理者ログイン｜おもちつみあげ' }

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-7 bg-[#F4EFE6] px-7 py-10">
      <div className="flex flex-col items-center gap-3">
        <span className="rounded-full bg-ink px-3 py-1 font-mono text-xs font-bold text-white">/admin</span>
        <h1 className="m-0 font-maru text-[26px] font-bold">管理者ログイン</h1>
        <p className="m-0 text-center text-[13px] leading-[1.7] text-muted">運営の人だけが使う画面です。</p>
      </div>
      <AdminLoginForm />
    </main>
  )
}
