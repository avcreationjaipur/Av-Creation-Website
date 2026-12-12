'use client';
import { extractCode } from '@/lib/core/scan';
import { printReport } from '@/lib/report-print';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MONTH_NAMES } from '@/lib/core/coding';

interface Row { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; in: number; out: number; stock: number }
interface Move { id: string; code: string; type: 'IN' | 'OUT'; qty: number; note: string | null; reverses: string | null; reversed: boolean; createdAt: string }
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function StockView({ canWrite, initialCode, initialMode }: { canWrite: boolean; initialCode: string; initialMode?: 'IN' | 'OUT' }) {
  const [rows, setRows] = useState<Row[]>([]); const [moves, setMoves] = useState<Move[]>([]);
  const [mode, setMode] = useState<'IN' | 'OUT'>(initialMode ?? 'IN');
  const [code, setCode] = useState(initialCode.toUpperCase()); const [qty, setQty] = useState('1'); const [note, setNote] = useState('');
  const [fast, setFast] = useState(false);
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [q, setQ] = useState(''); const [itemF, setItemF] = useState(''); const [onlyIn, setOnlyIn] = useState(true);

  const load = useCallback(async () => { const r = await fetch('/api/stock'); if (r.ok) { const j = await r.json(); setRows(j.rows); setMoves(j.moves); } }, []);
  useEffect(() => { load(); }, [load]);

  const info = useMemo(() => rows.find(r => r.code === code.trim()), [rows, code]);

  async function save(quantity: string) {
    const c = code.trim();
    if (!c) { setMsg({ k: 'error', t: 'Scan or type an item code first.' }); return; }
    if (!info) { setMsg({ k: 'error', t: `Code ${c} is not saved yet. Generate it first.` }); return; }
    const r = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c, type: mode, qty: quantity, note }) });
    const j = await r.json();
    if (!r.ok) { setMsg({ k: 'error', t: j.error }); return; }
    setMsg({ k: 'success', t: `Stock ${mode === 'IN' ? 'in' : 'out'} saved: ${quantity} × ${c}` });
    setCode(''); setNote(''); if (!fast) setQty('1');
    load();
  }
  async function reverse(id: string) {
    if (!confirm('Reverse this entry? A new opposite entry will be added; the original stays in the history.')) return;
    const r = await fetch('/api/stock/reverse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: 'Reversed. A correcting entry was added.' } : { k: 'error', t: j.error ?? 'Could not reverse.' });
    if (r.ok) load();
  }

  const items = useMemo(() => [...new Map(rows.map(r => [r.itemCode, r.itemName] as [string, string])).entries()], [rows]);
  const shown = rows.filter(r => (!onlyIn || r.stock > 0) && (!itemF || r.itemCode === itemF) && (!q || r.code.includes(q.toUpperCase()) || r.itemName.toLowerCase().includes(q.toLowerCase())));
  function printPdf() { printReport('Stock', ['Code', 'Item', 'Month / Year', 'Serial', 'In', 'Out', 'Stock'], shown.map(r => [r.code, r.itemName, r.month + '/' + r.year, r.serial, r.in, r.out, r.stock]), 'AV Creation'); }
  function exportCsv() {
    const lines = [['Code', 'Item', 'Month', 'Year', 'Serial', 'In', 'Out', 'Stock'], ...shown.map(r => [r.code, r.itemName, r.month, r.year, r.serial, r.in, r.out, r.stock])];
    const blob = new Blob([lines.map(l => l.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'av-stock.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
  return (
    <>
      <div className="g2">
        <div className="card">
          <h2>Stock In / Out</h2>
          <p className="sub">Choose In or Out, then scan the label or type the code and press Enter.</p>
          <div className="mode">
            <button className={'in' + (mode === 'IN' ? ' on' : '')} onClick={() => setMode('IN')}>STOCK IN</button>
            <button className={'out' + (mode === 'OUT' ? ' on' : '')} onClick={() => setMode('OUT')}>STOCK OUT</button>
          </div>
          <div className="field" style={{ marginTop: 14 }}><label htmlFor="sCode">Item code</label>
            <input id="sCode" className="scanbox" placeholder="Scan here" autoComplete="off" spellCheck={false} value={code}
              onChange={e => setCode(extractCode(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter' && canWrite) save(fast ? '1' : qty); }} /></div>
          <div className="fields" style={{ marginTop: 10 }}>
            <div className="field"><label htmlFor="sQty">Quantity</label><input id="sQty" inputMode="numeric" maxLength={6} value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} /></div>
            <div className="field"><label htmlFor="sNote">Note <small>(optional)</small></label><input id="sNote" placeholder="e.g. Bill 245" maxLength={60} value={note} onChange={e => setNote(e.target.value)} /></div>
          </div>
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" checked={fast} onChange={e => setFast(e.target.checked)} /> Fast scan mode: save quantity 1 on every scan</label>
          <button className="btn btn-primary btn-big" onClick={() => save(fast ? '1' : qty)} disabled={!canWrite}>SAVE STOCK {mode}</button>
          {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
          {info && <div className="infocard show"><b>{info.itemName}</b> · {MONTH_NAMES[Number(info.month) - 1]} 20{info.year} · serial {info.serial}<div>In stock now: <span className="bigstock">{info.stock}</span> pieces</div></div>}
        </div>
        <div className="card">
          <h2>Recent movements</h2>
          <p className="sub">Latest stock in and out.{canWrite && ' Wrong entry? Tap Reverse – it adds a correcting entry, nothing is deleted.'}</p>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>Type</th><th>Code</th><th className="num">Qty</th><th>When</th><th></th></tr></thead>
            <tbody>{moves.map(m => (
              <tr key={m.id}><td data-l="Type"><span className={'tag ' + (m.type === 'IN' ? 'in' : 'out')}>{m.type}</span></td><td className="mono" data-l="Code">{m.code}</td><td className="num" data-l="Qty">{m.qty}</td><td data-l="When">{when(m.createdAt)}</td>
                <td>{m.reverses ? <span className="sub">reversal</span> : m.reversed ? <span className="sub">reversed</span> : canWrite && <button className="btn btn-ghost btn-sm" onClick={() => reverse(m.id)}>Reverse</button>}</td></tr>))}
              {!moves.length && <tr className="empty-row"><td colSpan={5}>No movements yet.</td></tr>}</tbody></table></div>
        </div>
      </div>
      <div className="card">
        <h2>Current stock</h2>
        <div className="row" style={{ margin: '10px 0 14px' }}>
          <input placeholder="Search code or item" style={{ maxWidth: 280 }} value={q} onChange={e => setQ(e.target.value)} />
          <select style={{ maxWidth: 200 }} value={itemF} onChange={e => setItemF(e.target.value)}><option value="">All items</option>{items.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          <label className="check"><input type="checkbox" checked={onlyIn} onChange={e => setOnlyIn(e.target.checked)} /> Only items in stock</label>
          <button className="btn btn-outline btn-sm" style={{ marginLeft: 'auto' }} onClick={printPdf}>Print / PDF</button>
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>Export CSV</button>
        </div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>Code</th><th>Item</th><th>Month / Year</th><th>Serial</th><th className="num">In</th><th className="num">Out</th><th className="num">Stock</th></tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.code}><td className="mono" data-l="Code">{r.code}</td><td data-l="Item">{r.itemName}</td><td data-l="Month / Year">{r.month}/20{r.year}</td><td data-l="Serial">{r.serial}</td>
              <td className="num" data-l="In">{r.in}</td><td className="num" data-l="Out">{r.out}</td><td className="num" data-l="Stock"><b>{r.stock}</b></td></tr>))}
            {!shown.length && <tr className="empty-row"><td colSpan={7}>Nothing to show.</td></tr>}</tbody></table></div>
      </div>
    </>
  );
}
