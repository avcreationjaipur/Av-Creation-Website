'use client';
import { useEffect, useState } from 'react';

export function SettingsView({ canEdit, isOwner }: { canEdit: boolean; isOwner: boolean }) {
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
  return (
    <div className="g2" style={{ alignItems: 'start' }}>
      <div className="card"><h2>Shop</h2><p className="sub">The shop name printed on labels.</p>
        <div className="field"><label htmlFor="sShop">Shop name</label><input id="sShop" maxLength={40} disabled={dis} value={shop} onChange={e => setShop(e.target.value)} /></div>
        {canEdit && <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => put({ shopName: shop }, 'Shop name saved.')}>Save</button>}
      </div>
      <div className="card"><h2>My password</h2><p className="sub">Change the password you sign in with.</p>
        <div className="fields">
          <div className="field"><label htmlFor="wOld">Current password</label><input id="wOld" type="password" autoComplete="current-password" value={pwOld} onChange={e => setPwOld(e.target.value)} /></div>
          <div className="field"><label htmlFor="wNew">New password <small>(8+ characters)</small></label><input id="wNew" type="password" autoComplete="new-password" value={pwNew} onChange={e => setPwNew(e.target.value)} /></div>
        </div>
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={changePw}>Change password</button>
        {wmsg && <div className={'msg show ' + wmsg.k}>{wmsg.t}</div>}
      </div>
      <div className="card"><h2>Who can see actual rates</h2><p className="sub">The Owner always can. Others see ₹ ••• for the rate; they still see the rate code, MRP and stock.</p>
        {(['ADMIN', 'STAFF', 'VIEWER'] as const).map(r => (
          <label className="check" key={r} style={{ display: 'block', marginBottom: 8 }}><input type="checkbox" disabled={!isOwner} checked={roles.includes(r)}
            onChange={e => { const n = e.target.checked ? [...roles, r] : roles.filter(x => x !== r); setRoles(n); put({ rateRoles: n }, 'Saved.'); }} /> {r === 'ADMIN' ? 'Admin' : r === 'STAFF' ? 'Staff' : 'Viewer'}</label>))}
        {!isOwner && <p className="hint">Only the Owner can change this.</p>}
      </div>
      <div className="card"><h2>Role-wise screen access</h2><p className="sub">Tick what each role gets. The Owner always has full access.</p>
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
      <div className="card"><h2>PIN lock</h2><p className="sub">The PIN protects the BLACKSMITH chart, and the actual rates if you turn that on below.</p>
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
  );
}
