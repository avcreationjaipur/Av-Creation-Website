'use client';
import { useCallback, useEffect, useState } from 'react';
import { PrintPanel } from '@/components/PrintPanel';
import { MONTH_NAMES, barcodeSVG, encodeRate, isValidRate, isValidSerial, SERIAL_MAX_DIGITS, pad } from '@/lib/core/coding';

interface Saved { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; rateCode: string; mrp: number | null }

export function GenerateForm({ items, canCreate, canStock }: { items: { code: string; name: string }[]; canCreate: boolean; canStock: boolean }) {
  const now = new Date(), thisYear = now.getFullYear();
  const [item, setItem] = useState(items[0]?.code ?? '');
  const [month, setMonth] = useState(pad(now.getMonth() + 1, 2));
  const [year, setYear] = useState(String(thisYear));
  const [serial, setSerial] = useState(''); const [serialAuto, setSerialAuto] = useState(true);
  const [rate, setRate] = useState(''); const [mrp, setMrp] = useState('');
  const [err, setErr] = useState<string[]>([]);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [info, setInfo] = useState('');
  const [qty, setQty] = useState(''); const [stockMsg, setStockMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const loadSerial = useCallback(async () => {
    const r = await fetch(`/api/records?next=${item}&month=${month}&year=${year.slice(-2)}`);
    if (r.ok) setSerial((await r.json()).serial);
  }, [item, month, year]);
  useEffect(() => { if (serialAuto && item) loadSerial(); }, [serialAuto, item, month, year, loadSerial]);

  const s = serial.trim(), r = rate.trim();
  const serialHint = s ? (isValidSerial(s) ? 'Will be used exactly as: ' + s : `Digits only, 1 to ${SERIAL_MAX_DIGITS}.`) : 'Type it the way you want: 7, 12, 012 or 00012.';
  const rateOk = isValidRate(r);
  const rateHint = r ? (rateOk ? 'Hidden as: ' + encodeRate(r) : 'Enter a whole number of ₹10 or more, with no leading zero.') : 'Hidden as: —';

  async function generate() {
    setErr([]); setInfo(''); setStockMsg(null);
    const res = await fetch('/api/records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemCode: item, month, year, serial, rate, mrp }) });
    const j = await res.json();
    if (!res.ok) { setErr(j.errors ?? [j.error ?? 'Could not save']); return; }
    setSaved({ code: j.code, itemCode: j.itemCode, itemName: j.itemName, month: j.month, year: j.year, serial: j.serial, rateCode: j.rateCode, mrp: j.mrp == null ? null : Number(j.mrp) });
    setInfo(`Saved ${j.code}` + (j.mrp ? ` · MRP ₹${Number(j.mrp).toLocaleString('en-IN')}` : '') + '.');
    setSerialAuto(true); loadSerial(); // next serial fills itself
  }
  function another() { setSaved(null); setErr([]); setInfo(''); setStockMsg(null); }
  function reset() { setSaved(null); setErr([]); setInfo(''); setRate(''); setMrp(''); setSerialAuto(true); setStockMsg(null); }
  async function copy() { if (saved) { try { await navigator.clipboard.writeText(saved.code); setInfo('Copied ' + saved.code); } catch { setInfo('Copy is not allowed here.'); } } }
  async function addStock() {
    if (!saved) return;
    const res = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: saved.code, type: 'IN', qty }) });
    const j = await res.json();
    setStockMsg({ ok: res.ok, t: res.ok ? `Added ${qty} pieces to stock for ${saved.code}.` : j.error }); if (res.ok) setQty('');
  }
  const years = Array.from({ length: 6 }, (_, i) => thisYear - 2 + i);
  const itemName = items.find(i => i.code === item)?.name;
  return (
    <div className="card">
      <h2>Generate Item Code</h2>
      <p className="sub">Every generated code is saved automatically. No separators are ever added.</p>
      <div className="fields">
        <div className="field"><label htmlFor="gItem">1. Item Name</label>
          <select id="gItem" value={item} onChange={e => setItem(e.target.value)}>{items.map(i => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}</select></div>
        <div className="field"><label htmlFor="gCode">2. Item Code <small>(auto)</small></label><input id="gCode" readOnly tabIndex={-1} value={item} /></div>
        <div className="field"><label htmlFor="gMonth">3. Month</label>
          <select id="gMonth" value={month} onChange={e => setMonth(e.target.value)}>{MONTH_NAMES.map((n, i) => <option key={n} value={pad(i + 1, 2)}>{pad(i + 1, 2)} – {n}</option>)}</select></div>
        <div className="field"><label htmlFor="gYear">4. Year</label>
          <select id="gYear" value={year} onChange={e => setYear(e.target.value)}>{years.map(y => <option key={y} value={y}>{y} ({String(y).slice(2)})</option>)}</select></div>
        <div className="field">
          <label htmlFor="gSerial">5. Serial Number <small>(auto: next number, or type your own)</small></label>
          <input id="gSerial" inputMode="numeric" maxLength={5} placeholder="e.g. 12 or 012" autoComplete="off" value={serial} onChange={e => { setSerialAuto(false); setSerial(e.target.value.replace(/\D/g, '')); }} />
          <div className="hint">{serialHint}{!serialAuto && <> · <a href="#" onClick={e => { e.preventDefault(); setSerialAuto(true); }}>use next number</a></>}</div>
        </div>
        <div className="field">
          <label htmlFor="gRate">6. Last Rate (₹)</label>
          <div className="rupee"><span>₹</span><input id="gRate" inputMode="numeric" maxLength={9} placeholder="e.g. 500" autoComplete="off" value={rate} onChange={e => setRate(e.target.value.replace(/\D/g, ''))} /></div>
          <div className={'hint' + (r && !rateOk ? ' err' : '')}>{rateHint}</div>
        </div>
        <div className="field">
          <label htmlFor="gMrp">MRP (₹) <small>(prints on label only, not in code)</small></label>
          <div className="rupee"><span>₹</span><input id="gMrp" inputMode="decimal" maxLength={10} placeholder="e.g. 999" autoComplete="off" value={mrp} onChange={e => setMrp(e.target.value.replace(/[^\d.]/g, ''))} /></div>
        </div>
      </div>
      <button className="btn btn-primary btn-big" onClick={generate} disabled={!canCreate}>GENERATE ITEM CODE</button>
      {err.length > 0 && <div className="msg error show">{err.length > 1 ? <ul>{err.map(e => <li key={e}>{e}</li>)}</ul> : err[0]}</div>}
      {info && <div className="msg success show">{info}</div>}
      <div className="result">
        <div className="lab">Generated Item Code</div>
        <div className={'code-big ' + (saved ? 'pop' : 'empty')} key={saved?.code}>{saved ? saved.code : '— — —'}</div>
        {saved && <div className="segments">
          {([['Item', saved.itemCode], ['Month', saved.month], ['Year', saved.year], ['Serial', saved.serial], ['Rate', saved.rateCode]] as const).map(([l, x]) => <div className="seg" key={l}><b>{x}</b>{l}</div>)}
        </div>}
        {saved && <div style={{ background: '#fff', borderRadius: 8, padding: 8, marginTop: 12, display: 'inline-block' }} dangerouslySetInnerHTML={{ __html: barcodeSVG(saved.code, 0.4, 14) }} />}
      </div>
      <div className="actions">
        <button className="btn btn-rose" onClick={copy} disabled={!saved}>Copy Code</button>
        <button className="btn btn-outline" onClick={reset}>Reset</button>
        <button className="btn btn-ghost" onClick={another}>Generate Another</button>
      </div>
      {saved && <PrintPanel rec={saved} />}
      {saved && canStock && (
        <div className="printpanel show">
          <h3 style={{ marginTop: 0 }}>Add to stock — {itemName} · {saved.code}</h3>
          <div className="row">
            <input style={{ maxWidth: 160 }} inputMode="numeric" maxLength={6} placeholder="Pieces in" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-rose" onClick={addStock}>Add to stock</button>
          </div>
          {stockMsg && <div className={'msg show ' + (stockMsg.ok ? 'success' : 'error')}>{stockMsg.t}</div>}
        </div>
      )}
    </div>
  );
}
