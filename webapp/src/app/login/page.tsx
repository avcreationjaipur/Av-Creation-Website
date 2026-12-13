'use client';
import { useRef, useState } from 'react';

/** Login with a floor lamp: pull the cord (drag down or click) to switch the light on, and the sign-in form appears in its glow. */
export default function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  const [on, setOn] = useState(false); const [pull, setPull] = useState(0); const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const toggle = () => { setOn(v => !v); setErr(''); if (!on) setTimeout(() => document.getElementById('loginId')?.focus(), 450); };
  const down = (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, moved: false }; };
  const move = (e: React.PointerEvent) => { if (!drag.current) return; const d = Math.max(0, Math.min(90, e.clientY - drag.current.y)); if (d > 4) drag.current.moved = true; setPull(d); };
  const up = () => { if (!drag.current) return; const { moved } = drag.current; drag.current = null; if (!moved || pull > 30) toggle(); setPull(0); };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: f.get('loginId'), password: f.get('password') }) });
    if (r.ok) { const n = new URLSearchParams(location.search).get('next'); location.href = n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/api') ? n : '/dashboard'; } else { setErr((await r.json()).error || 'Login failed'); setBusy(false); }
  }
  return (
    <div className={'lamp-login' + (on ? ' on' : '')}>
      <p className="lamp-hint">{on ? 'Pull the cord again to switch off' : 'Pull the cord to switch on the light'}</p>
      <div className="lamp-stage">
        <div className="lamp-wrap"><div className="lamp" aria-hidden="true">
          <div className="lamp-glow" /><div className="lamp-beam" />
          <div className="lamp-shade"><i /></div>
          <div className="lamp-pole" /><div className="lamp-base" />
        </div>
        <button type="button" className="lamp-cord" aria-pressed={on} aria-label={on ? 'Switch the light off' : 'Switch the light on'}
          style={{ height: 70 + pull, transition: pull ? 'none' : undefined }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setPull(0); }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}><span /></button></div>
        <form className="lamp-card" onSubmit={submit} autoComplete="on" aria-hidden={!on} inert={!on ? true : undefined}>
          <div className="lamp-brand"><img src="/api/logo" alt="AV Creation – Culture In Every Stitch" width={900} height={377} /></div>
          <h1>Welcome Back</h1>
          <p className="lamp-sub">Smart Item Code System · please sign in</p>
          <div className="lf"><label htmlFor="loginId">User ID (mobile number)</label><input id="loginId" name="loginId" autoComplete="username" inputMode="numeric" placeholder="10-digit mobile number" /></div>
          <div className="lf"><label htmlFor="loginPw">Password</label>
            <div className="lpw"><input id="loginPw" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Password" /><button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div></div>
          <button className="lamp-go" type="submit" disabled={busy}>{busy ? 'SIGNING IN…' : 'SIGN IN'}</button>
          {err && <div className="lamp-err" role="alert">{err}</div>}
        </form>
      </div>
    </div>
  );
}
