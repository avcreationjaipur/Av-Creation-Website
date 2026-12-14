import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { ratesVisible } from '@/lib/auth/pin';
import { Shell } from '@/components/Shell';
import { Icon } from '@/components/icons';
import { Spark } from '@/components/Spark';
import { ScanTile } from '@/components/ScanTile';
import { StockChart, type Day } from '@/components/StockChart';
import { stockTotals, stockOf, formatINR } from '@/lib/core/helpers';
import { branchScope } from '@/lib/branch';
import { getBrand } from '@/lib/brand';
import { LiveClock } from '@/components/LiveClock';
import { TvMode } from '@/components/TvMode';
import { IST, DAY } from '@/lib/format';
export const dynamic = 'force-dynamic';

const dayKey = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const startOfDay = (d: Date) => { const n = d.getTime() + IST; return new Date(n - (n % DAY) - IST); };
const startOfTodayIST = () => { const n = Date.now() + IST; return new Date(n - (n % DAY) - IST); };
const when = (d: Date) => d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const ACTS: Record<string, [string, string]> = { 'record.create': ['Barcode Generated', 'pink'], 'bulk.save': ['Bulk Generated', 'pink'], 'stock.in': ['Stock In', 'green'], 'stock.out': ['Stock Out', 'pink'], 'stock.reverse': ['Stock Reversed', 'green'] };

export default async function Dashboard() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const showRates = await ratesVisible(s);
  const today = startOfTodayIST(); const monthStart = new Date(Date.UTC(new Date(Date.now() + IST).getUTCFullYear(), new Date(Date.now() + IST).getUTCMonth(), 1) - IST);
  const [recsAll, movesAll, itemNames, logs, users, itemRows, photoRows] = await Promise.all([
    db.itemRecord.findMany({ where: { deleted: false }, select: { code: true, branch: true, itemCode: true, itemName: true, rate: true, minStock: true, createdAt: true } }),
    db.stockMove.findMany({ select: { code: true, type: true, qty: true, createdAt: true, location: true } }),
    db.item.count({ where: { active: true, deleted: false } }),
    db.auditLog.findMany({ where: { action: { in: Object.keys(ACTS) } }, orderBy: { createdAt: 'desc' }, take: 6 }),
    db.user.findMany({ select: { id: true, name: true } }),
    db.item.findMany({ where: { deleted: false }, select: { code: true, minStock: true } }),
    db.itemPhoto.findMany({ select: { code: true } }),
  ]);
  const [brand, bannerRow] = await Promise.all([getBrand(), db.itemPhoto.findUnique({ where: { code: '__BANNER__' }, select: { updatedAt: true } }).catch(() => null)]);
  const banner = bannerRow ? bannerRow.updatedAt.getTime() : 0; // own banner picture uploaded in Settings
  const sc = await branchScope(movesAll); const recs = recsAll.filter(sc.rec), moves = movesAll.filter(sc.move); // the branch chosen in the top bar
  const photoOf = new Map<string, string>(); { const has = new Set(photoRows.map(p => p.code)); for (const r of recs) if (has.has(r.code) && !photoOf.has(r.itemName)) photoOf.set(r.itemName, r.code); }
  const minOf = new Map(itemRows.map(i => [i.code, i.minStock]));
  const t = stockTotals(moves); const nameOf = new Map(recs.map(r => [r.code, r.itemName]));
  let pieces = 0, value = 0, low = 0;
  for (const r of recs) { const n = stockOf(r.code, t); pieces += n; value += n * r.rate; if (n > 0 && n <= (r.minStock ?? minOf.get(r.itemCode) ?? 2)) low++; }
  const codesToday = recs.filter(r => r.createdAt >= today).length;
  const codesYest = recs.filter(r => r.createdAt >= new Date(today.getTime() - DAY) && r.createdAt < today).length;
  const delta = codesYest ? Math.round(((codesToday - codesYest) / codesYest) * 100) : null;
  // 7-day waves: day i = 6 days ago ... 6 = today (IST day ends)
  const rateOf = new Map(recs.map(r => [r.code, r.rate])); const netQ = Array(7).fill(0), netV = Array(7).fill(0), made = Array(7).fill(0);
  const dayOf = (d: Date) => 6 - Math.round((today.getTime() - startOfDay(d).getTime()) / DAY);
  for (const m of moves) { const i = dayOf(m.createdAt); if (i < 0 || i > 6) continue; const q = m.type === 'IN' ? m.qty : -m.qty; netQ[i] += q; netV[i] += q * (rateOf.get(m.code) ?? 0); }
  for (const r of recs) { const i = dayOf(r.createdAt); if (i >= 0 && i <= 6) made[i]++; }
  const pcsSeries = Array(7).fill(pieces), valSeries = Array(7).fill(value), cntSeries = Array(7).fill(recs.length);
  for (let i = 5; i >= 0; i--) { pcsSeries[i] = pcsSeries[i + 1] - netQ[i + 1]; valSeries[i] = valSeries[i + 1] - netV[i + 1]; cntSeries[i] = cntSeries[i + 1] - made[i + 1]; }
  const pctVs = (arr: number[]) => (arr[0] ? Math.round(((arr[6] - arr[0]) / Math.abs(arr[0])) * 100) : null);
  // last 30 days of movements (IST days)
  const days: Day[] = []; const idx = new Map<string, Day>();
  for (let i = 29; i >= 0; i--) { const ts = Date.now() - i * DAY; const d = new Date(ts + IST); const o = { label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }), in: 0, out: 0, date: dayKey(ts) }; days.push(o); idx.set(dayKey(ts), o); }
  for (const m of moves) { const o = idx.get(dayKey(m.createdAt.getTime())); if (o) { if (m.type === 'IN') o.in += m.qty; else o.out += m.qty; } }
  // top selling = most pieces taken out this month, by item name
  const sold = new Map<string, number>();
  for (const m of moves) if (m.type === 'OUT' && m.createdAt >= monthStart) { const n = nameOf.get(m.code); if (n) sold.set(n, (sold.get(n) ?? 0) + m.qty); }
  const top = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5); const totalSold = [...sold.values()].reduce((a, b) => a + b, 0);
  const who = new Map(users.map(u => [u.id, u.name]));
  const feed = logs.map(l => { let d: Record<string, unknown> = {}; try { d = JSON.parse(String(l.detail ?? '{}')); } catch { /* none */ } const code = typeof d.code === 'string' ? d.code : ''; return { id: l.id, at: l.createdAt, act: ACTS[l.action], code, item: code ? nameOf.get(code) ?? '' : l.action === 'bulk.save' ? String(d.item ?? '') : '', user: l.userId ? who.get(l.userId) ?? '' : '' }; });
  const todayStr = new Date(Date.now() + IST).toISOString().slice(0, 10);
  const kpi = [
    { k: 'g', ico: 'generate', l: 'Total Items', v: recs.length.toLocaleString('en-IN'), sub: `${itemNames} item names`, wave: cntSeries, dl: pctVs(cntSeries), href: '/items' },
    { k: 'p', ico: 'stock', l: 'Total Pieces', v: pieces.toLocaleString('en-IN'), sub: 'in stock now', wave: pcsSeries, dl: pctVs(pcsSeries), href: '/current-stock' },
    { k: 'g', ico: 'rupee', l: 'Stock Value', v: showRates ? formatINR(value) : '₹ •••', sub: showRates ? 'at last rate' : 'rates hidden', wave: showRates ? valSeries : [], dl: showRates ? pctVs(valSeries) : null, href: '/current-stock' },
    { k: 'p', ico: 'print', l: 'Today Barcodes', v: String(codesToday), sub: 'created today', wave: made, dl: delta, href: `/records?from=${todayStr}&to=${todayStr}` },
    { k: 'g', ico: 'alert', l: 'Low Stock Alert', v: String(low), sub: 'at or below item minimum', wave: [], dl: null as number | null, href: '/current-stock?status=low' },
  ];
  return (
    <Shell name={s.name} role={s.role}>
      <section className="page dash">
        <div className={'hero' + (banner ? ' hero-pic' : '')} style={banner ? { backgroundImage: `linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.15)),url(/api/logo?kind=banner&v=${banner})` } : undefined}>
          <div className="hero-txt"><h2>{brand.bannerTitle.replace(/\{NAME\}/g, s.name)}</h2>{brand.bannerSub && <p>{brand.bannerSub}</p>}</div>
          {!banner && brand.bannerArt && <img className="hero-photo" src="/hero-art.webp" alt="" aria-hidden="true" />}
          <div className="hero-brand"><b>{brand.company}</b>{brand.tagline && <span>{brand.tagline}</span>}</div>
          <div className="hero-side"><LiveClock /><TvMode /></div>
        </div>
        <div className="kpis">{kpi.map(c => <Link className={'kpi ' + c.k} key={c.l} href={c.href} style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit' }}><div className="kico"><Icon name={c.ico} size={26} /></div><div className="kbody"><small>{c.l}</small><b>{c.v}{c.dl !== null && c.dl !== undefined && <em className={'dl ' + (c.dl >= 0 ? 'up' : 'dn')}>{c.dl >= 0 ? '↑' : '↓'} {Math.abs(c.dl)}%</em>}</b><span>{c.sub}</span></div><Spark data={c.wave} color={c.k === 'g' ? '#2f8f6b' : '#e0527a'} /></Link>)}</div>
        <div className="dgrid">
          <div className="card"><h2><Icon name="chart" size={20} /> Stock Overview</h2><StockChart days={days} /></div>
          <div className="card"><h2><Icon name="activity" size={20} /> Quick Actions</h2>
            <div className="tiles">
              <Link className="tile g" href="/generate"><Icon name="generate" size={26} /><span>Generate Barcode</span></Link>
              <ScanTile className="tile p" />
              <Link className="tile g" href="/stock?mode=IN"><Icon name="in" size={26} /><span>Stock In</span></Link>
              <Link className="tile p" href="/stock?mode=OUT"><Icon name="out" size={26} /><span>Stock Out</span></Link>
              <Link className="tile g" href="/labels"><Icon name="labels" size={26} /><span>Label Settings</span></Link>
              <Link className="tile p" href="/records"><Icon name="print" size={26} /><span>Print Labels</span></Link>
            </div></div>
          <div className="card"><div className="card-head"><h2><Icon name="activity" size={20} /> Recent Activity</h2>{(s.role === 'OWNER' || s.role === 'ADMIN') && <Link className="more" href="/activity">View All →</Link>}</div>
            <div className="tbl-wrap"><table className="stack"><thead><tr><th>Time</th><th>Activity</th><th>Item</th><th>Code</th><th>User</th></tr></thead><tbody>
              {feed.map(f => <tr key={f.id}><td data-l="Time">{when(f.at)}</td><td data-l="Activity"><span className={'pill ' + f.act[1]}>{f.act[0]}</span></td><td data-l="Item">{f.item || '—'}</td><td className="mono" data-l="Code">{f.code || '—'}</td><td data-l="User">{f.user || '—'}</td></tr>)}
              {!feed.length && <tr className="empty-row"><td colSpan={5}>No activity yet.</td></tr>}</tbody></table></div></div>
          <div className="card"><h2><Icon name="trophy" size={20} /> Top Selling Items <small className="sub">This month</small></h2>
            <ol className="top">{top.map(([n, v], i) => { const pct = totalSold ? Math.round((v / totalSold) * 100) : 0; return <li key={n}><span className="rank">{i + 1}</span><span className="nm">{photoOf.has(n) ? <img className="tthumb" alt="" loading="lazy" src={'/api/photos?code=' + photoOf.get(n)} /> : null}{n}</span><div className="track"><div className="fill" style={{ width: pct + '%' }} /></div><span className="pc">{pct}%</span><b>{v} pcs</b></li>; })}</ol>
            {!top.length && <p className="sub">No stock out recorded this month yet.</p>}</div>
        </div>
      </section>
    </Shell>
  );
}
