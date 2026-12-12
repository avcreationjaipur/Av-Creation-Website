'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { printReport } from '@/lib/report-print';

interface Row { id: string; action: string; detail: string | null; createdAt: string; user: string }
const LABEL: Record<string, string> = {
  'login.ok': 'Signed in', 'login.fail': 'Wrong password tried', 'password.change': 'Changed password', 'pin.change': 'Changed PIN', 'pin.fail': 'Wrong PIN tried',
  'record.create': 'Created code', 'record.mrp': 'Changed MRP', 'record.update': 'Changed code details', 'label.print': 'Printed labels', 'location.create': 'Added location', 'location.update': 'Changed location', 'location.delete': 'Deleted location', 'design.create': 'Added design', 'design.update': 'Changed design', 'design.rename': 'Renamed design', 'design.delete': 'Deleted design', 'item.update': 'Changed category', 'record.delete': 'Deleted code', 'bulk.save': 'Bulk save', 'scan': 'Scanned code',
  'stock.in': 'Stock in', 'stock.out': 'Stock out', 'stock.reverse': 'Reversed stock entry',
  'item.create': 'Added item', 'item.delete': 'Deleted item', 'item.restore': 'Restored default items',
  'user.create': 'Added user', 'user.update': 'Changed user', 'settings.update': 'Changed settings', 'rates.roles': 'Changed who sees rates',
  'roles.scanOnlyRoles': 'Changed scan-only roles', 'roles.lastRateOnlyRoles': 'Changed last-rate-only roles', 'photo.set': 'Added photo', 'photo.delete': 'Removed photo',
};
const MODULE: Record<string, string> = { login: 'Login', password: 'Security', pin: 'Security', record: 'Barcodes', bulk: 'Barcodes', scan: 'Scan', stock: 'Stock', item: 'Items', user: 'Users', settings: 'Settings', rates: 'Settings', roles: 'Settings', photo: 'Items', design: 'Items', location: 'Settings' };
const modOf = (a: string) => MODULE[a.split('.')[0]] ?? 'Other';
const bad = (a: string) => a.endsWith('.fail') || a === 'record.delete' || a === 'item.delete' || a === 'stock.reverse';
const label = (a: string) => LABEL[a] ?? a;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const IST = 5.5 * 3600 * 1000, DAY = 86400000;
const ymd = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const pairs = (d: string | null): [string, string][] => { if (!d) return []; try { return Object.entries(JSON.parse(d) as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]); } catch { return [['detail', d]]; } };
const short = (d: string | null) => pairs(d).map(([k, v]) => `${k}: ${v}`).join(' · ');
const PER = 15;

export function ActivityView() {
  const [rows, setRows] = useState<Row[]>([]); const [err, setErr] = useState(''); const [loaded, setLoaded] = useState(false);
  const [from, setFrom] = useState(ymd(Date.now() - 6 * DAY)); const [to, setTo] = useState(ymd(Date.now()));
  const [user, setUser] = useState(''); const [mod, setMod] = useState(''); const [act, setAct] = useState(''); const [q, setQ] = useState(''); const [tab, setTab] = useState<'all' | 'warn'>('all');
  const [page, setPage] = useState(1); const [sel, setSel] = useState<Row | null>(null);
  const load = useCallback(async () => { setErr(''); const r = await fetch(`/api/activity?limit=2000&from=${from}&to=${to}`); if (r.ok) setRows(await r.json()); else setErr('Could not load the activity log.'); setLoaded(true); }, [from, to]);
  useEffect(() => { load(); }, [load]);
  const users = useMemo(() => [...new Set(rows.map(r => r.user))].sort(), [rows]);
  const acts = useMemo(() => [...new Set(rows.map(r => r.action))].sort(), [rows]);
  const shown = useMemo(() => rows.filter(r => (!user || r.user === user) && (!mod || modOf(r.action) === mod) && (!act || r.action === act) && (tab === 'all' || bad(r.action))
    && (!q || (r.user + ' ' + label(r.action) + ' ' + (r.detail ?? '')).toLowerCase().includes(q.toLowerCase()))), [rows, user, mod, act, q, tab]);
  useEffect(() => setPage(1), [user, mod, act, q, tab, from, to]);
  const pages = Math.max(1, Math.ceil(shown.length / PER)); const cur = Math.min(page, pages); const slice = shown.slice((cur - 1) * PER, cur * PER);
  const pageNums = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - cur) <= 2);
  const kpi = useMemo(() => ({ total: rows.length, users: new Set(rows.map(r => r.user)).size, logins: rows.filter(r => r.action === 'login.ok').length, warn: rows.filter(r => bad(r.action)).length, stock: rows.filter(r => r.action.startsWith('stock.')).length }), [rows]);
  const head = ['Date & Time', 'User', 'Module', 'Action', 'Details'];
  const body = () => shown.map(r => [when(r.createdAt), r.user, modOf(r.action), label(r.action), short(r.detail)]);
  const cards = [{ c: 'g', ico: 'activity', l: 'Total Activities', v: kpi.total }, { c: 'p', ico: 'users', l: 'Active Users', v: kpi.users }, { c: 'g', ico: 'check', l: 'Sign-ins', v: kpi.logins }, { c: 'p', ico: 'stock', l: 'Stock Entries', v: kpi.stock }, { c: 'g', ico: 'alert', l: 'Warnings', v: kpi.warn }];
  return (
    <>
      <div className="kpis">{cards.map(c => <div className={'kpi ' + c.c} key={c.l}><div className="kico"><Icon name={c.ico} size={26} /></div><div><small>{c.l}</small><b>{c.v.toLocaleString('en-IN')}</b></div></div>)}</div>
      <div className="card">
        <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All Activity</button><button role="tab" aria-selected={tab === 'warn'} className={tab === 'warn' ? 'on' : ''} onClick={() => setTab('warn')}>Warnings &amp; Deletes</button></div>
        <div className="toolbar">
          <div className="field"><label htmlFor="aFrom">From</label><input id="aFrom" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="aTo">To</label><input id="aTo" type="date" value={to} min={from} max={ymd(Date.now())} onChange={e => setTo(e.target.value)} /></div>
          <div className="field"><label htmlFor="aUser">User</label><select id="aUser" value={user} onChange={e => setUser(e.target.value)}><option value="">All users</option>{users.map(u => <option key={u}>{u}</option>)}</select></div>
          <div className="field"><label htmlFor="aMod">Module</label><select id="aMod" value={mod} onChange={e => setMod(e.target.value)}><option value="">All modules</option>{[...new Set(Object.values(MODULE))].sort().map(m => <option key={m}>{m}</option>)}</select></div>
          <div className="field"><label htmlFor="aAct">Action</label><select id="aAct" value={act} onChange={e => setAct(e.target.value)}><option value="">All actions</option>{acts.map(a => <option key={a} value={a}>{label(a)}</option>)}</select></div>
          <div className="field" style={{ flex: 1, minWidth: 180 }}><label htmlFor="aQ">Search</label><input id="aQ" placeholder="User / action / code…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn btn-ghost" onClick={() => { setUser(''); setMod(''); setAct(''); setQ(''); setTab('all'); setFrom(ymd(Date.now() - 6 * DAY)); setTo(ymd(Date.now())); }}>Reset</button>
          <button className="btn btn-rose" onClick={() => downloadCsv('av-activity-log.csv', head, body())}>Export CSV</button>
          <button className="btn btn-outline" onClick={() => printReport('Activity Log', head, body(), 'AV Creation')}>Print / PDF</button>
        </div>
        <p className="sub">Entries cannot be edited or deleted. Showing up to 2000 entries for the dates chosen; times are India time.</p>
        {err && <div className="msg error show">{err}</div>}
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>Date &amp; Time</th><th>User</th><th>Module</th><th>Action</th><th>Details</th><th></th></tr></thead>
          <tbody>{slice.map(r => <tr key={r.id}><td data-l="When">{when(r.createdAt)}</td><td data-l="User">{r.user}</td><td data-l="Module">{modOf(r.action)}</td>
            <td data-l="Action"><span className={'pill ' + (bad(r.action) ? 'rose' : 'green')}>{label(r.action)}</span></td><td data-l="Details" className="mono">{short(r.detail)}</td>
            <td><button className="iconbtn" title="View details" onClick={() => setSel(r)}><Icon name="decode" size={16} /></button></td></tr>)}
            {!slice.length && <tr className="empty-row"><td colSpan={6}>{loaded ? 'No activity for these filters.' : 'Loading…'}</td></tr>}</tbody></table></div>
        <div className="pager"><span>Showing {shown.length ? (cur - 1) * PER + 1 : 0} to {Math.min(cur * PER, shown.length)} of {shown.length} entries</span>
          <div className="pg"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page">«</button>
            {pageNums.map((n, i) => <span key={n} style={{ display: 'contents' }}>{i > 0 && n - pageNums[i - 1] > 1 && <button disabled>…</button>}<button className={n === cur ? 'on' : ''} onClick={() => setPage(n)}>{n}</button></span>)}
            <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page">»</button></div></div>
      </div>
      {sel && <div className="drawer-scrim" onClick={() => setSel(null)}><aside className="drawer" onClick={e => e.stopPropagation()} role="dialog" aria-label="Log details">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>Log Details</h2><button className="iconbtn" aria-label="Close" onClick={() => setSel(null)}>✕</button></div>
        <dl className="kv2 kvdl"><dt>Action</dt><dd>{label(sel.action)}</dd><dt>Module</dt><dd>{modOf(sel.action)}</dd><dt>User</dt><dd>{sel.user}</dd><dt>Date &amp; time</dt><dd>{when(sel.createdAt)}</dd><dt>Reference</dt><dd className="mono">{sel.id}</dd>
          {pairs(sel.detail).map(([k, v]) => [<dt key={'k' + k}>{k}</dt>, <dd key={'v' + k} className="mono">{v}</dd>])}</dl>
      </aside></div>}
    </>
  );
}
