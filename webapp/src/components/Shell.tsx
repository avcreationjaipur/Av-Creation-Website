'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

const PAGES = [
  { href: '/dashboard', title: 'Dashboard', sec: 'Main' },
  { href: '/generate', title: 'Generate Item Code', sec: 'Main' },
  { href: '/decode', title: 'Decode Item Code', sec: 'Main' },
  { href: '/stock', title: 'Stock In / Out', sec: 'Main' },
  { href: '/bulk', title: 'Bulk Print', sec: 'Labels' },
  { href: '/records', title: 'Saved Codes', sec: 'Labels' },
  { href: '/labels', title: 'Label & Barcode Settings', sec: 'Labels' },
  { href: '/items', title: 'Item Name Master', sec: 'Masters' },
];

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scan, setScan] = useState('');
  const title = PAGES.find(p => path.startsWith(p.href))?.title ?? '';
  let last = '';
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); router.push('/login'); }
  return (
    <div className="app">
      <aside className="side" style={open ? { transform: 'none', boxShadow: '10px 0 30px rgba(0,0,0,.3)' } : undefined}>
        <div className="brand"><div className="logo">AV</div><div><b>AV Creation</b><small>Smart Item Code System</small></div></div>
        <nav className="nav">
          {PAGES.map(p => {
            const sec = p.sec !== last ? <div className="sec" key={'s' + p.sec}>{p.sec}</div> : null; last = p.sec;
            return [sec, <Link key={p.href} href={p.href} className={path.startsWith(p.href) ? 'active' : ''} onClick={() => setOpen(false)}>{p.title}</Link>];
          })}
        </nav>
        <div className="foot">Data is saved on the server, so computer and mobile show the same data.</div>
      </aside>
      {open && <div className="scrim" style={{ display: 'block', position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', zIndex: 35 }} onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setOpen(!open)}><span /><span /><span /></button>
          <h1>{title}</h1>
          <div className="top-right">
            <input className="quickscan" placeholder="Scan / type code" autoComplete="off" spellCheck={false} aria-label="Scan or type an item code" value={scan}
              onChange={e => setScan(e.target.value.toUpperCase())}
              onKeyDown={e => { if (e.key === 'Enter' && scan.trim()) { router.push('/decode?code=' + encodeURIComponent(scan.trim())); setScan(''); } }} />
            <span className="chip" title="Signed in as">{name} · {role}</span>
            <button className="chip" onClick={signOut}>Sign out</button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
