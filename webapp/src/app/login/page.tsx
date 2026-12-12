'use client';
import { useState } from 'react';
export default function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: f.get('loginId'), password: f.get('password') }) });
    if (r.ok) location.href = '/dashboard'; else { setErr((await r.json()).error || 'Login failed'); setBusy(false); }
  }
  return (
    <main className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-3">
        <h1 className="text-xl font-bold">AV Creation – Staff Login</h1>
        <input name="loginId" className="inp" placeholder="Mobile number" inputMode="numeric" autoComplete="username" required />
        <input name="password" type="password" className="inp" placeholder="Password" autoComplete="current-password" required />
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
