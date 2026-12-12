import { LoginForm } from './login-form'
import { MochiLogo } from '@/components/mochi-logo'

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-9 px-7 py-10">
      <div className="flex flex-col items-center gap-3.5">
        <MochiLogo />
        <h1 className="m-0 font-maru text-[34px] font-black">おもちつみあげ</h1>
        <p className="m-0 text-center text-sm leading-[1.7] text-muted">
          タスクをクリアして、
          <br />
          チームのおもちを積み上げよう
        </p>
      </div>
      <LoginForm />
      <p className="m-0 text-center text-xs leading-[1.7] text-muted">
        ニックネームと誕生日は運営が登録しています。
        <br />
        わからないときは運営に聞いてください。
      </p>
    </main>
  )
}
