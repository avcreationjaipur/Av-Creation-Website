'use client';
import { when } from '@/lib/format';
import { PhotoCell } from '@/components/PhotoCell';
import Link from 'next/link';
import { printReport } from '@/lib/report-print';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatINR } from '@/lib/core/helpers';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { printLabels, useLabelSettings } from '@/lib/label-client';

interface Rec { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; design: string | null; printCount: number; hasPhoto?: boolean; rate: number | null; rateCode: string; mrp: number | null; stock: number; createdAt: string; device: string | null }
const PER = 10;

export function RecordsView({ canEdit, canDelete, initialFrom = '', initialTo = '' }: { canEdit: boolean; canDelete: boolean; initialFrom?: string; initialTo?: string }) {
  const [recs, setRecs] = useState<Rec[]>([]); const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState(''); const [item, setItem] = useState(''); const [design, setDesign] = useState(''); const [status, setStatus] = useState(''); const [from, setFrom] = useState(initialFrom); const [to, setTo] = useState(initialTo);
  const [page, setPage] = useState(1);
  const [dlg, setDlg] = useState<{ kind: 'mrp' | 'del' | 'delmany'; rec?: Rec } | null>(null);
  const [mrpIn, setMrpIn] = useState(''); const [toast, setToast] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set()); const [copies, setCopies] = useState('1'); const [ls] = useLabelSettings();
  const load = useCallback(async () => { const r = await fetch('/api/records'); if (r.ok) setRecs(await r.json()); setLoaded(true); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3000); };
  const ratesShown = recs.some(r => r.rate !== null) || !recs.length;

  const items = useMemo(() => [...new Map(recs.map(r => [r.itemCode, r.itemName] as [string, string])).entries()], [recs]);
  const designs = useMemo(() => [...new Set(recs.map(r => r.design).filter((d): d is string => !!d))].sort(), [recs]);
  const kpi = useMemo(() => {
    const n = new Date(); const ms = new Date(n.getFullYear(), n.getMonth(), 1).getTime(), ys = new Date(n.getFullYear(), 0, 1).getTime();
    let printed = 0, month = 0, year = 0;
    for (const r of recs) { if (r.printCount > 0) printed++; const t = new Date(r.createdAt).getTime(); if (t >= ms) month++; if (t >= ys) year++; }
    return { total: recs.length, printed, unprinted: recs.length - printed, month, year };
  }, [recs]);
  const all = useMemo(() => {
    const Q = q.trim().toUpperCase(); const f = from ? new Date(from + 'T00:00:00').getTime() : 0, t = to ? new Date(to + 'T23:59:59').getTime() : Infinity;
    return recs.filter(r => { const c = new Date(r.createdAt).getTime();
      return (!item || r.itemCode === item) && (!design || r.design === design) && (!status || (status === 'printed' ? r.printCount > 0 : r.printCount === 0)) && c >= f && c <= t
        && (!Q || r.code.includes(Q) || r.itemName.toUpperCase().includes(Q) || r.serial.includes(Q)); });
  }, [recs, q, item, design, status, from, to]);
  useEffect(() => setPage(1), [q, item, design, status, from, to]);
  const pages = Math.max(1, Math.ceil(all.length / PER)); const cur = Math.min(page, pages);
  const rows = all.slice((cur - 1) * PER, cur * PER);
  const pageNums = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - cur) <= 2);

  const toggle = (c: string, on: boolean) => { const n = new Set(sel); if (on) n.add(c); else n.delete(c); setSel(n); };
  const printRows = (list: Rec[]) => { if (!list.length) return; if (!printLabels(list.map(r => ({ rec: r, copies: parseInt(copies, 10) || 1 })), ls)) say('Nothing to print'); else setTimeout(load, 1500); };
  async function saveMrp() {
    if (!dlg?.rec) return;
    const r = await fetch('/api/records?code=' + dlg.rec.code, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mrp: mrpIn }) });
    if (r.ok) { say(mrpIn.trim() === '' ? 'MRP removed' : 'MRP saved: ' + formatINR(mrpIn)); setDlg(null); load(); } else say((await r.json()).error);
  }
  async function del() {
    if (!dlg) return;
    const codes = dlg.kind === 'delmany' ? [...sel] : dlg.rec ? [dlg.rec.code] : []; const fails: string[] = []; let ok = 0;
    for (const c of codes) { const r = await fetch('/api/records?code=' + c, { method: 'DELETE' }); if (r.ok) ok++; else fails.push(c + ': ' + ((await r.json().catch(() => ({}))).error ?? 'failed')); }
    setDlg(null); setSel(new Set()); say(`Deleted ${ok}.` + (fails.length ? ` Not deleted (${fails.length}): ${fails[0]}` : '')); load();
  }
  const head = ['Code', 'Item', 'Design', 'Month/Year', 'Serial', 'MRP', ...(ratesShown ? ['Last rate'] : []), 'Stock', 'Generated', 'Print count'];
  const body = () => all.map(r => [r.code, r.itemName, r.design ?? '', r.month + '/20' + r.year, r.serial, r.mrp ?? '', ...(ratesShown ? [r.rate ?? ''] : []), r.stock, new Date(r.createdAt).toLocaleString('en-IN'), r.printCount]);
  const cards = [{ k: 'g', ico: 'generate', l: 'Total Codes', v: kpi.total }, { k: 'p', ico: 'print', l: 'Printed', v: kpi.printed }, { k: 'g', ico: 'bulk', l: 'Unprinted', v: kpi.unprinted }, { k: 'p', ico: 'records', l: 'This Month', v: kpi.month }, { k: 'g', ico: 'records', l: 'This Year', v: kpi.year }];
  const selected = recs.filter(r => sel.has(r.code));
  return (
    <>
      <div className="kpis">{cards.map(c => <div className={'kpi ' + c.k} key={c.l}><div className="kico"><Icon name={c.ico} size={26} /></div><div><small>{c.l}</small><b>{c.v.toLocaleString('en-IN')}</b></div></div>)}</div>
      <div className="card">
        <div className="toolbar">
          <div className="field"><label htmlFor="rFrom">From date</label><input id="rFrom" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="rTo">To date</label><input id="rTo" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
          <div className="field"><label htmlFor="rItem">Category</label><select id="rItem" value={item} onChange={e => setItem(e.target.value)}><option value="">All Category</option>{items.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
          <div className="field"><label htmlFor="rDesign">Design / Type</label><select id="rDesign" value={design} onChange={e => setDesign(e.target.value)}><option value="">All designs</option>{designs.map(d => <option key={d}>{d}</option>)}</select></div>
          <div className="field"><label htmlFor="rStatus">Status</label><select id="rStatus" value={status} onChange={e => setStatus(e.target.value)}><option value="">All status</option><option value="printed">Printed</option><option value="unprinted">Unprinted</option></select></div>
          <div className="field" style={{ flex: 1, minWidth: 180 }}><label htmlFor="rQ">Search</label><input id="rQ" placeholder="Code, item or serial…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn btn-ghost" onClick={() => { setQ(''); setItem(''); setDesign(''); setStatus(''); setFrom(''); setTo(''); }}>Reset</button>
        </div>
        <div className="toolbar" style={{ marginTop: 0 }}><h2 style={{ marginRight: 'auto' }}>Barcode History ({all.length} records)</h2>
          <div className="field" style={{ minWidth: 80, width: 80 }}><label htmlFor="rCopies">Copies</label><input id="rCopies" inputMode="numeric" maxLength={4} value={copies} onChange={e => setCopies(e.target.value.replace(/\D/g, ''))} /></div>
          <button className="btn btn-outline" disabled={!sel.size} onClick={() => printRows(selected)}><Icon name="print" size={16} /> Reprint ({sel.size})</button>
          <button className="btn btn-outline" onClick={() => downloadCsv('av-saved-codes.csv', head, body())}>Export Excel</button>
          <button className="btn btn-outline" onClick={() => printReport('Saved Codes', head, body(), 'AV Creation')}>Export PDF</button>
          {canDelete && <button className="btn btn-rose" disabled={!sel.size} onClick={() => setDlg({ kind: 'delmany' })}>Delete Selected</button>}
        </div>
        <div className="tbl-wrap"><table className="stack">
          <thead><tr><th><input type="checkbox" aria-label="Select all on this page" checked={rows.length > 0 && rows.every(r => sel.has(r.code))} onChange={e => { const n = new Set(sel); rows.forEach(r => e.target.checked ? n.add(r.code) : n.delete(r.code)); setSel(n); }} /></th><th>#</th><th>Photo</th><th>Item No.</th><th>Barcode / Item Code</th><th>Item Name</th><th>Category</th><th>Design / Type</th><th className="num">MRP (₹)</th>{ratesShown && <th className="num">Last Rate (₹)</th>}<th className="num">Qty</th><th>Generated On</th><th className="num">Prints</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.code}>
              <td><input type="checkbox" aria-label={'Select ' + r.code} checked={sel.has(r.code)} onChange={e => toggle(r.code, e.target.checked)} /></td><td data-l="#">{(cur - 1) * PER + i + 1}</td>
              <td data-l="Photo"><PhotoCell code={r.code} has={!!r.hasPhoto} canEdit={canEdit} onDone={load} /></td>
              <td className="mono" data-l="No.">{r.serial}</td><td className="mono" data-l="Code"><Link href={'/decode?code=' + r.code} title="View full details"><b>{r.code}</b></Link></td><td data-l="Item">{r.itemName}</td><td data-l="Category"><span className="pill rose">{r.itemName}</span></td><td data-l="Design">{r.design ?? '—'}</td>
              <td className="num" data-l="MRP">{r.mrp ? formatINR(r.mrp) : '—'}</td>{ratesShown && <td className="num" data-l="Last Rate">{r.rate == null ? '₹ •••' : formatINR(r.rate)}</td>}
              <td className="num" data-l="Qty">{r.stock}</td><td data-l="Generated">{when(r.createdAt)}</td><td className="num" data-l="Prints">{r.printCount}</td>
              <td data-l="Status"><span className={'pill ' + (r.printCount > 0 ? 'green' : 'pink')}>{r.printCount > 0 ? 'Printed' : 'Unprinted'}</span></td>
              <td data-l="Actions"><div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                <Link className="iconbtn" title="View details" href={'/decode?code=' + r.code}><Icon name="eye" size={16} /></Link>
                <button className="iconbtn" title="Copy code" onClick={() => navigator.clipboard?.writeText(r.code)}><Icon name="copy" size={16} /></button>
                <button className="iconbtn" title="Print label" onClick={() => printRows([r])}><Icon name="print" size={16} /></button>
                {canEdit && <button className="iconbtn" title="Change MRP" onClick={() => { setMrpIn(r.mrp ? String(r.mrp) : ''); setDlg({ kind: 'mrp', rec: r }); }}><Icon name="rupee" size={16} /></button>}
                {canDelete && <button className="iconbtn danger" title="Delete" onClick={() => setDlg({ kind: 'del', rec: r })}><Icon name="trash" size={16} /></button>}
              </div></td>
            </tr>))}
            {loaded && !rows.length && <tr className="empty-row"><td colSpan={15}>{recs.length ? 'Nothing matches.' : 'No saved codes yet. Generate one first.'}</td></tr>}
          </tbody></table></div>
        <div className="pager"><span>Showing {all.length ? (cur - 1) * PER + 1 : 0} to {Math.min(cur * PER, all.length)} of {all.length} records</span>
          <div className="pg"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page">«</button>
            {pageNums.map((n, i) => <span key={n} style={{ display: 'contents' }}>{i > 0 && n - pageNums[i - 1] > 1 && <button disabled>…</button>}<button className={n === cur ? 'on' : ''} onClick={() => setPage(n)}>{n}</button></span>)}
            <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page">»</button></div></div>
      </div>
      {dlg?.kind === 'mrp' && dlg.rec && (
        <Modal title={'MRP for ' + dlg.rec.code} buttons={[{ text: 'Cancel', onClick: () => setDlg(null) }, { text: 'Save MRP', onClick: saveMrp, cls: 'btn-primary' }]}>
          <div className="rupee"><span>₹</span><input inputMode="decimal" maxLength={10} value={mrpIn} placeholder="e.g. 999" onChange={e => setMrpIn(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <p className="hint">Prints on the label only. Leave empty to remove the MRP.</p>
        </Modal>)}
      {dlg && dlg.kind !== 'mrp' && (
        <Modal title={dlg.kind === 'delmany' ? `Delete ${sel.size} codes?` : 'Delete code?'} buttons={[{ text: 'Cancel', onClick: () => setDlg(null) }, { text: 'Delete', onClick: del, cls: 'btn-danger' }]}>
          {dlg.kind === 'delmany' ? 'The selected codes will be deleted. Codes that already have stock history cannot be deleted and will be skipped. Deleted serial numbers are never reused.' : <>Delete {dlg.rec?.code}? A code with stock history cannot be deleted. Its serial number is never reused.</>}
        </Modal>)}
      {toast && <div className="toast show">{toast}</div>}
    </>
  );
}
