import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE_NAME, SESSION_MAX_AGE } from '@/lib/constants'
import { verifyAdminTokenEdge } from '@/lib/admin-token'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 管理画面：管理者 Cookie だけを見る（参加者ログインとは別）
  if (pathname.startsWith('/admin')) {
    if (pathname === '/admin/login') return NextResponse.next()
    const ok = await verifyAdminTokenEdge(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
    if (!ok) return NextResponse.redirect(new URL('/admin/login', request.url))
    return NextResponse.next()
  }

  if (pathname === '/auth/signout') return NextResponse.next()

  // 参加者：セッションを更新してから、未ログインなら /login へ
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { maxAge: SESSION_MAX_AGE },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  const { data } = await supabase.auth.getClaims()
  const loggedIn = !!data?.claims

  if (!loggedIn && pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  if (loggedIn && pathname === '/login') {
    return NextResponse.redirect(new URL('/', request.url))
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
}
