# おもちつみあげ

タスクをクリアすると、難易度に応じてチームのおもちが積み上がるアプリ。
Next.js（App Router）+ Supabase。設計は「詳細設計書」を参照。

## ローカルで動かす

Docker Desktop を起動してから:

```bash
npm install
npx supabase start          # DB・認証・ストレージを起動し、マイグレーションを流す
cp .env.example .env.local  # 値を埋める（下を参照）
node --env-file=.env.local scripts/seed-local.mjs   # テストデータ（任意）
npm run dev
```

- 参加者画面: http://localhost:3000 （テストデータの参加者は、誕生日 20010915 でログインできる）
- 管理画面: http://localhost:3000/admin

### .env.local の値

| 名前 | 作り方 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | `npx supabase status` の API URL・anon key・service_role key |
| `ADMIN_PASSWORD_HASH` | `node scripts/hash-admin-password.mjs 'パスワード'` の出力行 |
| `ADMIN_SESSION_SECRET` | `openssl rand -base64 48` |
| `LOGIN_SECRET` | `openssl rand -base64 48`（本番で一度決めたら変えない。変えると全員ログインできなくなる） |

## 本番

1. Supabase のプロジェクトを東京リージョンで作り、`npx supabase link` → `npx supabase db push`
2. Supabase の Auth 設定で「新規登録（Sign up）」を無効にする
3. Vercel に環境変数を入れてデプロイ

## 構成

- `app/(auth)/login` ログイン / `app/(app)/…` 参加者の画面 / `app/admin/…` 管理画面
- `app/(app)/@sheet/(.)post` ホームの上に重ねる投稿シート
- `actions/` Server Actions、`lib/` Supabase クライアント・認証・共通処理
- `supabase/migrations/` テーブル・RLS・集計関数
- `proxy.ts` ログイン確認とセッション更新（Next.js 16 で middleware から改名）
