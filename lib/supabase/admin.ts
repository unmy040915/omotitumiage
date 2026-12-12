import 'server-only'
import { createClient } from '@supabase/supabase-js'

/** サービスロール。RLS を通らないので、ログイン処理と管理画面の中だけで使う。 */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
