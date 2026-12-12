'use client';
import { useCallback, useEffect, useState } from 'react';
import { MONTH_NAMES, pad } from '@/lib/core/coding';
import { presetName, type LabelRec } from '@/lib/core/label';
import { allPresets, printLabels, useLabelSettings } from '@/lib/label-client';

interface Row { n: number; code: string; serial: string; status: 'new' | 'exists' | 'clash'; clashWith: string | null }
interface Msg { k: 'error' | 'success' | 'info'; t: string[] }

export function BulkView({ items, canCreate, canStock }: { items: { code: string; name: string }[]; canCreate: boolean; canStock: boolean }) {
  const now = new Date(), thisYear = now.getFullYear();
  const [ls] = useLabelSettings();
  const [mode, setMode] = useState<'range' | 'single'>('range');
  const [item, setItem] = useState(items[0]?.code ?? ''); const [month, setMonth] = useState(pad(now.getMonth() + 1, 2)); const [year, setYear] = useState(String(thisYear));
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [rate, setRate] = useState(''); const [mrp, setMrp] = useState(''); const [copies, setCopies] = useState('1');
  const [preset, setPreset] = useState(''); const [stock, setStock] = useState(false);
  const [list, setList] = useState<Row[] | null>(null); const [msg, setMsg] = useState<Msg | null>(null); const [busy, setBusy] = useState(false);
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
    const r = await fetch('/api/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, mode, itemCode: item, month, year, from, to, rate, mrp, copies, stock }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setMsg({ k: 'error', t: j.errors ?? [j.error ?? 'Failed'] }); return; }
    setList(j.list);
    const c = j.counts;
    if (action === 'preview') { setMsg({ k: 'info', t: [`${c.codes} codes · ${c.fresh} new · ${c.labels} labels${c.skipped ? ` · ${c.skipped} skipped` : ''}.`] }); return; }
    setMsg({ k: 'success', t: [`Saved ${c.fresh} new codes${c.codes - c.fresh ? `, ${c.codes - c.fresh} were already saved` : ''}.${print ? ` Printing ${c.labels} labels…` : ''}`] });
    if (print) printLabels((j.records as LabelRec[]).map(rec => ({ rec, copies: j.copies })), ls, preset || undefined);
    suggest();
  }
  function reset() { setMode('range'); setItem(items[0]?.code ?? ''); setRate(''); setMrp(''); setCopies('1'); setStock(false); setPreset(''); setList(null); setMsg(null); }
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, ''));
  const years = Array.from({ length: 6 }, (_, i) => thisYear - 2 + i);

  return (
    <div className="card">
      <h2>Bulk Print</h2>
      <p className="sub">Create a run of serial numbers with the same item, month, year and rate, save them all and print their labels together.</p>
      <div className="fields f3">
        <div className="field"><label htmlFor="bMode">What to print</label>
          <select id="bMode" value={mode} onChange={e => setMode(e.target.value as 'range' | 'single')}><option value="range">A run of serials (e.g. 001 to 010)</option><option value="single">One serial, many labels</option></select></div>
        <div className="field"><label htmlFor="bItem">Item Name</label><select id="bItem" value={item} onChange={e => setItem(e.target.value)}>{items.map(i => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}</select></div>
        <div className="field"><label htmlFor="bMonth">Month</label><select id="bMonth" value={month} onChange={e => setMonth(e.target.value)}>{MONTH_NAMES.map((n, i) => <option key={n} value={pad(i + 1, 2)}>{pad(i + 1, 2)} – {n}</option>)}</select></div>
        <div className="field"><label htmlFor="bYear">Year</label><select id="bYear" value={year} onChange={e => setYear(e.target.value)}>{years.map(y => <option key={y} value={y}>{y} ({String(y).slice(2)})</option>)}</select></div>
        <div className="field"><label htmlFor="bFrom">{single ? 'Serial number' : 'Serial from'}</label><input id="bFrom" inputMode="numeric" maxLength={5} placeholder="001" value={from} onChange={digits(setFrom)} /></div>
        {!single && <div className="field"><label htmlFor="bTo">Serial to</label><input id="bTo" inputMode="numeric" maxLength={5} placeholder="010" value={to} onChange={digits(setTo)} /></div>}
        <div className="field"><label htmlFor="bRate">Last Rate (₹)</label><div className="rupee"><span>₹</span><input id="bRate" inputMode="numeric" maxLength={9} placeholder="500" value={rate} onChange={digits(setRate)} /></div></div>
        <div className="field"><label htmlFor="bMrp">MRP (₹) <small>(label only)</small></label><div className="rupee"><span>₹</span><input id="bMrp" inputMode="decimal" maxLength={10} placeholder="999" value={mrp} onChange={e => setMrp(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
        <div className="field"><label htmlFor="bCopies">{single ? 'Number of labels' : 'Labels per code'}</label><input id="bCopies" inputMode="numeric" maxLength={4} value={copies} onChange={digits(setCopies)} /></div>
        <div className="field"><label htmlFor="bPreset">Label size</label>
          <select id="bPreset" value={preset || ls.defaultPreset} onChange={e => setPreset(e.target.value)}>{allPresets(ls).map(p => <option key={p.id} value={p.id}>{presetName(p)} · {p.cols} across{p.id === ls.defaultPreset ? ' (default)' : ''}</option>)}</select></div>
        {canStock && <div className="field" style={{ alignSelf: 'end' }}><label className="check"><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} /> Also add stock in (labels = pieces)</label></div>}
      </div>
      <p className="hint">{single ? 'Prints many labels of one code. If the code is already saved it is just reprinted.' : 'The serial keeps the digits you type: from 1 gives 1, 2 … 10; from 001 gives 001, 002 … 010.'}</p>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run('preview', false)}>Preview list</button>
        <button className="btn btn-outline" disabled={busy || !canCreate} onClick={() => run('save', false)}>Save codes only</button>
        <button className="btn btn-primary" disabled={busy || !canCreate} onClick={() => run('save', true)}>Save &amp; print labels</button>
        <button className="btn btn-outline" style={{ marginLeft: 'auto' }} onClick={reset}>Clear / Reset</button>
      </div>
      {msg && <div className={'msg show ' + msg.k}>{msg.t.length > 1 ? <ul>{msg.t.map(t => <li key={t}>{t}</li>)}</ul> : msg.t[0]}</div>}
      {list && (
        <div className="tbl-wrap" style={{ marginTop: 14 }}><table className="stack"><thead><tr><th>#</th><th>Code</th><th>Serial</th><th>Status</th></tr></thead>
          <tbody>{list.map(o => (
            <tr key={o.code + o.n}><td data-l="#">{o.n}</td><td className="mono" data-l="Code">{o.code}</td><td data-l="Serial">{o.serial}</td>
              <td data-l="Status">{o.status === 'clash' ? <span className="fail">Skipped – serial used by {o.clashWith}</span> : o.status === 'exists' ? 'Already saved – will reprint' : <span className="pass">New</span>}</td></tr>))}
          </tbody></table></div>
      )}
    </div>
  );
}
