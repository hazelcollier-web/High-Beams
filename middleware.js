import { NextResponse } from 'next/server';

// Sign-in: one password (APP_PASSWORD in Vercel). Keeps strangers from running up your AI keys.
async function token(pw) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`note-to-self:${pw}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function middleware(req) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/login') || pathname.startsWith('/api/login')) return NextResponse.next();
  if (req.cookies.get('nts')?.value === (await token(pw))) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Sign in again' }, { status: 401 });
  return NextResponse.redirect(new URL('/login', req.url));
}

export const config = { matcher: ['/((?!_next|favicon|icon).*)'] };
