'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { printReport } from '@/lib/report-print';
import { formatINR } from '@/lib/core/helpers';
import { printLabels, useLabelSettings } from '@/lib/label-client';

interface Row { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; design: string | null; minStock: number; hasPhoto: boolean; rate: number | null; mrp: number | null; in: number; out: number; stock: number; locs: { name: string; qty: number }[] }
type Status = 'all' | 'in' | 'low' | 'out';
const PER = 10;

export function CurrentStockView({ canWrite, initialStatus }: { canWrite: boolean; initialStatus: Status }) {
  const [all, setAll] = useState<Row[]>([]); const [loaded, setLoaded] = useState(false);
  const [loc, setLoc] = useState(''); const [locList, setLocList] = useState<string[]>([]);
  const rows = useMemo(() => loc ? all.filter(r => r.locs.some(l => l.name === loc)).map(r => ({ ...r, stock: r.locs.find(l => l.name === loc)?.qty ?? 0 })) : all, [all, loc]);
  const [design, setDesign] = useState(''); const [item, setItem] = useState(''); const [status, setStatus] = useState<Status>(initialStatus); const [q, setQ] = useState('');
  const [page, setPage] = useState(1); const [ls] = useLabelSettings();
  useEffect(() => { fetch('/api/stock').then(r => r.ok ? r.json() : null).then(j => { if (j) setAll(j.rows); setLoaded(true); }); fetch('/api/locations').then(r => r.ok ? r.json() : []).then((l: { name: string }[]) => setLocList(l.map(x => x.name))); }, []);
  const ratesShown = rows.some(r => r.rate !== null) || !rows.length;

  const kpi = useMemo(() => {
    let pieces = 0, mrpV = 0, rateV = 0, low = 0;
    for (const r of rows) { pieces += r.stock; mrpV += r.stock * (r.mrp ?? 0); rateV += r.stock * (r.rate ?? 0); if (r.stock > 0 && r.stock <= r.minStock) low++; }
    return { pieces, mrpV, rateV, low };
  }, [rows]);
  const designs = useMemo(() => [...new Set(rows.map(r => r.design).filter((d): d is string => !!d))].sort(), [rows]);
  const items = useMemo(() => [...new Map(rows.map(r => [r.itemCode, r.itemName] as [string, string])).entries()], [rows]);
  const shown = useMemo(() => {
    const Q = q.trim().toUpperCase();
    return rows.filter(r => (!design || r.design === design) && (!item || r.itemCode === item)
      && (status === 'all' || (status === 'in' && r.stock > 0) || (status === 'low' && r.stock > 0 && r.stock <= r.minStock) || (status === 'out' && r.stock <= 0))
      && (!Q || r.code.includes(Q) || r.itemName.toUpperCase().includes(Q) || r.serial.includes(Q)));
  }, [rows, design, item, status, q]);
  useEffect(() => setPage(1), [design, item, status, q]);
  const pages = Math.max(1, Math.ceil(shown.length / PER)); const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PER, cur * PER);
  const pageNums = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - cur) <= 2);

  const head = ['Code', 'Item', 'Design', 'Month/Year', 'Serial', 'MRP', ...(ratesShown ? ['Last Rate'] : []), 'In', 'Out', 'Stock', 'Location'];
  const body = () => shown.map(r => [r.code, r.itemName, r.design ?? '', r.month + '/20' + r.year, r.serial, r.mrp ?? '', ...(ratesShown ? [r.rate ?? ''] : []), r.in, r.out, r.stock, loc || r.locs.filter(l => l.qty > 0).map(l => l.name).join(', ')]);
  const printOne = (r: Row) => printLabels([{ rec: { code: r.code, itemName: r.itemName, month: r.month, year: r.year, serial: r.serial, mrp: r.mrp }, copies: 1 }], ls);
  const cards = [
    { k: 'g', ico: 'generate', l: 'Total Items', v: rows.length.toLocaleString('en-IN') },
    { k: 'p', ico: 'stock', l: 'Total Pieces', v: kpi.pieces.toLocaleString('en-IN') },
    { k: 'g', ico: 'rupee', l: 'Stock Value (MRP)', v: formatINR(kpi.mrpV) },
    { k: 'p', ico: 'labels', l: 'Stock Value (Last Rate)', v: ratesShown ? formatINR(kpi.rateV) : '₹ •••' },
    { k: 'g', ico: 'alert', l: 'Low Stock Items', v: String(kpi.low) },
  ];
  return (
    <>
      <div className="kpis">{cards.map(c => <div className={'kpi ' + c.k} key={c.l}><div className="kico"><Icon name={c.ico} size={26} /></div><div><small>{c.l}</small><b>{c.v}</b></div></div>)}</div>
      <div className="card">
        <div className="toolbar">
          <div className="field"><label htmlFor="csItem">Item</label><select id="csItem" value={item} onChange={e => setItem(e.target.value)}><option value="">All items</option>{items.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
          <div className="field"><label htmlFor="csDesign">Design / Type</label><select id="csDesign" value={design} onChange={e => setDesign(e.target.value)}><option value="">All designs</option>{designs.map(d => <option key={d}>{d}</option>)}</select></div>
          <div className="field"><label htmlFor="csStatus">Stock status</label><select id="csStatus" value={status} onChange={e => setStatus(e.target.value as Status)}><option value="all">All items</option><option value="in">In stock</option><option value="low">Low stock (at or below minimum)</option><option value="out">Out of stock</option></select></div>
          <div className="field"><label htmlFor="csLoc">Location / Store</label><select id="csLoc" value={loc} onChange={e => setLoc(e.target.value)}><option value="">All stores</option>{locList.map(l => <option key={l}>{l}</option>)}</select></div>
          <div className="field" style={{ flex: 1, minWidth: 200 }}><label htmlFor="csQ">Search</label><input id="csQ" placeholder="Search by code, item or serial…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn btn-ghost" onClick={() => { setDesign(''); setItem(''); setStatus('all'); setQ(''); setLoc(''); }}>Reset</button>
          <button className="btn btn-rose" onClick={() => downloadCsv('av-current-stock.csv', head, body())}>Export CSV</button>
          <button className="btn btn-outline" onClick={() => printReport('Current Stock', head, body(), 'AV Creation')}>Stock Report / PDF</button>
        </div>
        <h2>Inventory List ({shown.length} items)</h2>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Photo</th><th>Item No.</th><th>Item Code</th><th>Item Name</th><th>Design / Type</th><th className="num">MRP (₹)</th>{ratesShown && <th className="num">Last Rate (₹)</th>}<th className="num">Stock (Pcs)</th><th>Location</th><th>Actions</th></tr></thead>
          <tbody>{slice.map((r, i) => (
            <tr key={r.code}><td data-l="#">{(cur - 1) * PER + i + 1}</td>
              <td data-l="Photo">{r.hasPhoto ? <img className="thumb" loading="lazy" alt="" src={'/api/photos?code=' + r.code} /> : <div className="nophoto">No photo</div>}</td>
              <td className="mono" data-l="No.">{r.serial}</td><td className="mono" data-l="Code">{r.code}</td><td data-l="Item">{r.itemName}</td><td data-l="Design">{r.design ?? '—'}</td>
              <td className="num" data-l="MRP">{r.mrp ? formatINR(r.mrp) : '—'}</td>{ratesShown && <td className="num" data-l="Last Rate">{r.rate == null ? '₹ •••' : formatINR(r.rate)}</td>}
              <td className="num" data-l="Stock"><span className={'stockbadge' + (r.stock <= 0 ? ' zero' : r.stock <= r.minStock ? ' low' : '')}>{r.stock}</span></td>
              <td data-l="Location">{loc || (r.locs.filter(l => l.qty > 0).map(l => l.name).join(', ') || '—')}</td>
              <td data-l="Actions"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <Link className="iconbtn" title="View details" href={'/decode?code=' + r.code}><Icon name="decode" size={16} /></Link>
                {canWrite && <Link className="iconbtn" title="Stock in / out" href={'/stock?code=' + r.code}><Icon name="stock" size={16} /></Link>}
                <button className="iconbtn" title="Print label" onClick={() => printOne(r)}><Icon name="print" size={16} /></button></div></td></tr>))}
            {!slice.length && <tr className="empty-row"><td colSpan={11}>{loaded ? 'Nothing to show.' : 'Loading…'}</td></tr>}</tbody></table></div>
        <div className="pager"><span>Showing {shown.length ? (cur - 1) * PER + 1 : 0} to {Math.min(cur * PER, shown.length)} of {shown.length} items</span>
          <div className="pg"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page">«</button>
            {pageNums.map((n, i) => <span key={n} style={{ display: 'contents' }}>{i > 0 && n - pageNums[i - 1] > 1 && <button disabled>…</button>}<button className={n === cur ? 'on' : ''} onClick={() => setPage(n)}>{n}</button></span>)}
            <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page">»</button></div></div>
      </div>
    </>
  );
}
