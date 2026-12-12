'use client';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';

interface U { id: string; loginId: string; name: string; role: 'OWNER' | 'ADMIN' | 'STAFF' | 'VIEWER'; active: boolean; lastLoginAt: string | null }
const ROLE_NAME = { OWNER: 'Owner', ADMIN: 'Admin', STAFF: 'Staff', VIEWER: 'Viewer' } as const;
const ROLE_HELP = 'Admin: everything except users. Staff: generate, stock, print, delete codes. Viewer: only look.';

export function UsersView() {
  const [users, setUsers] = useState<U[]>([]); const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [f, setF] = useState({ loginId: '', name: '', role: 'STAFF', password: '' });
  const [fr, setFr] = useState(''); const [fs, setFs] = useState(''); const [fq, setFq] = useState('');
  const [reset, setReset] = useState<U | null>(null); const [pw, setPw] = useState('');
  const load = useCallback(async () => { const r = await fetch('/api/users'); if (r.ok) setUsers(await r.json()); }, []);
  useEffect(() => { load(); }, [load]);
  async function call(url: string, method: string, body: unknown, ok: string): Promise<boolean> {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { setMsg({ k: 'success', t: ok }); await load(); return true; }
    setMsg({ k: 'error', t: (await r.json().catch(() => ({}))).error ?? 'Failed.' }); return false;
  }
  async function add() { if (await call('/api/users', 'POST', f, 'User added.')) setF({ loginId: '', name: '', role: 'STAFF', password: '' }); }
  const shown = users.filter(u => (!fr || u.role === fr) && (!fs || (fs === 'on') === u.active) && (!fq || (u.name + ' ' + u.loginId).toLowerCase().includes(fq.toLowerCase())));
  const cnt = (r: string) => users.filter(u => u.role === r).length;
  return (<>
    <div className="kpis">{[['g', 'users', 'Total Users', users.length], ['p', 'check', 'Active', users.filter(u => u.active).length], ['g', 'settings', 'Admins', cnt('ADMIN')], ['p', 'generate', 'Staff', cnt('STAFF')], ['g', 'decode', 'Viewers', cnt('VIEWER')]].map(([c, i, l, v]) => <div className={'kpi ' + c} key={String(l)}><div className="kico"><Icon name={String(i)} size={26} /></div><div><small>{l}</small><b>{v}</b></div></div>)}</div>
    <div className="card">
      <h2>Users &amp; Roles</h2><p className="sub">Create logins for your staff. {ROLE_HELP} Who sees actual rates is set in Settings.</p>
      <div className="toolbar">
        <div className="field"><label htmlFor="ufR">Role</label><select id="ufR" value={fr} onChange={e => setFr(e.target.value)}><option value="">All roles</option>{(['OWNER', 'ADMIN', 'STAFF', 'VIEWER'] as const).map(r => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}</select></div>
        <div className="field"><label htmlFor="ufS">Status</label><select id="ufS" value={fs} onChange={e => setFs(e.target.value)}><option value="">All</option><option value="on">Active</option><option value="off">Switched off</option></select></div>
        <div className="field" style={{ flex: 1, minWidth: 180 }}><label htmlFor="ufQ">Search</label><input id="ufQ" placeholder="Name or login ID…" value={fq} onChange={e => setFq(e.target.value)} /></div>
      </div>
      <div className="tbl-wrap"><table><thead><tr><th>Name</th><th>Login ID</th><th>Role</th><th>Last login</th><th>Status</th><th></th></tr></thead>
        <tbody>{shown.map(u => (
          <tr key={u.id}><td>{u.name}</td><td className="mono">{u.loginId}</td>
            <td>{u.role === 'OWNER' ? <b>Owner</b> : <select value={u.role} onChange={e => call('/api/users?id=' + u.id, 'PATCH', { role: e.target.value }, 'Role changed.')}>{(['ADMIN', 'STAFF', 'VIEWER'] as const).map(r => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}</select>}</td>
            <td className="sub">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'never'}</td>
            <td>{u.active ? 'Active' : <span className="fail">Off</span>}</td>
            <td>{u.role !== 'OWNER' && <><button className="btn btn-outline btn-sm" onClick={() => call('/api/users?id=' + u.id, 'PATCH', { active: !u.active }, u.active ? 'User switched off.' : 'User switched on.')}>{u.active ? 'Switch off' : 'Switch on'}</button> <button className="btn btn-outline btn-sm" onClick={() => { setReset(u); setPw(''); }}>Reset password</button></>}</td></tr>))}</tbody></table></div>
      <h3>Add user</h3>
      <div className="fields">
        <div className="field"><label htmlFor="uName">Name</label><input id="uName" maxLength={60} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label htmlFor="uLogin">Login ID (mobile number)</label><input id="uLogin" inputMode="numeric" maxLength={32} value={f.loginId} onChange={e => setF({ ...f, loginId: e.target.value })} /></div>
        <div className="field"><label htmlFor="uRole">Role</label><select id="uRole" value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="ADMIN">Admin</option><option value="STAFF">Staff</option><option value="VIEWER">Viewer</option></select></div>
        <div className="field"><label htmlFor="uPass">Password <small>(8+ characters)</small></label><input id="uPass" type="text" autoComplete="off" maxLength={100} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={add}>Add user</button>
      {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
      {reset && <Modal title={'Reset password – ' + reset.name} buttons={[{ text: 'Cancel', onClick: () => setReset(null) }, { text: 'Set password', cls: 'btn-primary', onClick: async () => { if (await call('/api/users?id=' + reset.id, 'PATCH', { password: pw }, 'Password changed.')) setReset(null); } }]}>
        <input type="text" autoComplete="off" placeholder="New password (8+ characters)" value={pw} onChange={e => setPw(e.target.value)} style={{ width: '100%' }} /></Modal>}
    </div></>
  );
}
