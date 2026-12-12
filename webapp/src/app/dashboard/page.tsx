import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { ratesVisible } from '@/lib/auth/pin';
import { Shell } from '@/components/Shell';
import { stockTotals, stockOf, formatINR } from '@/lib/core/helpers';
export const dynamic = 'force-dynamic';

const IST = 5.5 * 3600 * 1000;
const startOfTodayIST = () => { const n = Date.now() + IST; return new Date(n - (n % 86400000) - IST); };
const ago = (d: Date) => { const m = Math.round((Date.now() - d.getTime()) / 60000); return m < 1 ? 'now' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };

export default async function Dashboard() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const showRates = await ratesVisible(s);
  const [recs, moves, recent, recentMoves] = await Promise.all([
    db.itemRecord.findMany({ select: { code: true, itemName: true, rate: true, createdAt: true } }),
    db.stockMove.findMany({ select: { code: true, type: true, qty: true, createdAt: true } }),
    db.itemRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { code: true, createdAt: true } }),
    db.stockMove.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { code: true, type: true, qty: true, createdAt: true } }),
  ]);
  const t = stockTotals(moves);
  let pieces = 0, value = 0; const byItem = new Map<string, number>();
  for (const r of recs) { const n = stockOf(r.code, t); pieces += n; value += n * r.rate; byItem.set(r.itemName, (byItem.get(r.itemName) ?? 0) + n); }
  const today = startOfTodayIST(); let tin = 0, tout = 0;
  for (const m of moves) if (m.createdAt >= today) { if (m.type === 'IN') tin += m.qty; else tout += m.qty; }
  const bars = [...byItem.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...bars.map(b => b[1]));
  const feed = [
    ...recent.map(r => ({ at: r.createdAt, text: <>Code created <b className="mono">{r.code}</b></> })),
    ...recentMoves.map(m => ({ at: m.createdAt, text: <><span className={'tag ' + (m.type === 'IN' ? 'in' : 'out')}>{m.type}</span> {m.qty} × <b className="mono">{m.code}</b></> })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 8);
  return (
    <Shell name={s.name} role={s.role}>
      <section className="page">
        <div className="welcome">
          <img src="/logo-mark.png" alt="" width={72} height={40} />
          <div><b>Namaste, {s.name}</b><span>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}</span></div>
        </div>
        <div className="g4" style={{ marginBottom: 18 }}>
          <div className="stat dark"><small>Saved item codes</small><b>{recs.length}</b><span>{recs.length ? 'all time' : 'none yet'}</span></div>
          <div className="stat"><small>Pieces in stock</small><b>{pieces}</b><span>{bars.length} items</span></div>
          <div className="stat"><small>Today stock in / out</small><b>{tin} / {tout}</b><span>pieces</span></div>
          <div className="stat"><small>Stock value (last rate)</small><b>{showRates ? formatINR(value) : '₹ •••'}</b><span>{showRates ? 'at last rate' : 'enter PIN to see'}</span></div>
        </div>
        <div className="g2">
          <div className="card"><h2>Stock by item</h2><p className="sub">Pieces currently in stock for each item name.</p>
            <div className="bars">{bars.length ? bars.map(([n, v]) => <div className="bar" key={n}><span>{n}</span><div className="track"><div className="fill" style={{ width: (v / max * 100) + '%' }} /></div><b>{v}</b></div>) : <p className="sub">No stock yet.</p>}</div></div>
          <div className="card"><h2>Recent activity</h2><p className="sub">Latest codes created and stock movements.</p>
            <ul className="feed">{feed.length ? feed.map((f, i) => <li key={i}><span>{f.text}</span><span className="when">{ago(f.at)}</span></li>) : <li>No activity yet.</li>}</ul></div>
        </div>
        <div className="card"><h2>Quick actions</h2><p className="sub">Jump straight to the job you need.</p>
          <div className="qa"><Link className="btn btn-primary" href="/generate">Generate code</Link><Link className="btn btn-rose" href="/stock">Stock in / out</Link><Link className="btn btn-ghost" href="/decode">Decode code</Link></div></div>
      </section>
    </Shell>
  );
}
