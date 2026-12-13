'use client';
import { initials } from '@/lib/format';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';
import { PageActions } from '@/components/PageActions';
import { PERMISSIONS, PERM_GROUPS, ALL_PERMISSIONS, type Permission, type Role } from '@/lib/auth/roles';

interface U { id: string; loginId: string; name: string; role: 'OWNER' | 'ADMIN' | 'STAFF' | 'VIEWER'; customRole: string | null; email: string | null; active: boolean; lastLoginAt: string | null }
interface CR { name: string; baseRole: string; perms: Permission[]; users: number }
interface Log { id: string; action: string; createdAt: string; user: string; ip?: string | null; device?: string | null; detail: string | null }
const BUILTIN = { OWNER: 'Owner', ADMIN: 'Admin', STAFF: 'Staff', VIEWER: 'Viewer' } as const;
const roleOf = (u: U) => u.customRole ?? BUILTIN[u.role];
const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }) : 'never';
const LOGIN_LABEL: Record<string, string> = { 'login.ok': 'Signed in', 'login.fail': 'Wrong password tried' };
const SUGGEST = ['Purchase', 'Stock', 'Barcode', 'Sales', 'Reports', 'Operator'];
type Tab = 'users' | 'roles' | 'log';

export function UsersView() {
  const [tab, setTab] = useState<Tab>('users'); const [users, setUsers] = useState<U[]>([]); const [roles, setRoles] = useState<CR[]>([]); const [logs, setLogs] = useState<Log[]>([]);
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [f, setF] = useState({ loginId: '', name: '', role: 'STAFF', email: '', password: '' }); const [addOpen, setAddOpen] = useState(false);
  const [fr, setFr] = useState(''); const [fs, setFs] = useState(''); const [fq, setFq] = useState('');
  const [reset, setReset] = useState<U | null>(null); const [pw, setPw] = useState(''); const [edit, setEdit] = useState<U | null>(null);
  const [selRole, setSelRole] = useState('ADMIN'); const [draft, setDraft] = useState<Permission[]>([]); const [newName, setNewName] = useState('');
  const load = useCallback(async () => { const [a, b] = await Promise.all([fetch('/api/users'), fetch('/api/roles')]); if (a.ok) setUsers(await a.json()); if (b.ok) setRoles(await b.json()); }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === 'log') fetch('/api/activity?limit=500&from=2020-01-01&to=2099-12-31').then(r => r.ok ? r.json() : []).then((l: Log[]) => setLogs(l.filter(x => x.action.startsWith('login.')))); }, [tab]);
  const custom = roles.find(r => r.name === selRole) ?? null;
  const isBuiltin = selRole === 'ADMIN' || selRole === 'STAFF' || selRole === 'VIEWER';
  const [bp, setBp] = useState<Record<string, Permission[]>>({});
  const [modes, setModes] = useState<{ scan: string[]; last: string[] }>({ scan: [], last: [] }); // screen limits set in Settings → System Settings
  useEffect(() => { fetch('/api/settings').then(r => r.ok ? r.json() : null).then(j => j && setModes({ scan: j.scanOnlyRoles ?? [], last: j.lastRateOnlyRoles ?? [] })).catch(() => {}); }, []);
  useEffect(() => { fetch('/api/roles/builtin').then(r => r.ok ? r.json() : null).then(j => j && setBp(j)); }, []);
  useEffect(() => { setDraft(custom ? custom.perms : isBuiltin ? bp[selRole] ?? PERMISSIONS[selRole as Role] : []); }, [custom?.name, roles.length, selRole, bp]); // eslint-disable-line react-hooks/exhaustive-deps
  async function call(url: string, method: string, body: unknown, ok: string): Promise<boolean> {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (r.ok) { setMsg({ k: 'success', t: ok }); await load(); return true; }
    setMsg({ k: 'error', t: (await r.json().catch(() => ({}))).error ?? 'Failed.' }); return false;
  }
  async function add() { if (await call('/api/users', 'POST', f, 'User added.')) { setF({ loginId: '', name: '', role: 'STAFF', email: '', password: '' }); setAddOpen(false); } }
  const shown = users.filter(u => (!fr || roleOf(u) === fr) && (!fs || (fs === 'on') === u.active) && (!fq || (u.name + ' ' + u.loginId + ' ' + (u.email ?? '')).toLowerCase().includes(fq.toLowerCase())));
  const roleNames = useMemo(() => ['Owner', 'Admin', 'Staff', 'Viewer', ...roles.map(r => r.name)], [roles]);
  const toggle = (p: Permission) => setDraft(d => d.includes(p) ? d.filter(x => x !== p) : [...d, p]);
  const cards = [['g', 'users', 'Total Users', users.length], ['p', 'shield', 'Total Roles', 4 + roles.length], ['g', 'check', 'Active', users.filter(u => u.active).length], ['p', 'lock', 'Inactive', users.filter(u => !u.active).length], ['g', 'key', 'Total Permissions', ALL_PERMISSIONS.length]];
  const isOwnerRole = selRole === 'OWNER'; const fixed = isOwnerRole || !!custom && (custom.perms as string[]).includes('scan.only'); // nothing to tick for these
  const shownPerms = isOwnerRole ? ALL_PERMISSIONS : draft;
  return (<>
    <PageActions>
      <button className="btn btn-soft" onClick={() => setTab('log')}><Icon name="clock" size={16} /> Access Log</button>
      <button className="btn btn-rose" onClick={() => { setAddOpen(true); setTab('users'); }}><Icon name="plus" size={16} /> Add User</button>
    </PageActions>
    <div className="kpis">{cards.map(([c, i, l, v]) => <div className={'kpi ' + c} key={String(l)}><div className="kico"><Icon name={String(i)} size={26} /></div><div><small>{l}</small><b>{v}</b></div></div>)}</div>
    {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
    <div className="tabs wide" role="tablist">{([['users', 'Users'], ['roles', 'Roles & Permissions'], ['log', 'Access Log']] as [Tab, string][]).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

    {tab === 'users' && <div className="card">
      <div className="toolbar">
        <div className="field" style={{ flex: 1, minWidth: 180 }}><label htmlFor="ufQ">Search</label><input id="ufQ" placeholder="Name, mobile or email…" value={fq} onChange={e => setFq(e.target.value)} /></div>
        <div className="field"><label htmlFor="ufR">Role</label><select id="ufR" value={fr} onChange={e => setFr(e.target.value)}><option value="">All roles</option>{roleNames.map(r => <option key={r}>{r}</option>)}</select></div>
        <div className="field"><label htmlFor="ufS">Status</label><select id="ufS" value={fs} onChange={e => setFs(e.target.value)}><option value="">All</option><option value="on">Active</option><option value="off">Switched off</option></select></div>
      </div>
      <div className="tbl-wrap"><table className="stack"><thead><tr><th>User</th><th>Role</th><th>Mobile</th><th>Email</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead>
        <tbody>{shown.map(u => (
          <tr key={u.id}><td data-l="User"><span className="av-mini">{initials(u.name)}</span> <b>{u.name}</b></td>
            <td data-l="Role"><span className={'pill ' + (u.role === 'OWNER' ? 'green' : 'rose')}>{roleOf(u)}</span></td>
            <td data-l="Mobile" className="mono">{u.loginId}</td><td data-l="Email">{u.email ?? '—'}</td>
            <td data-l="Status">{u.active ? <span className="pill green">Active</span> : <span className="pill rose">Off</span>}</td>
            <td data-l="Last login" className="sub">{when(u.lastLoginAt)}</td>
            <td data-l="">{u.role !== 'OWNER' && <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
              <button className="iconbtn" title="Edit role / email" aria-label="Edit" onClick={() => setEdit(u)}><Icon name="edit" size={16} /></button>
              <button className="iconbtn" title={u.active ? 'Lock (switch off)' : 'Unlock (switch on)'} aria-label="Lock or unlock" onClick={() => call('/api/users?id=' + u.id, 'PATCH', { active: !u.active }, u.active ? 'User switched off.' : 'User switched on.')}><Icon name="lock" size={16} /></button>
              <button className="iconbtn" title="Reset password" aria-label="Reset password" onClick={() => { setReset(u); setPw(''); }}><Icon name="key" size={16} /></button></div>}</td></tr>))}
          {!shown.length && <tr className="empty-row"><td colSpan={7}>No users.</td></tr>}</tbody></table></div>
      <p className="sub">A user cannot be deleted because every action they did stays in the Activity Log; switch them off (lock) instead.</p>
    </div>}

    {tab === 'roles' && <div className="card">
      <div className="fields">
        <div className="field"><label htmlFor="rSel">Select Role</label><select id="rSel" value={selRole} onChange={e => setSelRole(e.target.value)}>
          <option value="OWNER">Owner (full access – fixed)</option><option value="ADMIN">Admin (built-in)</option><option value="STAFF">Staff (built-in)</option><option value="VIEWER">Viewer (built-in)</option>{roles.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}</select></div>
        <div className="field"><label htmlFor="rNew">Add Role</label><div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}><input id="rNew" list="rSug" maxLength={30} placeholder="e.g. Purchase" value={newName} onChange={e => setNewName(e.target.value)} />
          <datalist id="rSug">{SUGGEST.filter(s => !roles.some(r => r.name === s)).map(s => <option key={s} value={s} />)}</datalist>
          <button className="btn btn-soft" onClick={async () => { if (await call('/api/roles', 'POST', { name: newName, perms: ['record.read', 'stock.read'] }, 'Role added. Tick its permissions and press Save Permissions.')) { setSelRole(newName.trim()); setNewName(''); } }}><Icon name="plus" size={15} /> Add</button></div></div>
      </div>
      {!roles.some(r => (r.perms as string[]).includes('scan.only')) && <div className="msg info show" style={{ marginTop: 12 }}>
        <b>Scanner role</b> – only Camera Scan, USB Scanner and Enter Code. After a scan it shows just that product's details with the <b>Last Rate highlighted</b>. Nothing else is visible.{' '}
        <button className="btn btn-soft btn-sm" style={{ marginLeft: 8 }} onClick={async () => { if (await call('/api/roles', 'POST', { name: 'Scanner', perms: ['scan.only'] }, 'Scanner role added. Now choose it when you add a user.')) setSelRole('Scanner'); }}><Icon name="plus" size={15} /> Create Scanner role</button></div>}
      {custom && (custom.perms as string[]).includes('scan.only') && <p className="sub" style={{ marginTop: 12 }}><b>Scan-only role.</b> Users with this role see only the scan screen (Camera Scan, USB Scanner, Enter Code) and, after a scan, the details of that product with the Last Rate highlighted. Their permissions are fixed.</p>}
      <h3 style={{ marginTop: 14 }}>Module Permissions</h3>
      {isOwnerRole && <p className="sub"><b>Owner</b> – always has every permission, including Users &amp; Roles, Rate Chart and Settings. This cannot be changed, so the shop can never be locked out.</p>}
      {isBuiltin && (modes.scan.includes(selRole) || modes.last.includes(selRole)) && <div className="msg error show" style={{ marginTop: 10 }}>
        <b>{BUILTIN[selRole as keyof typeof BUILTIN]}</b> is set to <b>{modes.scan.includes(selRole) ? 'Only Scan screen' : 'Only Last Rate on scan'}</b> in Settings → System Settings → Role-wise screen access, so these users see only the scan screen, whatever is ticked below. Untick it there to give them the full menu.</div>}
      {isBuiltin && <p className="sub">Tick what this role can do, then press Save Permissions. The Owner always has full access. (Start: Admin – everything except users, Staff – generate, stock, print, delete codes, Viewer – only look.)</p>}
      <div className="permgrid">{PERM_GROUPS.map(g => <div className="permrow" key={g.module}><b>{g.module}</b><div className="row" style={{ gap: 14 }}>
        {g.items.map(i => <label className="chk" key={i.key}><input type="checkbox" disabled={fixed} checked={shownPerms.includes(i.key)} onChange={() => toggle(i.key)} /> {i.label}</label>)}</div></div>)}
        <div className="permrow"><b>Users &amp; Roles</b>{isOwnerRole ? <label className="chk"><input type="checkbox" disabled checked /> Manage users &amp; roles</label> : <span className="sub">Owner only – cannot be given to any other role.</span>}</div></div>
      {isBuiltin && <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <button className="btn btn-rose" onClick={async () => { if (await call('/api/roles/builtin', 'POST', { role: selRole, perms: draft }, 'Permissions saved. Users of this role get them from their next page load.')) setBp(b => ({ ...b, [selRole]: draft })); }}><Icon name="check" size={16} /> Save Permissions</button>
        <button className="btn btn-soft" onClick={async () => { if (confirm('Go back to the original permissions of this role?') && await call('/api/roles/builtin', 'POST', { role: selRole, reset: true }, 'Back to the original permissions.')) { setBp(b => ({ ...b, [selRole]: PERMISSIONS[selRole as Role].filter(p => p !== 'user.manage') })); } }}>Reset to original</button></div>}
      {custom && <div className="row" style={{ marginTop: 14, gap: 8 }}>
        {!(custom.perms as string[]).includes('scan.only') && <button className="btn btn-rose" onClick={() => call('/api/roles', 'POST', { name: custom.name, perms: draft }, 'Permissions saved.')}><Icon name="check" size={16} /> Save Permissions</button>}
        <button className="btn btn-soft" disabled={custom.users > 0} title={custom.users ? 'Users still have this role' : ''} onClick={async () => { if (confirm(`Delete role "${custom.name}"?`) && await call('/api/roles?name=' + encodeURIComponent(custom.name), 'DELETE', undefined, 'Role deleted.')) setSelRole('ADMIN'); }}><Icon name="trash" size={16} /> Delete Role</button>
        <span className="sub">{custom.users} user(s) have this role.</span></div>}
    </div>}

    {tab === 'log' && <div className="card"><h2>Access Log</h2><p className="sub">Sign-ins and wrong-password tries (latest 500).</p>
      <div className="tbl-wrap"><table className="stack"><thead><tr><th>Date &amp; Time</th><th>User</th><th>Event</th><th>IP Address</th><th>Device / Browser</th></tr></thead>
        <tbody>{logs.map(l => <tr key={l.id}><td data-l="When">{when(l.createdAt)}</td><td data-l="User">{l.user === '—' ? (() => { try { return JSON.parse(l.detail ?? '{}').loginId ?? '—'; } catch { return '—'; } })() : l.user}</td><td data-l="Event"><span className={'pill ' + (l.action === 'login.ok' ? 'green' : 'rose')}>{LOGIN_LABEL[l.action] ?? l.action}</span></td><td data-l="IP" className="mono">{l.ip ?? '—'}</td><td data-l="Device">{l.device ?? '—'}</td></tr>)}
          {!logs.length && <tr className="empty-row"><td colSpan={5}>No sign-ins recorded.</td></tr>}</tbody></table></div></div>}

    {addOpen && <Modal title="Add User" buttons={[{ text: 'Cancel', onClick: () => setAddOpen(false) }, { text: 'Add user', cls: 'btn-primary', onClick: add }]}>
      <div className="fields">
        <div className="field"><label htmlFor="uName">Name</label><input id="uName" maxLength={60} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label htmlFor="uLogin">Mobile (login ID)</label><input id="uLogin" inputMode="numeric" maxLength={32} value={f.loginId} onChange={e => setF({ ...f, loginId: e.target.value })} /></div>
        <div className="field"><label htmlFor="uEmail">Email (optional)</label><input id="uEmail" autoComplete="off" type="email" maxLength={120} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label htmlFor="uRole">Role</label><select id="uRole" value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="ADMIN">Admin</option><option value="STAFF">Staff</option><option value="VIEWER">Viewer</option>{roles.map(r => <option key={r.name}>{r.name}</option>)}</select></div>
        <div className="field"><label htmlFor="uPass">Password <small>(8+ characters)</small></label><input id="uPass" type="text" autoComplete="off" maxLength={100} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
      </div></Modal>}
    {edit && <EditUser u={edit} roles={roles} onClose={() => setEdit(null)} onSave={async b => { if (await call('/api/users?id=' + edit.id, 'PATCH', b, 'User updated.')) setEdit(null); }} />}
    {reset && <Modal title={'Reset password – ' + reset.name} buttons={[{ text: 'Cancel', onClick: () => setReset(null) }, { text: 'Set password', cls: 'btn-primary', onClick: async () => { if (await call('/api/users?id=' + reset.id, 'PATCH', { password: pw }, 'Password changed.')) setReset(null); } }]}>
      <input type="text" autoComplete="off" placeholder="New password (8+ characters)" value={pw} onChange={e => setPw(e.target.value)} style={{ width: '100%' }} /></Modal>}
  </>);
}

function EditUser({ u, roles, onClose, onSave }: { u: U; roles: CR[]; onClose: () => void; onSave: (b: { name: string; role: string; email: string }) => void }) {
  const [name, setName] = useState(u.name); const [role, setRole] = useState(u.customRole ?? u.role); const [email, setEmail] = useState(u.email ?? '');
  return <Modal title={'Edit – ' + u.name} buttons={[{ text: 'Cancel', onClick: onClose }, { text: 'Save', cls: 'btn-primary', onClick: () => onSave({ name, role, email }) }]}>
    <div className="fields"><div className="field"><label htmlFor="eName">Name</label><input id="eName" maxLength={60} value={name} onChange={e => setName(e.target.value)} /></div>
      <div className="field"><label htmlFor="eRole">Role</label><select id="eRole" value={role} onChange={e => setRole(e.target.value)}><option value="ADMIN">Admin</option><option value="STAFF">Staff</option><option value="VIEWER">Viewer</option>{roles.map(r => <option key={r.name}>{r.name}</option>)}</select></div>
      <div className="field"><label htmlFor="eMail">Email</label><input id="eMail" autoComplete="off" type="email" maxLength={120} value={email} onChange={e => setEmail(e.target.value)} /></div></div></Modal>;
}
