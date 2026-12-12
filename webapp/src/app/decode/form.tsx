'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type DecodedCode } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { PrintPanel } from '@/components/PrintPanel';
import { extractCode } from '@/lib/core/scan';
import { PhotoBox } from '@/components/PhotoBox';

type Res = { ok: false; errors: string[] } | { ok: true; lastRateOnly: true; ratesHidden?: 'pin' | 'role' | null; data: { code: string; itemName: string | null; rate: number | null } } | { ok: true; data: Omit<DecodedCode, 'rate'> & { rate: number | null }; ratesHidden?: 'pin' | 'role' | null; saved: boolean; hasPhoto?: boolean; mrp: number | null; stock: number };

export function DecodeForm({ initial, canCreate, canDelete }: { initial: string; canCreate: boolean; canDelete: boolean }) {
  const [v, setV] = useState(initial.toUpperCase());
  const [res, setRes] = useState<Res | null>(null);
  const [note, setNote] = useState(''); const [showPrint, setShowPrint] = useState(false);
  const seq = useRef(0);
  const run = useCallback(async (code: string, quiet: boolean) => {
    if (!code.trim()) { setRes(null); return; }
    const n = ++seq.current;
    const r = await fetch('/api/decode?code=' + encodeURIComponent(code));
    if (n !== seq.current) return;
    setRes(r.ok ? await r.json() : { ok: false, errors: ['Could not decode. Please sign in again.'] });
    if (!quiet) setNote('');
  }, []);
  useEffect(() => { const t = setTimeout(() => run(v, true), 250); return () => clearTimeout(t); }, [v, run]);

  async function save(d: Omit<DecodedCode, 'rate'> & { rate: number | null }) {
    if (d.rate == null) { setNote('This code\'s rate is hidden for you, so it cannot be saved from here.'); if (res && res.ok && res.ratesHidden === 'pin') window.dispatchEvent(new Event('av:askpin')); return; }
    const r = await fetch('/api/records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemCode: d.itemCode, month: d.month, year: d.year, serial: d.serial, rate: d.rate }) });
    const j = await r.json();
    setNote(r.ok ? 'Saved ' + d.code : (j.errors ?? [j.error]).join(' '));
    if (r.ok) run(d.code, false);
  }
  if (res && res.ok && 'lastRateOnly' in res) {
    const x = res.data;
    return (
      <div className="card">
        <h2>Scan item</h2>
        <p className="sub">Scan or type a code to see the Last Rate.</p>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input className="codein" placeholder="Item code" autoComplete="off" spellCheck={false} value={v} onChange={e => setV(extractCode(e.target.value))} onKeyDown={e => { if (e.key === 'Enter') run(v, false); }} />
          <button className="btn btn-rose" onClick={() => run(v, false)}>Show</button>
        </div>
        <div className="tbl-wrap" style={{ marginTop: 16 }}><table className="kv"><tbody>
          <tr><td>Item Name</td><td>{x.itemName ?? <span className="fail">Not in Item Master</span>}</td></tr>
          <tr className="hl"><td>Last Rate</td><td>{x.rate == null ? (res.ratesHidden === 'pin' ? <>₹ ••• <button className="btn btn-sm btn-rose" onClick={() => window.dispatchEvent(new Event('av:askpin'))}>Show with PIN</button></> : <span className="sub">₹ ••• (not available for your role)</span>) : formatINR(x.rate)}</td></tr>
        </tbody></table></div>
      </div>
    );
  }
  const d = res && res.ok && !('lastRateOnly' in res) ? res.data : null;
  return (
    <div className="card">
      <h2>Decode Item Code</h2>
      <p className="sub">Type, paste or scan a code. It decodes as you type.</p>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="codein" placeholder="SHT03260125HH" autoComplete="off" spellCheck={false} value={v}
          onChange={e => setV(extractCode(e.target.value))} onKeyDown={e => { if (e.key === 'Enter') run(v, false); }} />
        <button className="btn btn-rose" onClick={() => run(v, false)}>Decode</button>
      </div>
      {res && !res.ok && <div className="msg error show">{res.errors.length > 1 ? <ul>{res.errors.map(e => <li key={e}>{e}</li>)}</ul> : res.errors[0]}</div>}
      {note && <div className="msg info show">{note}</div>}
      {res && res.ok && !('lastRateOnly' in res) && d && (
        <>
          <div className="tbl-wrap" style={{ marginTop: 16 }}>
            <table className="kv"><tbody>
              <tr><td>Item Code</td><td><span className="chip-code">{d.itemCode}</span></td></tr>
              <tr><td>Item Name</td><td>{d.itemName ?? <span className="fail">Not in Item Master</span>}</td></tr>
              <tr><td>Month</td><td>{d.monthName} ({d.month})</td></tr>
              <tr><td>Year</td><td>{d.fullYear} ({d.year})</td></tr>
              <tr><td>Serial Number</td><td>{d.serial}</td></tr>
              <tr><td>Rate Code</td><td><span className="chip-code">{d.rateCode}</span></td></tr>
              <tr><td>MRP</td><td>{res.mrp ? formatINR(res.mrp) : <span className="sub">—</span>}</td></tr>
              <tr><td>In stock</td><td>{res.saved ? <><b>{res.stock}</b> pieces</> : <span className="sub">Not saved yet</span>}</td></tr>
              <tr className="hl"><td>Actual Last Rate</td><td>{d.rate == null ? (res.ratesHidden === 'role' ? <span className="sub">₹ ••• (not available for your role)</span> : <>₹ ••• <button className="btn btn-sm btn-rose" onClick={() => window.dispatchEvent(new Event('av:askpin'))}>Show with PIN</button></>) : formatINR(d.rate)}</td></tr>
            </tbody></table>
          </div>
          {res.saved && <PhotoBox key={d.code} code={d.code} has={!!res.hasPhoto} canEdit={canCreate} canDelete={canDelete} />}
          <div className="row" style={{ marginTop: 12 }}>
            {res.saved && <button className="btn btn-ghost btn-sm" onClick={() => setShowPrint(!showPrint)}>Print label</button>}
            {res.saved ? <Link className="btn btn-outline btn-sm" href={'/stock?code=' + d.code}>Stock in / out</Link>
              : canCreate && <button className="btn btn-primary btn-sm" onClick={() => save(d)}>Save this code</button>}
          </div>
          {res.saved && showPrint && <PrintPanel rec={{ code: d.code, itemName: d.itemName ?? d.itemCode, month: d.month, year: d.year, serial: d.serial, mrp: res.mrp }} />}
        </>
      )}
    </div>
  );
}
