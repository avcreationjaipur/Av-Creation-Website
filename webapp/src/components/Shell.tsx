'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PinDialog } from './PinDialog';
import { extractCode } from '@/lib/core/scan';
import { ScannerModal } from './ScannerModal';
import { BranchPicker } from './BranchPicker';
import { TvLayer } from './TvLayer';
import { useBrand } from './BrandProvider';
import { Icon } from './icons';
import { Skyline } from './Skyline';
import { ThemeToggle } from './ThemeToggle';

const PAGES = [
  { href: '/dashboard', ico: 'dashboard', title: 'Dashboard', sub: '', sec: '' },
  { href: '/generate', ico: 'generate', title: 'Generate Barcode', head: 'Generate Barcode / Item Code', sub: 'Create new item code, barcode and print labels.', sec: '' },
  { href: '/bulk', ico: 'bulk', title: 'Bulk Generate', head: 'Bulk Generate Barcode', sub: 'Generate multiple item codes in one go with serial range and quantity.', sec: '' },
  { href: '/decode', ico: 'decode', title: 'Decode / Scan', head: 'Decode / Scan Barcode', sub: 'Scan a barcode/QR code to view item details, stock and pricing.', sec: '' },
  { href: '/stock', ico: 'stock', title: 'Stock In / Out', head: 'Stock In / Out', sub: 'Add stock (In) or remove stock (Out) by scanning or typing the barcode.', sec: '' },
  { href: '/current-stock', ico: 'stock', title: 'Current Stock', head: 'Current Stock / Inventory', sub: 'View item-wise stock, value and location. Search, filter and export easily.', sec: '' },
  { href: '/items', ico: 'items', title: 'Item Master', head: 'Item Master', sub: 'Add new item, edit details, set rates and manage codes.', sec: '' },
  { href: '/categories', ico: 'bulk', title: 'Category & Design', head: 'Category & Design Management', sub: 'Manage product categories, designs and their details (code, name, image, status).', sec: '' },
  { href: '/labels', ico: 'labels', title: 'Label Designer', head: 'Label Designer', sub: 'Create and customize barcode labels with logo, text, barcode, QR code and product details.', sec: '' },
  { href: '/records', ico: 'records', title: 'Saved Codes', head: 'Saved Codes & Barcode History', sub: 'View, search and manage all generated barcodes with print, reprint and export options.', sec: '' },
  { href: '/recycle-bin', ico: 'trash', title: 'Recycle Bin', head: 'Recycle Bin', sub: 'Deleted items and barcodes. Restore them, or remove them for good.', sec: '' },
  { href: '/reports', ico: 'chart', title: 'Reports', head: 'Reports & Analytics', sub: 'Complete business reports, stock analysis, barcode history and performance insights.', sec: '' },
  { href: '/rate-chart', ico: 'lock', title: 'BLACKSMITH Rate Chart', head: 'BLACKSMITH Rate Chart', sub: 'The secret rate letters (PIN protected).', sec: '', pin: true },
  { href: '/tests', also: ['/rate-checks'], ico: 'tests', title: 'Test & Rate Checks', head: 'Sample Test Cases & System Testing', sub: 'Run test cases, verify functionality and check system health.', sec: '' },
  { href: '/rate-checks', hidden: true, ico: 'check', title: 'Rate Code Checks', head: 'Rate Code Checks', sub: 'Check how a rate turns into its hidden letters.', sec: '' },
  { href: '/users', ico: 'users', title: 'Users & Roles', head: 'Users & Roles Management', sub: 'Manage system users, roles and module-wise access permissions.', sec: '', owner: true },
  { href: '/settings', ico: 'settings', title: 'Settings', head: 'Settings & Business Configuration', sub: 'Configure your business, system preferences, numbering, label, backup and more.', sec: '' },
  { href: '/activity', ico: 'activity', title: 'Activity Logs & Audit', head: 'Activity Logs & System Audit', sub: 'Track every activity, change and access in the system with complete audit trail.', sec: '', admin: true },
] as { href: string; also?: string[]; hidden?: boolean; ico: string; title: string; head?: string; sub: string; sec: string; pin?: boolean; owner?: boolean; admin?: boolean }[];

export function Shell({ name, role, scanOnly, children }: { name: string; role: string; scanOnly?: boolean; children: React.ReactNode }) {
  const brand = useBrand();
  const path = usePathname(); const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scan, setScan] = useState('');
  const [cam, setCam] = useState(false);
  const onScan = useCallback((c: string) => { setCam(false); router.push('/decode?code=' + encodeURIComponent(extractCode(c)) + '&t=' + Date.now()); }, [router]);
  const [unlocked, setUnlocked] = useState(false); const [askPin, setAskPin] = useState(false); const [defPin, setDefPin] = useState(false);
  const poll = useCallback(async () => { try { const r = await fetch('/api/pin'); if (r.ok) { const j = await r.json(); setUnlocked(j.unlocked); setDefPin(j.defaultPin); } } catch { /* offline */ } }, []);
  useEffect(() => { poll(); const t = setInterval(poll, 15000); const f = () => setAskPin(true); const sc = () => setCam(true); window.addEventListener('av:askpin', f); window.addEventListener('av:scan', sc); return () => { clearInterval(t); window.removeEventListener('av:askpin', f); window.removeEventListener('av:scan', sc); }; }, [poll]);
  // USB / Bluetooth scanners type the code very fast and press Enter: on any page (when no box is focused) open that code on the Decode page.
  useEffect(() => {
    let buf = '', last = 0;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const now = Date.now();
      if (e.key === 'Enter') { const c = buf; buf = ''; if (/^[A-Za-z0-9]{6,40}$/.test(c)) { e.preventDefault(); router.push('/decode?code=' + encodeURIComponent(c.toUpperCase()) + '&t=' + Date.now()); } return; }
      if (e.key.length !== 1) return;
      if (now - last > 80) buf = '';
      buf += e.key; last = now;
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [router]);
  async function chip() { if (unlocked) { await fetch('/api/pin', { method: 'DELETE' }); window.location.reload(); } else setAskPin(true); }
  const cur = PAGES.find(p => path.startsWith(p.href));
  const [menu, setMenu] = useState(false);
  const [low, setLow] = useState(0);
  useEffect(() => { if (scanOnly) return; fetch('/api/alerts').then(r => r.ok ? r.json() : null).then(j => j && setLow(j.low)).catch(() => {}); }, [scanOnly, path]);
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); router.push('/login'); }
  const nav = PAGES.filter(p => !p.hidden && (!p.owner || role === 'OWNER') && (!p.admin || role === 'OWNER' || role === 'ADMIN') && (!scanOnly || p.href === '/decode') && (p.href !== '/settings' || role === 'OWNER' || role === 'ADMIN'));
  return (
    <div className="app">
      <TvLayer pages={nav.filter(p => !p.pin).map(p => ({ href: p.href, title: p.title }))} />
      <aside className="side" style={open ? { transform: 'none', boxShadow: '10px 0 30px rgba(0,0,0,.3)' } : undefined}>
        <div className="brand brand-img"><img src="/api/logo" alt={brand.company} width={900} height={377} />{brand.sideNote && <small>{brand.sideNote}</small>}</div>
        <ThemeToggle />
        <nav className="nav">
          {nav.map(p => {
            return [<Link key={p.href} href={p.href} className={path.startsWith(p.href) || p.also?.some(h => path.startsWith(h)) ? 'active' : ''} onClick={() => setOpen(false)}><Icon name={p.ico} size={18} /><span>{p.title}</span>{p.pin && <span className="pin">PIN</span>}</Link>];
          })}
        </nav>
        <Skyline />
      </aside>
      {open && <div className="scrim" style={{ display: 'block', position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', zIndex: 35 }} onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setOpen(!open)}><span /><span /><span /></button>
          <h1>AV Creation – Barcode Generator</h1>
          <div className="top-right">
            {!scanOnly && <BranchPicker />}
            <label className="searchpill"><Icon name="search" size={18} /><input className="quickscan" placeholder="Scan / Type Code" autoComplete="off" spellCheck={false} aria-label="Scan or type an item code" value={scan}
              onChange={e => setScan(extractCode(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter' && scan.trim()) { router.push('/decode?code=' + encodeURIComponent(scan.trim()) + '&t=' + Date.now()); setScan(''); } }} />
              <button type="button" className="pillscan" title="Scan with camera" aria-label="Scan with camera" onClick={() => setCam(true)}><Icon name="scan" size={18} /></button></label>
            {!scanOnly && <Link className="bell" href="/current-stock?status=low" title={low ? low + ' low-stock items' : 'No low-stock items'} aria-label="Low stock alerts"><Icon name="alert" size={20} />{low > 0 && <i title={String(low)} />}</Link>}
            <div className="usermenu">
              <button className="chip-user" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><i className="avatar">{name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'}</i><b>{role === 'OWNER' ? 'Owner' : role === 'ADMIN' ? 'Admin' : role === 'STAFF' ? 'Staff' : 'Viewer'}</b><Icon name="chev" size={16} /></button>
              {menu && <><div className="menu-scrim" onClick={() => setMenu(false)} /><div className="menu" role="menu">
                <div className="menu-head"><b>{name}</b><small>{role === 'OWNER' ? 'Owner' : role === 'ADMIN' ? 'Admin' : role === 'STAFF' ? 'Staff' : 'Viewer'}</small></div>
                <button role="menuitem" onClick={() => { setMenu(false); chip(); }}><Icon name="lock" size={16} />{unlocked ? 'PIN unlocked – tap to lock' : 'PIN locked – enter PIN'}</button>
                <button role="menuitem" onClick={() => { setMenu(false); setCam(true); }}><Icon name="scan" size={16} />Scan with camera</button>
                <Link role="menuitem" href="/settings" onClick={() => setMenu(false)}><Icon name="settings" size={16} />{role === 'OWNER' || role === 'ADMIN' ? 'Settings & password' : 'Change password'}</Link>
                <a role="menuitem" href="tel:+919529505211"><Icon name="help" size={16} />Need help? +91 9529505211</a>
                <button role="menuitem" className="danger" onClick={signOut}><Icon name="logout" size={16} />Sign out</button>
              </div></>}
            </div>
          </div>
        </header>
        {defPin && !path.startsWith('/settings') && <div className="notice" style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '12px 30px 0', padding: '10px 14px', background: '#fff7e0', border: '1px solid #f0dfa8', borderRadius: 10, fontSize: 14 }}><span>Your PIN is still the default <b>1234</b>. Please change it in Settings.</span><Link className="btn btn-sm btn-rose" href="/settings">Change PIN</Link></div>}
        {cur && cur.sub && <div className="pagehead"><div className="phico"><Icon name={cur.ico} size={26} /></div><div className="pht"><h2>{cur.head ?? cur.title}</h2><p>{cur.sub}</p></div><div id="pha" className="pha" /></div>}
        {children}
        {cam && <ScannerModal onCode={onScan} onClose={() => setCam(false)} />}
        {askPin && <PinDialog onCancel={() => setAskPin(false)} onDone={() => { setAskPin(false); window.location.reload(); }} />}
      </div>
    </div>
  );
}
