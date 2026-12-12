'use client';
import { printReport } from '@/lib/report-print';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MONTH_NAMES } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { Modal } from '@/components/Modal';
import { printLabels, useLabelSettings } from '@/lib/label-client';

interface Rec { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; hasPhoto?: boolean; rate: number | null; rateCode: string; mrp: number | null; stock: number; createdAt: string; device: string | null }
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function RecordsView({ canEdit, canDelete }: { canEdit: boolean; canDelete: boolean }) {
  const [recs, setRecs] = useState<Rec[]>([]); const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState(''); const [f, setF] = useState(''); const [limit, setLimit] = useState(50);
  const [dlg, setDlg] = useState<{ kind: 'mrp' | 'del'; rec: Rec } | null>(null);
  const [mrpIn, setMrpIn] = useState(''); const [toast, setToast] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set()); const [copies, setCopies] = useState('1'); const [ls] = useLabelSettings();
  const load = useCallback(async () => { const r = await fetch('/api/records'); if (r.ok) setRecs(await r.json()); setLoaded(true); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2500); };

  const items = useMemo(() => [...new Map(recs.map(r => [r.itemCode, r.itemName] as [string, string])).entries()], [recs]);
  const all = useMemo(() => {
    const Q = q.trim().toUpperCase();
    return recs.filter(r => (!f || r.itemCode === f) && (!Q || r.code.includes(Q) || r.itemName.toUpperCase().includes(Q) || r.serial.includes(Q)));
  }, [recs, q, f]);
  const rows = all.slice(0, limit);

  const toggle = (c: string, on: boolean) => { const n = new Set(sel); if (on) n.add(c); else n.delete(c); setSel(n); };
  const printRows = (list: Rec[]) => { if (!printLabels(list.map(r => ({ rec: r, copies: parseInt(copies, 10) || 1 })), ls)) say('Nothing to print'); };
  async function saveMrp() {
    if (!dlg) return;
    const r = await fetch('/api/records?code=' + dlg.rec.code, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mrp: mrpIn }) });
    if (r.ok) { say(mrpIn.trim() === '' ? 'MRP removed' : 'MRP saved: ' + formatINR(mrpIn)); setDlg(null); load(); } else say((await r.json()).error);
  }
  async function del() {
    if (!dlg) return;
    const r = await fetch('/api/records?code=' + dlg.rec.code, { method: 'DELETE' });
    if (r.ok) { say('Deleted ' + dlg.rec.code); setDlg(null); load(); } else say((await r.json()).error);
  }
  function printPdf() { printReport('Saved Codes', ['Code', 'Item', 'Month / Year', 'Serial', 'Rate', 'MRP', 'Stock'], all.map(r => [r.code, r.itemName, r.month + '/' + r.year, r.serial, r.rate == null ? '•••' : formatINR(r.rate), r.mrp ? formatINR(r.mrp) : '', r.stock]), 'AV Creation'); }
  function exportCsv() {
    const head = ['Code', 'Item code', 'Item', 'Month', 'Year', 'Serial', 'Rate code', 'Last rate', 'MRP', 'Stock', 'Created', 'Device'];
    const lines = [head, ...all.map(r => [r.code, r.itemCode, r.itemName, r.month, r.year, r.serial, r.rateCode, r.rate ?? '', r.mrp ?? '', r.stock, r.createdAt, r.device ?? ''])];
    const csv = lines.map(l => l.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'saved-codes.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
  return (
    <div className="card">
      <h2>Saved Codes</h2>
      <p className="sub">Every code you have generated. Search, reprint labels, check stock, change MRP or delete.</p>
      <div className="row" style={{ marginBottom: 14 }}>
        <input placeholder="Search code, item or serial" style={{ maxWidth: 280 }} value={q} onChange={e => { setQ(e.target.value); setLimit(50); }} />
        <select style={{ maxWidth: 200 }} value={f} onChange={e => { setF(e.target.value); setLimit(50); }}><option value="">All items</option>{items.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
        <div className="row" style={{ marginLeft: 'auto' }}>
          <label htmlFor="rCopies" style={{ fontSize: 13, color: 'var(--muted)' }}>Copies</label>
          <input id="rCopies" inputMode="numeric" maxLength={4} style={{ width: 70 }} value={copies} onChange={e => setCopies(e.target.value.replace(/\D/g, ''))} />
          <button className="btn btn-primary btn-sm" disabled={!sel.size} onClick={() => printRows(recs.filter(r => sel.has(r.code)))}>Print selected ({sel.size})</button>
          <button className="btn btn-outline btn-sm" onClick={printPdf}>Print / PDF</button>
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>Export CSV</button>
        </div>
      </div>
      <div className="tbl-wrap"><table className="stack">
        <thead><tr><th><input type="checkbox" aria-label="Select all" checked={rows.length > 0 && rows.every(r => sel.has(r.code))} onChange={e => { const n = new Set(sel); rows.forEach(r => e.target.checked ? n.add(r.code) : n.delete(r.code)); setSel(n); }} /></th><th>Code</th><th>Item</th><th>Month / Year</th><th>Serial</th><th>Rate</th><th>MRP</th><th className="num">Stock</th><th>Created</th><th></th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.code}>
            <td><input type="checkbox" aria-label={'Select ' + r.code} checked={sel.has(r.code)} onChange={e => toggle(r.code, e.target.checked)} /></td>
            <td className="mono" data-l="Code"><b>{r.code}</b>{r.hasPhoto && <a href={'/decode?code=' + r.code} title="Open photo"><img loading="lazy" src={'/api/photos?code=' + r.code} alt="" style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 6, marginLeft: 8, verticalAlign: 'middle', border: '1px solid #dbe6e0' }} /></a>}</td><td data-l="Item">{r.itemName}</td>
            <td data-l="Month / Year">{(MONTH_NAMES[Number(r.month) - 1] ?? r.month).slice(0, 3)} 20{r.year}</td><td data-l="Serial">{r.serial}</td>
            <td data-l="Rate">{r.rate == null ? '₹ •••' : formatINR(r.rate)}</td><td data-l="MRP">{r.mrp ? formatINR(r.mrp) : <span className="sub">—</span>}</td>
            <td className="num" data-l="Stock">{r.stock}</td><td data-l="Created">{when(r.createdAt)}</td>
            <td><div className="row" style={{ flexWrap: 'nowrap' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => printRows([r])}>Print</button>
              {canEdit && <button className="btn btn-outline btn-sm" onClick={() => { setMrpIn(r.mrp ? String(r.mrp) : ''); setDlg({ kind: 'mrp', rec: r }); }}>MRP</button>}
              {canDelete && <button className="del" title="Delete" onClick={() => setDlg({ kind: 'del', rec: r })}>×</button>}
            </div></td>
          </tr>))}
          {loaded && !rows.length && <tr className="empty-row"><td colSpan={10}>{recs.length ? 'Nothing matches.' : 'No saved codes yet. Generate one first.'}</td></tr>}
        </tbody></table></div>
      {all.length > limit && <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}><button className="btn btn-ghost btn-sm" onClick={() => setLimit(limit + 50)}>Show more</button></div>}
      {dlg?.kind === 'mrp' && (
        <Modal title={'MRP for ' + dlg.rec.code} buttons={[{ text: 'Cancel', onClick: () => setDlg(null) }, { text: 'Save MRP', onClick: saveMrp, cls: 'btn-primary' }]}>
          <div className="rupee"><span>₹</span><input inputMode="decimal" maxLength={10} value={mrpIn} placeholder="e.g. 999" onChange={e => setMrpIn(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <p className="hint">Prints on the label only. Leave empty to remove the MRP.</p>
        </Modal>)}
      {dlg?.kind === 'del' && (
        <Modal title="Delete code?" buttons={[{ text: 'Cancel', onClick: () => setDlg(null) }, { text: 'Delete', onClick: del, cls: 'btn-danger' }]}>
          Delete {dlg.rec.code}{dlg.rec.stock ? ` (it still has ${dlg.rec.stock} pieces in stock; its stock entries will stay in the log)` : ''}?
        </Modal>)}
      {toast && <div className="toast show">{toast}</div>}
    </div>
  );
}
