'use client';
import { useState } from 'react';

export default function Login() {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  async function go(e) {
    e.preventDefault();
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    if (r.ok) location.href = '/'; else setErr((await r.json()).error || 'Try again');
  }
  return (
    <main className="shell login">
      <p className="eyebrow">NOTE TO SELF</p>
      <form onSubmit={go}>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="password" autoFocus />
        <button type="submit">enter</button>
      </form>
      {err && <p className="err">{err}</p>}
    </main>
  );
}
