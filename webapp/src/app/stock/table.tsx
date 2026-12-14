'use client';
import { whenShort as when } from '@/lib/format';
import { extractCode } from '@/lib/core/scan';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MONTH_NAMES } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { downloadCsv } from '@/lib/csv';
import { Icon } from '@/components/icons';
import { Modal } from '@/components/Modal';
import { TransferPanel } from '@/components/TransferPanel';

interface Row { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; design: string | null; hasPhoto: boolean; rate: number | null; mrp: number | null; stock: number; locs: { name: string; qty: number }[] }
interface Hist { id: string; code: string; type: 'IN' | 'OUT'; qty: number; note: string | null; reverses: string | null; reversed: boolean; location: string; createdAt: string; before: number; after: number; itemName: string; user: string }
const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export function StockView({ canWrite, initialCode, initialMode, initialFrom = '', initialTo = '' }: { canWrite: boolean; initialCode: string; initialMode?: 'IN' | 'OUT'; initialFrom?: string; initialTo?: string }) {
  const [rows, setRows] = useState<Row[]>([]); const [hist, setHist] = useState<Hist[]>([]); const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<'IN' | 'OUT' | 'XFR'>(initialMode ?? 'IN');
  const [code, setCode] = useState(initialCode.toUpperCase()); const [qty, setQty] = useState('1'); const [note, setNote] = useState('');
  const [fast, setFast] = useState(false);
  const [locList, setLocList] = useState<string[]>(['Main Store']); const [loc, setLoc] = useState('Main Store'); const [fLoc, setFLoc] = useState('');
  useEffect(() => { fetch('/api/locations').then(r => r.ok ? r.json() : []).then((l: { name: string; active: boolean }[]) => { const a = l.filter(x => x.active).map(x => x.name); if (a.length) setLocList(a); }); }, []);
  useEffect(() => { fetch('/api/branch').then(r => r.ok ? r.json() : null).then(j => { if (j?.current) setLoc(j.current); }).catch(() => {}); }, []); // Stock In / Out starts at the branch chosen in the top bar
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [fType, setFType] = useState(''); const [fFrom, setFFrom] = useState(initialFrom); const [fTo, setFTo] = useState(initialTo); const [fCode, setFCode] = useState(initialCode.toUpperCase());
  const [editing, setEditing] = useState<Hist | null>(null); const [eQty, setEQty] = useState(''); const [eNote, setENote] = useState(''); const [eErr, setEErr] = useState('');

  const loadRows = useCallback(async () => { const r = await fetch('/api/stock'); if (r.ok) setRows((await r.json()).rows); }, []);
  const loadHist = useCallback(async () => {
    const p = new URLSearchParams({ limit: '100' }); if (fType) p.set('type', fType); if (fFrom) p.set('from', fFrom); if (fTo) p.set('to', fTo); if (fCode.trim()) p.set('code', fCode.trim()); if (fLoc) p.set('location', fLoc);
    const r = await fetch('/api/stock/history?' + p); if (r.ok) { const j = await r.json(); setHist(j.rows); setTotal(j.total); }
  }, [fType, fFrom, fTo, fCode, fLoc]);
  useEffect(() => { loadRows(); }, [loadRows]);
  useEffect(() => { loadHist(); }, [loadHist]);
  const reload = () => { loadRows(); loadHist(); };

  const info = useMemo(() => rows.find(r => r.code === code.trim()), [rows, code]);
  const n = parseInt(qty, 10) || 0;
  const here = info ? (info.locs.find(l => l.name === loc)?.qty ?? 0) : 0;
  const after = info ? (mode === 'IN' ? here + n : here - n) : 0;

  async function save(quantity: string) {
    const c = code.trim();
    if (!c) { setMsg({ k: 'error', t: 'Scan or type an item code first.' }); return; }
    if (!info) { setMsg({ k: 'error', t: `Code ${c} is not saved yet. Generate it first.` }); return; }
    const r = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c, type: mode, qty: quantity, note, location: loc }) });
    const j = await r.json();
    if (!r.ok) { setMsg({ k: 'error', t: j.error }); return; }
    setMsg({ k: 'success', t: `Stock ${mode === 'IN' ? 'in' : 'out'} saved: ${quantity} × ${c}` });
    setCode(''); setNote(''); if (!fast) setQty('1');
    reload();
  }
  async function reverse(id: string) {
    if (!confirm('Reverse this entry? A new opposite entry will be added; the original stays in the history.')) return;
    const r = await fetch('/api/stock/reverse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: 'Reversed. A correcting entry was added.' } : { k: 'error', t: j.error ?? 'Could not reverse.' });
    if (r.ok) reload();
  }
  function openEdit(m: Hist) { setEditing(m); setEQty(String(m.qty)); setENote(m.note ?? ''); setEErr(''); }
  async function saveEdit() {
    if (!editing) return;
    setEErr('');
    const r = await fetch('/api/stock?id=' + editing.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ qty: eQty, note: eNote }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setEErr(j.error ?? 'Could not save.'); return; }
    setMsg({ k: 'success', t: `Updated ${editing.code} (${editing.type}) · ${when(editing.createdAt)}.` });
    setEditing(null); reload();
  }
  const exportCsv = () => downloadCsv('av-stock-movements.csv', ['Date & Time', 'Type', 'Item Code', 'Item Name', 'Location', 'Quantity', 'Stock Before', 'Stock After', 'Note', 'User'], hist.map(h => [new Date(h.createdAt).toLocaleString('en-IN'), h.type, h.code, h.itemName, h.location, h.qty, h.before, h.after, h.note ?? '', h.user]));
  const out = mode === 'OUT';
  if (mode === 'XFR') return (
    <>
      <div className="tabs seg2">
        <button onClick={() => setMode('IN')}><Icon name="in" size={18} /> Stock In (Add)</button>
        <button className="out" onClick={() => setMode('OUT')}><Icon name="out" size={18} /> Stock Out (Remove)</button>
        <button className="on" onClick={() => setMode('XFR')}><Icon name="generate" size={18} /> Stock Transfer</button>
      </div>
      <TransferPanel canWrite={canWrite} locList={locList} />
    </>
  );
  return (
    <>
      <div className="two">
        <div className="card">
          <div className="tabs seg2">
            <button className={mode === 'IN' ? 'on' : ''} onClick={() => setMode('IN')}><Icon name="in" size={18} /> Stock In (Add)</button>
            <button className={'out' + (mode === 'OUT' ? ' on' : '')} onClick={() => setMode('OUT')}><Icon name="out" size={18} /> Stock Out (Remove)</button>
            <button onClick={() => setMode('XFR')}><Icon name="generate" size={18} /> Stock Transfer</button>
          </div>
          <div className="field"><label htmlFor="sCode">Scan / Enter Item Code *</label>
            <input id="sCode" className="scanbox" placeholder="Scan here" autoComplete="off" spellCheck={false} value={code}
              onChange={e => setCode(extractCode(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter' && canWrite) save(fast ? '1' : qty); }} /></div>
          <div className="fields" style={{ marginTop: 10 }}>
            <div className="field"><label htmlFor="sQty">Quantity *</label><input id="sQty" type="number" min={1} max={1000000} value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} /></div>
            <div className="field"><label htmlFor="sNote">Reference / Note <small>(optional)</small></label><input id="sNote" placeholder="e.g. Bill No. 245" maxLength={60} value={note} onChange={e => setNote(e.target.value)} /></div>
            <div className="field"><label htmlFor="sDate">Date *</label><input id="sDate" readOnly tabIndex={-1} value={new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).replace(/ /g, ' – ')} title="Entries are saved with today's date and time" /></div>
            <div className="field"><label htmlFor="sLoc">Location / Store</label><select id="sLoc" value={loc} onChange={e => setLoc(e.target.value)}>{locList.map(l => <option key={l}>{l}</option>)}</select></div>
          </div>
          <label className="switch" style={{ marginTop: 12 }}><input type="checkbox" checked={fast} onChange={e => setFast(e.target.checked)} /><i /> <span>Fast scan mode: save quantity 1 on every scan</span></label>
          <div className="row" style={{ marginTop: 14 }}>
            <button className={'btn btn-big ' + (out ? 'btn-primary' : 'btn-rose')} style={{ flex: 1, marginTop: 0 }} onClick={() => save(fast ? '1' : qty)} disabled={!canWrite}><Icon name={out ? 'minus' : 'plus'} size={18} /> {out ? 'Remove Stock Out' : 'Add Stock In'}</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={() => { setCode(''); setQty('1'); setNote(''); setMsg(null); }}>Reset</button>
          </div>
          {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
        </div>
        <div className="card">
          <h2>Item Details {info && <span className="chip-code" style={{ float: 'right', fontSize: 12 }}>{info.code}</span>}</h2>
          {!info ? <p className="sub">{code.trim() ? 'This code is not saved yet. Generate it first.' : 'Scan or type a code to see the item.'}</p> : (
            <>
              <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14, marginTop: 10 }}>
                <div style={{ width: 130, flex: 'none' }}>{info.hasPhoto ? <img className="thumb big" alt="" src={'/api/photos?code=' + info.code} /> : <div className="nophoto" style={{ width: 130, height: 130 }}>No photo</div>}</div>
                <dl className="kv2" style={{ flex: 1 }}>
                  <dt>Item</dt><dd>{info.itemName} ({info.itemCode})</dd>
                  <dt>Design / Type</dt><dd>{info.design ?? '—'}</dd>
                  <dt>Month / Year</dt><dd>{info.month} – {MONTH_NAMES[Number(info.month) - 1]} / 20{info.year}</dd>
                  <dt>Serial No.</dt><dd>{info.serial}</dd>
                </dl>
              </div>
              <div className="minis">
                <div className="mini p"><small>MRP</small><b>{info.mrp ? formatINR(info.mrp) : '—'}</b></div>
                <div className="mini g"><small>Last Rate</small><b>{info.rate == null ? '₹ •••' : formatINR(info.rate)}</b></div>
                <div className="mini g"><small>Current Stock <span className="sub">({loc})</span></small><b>{here} Pcs</b></div>
                <div className={'mini ' + (out && after < 0 ? 'p' : 'p')}><small>After Stock {out ? 'Out' : 'In'}</small><b style={out && after < 0 ? { color: '#b23a5f' } : undefined}>{n ? after : here} Pcs</b></div>
              </div>
              {out && after < 0 && <div className="msg error show">Not enough stock: only {here} available at {loc}.</div>}
            </>
          )}
        </div>
      </div>
      <div className="card" id="history" style={{ marginTop: 16 }}>
        <h2>Stock Movement History</h2>
        <div className="toolbar">
          <div className="field"><label htmlFor="hType">Movements</label><select id="hType" value={fType} onChange={e => setFType(e.target.value)}><option value="">All movements</option><option value="IN">Stock In only</option><option value="OUT">Stock Out only</option></select></div>
          <div className="field"><label htmlFor="hFrom">From</label><input id="hFrom" type="date" max={today()} value={fFrom} onChange={e => setFFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="hTo">To</label><input id="hTo" type="date" max={today()} value={fTo} onChange={e => setFTo(e.target.value)} /></div>
          <div className="field"><label htmlFor="hLoc">Location</label><select id="hLoc" value={fLoc} onChange={e => setFLoc(e.target.value)}><option value="">All locations</option>{locList.map(l => <option key={l}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="hCode">Item code</label><input id="hCode" placeholder="All codes" value={fCode} onChange={e => setFCode(extractCode(e.target.value))} /></div>
          <button className="btn btn-ghost" onClick={() => { setFType(''); setFFrom(''); setFTo(''); setFCode(''); setFLoc(''); }}>Reset</button>
          <button className="btn btn-rose" style={{ marginLeft: 'auto' }} onClick={exportCsv}>Export CSV</button>
        </div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Date &amp; Time</th><th>Type</th><th>Item Code</th><th>Item Name</th><th>Location</th><th className="num">Qty</th><th className="num">Before</th><th className="num">After</th><th>Reference / Note</th><th>User</th><th></th></tr></thead>
          <tbody>{hist.map((m, i) => (
            <tr key={m.id}><td data-l="#">{i + 1}</td><td data-l="When">{when(m.createdAt)}</td><td data-l="Type"><span className={'tag ' + (m.type === 'IN' ? 'in' : 'out')}>{m.type}</span></td><td className="mono" data-l="Code">{m.code}</td><td data-l="Item">{m.itemName}</td><td data-l="Location">{m.location}</td>
              <td className="num" data-l="Qty">{m.qty}</td><td className="num" data-l="Before">{m.before}</td><td className="num" data-l="After">{m.after}</td><td data-l="Note">{m.note ?? ''}</td><td data-l="User">{m.user}</td>
              <td><div className="row" style={{ gap: 6, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                {canWrite && <button className="btn btn-ghost btn-sm" onClick={() => openEdit(m)}>Edit</button>}
                {m.reverses ? <span className="sub">reversal</span> : m.reversed ? <span className="sub">reversed</span> : canWrite && <button className="btn btn-ghost btn-sm" onClick={() => reverse(m.id)}>Reverse</button>}
              </div></td></tr>))}
            {!hist.length && <tr className="empty-row"><td colSpan={12}>No movements found.</td></tr>}</tbody></table></div>
        <p className="hint">Showing {hist.length} of {total} movements (latest first). Tap Edit to fix the quantity or note directly, or Reverse to add a correcting entry instead (works for any store).</p>
      </div>
      {editing && (
        <Modal title={`Edit entry – ${editing.code} (${editing.type})`} buttons={[
          { text: 'Cancel', onClick: () => setEditing(null) },
          { text: 'Save', cls: 'btn-rose', onClick: saveEdit },
        ]}>
          <div className="fields">
            <div className="field"><label htmlFor="eQty">Quantity *</label><input id="eQty" type="number" min={1} max={1000000} value={eQty} onChange={e => setEQty(e.target.value.replace(/\D/g, ''))} /></div>
            <div className="field"><label htmlFor="eNote">Reference / Note</label><input id="eNote" maxLength={200} value={eNote} onChange={e => setENote(e.target.value)} /></div>
          </div>
          <p className="hint">Location: {editing.location} · {when(editing.createdAt)}. The type ({editing.type}) and store can&apos;t be changed here — use Reverse for that instead.</p>
          {eErr && <div className="msg error show">{eErr}</div>}
        </Modal>
      )}
    </>
  );
}
