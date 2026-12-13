'use client';
import { LogoCard } from '@/components/LogoCard';
import { BrandCard } from '@/components/BrandCard';
import { BackupPanel } from '@/components/BackupPanel';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { PageActions } from '@/components/PageActions';

interface Loc { name: string; code: string; active: boolean; isDefault: boolean; moves: number }
type Tab = 'brand' | 'business' | 'system' | 'label' | 'numbering' | 'branch' | 'backup' | 'integrations' | 'security' | 'other';
const TABS: [Tab, string][] = [['brand', 'Company & Theme'], ['business', 'Business Setup'], ['system', 'System Settings'], ['label', 'Barcode & Label'], ['numbering', 'Numbering'], ['branch', 'Branch / Store'], ['backup', 'Data & Backup'], ['integrations', 'Integrations'], ['security', 'Security & Access'], ['other', 'Other Settings']];
const Later = ({ children }: { children: React.ReactNode }) => <div className="later"><Icon name="lock" size={15} /> {children} <span className="pill">Baad mein</span></div>;

export function SettingsView({ canEdit, isOwner, limited = false }: { canEdit: boolean; isOwner: boolean; limited?: boolean }) {
  const [shop, setShop] = useState(''); const [hide, setHide] = useState(false); const [auto, setAuto] = useState('5');
  const [pwOld, setPwOld] = useState(''); const [pwNew, setPwNew] = useState(''); const [wmsg, setWmsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [roles, setRoles] = useState<string[]>(['ADMIN']); const [scanOnly, setScanOnly] = useState<string[]>([]); const [lastOnly, setLastOnly] = useState<string[]>([]); const [oldPin, setOldPin] = useState(''); const [newPin, setNewPin] = useState('');
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null); const [pmsg, setPmsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  useEffect(() => { fetch('/api/settings').then(r => r.json()).then(j => { setShop(j.shopName); setHide(!!j.hideRates); setAuto(String(j.autoLock)); setRoles((j.rateRoles as string[]).filter(r => r !== 'OWNER')); setScanOnly(j.scanOnlyRoles ?? []); setLastOnly(j.lastRateOnlyRoles ?? []); }); }, []);
  async function put(body: Record<string, unknown>, ok: string) {
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    setMsg(r.ok ? { k: 'success', t: ok } : { k: 'error', t: (await r.json().catch(() => ({}))).error ?? 'Could not save.' });
  }
  async function changePin() {
    const r = await fetch('/api/pin', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ old: oldPin, new: newPin }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setOldPin(''); setNewPin(''); setPmsg({ k: 'success', t: 'PIN changed.' }); } else setPmsg({ k: 'error', t: j.error ?? 'Could not change PIN.' });
  }
  async function changePw() {
    const r = await fetch('/api/auth/password', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ old: pwOld, new: pwNew }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setPwOld(''); setPwNew(''); setWmsg({ k: 'success', t: 'Password changed.' }); } else setWmsg({ k: 'error', t: j.error ?? 'Could not change password.' });
  }
  const dis = !canEdit;
  const [tab, setTab] = useState<Tab>(limited ? 'security' : 'business'); // limited = viewer / staff: only "My password"
  const [biz, setBiz] = useState({ gstin: '', mobile: '', email: '', address: '' });
  useEffect(() => { fetch('/api/settings').then(r => r.json()).then(j => { if (j.business) setBiz(b => ({ ...b, ...j.business })); }); }, []);
  const [locs, setLocs] = useState<Loc[]>([]); const [ln, setLn] = useState(''); const [lc, setLc] = useState(''); const [lmsg, setLmsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const loadLocs = useCallback(async () => { const r = await fetch('/api/locations'); if (r.ok) setLocs(await r.json()); }, []);
  useEffect(() => { if (tab === 'branch') loadLocs(); }, [tab, loadLocs]);
  async function locCall(url: string, method: string, body: unknown, ok: string) {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (r.ok) { setLmsg({ k: 'success', t: ok }); await loadLocs(); return true; }
    setLmsg({ k: 'error', t: (await r.json().catch(() => ({}))).error ?? 'Failed.' }); return false;
  }
  async function download() {
    const r = await fetch('/api/backup'); if (!r.ok) { setMsg({ k: 'error', t: 'Only the Owner can download a backup.' }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `av-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setMsg({ k: 'success', t: 'Backup file downloaded.' });
  }
  const H = (t: Tab) => tab !== t;
  return (<>
    {!limited && <PageActions><button className="btn btn-soft" onClick={() => setTab('backup')}><Icon name="shield" size={16} /> System Info</button></PageActions>}
    <div className="tabs wide" role="tablist">{(limited ? [] : TABS).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
    <div className="g2" style={{ alignItems: 'start' }}>
      {tab === 'brand' && !limited && <><BrandCard canEdit={canEdit} /><div className="card"><h2>Logo</h2><LogoCard canEdit={canEdit} /></div></>}
      <div className="card" hidden={H('business') || limited}><h2>Business Profile</h2><p className="sub">Saved for your records. The shop name above is the one printed on labels.</p>
        <div className="fields">
          <div className="field"><label htmlFor="bGst">GSTIN</label><input id="bGst" autoComplete="off" name="biz-bGst" maxLength={20} disabled={dis} value={biz.gstin} onChange={e => setBiz({ ...biz, gstin: e.target.value.toUpperCase() })} /></div>
          <div className="field"><label htmlFor="bMob">Mobile</label><input id="bMob" autoComplete="off" name="biz-bMob" inputMode="tel" maxLength={20} disabled={dis} value={biz.mobile} onChange={e => setBiz({ ...biz, mobile: e.target.value })} /></div>
          <div className="field"><label htmlFor="bMail">Email</label><input id="bMail" autoComplete="off" name="biz-bMail" type="email" maxLength={80} disabled={dis} value={biz.email} onChange={e => setBiz({ ...biz, email: e.target.value })} /></div>
          <div className="field"><label htmlFor="bAdr">Address</label><input id="bAdr" autoComplete="off" name="biz-bAdr" maxLength={160} disabled={dis} value={biz.address} onChange={e => setBiz({ ...biz, address: e.target.value })} /></div>
        </div>
        {canEdit && <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => put({ business: biz }, 'Business profile saved.')}>Save</button>}
        <LogoCard canEdit={canEdit} /></div>
      <div className="card" hidden={H('system') || limited}><h2>System rules</h2><p className="sub">These are fixed on purpose, to keep stock and codes correct.</p>
        <ul className="rules"><li>Stock can <b>never go below zero</b> (checked per location).</li><li>A code or serial is <b>never reused</b>, even after delete.</li><li>A code that has stock history <b>cannot be deleted</b>; wrong entries are fixed with <b>Reverse</b>.</li><li>Every action is written to the Activity Log with user, time, IP and device.</li><li>Several users can sign in at the same time.</li></ul></div>
      <div className="card" hidden={H('label') || limited}><h2>Barcode &amp; Label</h2><p className="sub">Label size, barcode type, QR, copies and the label designer.</p>
        <Link className="btn btn-rose" href="/labels"><Icon name="labels" size={16} /> Open Label Designer &amp; Settings</Link></div>
      <div className="card" hidden={H('numbering') || limited}><h2>Numbering</h2><p className="sub">The code format is fixed so old and new labels always match.</p>
        <p className="mono" style={{ fontSize: 15 }}>ITEM(3 letters) + MONTH(2) + YEAR(2) + SERIAL(1–5 digits) + RATE CODE</p>
        <p className="sub">Example: <b className="mono">BLS12260006HH</b> = Blouse · Dec · 2026 · serial 6 · rate 00 → HH. Serial is typed by you per item/month/year and can’t repeat.</p></div>
      <div className="card" hidden={H('branch') || limited}><h2>Branch / Store</h2><p className="sub">Stock is tracked per location. “Main Store” always exists.</p>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>Name</th><th>Code</th><th>Status</th><th>Stock entries</th><th></th></tr></thead><tbody>
          {locs.map(l => <tr key={l.name}><td data-l="Name"><b>{l.name}</b>{l.isDefault && <span className="pill green" style={{ marginLeft: 6 }}>Default</span>}</td><td data-l="Code" className="mono">{l.code}</td><td data-l="Status">{l.active ? <span className="pill green">Active</span> : <span className="pill rose">Off</span>}</td><td data-l="Entries">{l.moves}</td>
            <td>{canEdit && !l.isDefault && <div className="row" style={{ gap: 4 }}><button className="iconbtn" title={l.active ? 'Switch off' : 'Switch on'} aria-label="Toggle" onClick={() => locCall('/api/locations?name=' + encodeURIComponent(l.name), 'PATCH', { active: !l.active }, 'Saved.')}><Icon name="lock" size={16} /></button>
              <button className="iconbtn" title="Delete" aria-label="Delete" disabled={l.moves > 0} onClick={() => confirm(`Delete ${l.name}?`) && locCall('/api/locations?name=' + encodeURIComponent(l.name), 'DELETE', undefined, 'Location deleted.')}><Icon name="trash" size={16} /></button></div>}</td></tr>)}</tbody></table></div>
        {canEdit && <div className="fields" style={{ marginTop: 12 }}><div className="field"><label htmlFor="lN">New location name</label><input id="lN" maxLength={60} value={ln} onChange={e => setLn(e.target.value)} /></div><div className="field"><label htmlFor="lC">Code (1–6)</label><input id="lC" maxLength={6} value={lc} onChange={e => setLc(e.target.value.toUpperCase())} /></div></div>}
        {canEdit && <button className="btn btn-rose" style={{ marginTop: 12 }} onClick={async () => { if (await locCall('/api/locations', 'POST', { name: ln, code: lc }, 'Location added.')) { setLn(''); setLc(''); } }}><Icon name="plus" size={15} /> Add Location</button>}
        {lmsg && <div className={'msg show ' + lmsg.k}>{lmsg.t}</div>}</div>
      <div className="card" hidden={H('backup') || limited}><h2>Data &amp; Backup</h2><p className="sub">Download all items, designs, codes, stock entries, locations and users (no passwords/PIN, no photos) as one file. Keep it safe.</p>
        {isOwner ? <button className="btn btn-rose" onClick={download}><Icon name="download" size={16} /> Download Backup</button> : <p className="hint">Only the Owner can download a backup.</p>}
        <p className="sub" style={{ marginTop: 12 }}>Import / export of codes: <Link href="/items">Item Master</Link> (CSV import) and <Link href="/records">Saved Codes</Link> (Export Excel).</p>
        {isOwner && <BackupPanel />}</div>
      <div className="card" hidden={H('integrations') || limited}><h2>Integrations</h2><p className="sub">These need outside accounts, so they are not part of this version.</p>
        <Later>TallyPrime</Later><Later>WhatsApp alerts</Later><Later>Email alerts</Later><Later>SMS alerts</Later><Later>OTP / 2-factor login</Later></div>
      <div className="card" hidden={H('other') || limited}><h2>Other Settings</h2><p className="sub">Currency ₹ (INR), dates in India time, theme Dark Green + Rose Pink. These are fixed for now.</p>
        <p className="sub">Session: you are signed out automatically after 12 hours. After 5 wrong passwords a short wait is applied.</p></div>
      <div className="card" hidden={H('business') || limited}><h2>Shop</h2><p className="sub">The shop name printed on labels.</p>
        <div className="field"><label htmlFor="sShop">Shop name</label><input id="sShop" maxLength={40} disabled={dis} value={shop} onChange={e => setShop(e.target.value)} /></div>
        {canEdit && <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => put({ shopName: shop }, 'Shop name saved.')}>Save</button>}
      </div>
      <div className="card" hidden={H('security')}><h2>My password</h2><p className="sub">Change the password you sign in with.</p>
        <div className="fields">
          <div className="field"><label htmlFor="wOld">Current password</label><input id="wOld" type="password" autoComplete="current-password" value={pwOld} onChange={e => setPwOld(e.target.value)} /></div>
          <div className="field"><label htmlFor="wNew">New password <small>(8+ characters)</small></label><input id="wNew" type="password" autoComplete="new-password" value={pwNew} onChange={e => setPwNew(e.target.value)} /></div>
        </div>
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={changePw}>Change password</button>
        {wmsg && <div className={'msg show ' + wmsg.k}>{wmsg.t}</div>}
      </div>
      <div className="card" hidden={H('system') || limited}><h2>Who can see actual rates</h2><p className="sub">The Owner always can. Others see ₹ ••• for the rate; they still see the rate code, MRP and stock.</p>
        {(['ADMIN', 'STAFF', 'VIEWER'] as const).map(r => (
          <label className="check" key={r} style={{ display: 'block', marginBottom: 8 }}><input type="checkbox" disabled={!isOwner} checked={roles.includes(r)}
            onChange={e => { const n = e.target.checked ? [...roles, r] : roles.filter(x => x !== r); setRoles(n); put({ rateRoles: n }, 'Saved.'); }} /> {r === 'ADMIN' ? 'Admin' : r === 'STAFF' ? 'Staff' : 'Viewer'}</label>))}
        {!isOwner && <p className="hint">Only the Owner can change this.</p>}
      </div>
      <div className="card" hidden={H('system') || limited}><h2>Role-wise screen access</h2><p className="sub">Tick what each role gets. The Owner always has full access.</p>
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Role</th><th>Only Last Rate on scan</th><th>Only Scan screen</th></tr></thead><tbody>
          {(['ADMIN', 'STAFF', 'VIEWER'] as const).map(r => (
            <tr key={r}><td>{r === 'ADMIN' ? 'Admin' : r === 'STAFF' ? 'Staff' : 'Viewer'}</td>
              <td><input type="checkbox" aria-label={r + ' only last rate'} disabled={!isOwner || scanOnly.includes(r)} checked={lastOnly.includes(r) || scanOnly.includes(r)}
                onChange={e => { const n = e.target.checked ? [...lastOnly, r] : lastOnly.filter(x => x !== r); setLastOnly(n); put({ lastRateOnlyRoles: n }, 'Saved.'); }} /></td>
              <td><input type="checkbox" aria-label={r + ' only scan'} disabled={!isOwner} checked={scanOnly.includes(r)}
                onChange={e => { const n = e.target.checked ? [...scanOnly, r] : scanOnly.filter(x => x !== r); setScanOnly(n); put({ scanOnlyRoles: n }, 'Saved.'); }} /></td></tr>))}
        </tbody></table></div>
        <p className="hint"><b>Only Last Rate:</b> scanning shows just the item name and Last Rate (no month, serial, MRP or stock). <b>Only Scan screen:</b> the person sees only the Scan screen (this also shows only Last Rate). The Last Rate itself still follows “Who can see actual rates” and the PIN lock.</p>
        {!isOwner && <p className="hint">Only the Owner can change this.</p>}
      </div>
      <div className="card" hidden={H('security') || limited}><h2>PIN lock</h2><p className="sub">The PIN protects the BLACKSMITH chart, and the actual rates if you turn that on below.</p>
        <div className="fields">
          <div className="field"><label htmlFor="pOld">Current PIN</label><input id="pOld" type="password" inputMode="numeric" maxLength={8} disabled={dis} value={oldPin} onChange={e => setOldPin(e.target.value)} /></div>
          <div className="field"><label htmlFor="pNew">New PIN <small>(4–8 digits)</small></label><input id="pNew" type="password" inputMode="numeric" maxLength={8} disabled={dis} value={newPin} onChange={e => setNewPin(e.target.value)} /></div>
        </div>
        {canEdit && <button className="btn btn-rose" style={{ marginTop: 12 }} onClick={changePin}>Change PIN</button>}
        {pmsg && <div className={'msg show ' + pmsg.k}>{pmsg.t}</div>}
        <hr style={{ margin: '18px 0', border: 0, borderTop: '1px solid #e3ece7' }} />
        <label className="check"><input type="checkbox" disabled={dis} checked={hide} onChange={e => { setHide(e.target.checked); put({ hideRates: e.target.checked }, e.target.checked ? 'Actual rates are now hidden until the PIN is entered.' : 'Actual rates are visible.'); }} /> Hide actual rates everywhere until PIN is entered</label>
        <div className="field" style={{ marginTop: 12, maxWidth: 240 }}><label htmlFor="sAuto">Lock again after (minutes)</label><input id="sAuto" inputMode="numeric" maxLength={3} disabled={dis} value={auto} onChange={e => setAuto(e.target.value.replace(/\D/g, ''))} onBlur={() => put({ autoLock: Number(auto) }, 'Auto-lock saved.')} /></div>
        {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
        {!canEdit && <p className="hint">Only an Owner or Admin can change these settings.</p>}
      </div>
    </div>
  </>);
}
