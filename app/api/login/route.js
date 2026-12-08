import { NextResponse } from 'next/server';

async function token(pw) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`note-to-self:${pw}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function POST(req) {
  const { password } = await req.json().catch(() => ({}));
  if (!process.env.APP_PASSWORD || password !== process.env.APP_PASSWORD) return NextResponse.json({ error: 'That’s not it' }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set('nts', await token(password), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 90 });
  return res;
}
