'use client';
import { ymd, IST, DAY } from '@/lib/format';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { Donut } from '@/components/Donut';
import { PageActions } from '@/components/PageActions';
import { StockChart } from '@/components/StockChart';
import { downloadCsv } from '@/lib/csv';
import { printReport } from '@/lib/report-print';
import { formatINR } from '@/lib/core/helpers';

interface Data {
  from: string; to: string; ratesShown: boolean;
  kpi: { codes: number; items: number; pieces: number; mrpValue: number; rateValue: number | null; inQty: number; outQty: number; made: number; low: number };
  days: { date: string; label: string; in: number; out: number; codes: number }[];
  byItem: { name: string; codes: number; pieces: number; mrp: number; rate: number | null }[];
  byDesign: { name: string; pieces: number }[]; top: { name: string; qty: number }[]; low: { code: string; name: string; stock: number; min: number }[];
}

function Bars({ days }: { days: { label: string; codes: number }[] }) {
  const max = Math.max(1, ...days.map(d => d.codes)); const W = 640, H = 170, L = 30, B = 24, w = (W - L - 8) / Math.max(1, days.length);
  const every = Math.ceil(days.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Barcodes generated per day">
      {[0, 0.5, 1].map(f => { const y = 8 + (H - B - 8) * (1 - f); return <g key={f}><line x1={L} x2={W - 8} y1={y} y2={y} stroke="#e6ece9" /><text x={L - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#6b7a74">{Math.round(max * f)}</text></g>; })}
      {days.map((d, i) => { const h = (H - B - 8) * (d.codes / max); return <g key={d.label + i}><rect x={L + i * w + 1} y={H - B - h} width={Math.max(1, w - 3)} height={h} rx="2" style={{ fill: 'var(--r6)' }}><title>{`${d.label}: ${d.codes} codes`}</title></rect>{i % every === 0 && <text x={L + i * w + w / 2} y={H - 7} textAnchor="middle" fontSize="11" fill="#6b7a74">{d.label}</text>}</g>; })}
    </svg>
  );
}

type Tab = 'overview' | 'stock' | 'barcode' | 'design' | 'move' | 'custom';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['stock', 'Stock Reports'], ['barcode', 'Barcode Reports'], ['design', 'Item / Design Reports'], ['move', 'Movement Reports'], ['custom', 'Custom Report']];

export function ReportsView() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview'); const [pick, setPick] = useState('items');
  const goTab = (t: Tab) => { setTab(t); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const [months, setMonths] = useState<{ label: string; n: number }[]>([]);
  useEffect(() => { fetch('/api/records').then(r => r.ok ? r.json() : []).then((rs: { createdAt: string }[]) => {
    const now = new Date(Date.now() + 5.5 * 3600 * 1000); const out: { key: string; label: string; n: number }[] = [];
    for (let i = 11; i >= 0; i--) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); out.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }), n: 0 }); }
    for (const r of rs) { const k = new Date(new Date(r.createdAt).getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 7); const m = out.find(o => o.key === k); if (m) m.n++; }
    setMonths(out);
  }); }, []);
  const [from, setFrom] = useState(ymd(Date.now() - 29 * DAY)); const [to, setTo] = useState(ymd(Date.now()));
  const [d, setD] = useState<Data | null>(null); const [err, setErr] = useState('');
  const load = useCallback(async (f: string, t: string) => { setErr(''); const r = await fetch(`/api/reports?from=${f}&to=${t}`); if (r.ok) setD(await r.json()); else setErr('Could not load the report.'); }, []);
  useEffect(() => { load(from, to); /* first load only; later loads via Apply / presets */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const preset = (n: number) => { const f = ymd(Date.now() - (n - 1) * DAY), t = ymd(Date.now()); setFrom(f); setTo(t); load(f, t); };
  const month = () => { const n = new Date(Date.now() + IST); const f = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1)).toISOString().slice(0, 10), t = ymd(Date.now()); setFrom(f); setTo(t); load(f, t); };
  const k = d?.kpi;
  const cards = k ? [
    { c: 'g', ico: 'generate', l: 'Total Codes', v: k.codes.toLocaleString('en-IN'), onClick: () => router.push('/records') },
    { c: 'p', ico: 'stock', l: 'Pieces in Stock', v: k.pieces.toLocaleString('en-IN'), onClick: () => router.push('/current-stock') },
    { c: 'g', ico: 'rupee', l: 'Stock Value (MRP)', v: formatINR(k.mrpValue), onClick: () => goTab('stock') },
    { c: 'p', ico: 'labels', l: 'Stock Value (Last Rate)', v: k.rateValue === null ? '₹ •••' : formatINR(k.rateValue), onClick: () => goTab('stock') },
    { c: 'g', ico: 'alert', l: 'Low Stock Items', v: String(k.low), onClick: () => goTab('stock') },
  ] : [];
  const V = (...t: Tab[]) => !t.includes(tab);
  const range = d ? `${d.from} to ${d.to}` : '';
  const itemHead = ['Item', 'Codes', 'Pieces', 'Value (MRP)', ...(d?.ratesShown ? ['Value (Last Rate)'] : [])];
  const itemRows = () => (d?.byItem ?? []).map(i => [i.name, i.codes, i.pieces, i.mrp, ...(d?.ratesShown ? [i.rate ?? ''] : [])]);
  const custom = (): { title: string; head: string[]; rows: (string | number)[][] } => pick === 'days' ? { title: 'Daily movement', head: ['Date', 'Codes made', 'Stock in', 'Stock out'], rows: moveRows() }
    : pick === 'design' ? { title: 'Stock by design', head: ['Design', 'Pieces'], rows: (d?.byDesign ?? []).map(x => [x.name, x.pieces]) }
    : pick === 'low' ? { title: 'Low stock', head: ['Code', 'Item', 'Stock', 'Minimum'], rows: (d?.low ?? []).map(x => [x.code, x.name, x.stock, x.min]) }
    : { title: 'Stock by item', head: itemHead, rows: itemRows() };
  const moveRows = () => (d?.days ?? []).map(x => [x.date, x.codes, x.in, x.out]);
  return (
    <>
      <PageActions><button className="btn btn-soft" disabled={!d} onClick={() => { setPick('items'); setTab('custom'); }}><Icon name="download" size={16} /> Export Report</button></PageActions>
      <div className="tabs wide" role="tablist">{TABS.map(([kk, l]) => <button key={kk} role="tab" aria-selected={tab === kk} className={tab === kk ? 'on' : ''} onClick={() => setTab(kk)}>{l}</button>)}</div>
      <div className="card">
        <div className="toolbar">
          <div className="field"><label htmlFor="rFrom">From</label><input id="rFrom" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="rTo">To</label><input id="rTo" type="date" value={to} min={from} max={ymd(Date.now())} onChange={e => setTo(e.target.value)} /></div>
          <button className="btn btn-primary" onClick={() => load(from, to)}>Apply</button>
          <button className="btn btn-ghost" onClick={() => preset(1)}>Today</button><button className="btn btn-ghost" onClick={() => preset(7)}>Last 7 days</button><button className="btn btn-ghost" onClick={() => preset(30)}>Last 30 days</button><button className="btn btn-ghost" onClick={month}>This month</button>
        </div>
        <p className="sub">Stock numbers are as of now. Barcodes made and stock in/out follow the dates you pick (up to 92 days).</p>
        {err && <div className="msg error show">{err}</div>}
      </div>
      {!d ? <div className="card"><p className="sub">{err || 'Loading…'}</p></div> : <>
        <div className="kpis" hidden={V('overview', 'stock')}>{cards.map(c => <button type="button" className={'kpi ' + c.c} key={c.l} onClick={c.onClick} style={{ cursor: 'pointer', textAlign: 'left', border: 0, font: 'inherit', width: '100%' }}><div className="kico"><Icon name={c.ico} size={26} /></div><div><small>{c.l}</small><b>{c.v}</b></div></button>)}</div>
        <div className="kpis">
          {([['Barcodes made', k!.made, () => goTab('barcode')], ['Stock In (pcs)', k!.inQty, () => router.push('/stock?mode=IN')], ['Stock Out (pcs)', k!.outQty, () => router.push('/stock?mode=OUT')], ['Item names', k!.items, () => router.push('/items')]] as [string, number, () => void][]).map(([l, v, fn], i) => <button type="button" className={'kpi ' + (i % 2 ? 'p' : 'g')} key={String(l)} onClick={fn} style={{ cursor: 'pointer', textAlign: 'left', border: 0, font: 'inherit', width: '100%' }}><div><small>{l} {i < 3 ? '· selected dates' : ''}</small><b>{Number(v).toLocaleString('en-IN')}</b></div></button>)}
        </div>
        <div className="two" hidden={V('overview', 'barcode', 'move')}>
          <div className="card"><div className="row" style={{ justifyContent: 'space-between' }}><h2>Stock In / Out</h2><button className="btn btn-outline btn-sm" onClick={() => downloadCsv(`av-movement-${d.from}-${d.to}.csv`, ['Date', 'Barcodes made', 'Stock In', 'Stock Out'], moveRows())}>Export CSV</button></div>
            <StockChart days={d.days} fixed /></div>
          <div className="card"><h2>Barcodes generated</h2><Bars days={d.days} /></div>
        </div>
        <div className="card" hidden={V('overview', 'barcode')}><h2>Barcode Generation Trend <small className="sub">(monthly, last 12 months)</small></h2><Bars days={months.map(m => ({ label: m.label, codes: m.n }))} /></div>
        <div className="card" hidden={V('overview')}><h2>Quick Reports</h2><div className="tiles">
          {([['Stock by item', 'items'], ['Daily movement', 'days'], ['Stock by design', 'design'], ['Low stock list', 'low']] as [string, string][]).map(([l, pk], i) => <button key={pk} className={'tile ' + (i % 2 ? 'p' : 'g')} onClick={() => { setPick(pk); setTab('custom'); }}><Icon name="records" size={26} /><span>{l}</span></button>)}
          <Link className={'tile g'} href="/current-stock"><Icon name="stock" size={26} /><span>Current Stock</span></Link>
          <Link className={'tile p'} href="/records"><Icon name="generate" size={26} /><span>Saved Codes</span></Link></div></div>
        <div className="card" hidden={V('overview', 'design')}><h2>Stock by Category</h2><Donut data={d.byItem.filter(i => i.pieces > 0).map(i => ({ label: i.name, value: i.pieces }))} centre={k!.pieces.toLocaleString('en-IN')} /></div>
        <div className="card" hidden={V('custom')}><h2>Custom Report</h2><p className="sub">Pick what you need for the dates above, then export or print it.</p>
          <div className="field" style={{ maxWidth: 320 }}><label htmlFor="cuR">Report</label><select id="cuR" value={pick} onChange={e => setPick(e.target.value)}><option value="items">Stock by item</option><option value="days">Daily movement (codes made, stock in, stock out)</option><option value="design">Stock by design</option><option value="low">Low stock list</option></select></div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-rose" onClick={() => { const c = custom(); downloadCsv(`av-${pick}-${d.to}.csv`, c.head, c.rows); }}><Icon name="download" size={16} /> Export Excel (CSV)</button>
            <button className="btn btn-soft" onClick={() => { const c = custom(); printReport(c.title + ' ' + range, c.head, c.rows, 'AV Creation'); }}><Icon name="print" size={16} /> Print / PDF</button></div></div>
        <div className="two" hidden={V('overview', 'design', 'move')}>
          <div className="card"><h2>Top 5 selling items <small className="sub">(stock out, selected dates)</small></h2>
            {d.top.length ? <ol className="toplist">{d.top.map(t => <li key={t.name}><span>{t.name}</span><b>{t.qty} pcs</b></li>)}</ol> : <p className="sub">No stock out in this period.</p>}</div>
          <div className="card"><h2>Stock by design</h2>
            {d.byDesign.length ? <ol className="toplist">{d.byDesign.slice(0, 8).map(t => <li key={t.name}><span>{t.name}</span><b>{t.pieces} pcs</b></li>)}</ol> : <p className="sub">No stock yet.</p>}</div>
        </div>
        <div className="card" hidden={V('overview', 'stock', 'design')}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><h2>Stock by item</h2>
            <div className="row"><button className="btn btn-rose btn-sm" onClick={() => downloadCsv(`av-stock-by-item-${d.to}.csv`, itemHead, itemRows())}>Export CSV</button> <button className="btn btn-outline btn-sm" onClick={() => printReport('Stock by Item (' + range + ')', itemHead, itemRows(), 'AV Creation')}>Print / PDF</button></div></div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>Item</th><th className="num">Codes</th><th className="num">Pieces</th><th className="num">Value (MRP)</th>{d.ratesShown && <th className="num">Value (Last Rate)</th>}</tr></thead>
            <tbody>{d.byItem.map(i => <tr key={i.name}><td data-l="Item">{i.name}</td><td className="num" data-l="Codes">{i.codes}</td><td className="num" data-l="Pieces">{i.pieces}</td><td className="num" data-l="MRP value">{formatINR(i.mrp)}</td>{d.ratesShown && <td className="num" data-l="Rate value">{formatINR(i.rate)}</td>}</tr>)}
              {!d.byItem.length && <tr className="empty-row"><td colSpan={5}>No items yet.</td></tr>}</tbody></table></div>
        </div>
        <div className="card" hidden={V('overview', 'stock')}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><h2>Low stock ({k!.low})</h2><Link className="btn btn-outline btn-sm" href="/current-stock?status=low">Open in Current Stock</Link></div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>Code</th><th>Item</th><th className="num">Stock</th><th className="num">Minimum</th><th></th></tr></thead>
            <tbody>{d.low.map(l => <tr key={l.code}><td className="mono" data-l="Code">{l.code}</td><td data-l="Item">{l.name}</td><td className="num" data-l="Stock"><span className="stockbadge low">{l.stock}</span></td><td className="num" data-l="Min">{l.min}</td><td><Link className="iconbtn" title="View details" href={'/decode?code=' + l.code}><Icon name="decode" size={16} /></Link></td></tr>)}
              {!d.low.length && <tr className="empty-row"><td colSpan={5}>No low-stock items. 👍</td></tr>}</tbody></table></div>
        </div>
      </>}
    </>
  );
}
