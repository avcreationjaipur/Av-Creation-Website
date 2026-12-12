import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { ratesVisible } from '@/lib/auth/pin';
import { Shell } from '@/components/Shell';
import { Icon } from '@/components/icons';
import { ScanTile } from '@/components/ScanTile';
import { StockChart, type Day } from '@/components/StockChart';
import { stockTotals, stockOf, formatINR } from '@/lib/core/helpers';
export const dynamic = 'force-dynamic';

const IST = 5.5 * 3600 * 1000, DAY = 86400000;
const dayKey = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const startOfTodayIST = () => { const n = Date.now() + IST; return new Date(n - (n % DAY) - IST); };
const when = (d: Date) => d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const ACTS: Record<string, [string, string]> = { 'record.create': ['Barcode Generated', 'pink'], 'bulk.save': ['Bulk Generated', 'pink'], 'stock.in': ['Stock In', 'green'], 'stock.out': ['Stock Out', 'pink'], 'stock.reverse': ['Stock Reversed', 'green'] };

export default async function Dashboard() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const showRates = await ratesVisible(s);
  const today = startOfTodayIST(); const monthStart = new Date(Date.UTC(new Date(Date.now() + IST).getUTCFullYear(), new Date(Date.now() + IST).getUTCMonth(), 1) - IST);
  const [recs, moves, itemNames, logs, users, itemRows] = await Promise.all([
    db.itemRecord.findMany({ select: { code: true, itemCode: true, itemName: true, rate: true, minStock: true, createdAt: true } }),
    db.stockMove.findMany({ select: { code: true, type: true, qty: true, createdAt: true } }),
    db.item.count({ where: { active: true } }),
    db.auditLog.findMany({ where: { action: { in: Object.keys(ACTS) } }, orderBy: { createdAt: 'desc' }, take: 6 }),
    db.user.findMany({ select: { id: true, name: true } }),
    db.item.findMany({ select: { code: true, minStock: true } }),
  ]);
  const minOf = new Map(itemRows.map(i => [i.code, i.minStock]));
  const t = stockTotals(moves); const nameOf = new Map(recs.map(r => [r.code, r.itemName]));
  let pieces = 0, value = 0, low = 0;
  for (const r of recs) { const n = stockOf(r.code, t); pieces += n; value += n * r.rate; if (n > 0 && n <= (r.minStock ?? minOf.get(r.itemCode) ?? 2)) low++; }
  const codesToday = recs.filter(r => r.createdAt >= today).length;
  const codesYest = recs.filter(r => r.createdAt >= new Date(today.getTime() - DAY) && r.createdAt < today).length;
  const delta = codesYest ? Math.round(((codesToday - codesYest) / codesYest) * 100) : null;
  // last 30 days of movements (IST days)
  const days: Day[] = []; const idx = new Map<string, Day>();
  for (let i = 29; i >= 0; i--) { const ts = Date.now() - i * DAY; const d = new Date(ts + IST); const o = { label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }), in: 0, out: 0 }; days.push(o); idx.set(dayKey(ts), o); }
  for (const m of moves) { const o = idx.get(dayKey(m.createdAt.getTime())); if (o) { if (m.type === 'IN') o.in += m.qty; else o.out += m.qty; } }
  // top selling = most pieces taken out this month, by item name
  const sold = new Map<string, number>();
  for (const m of moves) if (m.type === 'OUT' && m.createdAt >= monthStart) { const n = nameOf.get(m.code); if (n) sold.set(n, (sold.get(n) ?? 0) + m.qty); }
  const top = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5); const totalSold = [...sold.values()].reduce((a, b) => a + b, 0);
  const who = new Map(users.map(u => [u.id, u.name]));
  const feed = logs.map(l => { let d: Record<string, unknown> = {}; try { d = JSON.parse(String(l.detail ?? '{}')); } catch { /* none */ } const code = typeof d.code === 'string' ? d.code : ''; return { id: l.id, at: l.createdAt, act: ACTS[l.action], code, item: code ? nameOf.get(code) ?? '' : l.action === 'bulk.save' ? String(d.item ?? '') : '', user: l.userId ? who.get(l.userId) ?? '' : '' }; });
  const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }), weekday = new Date().toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' });
  const kpi = [
    { k: 'g', ico: 'generate', l: 'Total Items', v: recs.length.toLocaleString('en-IN'), sub: `${itemNames} item names` },
    { k: 'p', ico: 'stock', l: 'Total Pieces', v: pieces.toLocaleString('en-IN'), sub: 'in stock now' },
    { k: 'g', ico: 'rupee', l: 'Stock Value', v: showRates ? formatINR(value) : '₹ •••', sub: showRates ? 'at last rate' : 'rates hidden' },
    { k: 'p', ico: 'print', l: 'Today Barcodes', v: String(codesToday), sub: delta === null ? 'created today' : `${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta)}% vs yesterday` },
    { k: 'g', ico: 'alert', l: 'Low Stock Alert', v: String(low), sub: 'at or below item minimum' },
  ];
  return (
    <Shell name={s.name} role={s.role}>
      <section className="page dash">
        <div className="hero">
          <div className="hero-txt"><h2>Welcome Back, {s.name}!</h2><p>Smart Barcode • Smart Inventory • Smart Business</p></div>
          <svg className="hero-art" viewBox="0 0 400 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <g fill="none" stroke="#c9a85c" strokeWidth="1.2" opacity=".55">
              <path d="M20 110V70h30v40M30 70c0-14 10-14 10-28 0 14 10 14 10 28M60 110V60h40v50M70 60c0-18 10-18 10-36 0 18 10 18 10 36M110 110V76h30v34M170 110V50h60v60M180 50c0-22 20-22 20-44 0 22 20 22 20 44M240 110V66h36v44M285 110V72h28v38M320 110V58h40v50M330 58c0-16 10-16 10-32 0 16 10 16 10 32M370 110V80h30v30" />
              <path d="M80 110v-18a8 8 0 0116 0v18M190 110v-24a10 10 0 0120 0v24M335 110v-18a8 8 0 0116 0v18" />
            </g>
          </svg>
          <div className="hero-brand"><b>AV Creation</b><span>Tradition Meets Technology</span></div>
          <div className="hero-date"><Icon name="records" size={20} /><div><b>{dateStr}</b><span>{weekday}</span></div></div>
        </div>
        <div className="kpis">{kpi.map(c => <div className={'kpi ' + c.k} key={c.l}><div className="kico"><Icon name={c.ico} size={26} /></div><div><small>{c.l}</small><b>{c.v}</b><span>{c.sub}</span></div></div>)}</div>
        <div className="dgrid">
          <div className="card"><h2><Icon name="chart" size={20} /> Stock Overview</h2><StockChart days={days} /></div>
          <div className="card"><h2><Icon name="activity" size={20} /> Quick Actions</h2>
            <div className="tiles">
              <Link className="tile g" href="/generate"><Icon name="generate" size={26} /><span>Generate Barcode</span></Link>
              <ScanTile className="tile p" />
              <Link className="tile g" href="/stock?mode=IN"><Icon name="in" size={26} /><span>Stock In</span></Link>
              <Link className="tile p" href="/stock?mode=OUT"><Icon name="out" size={26} /><span>Stock Out</span></Link>
              <Link className="tile g" href="/labels"><Icon name="labels" size={26} /><span>Label Settings</span></Link>
              <Link className="tile p" href="/bulk"><Icon name="print" size={26} /><span>Print Labels</span></Link>
            </div></div>
          <div className="card"><div className="card-head"><h2><Icon name="activity" size={20} /> Recent Activity</h2>{(s.role === 'OWNER' || s.role === 'ADMIN') && <Link className="more" href="/activity">View All →</Link>}</div>
            <div className="tbl-wrap"><table className="stack"><thead><tr><th>Time</th><th>Activity</th><th>Item</th><th>Code</th><th>User</th></tr></thead><tbody>
              {feed.map(f => <tr key={f.id}><td data-l="Time">{when(f.at)}</td><td data-l="Activity"><span className={'pill ' + f.act[1]}>{f.act[0]}</span></td><td data-l="Item">{f.item || '—'}</td><td className="mono" data-l="Code">{f.code || '—'}</td><td data-l="User">{f.user || '—'}</td></tr>)}
              {!feed.length && <tr className="empty-row"><td colSpan={5}>No activity yet.</td></tr>}</tbody></table></div></div>
          <div className="card"><h2><Icon name="trophy" size={20} /> Top Selling Items <small className="sub">This month</small></h2>
            <ol className="top">{top.map(([n, v], i) => { const pct = totalSold ? Math.round((v / totalSold) * 100) : 0; return <li key={n}><span className="rank">{i + 1}</span><span className="nm">{n}</span><div className="track"><div className="fill" style={{ width: pct + '%' }} /></div><span className="pc">{pct}%</span><b>{v} pcs</b></li>; })}</ol>
            {!top.length && <p className="sub">No stock out recorded this month yet.</p>}</div>
        </div>
      </section>
    </Shell>
  );
}
