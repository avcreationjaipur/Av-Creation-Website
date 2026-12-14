'use client';
import { whenShort as when } from '@/lib/format';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type DecodedCode } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { PrintPanel } from '@/components/PrintPanel';
import { LabelBig } from '@/components/LabelBig';
import { extractCode } from '@/lib/core/scan';
import { PhotoBox } from '@/components/PhotoBox';
import { CameraScanner } from '@/components/CameraScanner';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { beepOn, scanBeep, setBeepOn } from '@/lib/scan-sound';

type Full = Omit<DecodedCode, 'rate'> & { rate: number | null };
type Res = { ok: false; errors: string[] } | { ok: true; lastRateOnly: true; ratesHidden?: 'pin' | 'role' | null; data: { code: string; itemName: string | null; serial?: string; rate: number | null } }
  | { ok: true; data: Full; ratesHidden?: 'pin' | 'role' | null; saved: boolean; design?: string | null; fabricType?: string | null; hasPhoto?: boolean; mrp: number | null; unit?: string | null; stock: number; locs?: { name: string; qty: number }[];
      fabricCost?: number | null; workCost?: number | null; laceCost?: number | null; margin?: number | null; wholesaleRate?: number | null };
interface Scan { id: string; at: string; code: string; itemName: string; mrp: number | null }

export function DecodeForm({ initial, canCreate, canDelete, scanOnly = false, isOwner = false }: { initial: string; canCreate: boolean; canDelete: boolean; scanOnly?: boolean; isOwner?: boolean }) {
  const [v, setV] = useState(initial.toUpperCase());
  const [res, setRes] = useState<Res | null>(null);
  const [note, setNote] = useState(''); const [showPrint, setShowPrint] = useState(false);
  const [tab, setTab] = useState<'cam' | 'usb' | 'type'>(initial ? 'type' : 'cam');
  const [days, setDays] = useState<1 | 7>(1); const [scans, setScans] = useState<Scan[]>([]);
  const seq = useRef(0); const box = useRef<HTMLInputElement>(null); const first = useRef(!!initial);
  const loadScans = useCallback(async () => { const r = await fetch('/api/scans?days=' + days); if (r.ok) setScans(await r.json()); }, [days]);
  useEffect(() => { loadScans(); }, [loadScans]);
  const run = useCallback(async (code: string, quiet: boolean, scan = false) => {
    if (!code.trim()) { setRes(null); return; }
    const n = ++seq.current;
    const r = await fetch('/api/decode?code=' + encodeURIComponent(code) + (scan ? '&scan=1' : ''));
    if (n !== seq.current) return;
    const j: Res = r.ok ? await r.json() : { ok: false, errors: ['Could not decode. Please sign in again.'] };
    setRes(j);
    if (scan) scanBeep(j.ok);
    if (!quiet) setNote('');
    if (scan) loadScans();
  }, [loadScans]);
  useEffect(() => { const t = setTimeout(() => { run(v, true, first.current); first.current = false; }, 250); return () => clearTimeout(t); }, [v, run]);
  const onCam = useCallback((c: string) => { const x = extractCode(c); setV(x); run(x, false, true); }, [run]);
  const [beep, setBeep] = useState(true);
  useEffect(() => { setBeep(beepOn()); }, []);
  const pickTab = (t: 'cam' | 'usb' | 'type') => { setTab(t); if (t !== 'cam') setTimeout(() => box.current?.focus(), 50); };

  async function save(d: Full) {
    if (d.rate == null) { setNote('This code\'s rate is hidden for you, so it cannot be saved from here.'); if (res && res.ok && res.ratesHidden === 'pin') window.dispatchEvent(new Event('av:askpin')); return; }
    const r = await fetch('/api/records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemCode: d.itemCode, month: d.month, year: d.year, serial: d.serial, rate: d.rate }) });
    const j = await r.json();
    setNote(r.ok ? 'Saved ' + d.code : (j.errors ?? [j.error]).join(' '));
    if (r.ok) run(d.code, false);
  }
  const rateCell = (rate: number | null, hidden?: 'pin' | 'role' | null) => rate == null ? (hidden === 'role' ? <span className="sub">₹ ••• (not for your role)</span> : <>₹ ••• <button className="btn btn-sm btn-rose" onClick={() => window.dispatchEvent(new Event('av:askpin'))}>Show with PIN</button></>) : formatINR(rate);
  const again = (t: 'cam' | 'usb' | 'type') => { setRes(null); setV(''); setNote(''); pickTab(t); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const nextBar = (
    <div className="card" style={{ marginTop: 16 }}><h2>Scan next code</h2>
      <div className="row">
        <button className="btn btn-rose" onClick={() => again('cam')}><Icon name="scan" size={16} /> New Scan</button>
        <button className="btn btn-primary" onClick={() => again('usb')}><Icon name="generate" size={16} /> USB Scan</button>
        <button className="btn btn-ghost" onClick={() => again('type')}><Icon name="items" size={16} /> Enter Code</button>
      </div></div>
  );
  const finderCard = (
    <div className="card">
      <div className="tabs">
        <button className={tab === 'cam' ? 'on' : ''} onClick={() => pickTab('cam')}><Icon name="scan" size={16} /> Camera Scan</button>
        <button className={tab === 'usb' ? 'on' : ''} onClick={() => pickTab('usb')}><Icon name="generate" size={16} /> USB Scanner</button>
        <button className={tab === 'type' ? 'on' : ''} onClick={() => pickTab('type')}><Icon name="items" size={16} /> Enter Code</button>
      </div>
      <div className="sndrow"><span>After a scan:</span>
        <button type="button" className={beep ? 'on' : ''} aria-pressed={beep} onClick={() => { setBeepOn(!beep); setBeep(!beep); }}>{beep ? '🔊 Beep on' : '🔇 Beep off'}</button>
        {beep && <button type="button" onClick={() => scanBeep(true)}>▶ Test</button>}</div>
      {tab === 'cam' ? <CameraScanner onCode={onCam} height={290} /> : <>
        <p className="sub">{tab === 'usb' ? 'Click in the box and scan with your USB / Bluetooth scanner. The code is read and decoded automatically.' : 'Type or paste the item code and press Decode.'}</p>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input ref={box} className="codein" placeholder="SHT03260125HH" autoComplete="off" spellCheck={false} value={v} aria-label="Item code"
            onChange={e => setV(extractCode(e.target.value))} onKeyDown={e => { if (e.key === 'Enter') run(v, false, true); }} />
          <button className="btn btn-rose" onClick={() => run(v, false, true)}>Decode</button>
        </div></>}
    </div>
  );
  const finder = res && res.ok ? null : finderCard;
  const history = (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="toolbar" style={{ marginTop: 0 }}><h2 style={{ marginRight: 'auto' }}>Recent Scan History</h2>
        <div className="field"><select aria-label="Period" value={days} onChange={e => setDays(Number(e.target.value) as 1 | 7)}><option value={1}>Today</option><option value={7}>Last 7 days</option></select></div>
        <button className="btn btn-rose" disabled={!scans.length} onClick={() => downloadCsv('av-scan-history.csv', ['Scanned At', 'Code', 'Item', 'MRP'], scans.map(s => [new Date(s.at).toLocaleString('en-IN'), s.code, s.itemName, s.mrp ?? '']))}>Export CSV</button></div>
      <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Scanned At</th><th>Code</th><th>Item Name</th><th className="num">MRP (₹)</th><th></th></tr></thead>
        <tbody>{scans.map((s, i) => <tr key={s.id}><td data-l="#">{i + 1}</td><td data-l="Scanned">{when(s.at)}</td><td className="mono" data-l="Code">{s.code}</td><td data-l="Item">{s.itemName}</td><td className="num" data-l="MRP">{s.mrp ? formatINR(s.mrp) : '—'}</td>
          <td><button className="iconbtn" title="View" onClick={() => { setV(s.code); run(s.code, false); }}><Icon name="decode" size={16} /></button></td></tr>)}
          {!scans.length && <tr className="empty-row"><td colSpan={6}>No scans yet. Scan a label or press Decode.</td></tr>}</tbody></table></div>
      <p className="hint">Only your own scans are listed.</p>
    </div>
  );

  if (res && res.ok && 'lastRateOnly' in res) {
    const x = res.data;
    return (
      <>{finder}
        <div className="card" style={finder ? { marginTop: 16 } : undefined}><h2>Item</h2>
          <div className="tbl-wrap"><table className="kv"><tbody>
            <tr><td>Item Name</td><td>{x.itemName ?? <span className="fail">Not in Item Master</span>}</td></tr>
            <tr><td>Serial No.</td><td className="mono">{x.serial ?? '—'}</td></tr>
            <tr><td>Item Code</td><td className="mono">{x.code}</td></tr>
            <tr className="hl"><td>Last Rate</td><td>{rateCell(x.rate, res.ratesHidden)}</td></tr>
          </tbody></table></div></div>{nextBar}</>
    );
  }
  const d = res && res.ok && !('lastRateOnly' in res) ? res.data : null;
  const full = res && res.ok && !('lastRateOnly' in res) ? res : null;
  return (
    <>
      <div className={finder ? 'two' : undefined}>
        {finder}
        <div className="card">
          <h2>Item Details {full && <span className="pill green" style={{ float: 'right' }}>{full.saved ? 'Code Found' : 'Valid code (not saved)'}</span>}</h2>
          {res && !res.ok && <div className="msg error show">{res.errors.length > 1 ? <ul>{res.errors.map(e => <li key={e}>{e}</li>)}</ul> : res.errors[0]}</div>}
          {note && <div className="msg info show">{note}</div>}
          {!res && <p className="sub">Scan or type a code to see the item.</p>}
          {full && d && (
            <>
              {full.saved && <LabelBig rec={{ code: d.code, itemName: d.itemName ?? d.itemCode, month: d.month, year: d.year, serial: d.serial, mrp: full.mrp }} />}
              <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14, marginTop: 10 }}>
                <div style={{ flex: 1 }}><b style={{ fontFamily: 'var(--serif)', fontSize: 20 }}>{d.itemName ?? <span className="fail">Not in Item Master</span>}</b> <span className="chip-code">{d.code}</span>
                  <dl className="kv2"><dt>Item code</dt><dd>{d.itemCode}</dd><dt>Design / Type</dt><dd>{full.design ?? '—'}</dd><dt>Fabric Type</dt><dd>{full.fabricType ?? '—'}</dd><dt>Month / Year</dt><dd>{d.month} – {d.monthName} / {d.fullYear} ({d.year})</dd><dt>Serial No.</dt><dd>{d.serial}</dd><dt>Rate code</dt><dd>{d.rateCode}</dd><dt>Unit</dt><dd>{full.unit ?? 'Pcs'}</dd></dl></div>
              </div>
              <div className="minis" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
                <div className="mini p"><small>MRP</small><b>{full.mrp ? formatINR(full.mrp) : '—'}</b></div>
                <div className={scanOnly ? 'mini hot' : 'mini g'}><small>Last Rate</small><b style={{ fontSize: scanOnly ? 28 : 16 }}>{rateCell(d.rate, full.ratesHidden)}</b></div>
                <div className="mini g"><small>Current Stock</small><b>{full.saved ? full.stock + ' Pcs' : '—'}</b></div>
                <div className="mini p"><small>Location</small><b style={{ fontSize: 15 }}>{full.saved ? ((full.locs ?? []).filter(l => l.qty > 0).map(l => l.name).join(', ') || '—') : '—'}</b></div>
              </div>
              {isOwner && full.saved && (full.fabricCost != null || full.workCost != null || full.laceCost != null || full.margin != null || full.wholesaleRate != null) && (
                <div className="minis" style={{ gridTemplateColumns: 'repeat(5,minmax(0,1fr))', marginTop: 8 }}>
                  <div className="mini"><small>Fabric Cost</small><b>{full.fabricCost ? formatINR(full.fabricCost) : '—'}</b></div>
                  <div className="mini"><small>Work on Fabric</small><b>{full.workCost ? formatINR(full.workCost) : '—'}</b></div>
                  <div className="mini"><small>Lace</small><b>{full.laceCost ? formatINR(full.laceCost) : '—'}</b></div>
                  <div className="mini"><small>Margin</small><b>{full.margin ? formatINR(full.margin) : '—'}</b></div>
                  <div className="mini g"><small>Wholesale Rate</small><b>{full.wholesaleRate ? formatINR(full.wholesaleRate) : '—'}</b></div>
                </div>
              )}
              {!scanOnly && <div className="row">
                {full.saved ? <button className="btn btn-primary btn-sm" onClick={() => setShowPrint(!showPrint)}><Icon name="print" size={15} /> Print Label</button>
                  : canCreate && <button className="btn btn-primary btn-sm" onClick={() => save(d)}>Save this code</button>}
                {full.saved && canCreate && <Link className="btn btn-ghost btn-sm" href={'/items?code=' + d.code}><Icon name="edit" size={14} /> Edit Details</Link>}
                {full.saved && <Link className="btn btn-ghost btn-sm" href={'/stock?mode=IN&code=' + d.code}>+ Stock In</Link>}
                {full.saved && <Link className="btn btn-ghost btn-sm" href={'/stock?mode=OUT&code=' + d.code}>− Stock Out</Link>}
                {full.saved && <Link className="btn btn-ghost btn-sm" href={'/stock?code=' + d.code + '#history'}>View History</Link>}
              </div>}
              {full.saved && <PhotoBox key={d.code} code={d.code} has={!!full.hasPhoto} canEdit={canCreate} canDelete={canDelete} />}
              {!scanOnly && full.saved && showPrint && <PrintPanel rec={{ code: d.code, itemName: d.itemName ?? d.itemCode, month: d.month, year: d.year, serial: d.serial, mrp: full.mrp }} />}
            </>
          )}
        </div>
      </div>
      {res && res.ok && nextBar}
      {!scanOnly && history}
    </>
  );
}
