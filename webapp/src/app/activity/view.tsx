'use client';
import { useEffect, useState } from 'react';

interface Row { id: string; action: string; detail: string | null; createdAt: string; user: string }
const LABEL: Record<string, string> = {
  'login.ok': 'Signed in', 'login.fail': 'Wrong password tried', 'password.change': 'Changed password', 'pin.change': 'Changed PIN', 'pin.fail': 'Wrong PIN tried',
  'record.create': 'Created code', 'record.mrp': 'Changed MRP', 'record.delete': 'Deleted code', 'bulk.save': 'Bulk save',
  'stock.in': 'Stock in', 'stock.out': 'Stock out', 'stock.reverse': 'Reversed stock entry',
  'item.create': 'Added item', 'item.delete': 'Deleted item', 'item.restore': 'Restored default items',
  'user.create': 'Added user', 'user.update': 'Changed user', 'settings.update': 'Changed settings', 'rates.roles': 'Changed who sees rates',
  'roles.scanOnlyRoles': 'Changed scan-only roles', 'roles.lastRateOnlyRoles': 'Changed last-rate-only roles', 'photo.set': 'Added photo', 'photo.delete': 'Removed photo',
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
function short(d: string | null) { if (!d) return ''; try { return Object.entries(JSON.parse(d) as Record<string, unknown>).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · '); } catch { return d; } }

export function ActivityView() {
  const [rows, setRows] = useState<Row[]>([]); const [err, setErr] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { fetch('/api/activity?limit=500').then(async r => { if (r.ok) setRows(await r.json()); else setErr('Could not load the activity log.'); }); }, []);
  const shown = rows.filter(r => !q || (r.user + ' ' + (LABEL[r.action] ?? r.action) + ' ' + (r.detail ?? '')).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card">
      <h2>Activity Log</h2><p className="sub">Who did what and when. Latest 500 actions. Entries cannot be edited or deleted.</p>
      <div className="field" style={{ maxWidth: 320 }}><input placeholder="Search user / action / code" value={q} onChange={e => setQ(e.target.value)} aria-label="Search activity" /></div>
      {err && <div className="msg error show">{err}</div>}
      <div className="tbl-wrap"><table className="stack"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id}><td data-l="When">{when(r.createdAt)}</td><td data-l="User">{r.user}</td><td data-l="Action">{LABEL[r.action] ?? r.action}</td><td data-l="Details" className="mono">{short(r.detail)}</td></tr>)}
          {!shown.length && <tr className="empty-row"><td colSpan={4}>No activity.</td></tr>}</tbody></table></div>
    </div>
  );
}
