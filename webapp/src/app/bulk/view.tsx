'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MONTH_NAMES, generateCode, mapFromKey, pad } from '@/lib/core/coding';
import { labelHTML, presetName, type LabelRec } from '@/lib/core/label';
import { allPresets, getPreset, linkOrigin, printLabels, qrOpts, useLabelSettings } from '@/lib/label-client';
import { DesignPicker } from '@/components/DesignPicker';
import { FabricPicker } from '@/components/FabricPicker';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { formatINR } from '@/lib/core/helpers';

interface Row { n: number; code: string; serial: string; status: 'new' | 'exists' | 'clash'; clashWith: string | null }
interface Out extends LabelRec { rate: number; fresh: boolean }
interface Msg { k: 'error' | 'success' | 'info'; t: string[] }

export function BulkView({ items, canCreate, canStock }: { items: { code: string; name: string }[]; canCreate: boolean; canStock: boolean }) {
  const now = new Date(), thisYear = now.getFullYear();
  const [ls] = useLabelSettings();
  const [mode, setMode] = useState<'range' | 'single'>('range');
  const [item, setItem] = useState(items[0]?.code ?? ''); const [design, setDesign] = useState(''); const [fabricType, setFabricType] = useState('');
  const [month, setMonth] = useState(pad(now.getMonth() + 1, 2)); const [year, setYear] = useState(String(thisYear));
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [rate, setRate] = useState(''); const [mrp, setMrp] = useState(''); const [copies, setCopies] = useState('1');
  const [preset, setPreset] = useState(''); const [stock, setStock] = useState(false);
  const [list, setList] = useState<Row[] | null>(null); const [made, setMade] = useState<Out[]>([]); const [q, setQ] = useState('');
  const [msg, setMsg] = useState<Msg | null>(null); const [busy, setBusy] = useState(false);
  const single = mode === 'single';

  const suggest = useCallback(async () => {
    if (!item) return;
    const r = await fetch(`/api/records?next=${item}&month=${month}&year=${year.slice(-2)}`);
    if (!r.ok) return;
    const nx: string = (await r.json()).serial;
    setFrom(nx); setTo(nx ? pad(Math.min(99999, parseInt(nx, 10) + 9), nx.length) : '');
  }, [item, month, year]);
  useEffect(() => { suggest(); }, [suggest]);

  async function run(action: 'preview' | 'save', print: boolean) {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, mode, itemCode: item, month, year, from, to, rate, mrp, copies, stock, design, fabricType }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setMsg({ k: 'error', t: j.errors ?? [j.error ?? 'Failed'] }); return; }
    setList(j.list);
    const c = j.counts;
    if (action === 'preview') { setMsg({ k: 'info', t: [`${c.codes} codes · ${c.fresh} new · ${c.labels} labels${c.skipped ? ` · ${c.skipped} skipped` : ''}.`] }); return; }
    setMsg({ k: 'success', t: [`Saved ${c.fresh} new codes${c.codes - c.fresh ? `, ${c.codes - c.fresh} were already saved` : ''}.${print ? ` Printing ${c.labels} labels…` : ''}`] });
    setMade(j.records as Out[]);
    if (print) printLabels((j.records as LabelRec[]).map(rec => ({ rec, copies: j.copies })), ls, preset || undefined);
    suggest();
  }
  function reset() { setMode('range'); setItem(items[0]?.code ?? ''); setDesign(''); setFabricType(''); setRate(''); setMrp(''); setCopies('1'); setStock(false); setPreset(''); setList(null); setMade([]); setMsg(null); }
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, ''));
  const years = Array.from({ length: 6 }, (_, i) => thisYear - 2 + i);

  // live summary + preview of the first label
  const itemName = items.find(i => i.code === item)?.name ?? '';
  const f = parseInt(from, 10), t = single ? f : parseInt(to, 10);
  const count = Number.isFinite(f) && Number.isFinite(t) && t >= f ? t - f + 1 : 0;
  const w = Math.max(from.length, to.length);
  const rmap = mapFromKey(ls.rateKey) ?? undefined;
  const first = generateCode({ itemCode: item, month, year, serial: from, rate }, rmap), last = generateCode({ itemCode: item, month, year, serial: single ? from : to.length < w ? pad(t, w) : to, rate }, rmap);
  const mrpNum = parseFloat(mrp);
  const rec: LabelRec | null = first.ok ? { code: first.code, itemName, month: first.parts.month, year: first.parts.year, serial: first.parts.serial, mrp: Number.isFinite(mrpNum) && mrpNum > 0 ? mrpNum : null } : null;
  const p = getPreset(ls, preset || undefined);
  const prev = useMemo(() => rec ? labelHTML(rec, ls.label, p, ls.shopName, qrOpts(ls), linkOrigin(ls)) : null, [rec, ls, p]);
  const shownMade = made.filter(m => !q || m.code.includes(q.toUpperCase()) || m.serial.includes(q));
  const exportCsv = () => downloadCsv('av-bulk-codes.csv', ['Code', 'Item', 'Serial', 'MRP', 'Month', 'Year'], made.map(m => [m.code, m.itemName, m.serial, m.mrp ?? '', m.month, m.year]));

  return (
    <>
      <div className="two">
        <div className="card">
          <h2>Bulk Generation Details</h2>
          <div className="fields f3">
            <div className="field"><label htmlFor="bItem">Item Name *</label><select id="bItem" value={item} onChange={e => setItem(e.target.value)}>{items.map(i => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}</select></div>
            <div className="field"><label htmlFor="bCat">Category</label><input id="bCat" readOnly tabIndex={-1} value={items.find(i => i.code === item)?.name ?? ''} /></div>
            <div className="field"><label htmlFor="design">Design / Type <small>(optional)</small></label><DesignPicker value={design} onChange={setDesign} canAdd={canCreate} forItem={item} /></div>
            <div className="field"><label htmlFor="fabric">Fabric Type <small>(optional)</small></label><FabricPicker value={fabricType} onChange={setFabricType} canAdd={canCreate} /></div>
            <div className="field"><label htmlFor="bMonth">Month *</label><select id="bMonth" value={month} onChange={e => setMonth(e.target.value)}>{MONTH_NAMES.map((n, i) => <option key={n} value={pad(i + 1, 2)}>{pad(i + 1, 2)} – {n}</option>)}</select></div>
            <div className="field"><label htmlFor="bYear">Year *</label><select id="bYear" value={year} onChange={e => setYear(e.target.value)}>{years.map(y => <option key={y} value={y}>{y} ({String(y).slice(2)})</option>)}</select></div>
            <div className="field"><label htmlFor="bFrom">{single ? 'Serial Number *' : 'Serial Range *'}</label><div className="row" style={{ flexWrap: 'nowrap', alignItems: 'center', gap: 8 }}><input id="bFrom" inputMode="numeric" maxLength={5} placeholder="001" value={from} onChange={digits(setFrom)} />{!single && <><span>To</span><input id="bTo" aria-label="Serial to" inputMode="numeric" maxLength={5} placeholder="050" value={to} onChange={digits(setTo)} /></>}</div></div>
            <div className="field"><label htmlFor="bMrp">MRP (₹) <small>(label only)</small></label><div className="rupee"><span>₹</span><input id="bMrp" inputMode="decimal" maxLength={10} placeholder="999" value={mrp} onChange={e => setMrp(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
            <div className="field"><label htmlFor="bRate">Last Rate (₹) *</label><div className="rupee"><span>₹</span><input id="bRate" inputMode="numeric" maxLength={9} placeholder="500" value={rate} onChange={digits(setRate)} /></div></div>
            <div className="field"><label htmlFor="bCopies">{single ? 'Number of labels' : 'Quantity per code'}</label><input id="bCopies" type="number" min={1} max={9999} value={copies} onChange={digits(setCopies)} /></div>
          </div>
          <div className="row" style={{ marginTop: 12, alignItems: 'center', gap: 18 }}>
            {canStock && <label className="switch"><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} /><i /> <span>Also add stock in (labels = pieces)</span></label>}
            <div className="field" style={{ minWidth: 230, marginLeft: 'auto' }}><select id="bMode" aria-label="What to print" value={mode} onChange={e => setMode(e.target.value as 'range' | 'single')}><option value="range">A run of serials (001 to 010)</option><option value="single">One serial, many labels</option></select></div></div>
          {count > 0 && first.ok && last.ok && <div className="msg info show" style={{ marginTop: 12 }}>{count} barcode{count > 1 ? 's' : ''} will be generated{count > 1 ? `: ${first.code} to ${last.code}` : `: ${first.code}`}</div>}
          <p className="hint">{single ? 'Prints many labels of one code. If the code is already saved it is just reprinted.' : 'The serial keeps the digits you type: from 1 gives 1, 2 … 10; from 001 gives 001, 002 … 010.'}</p>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn btn-rose btn-big" style={{ marginTop: 0 }} disabled={busy || !canCreate} onClick={() => run('save', false)}><Icon name="generate" size={18} /> Generate Bulk Codes</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={reset}><Icon name="refresh" size={16} /> Reset</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={busy} onClick={() => run('preview', false)}><Icon name="records" size={16} /> Preview List</button>
          </div>
          {msg && <div className={'msg show ' + msg.k}>{msg.t.length > 1 ? <ul>{msg.t.map(t => <li key={t}>{t}</li>)}</ul> : msg.t[0]}</div>}
        </div>
        <div className="card">
          <div className="card-head"><h2>Label Preview</h2>
            <div className="field" style={{ marginLeft: 'auto', minWidth: 190 }}><select aria-label="Label size" value={preset || ls.defaultPreset} onChange={e => setPreset(e.target.value)}>{allPresets(ls).map(x => <option key={x.id} value={x.id}>{presetName(x)} · {x.cols} across{x.id === ls.defaultPreset ? ' (default)' : ''}</option>)}</select></div></div>
          {prev ? <><div className="preview-stage small" style={{ marginTop: 10 }}><div className="preview-zoom" dangerouslySetInnerHTML={{ __html: prev.html }} /></div>{prev.warn.map(x => <div className="warnline" key={x}>{x}</div>)}<div className="hint">First label of the run.</div></>
            : <p className="sub" style={{ margin: '16px 0' }}>Fill item, month, year, first serial and rate to see the label.</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" disabled={busy || !canCreate} onClick={() => run('save', true)}><Icon name="print" size={16} /> Print Labels</button>
            <button className="btn btn-soft" disabled={!made.length} title="Opens the print window: choose Save as PDF" onClick={() => printLabels(made.map(m => ({ rec: m, copies: parseInt(copies, 10) || 1 })), ls, preset || undefined)}><Icon name="records" size={16} /> Print PDF</button>
            <button className="btn btn-soft" disabled={!made.length} onClick={exportCsv}><Icon name="download" size={16} /> Download</button>
          </div>
        </div>
      </div>
      {list && (
        <div className="card" style={{ marginTop: 16 }}><h2>Run preview ({list.length})</h2>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Code</th><th>Serial</th><th>Status</th></tr></thead>
            <tbody>{list.map(o => (
              <tr key={o.code + o.n}><td data-l="#">{o.n}</td><td className="mono" data-l="Code">{o.code}</td><td data-l="Serial">{o.serial}</td>
                <td data-l="Status">{o.status === 'clash' ? <span className="fail">Skipped – serial used by {o.clashWith?.replace('DELETED:', '')}{o.clashWith?.startsWith('DELETED:') ? ' (deleted, serial stays reserved)' : ''}</span> : o.status === 'exists' ? 'Already saved – will reprint' : <span className="pass">New</span>}</td></tr>))}
            </tbody></table></div></div>
      )}
      {made.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="toolbar" style={{ marginTop: 0 }}><h2 style={{ marginRight: 'auto' }}>Generated Codes ({made.length})</h2>
            <div className="field"><input placeholder="Search by code or serial…" aria-label="Search generated codes" value={q} onChange={e => setQ(e.target.value)} /></div>
            <button className="btn btn-soft" onClick={exportCsv}><Icon name="records" size={16} /> Export CSV</button><a className="btn btn-pinkline btn-sm" href="/records">View All →</a></div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Code</th><th>Item Name</th><th>Serial</th><th className="num">MRP (₹)</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{shownMade.map((m, i) => (
              <tr key={m.code}><td data-l="#">{i + 1}</td><td className="mono" data-l="Code">{m.code}</td><td data-l="Item">{m.itemName}</td><td data-l="Serial">{m.serial}</td><td className="num" data-l="MRP">{m.mrp ? formatINR(Number(m.mrp)) : '—'}</td><td data-l="Status">{m.fresh ? <span className="pass">New</span> : 'Already saved'}</td>
                <td><button className="iconbtn" title="Print label" onClick={() => printLabels([{ rec: m, copies: parseInt(copies, 10) || 1 }], ls, preset || undefined)}><Icon name="print" size={16} /></button></td></tr>))}
            </tbody></table></div></div>
      )}
    </>
  );
}
