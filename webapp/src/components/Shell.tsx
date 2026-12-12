'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PinDialog } from './PinDialog';
import { extractCode } from '@/lib/core/scan';
import { ScannerModal } from './ScannerModal';
import { Icon } from './icons';

const PAGES = [
  { href: '/dashboard', ico: 'dashboard', title: 'Dashboard', sec: 'Main' },
  { href: '/generate', ico: 'generate', title: 'Generate Item Code', sec: 'Main' },
  { href: '/decode', ico: 'decode', title: 'Decode Item Code', sec: 'Main' },
  { href: '/stock', ico: 'stock', title: 'Stock In / Out', sec: 'Main' },
  { href: '/bulk', ico: 'bulk', title: 'Bulk Print', sec: 'Labels' },
  { href: '/records', ico: 'records', title: 'Saved Codes', sec: 'Labels' },
  { href: '/labels', ico: 'labels', title: 'Label & Barcode Settings', sec: 'Labels' },
  { href: '/items', ico: 'items', title: 'Item Name Master', sec: 'Masters' },
  { href: '/rate-chart', ico: 'chart', title: 'BLACKSMITH Rate Chart', sec: 'Masters', pin: true },
  { href: '/tests', ico: 'tests', title: 'Sample Test Cases', sec: 'Checks' },
  { href: '/rate-checks', ico: 'check', title: 'Rate Code Checks', sec: 'Checks' },
  { href: '/users', ico: 'users', title: 'Users & Roles', sec: 'Settings', owner: true },
  { href: '/activity', ico: 'activity', title: 'Activity Log', sec: 'Settings', admin: true },
  { href: '/settings', ico: 'settings', title: 'Settings', sec: 'Settings' },
] as { href: string; ico: string; title: string; sec: string; pin?: boolean; owner?: boolean; admin?: boolean }[];

export function Shell({ name, role, scanOnly, children }: { name: string; role: string; scanOnly?: boolean; children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scan, setScan] = useState('');
  const [cam, setCam] = useState(false);
  const onScan = useCallback((c: string) => { setCam(false); router.push('/decode?code=' + encodeURIComponent(extractCode(c))); }, [router]);
  const [unlocked, setUnlocked] = useState(false); const [askPin, setAskPin] = useState(false); const [defPin, setDefPin] = useState(false);
  const poll = useCallback(async () => { try { const r = await fetch('/api/pin'); if (r.ok) { const j = await r.json(); setUnlocked(j.unlocked); setDefPin(j.defaultPin); } } catch { /* offline */ } }, []);
  useEffect(() => { poll(); const t = setInterval(poll, 15000); const f = () => setAskPin(true); const sc = () => setCam(true); window.addEventListener('av:askpin', f); window.addEventListener('av:scan', sc); return () => { clearInterval(t); window.removeEventListener('av:askpin', f); window.removeEventListener('av:scan', sc); }; }, [poll]);
  async function chip() { if (unlocked) { await fetch('/api/pin', { method: 'DELETE' }); window.location.reload(); } else setAskPin(true); }
  const title = PAGES.find(p => path.startsWith(p.href))?.title ?? '';
  let last = '';
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); router.push('/login'); }
  return (
    <div className="app">
      <aside className="side" style={open ? { transform: 'none', boxShadow: '10px 0 30px rgba(0,0,0,.3)' } : undefined}>
        <div className="brand brand-img"><img src="/logo.png" alt="AV Creations – Culture In Every Stitch" width={900} height={377} /><small>Smart Item Code System</small></div>
        <nav className="nav">
          {PAGES.filter(p => (!p.owner || role === 'OWNER') && (!p.admin || role === 'OWNER' || role === 'ADMIN') && (!scanOnly || p.href === '/decode' || p.href === '/settings')).map(p => {
            const sec = p.sec !== last ? <div className="sec" key={'s' + p.sec}>{p.sec}</div> : null; last = p.sec;
            return [sec, <Link key={p.href} href={p.href} className={path.startsWith(p.href) ? 'active' : ''} onClick={() => setOpen(false)}><Icon name={p.ico} size={18} /><span>{p.title}</span>{p.pin && <span className="pin">PIN</span>}</Link>];
          })}
        </nav>
        <div className="help"><Icon name="help" size={22} /><div><b>Need Help?</b><a href="tel:+919529505211">+91 9529505211</a></div></div>
        <div className="foot">Data is saved on the server, so computer and mobile show the same data.</div>
      </aside>
      {open && <div className="scrim" style={{ display: 'block', position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', zIndex: 35 }} onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setOpen(!open)}><span /><span /><span /></button>
          <h1>{title}</h1>
          <div className="top-right">
            <label className="searchpill"><Icon name="search" size={18} /><input className="quickscan" placeholder="Scan / type item code…" autoComplete="off" spellCheck={false} aria-label="Scan or type an item code" value={scan}
              onChange={e => setScan(extractCode(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter' && scan.trim()) { router.push('/decode?code=' + encodeURIComponent(scan.trim())); setScan(''); } }} /></label>
            <button className={'chip' + (unlocked ? ' unlocked' : '')} title="PIN lock" onClick={chip}>{unlocked ? 'Unlocked · tap to lock' : 'Locked'}</button>
            <button className="chip" title="Scan with camera" onClick={() => setCam(true)}>📷 Scan</button>
            <span className="chip chip-user" title="Signed in as"><i className="avatar">{(name.trim()[0] ?? '?').toUpperCase()}</i><span><b>{name}</b><small>{role === 'OWNER' ? 'Owner' : role === 'ADMIN' ? 'Admin' : role === 'STAFF' ? 'Staff' : 'Viewer'}</small></span></span>
            <button className="chip" onClick={signOut}>Sign out</button>
          </div>
        </header>
        {defPin && !path.startsWith('/settings') && <div className="notice" style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '12px 30px 0', padding: '10px 14px', background: '#fff7e0', border: '1px solid #f0dfa8', borderRadius: 10, fontSize: 14 }}><span>Your PIN is still the default <b>1234</b>. Please change it in Settings.</span><Link className="btn btn-sm btn-rose" href="/settings">Change PIN</Link></div>}
        {children}
        {cam && <ScannerModal onCode={onScan} onClose={() => setCam(false)} />}
        {askPin && <PinDialog onCancel={() => setAskPin(false)} onDone={() => { setAskPin(false); window.location.reload(); }} />}
      </div>
    </div>
  );
}
