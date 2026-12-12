'use client';
import { useState } from 'react';
export default function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: f.get('loginId'), password: f.get('password') }) });
    if (r.ok) { const n = new URLSearchParams(location.search).get('next'); location.href = n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/api') ? n : '/dashboard'; } else { setErr((await r.json()).error || 'Login failed'); setBusy(false); }
  }
  return (
    <div className="login">
      <form className="login-card" onSubmit={submit} autoComplete="on">
        <div className="login-brand"><img src="/api/logo" alt="AV Creations – Culture In Every Stitch" width={900} height={377} /></div>
        <h1 className="sr-only">AV Creation</h1>
        <p className="sub">Smart Item Code System · please sign in</p>
        <div className="field"><label htmlFor="loginId">User ID (mobile number)</label><input id="loginId" name="loginId" autoComplete="username" inputMode="numeric" placeholder="10-digit mobile number" /></div>
        <div className="field" style={{ marginTop: 12 }}><label htmlFor="loginPw">Password</label>
          <div className="pw"><input id="loginPw" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Password" /><button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div></div>
        <button className="btn btn-primary btn-big" type="submit" disabled={busy}>{busy ? 'SIGNING IN…' : 'SIGN IN'}</button>
        {err && <div className="msg error show" role="alert">{err}</div>}
      </form>
    </div>
  );
}
