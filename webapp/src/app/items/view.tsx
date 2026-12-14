'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MONTH_NAMES, generateCode, isValidRate, mapFromKey, pad } from '@/lib/core/coding';
import { labelHTML, presetName, type LabelRec } from '@/lib/core/label';
import { allPresets, getPreset, linkOrigin, printLabels, qrOpts, useLabelSettings } from '@/lib/label-client';
import { DesignPicker } from '@/components/DesignPicker';
import { FabricPicker } from '@/components/FabricPicker';
import { PhotoBox } from '@/components/PhotoBox';
import { PageActions } from '@/components/PageActions';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';
import { formatINR } from '@/lib/core/helpers';

interface Rec { code: string; itemCode: string; itemName: string; month: string; year: string; serial: string; rate: number | null; mrp: number | null; design: string | null; fabricType: string | null; minStock: number | null; unit: string | null; remark: string | null; printCount: number; createdAt: string; hasPhoto: boolean; stock: number; fabricCost?: number | null; workCost?: number | null; laceCost?: number | null; margin?: number | null; wholesaleRate?: number | null }
interface Cat { code: string; name: string; active: boolean; minStock: number }
const UNITS = ['Pcs', 'Meter', 'Set', 'Pair', 'Kg'];
const J = { 'content-type': 'application/json' };
const empty = (m: string, y: string) => ({ item: '', design: '', fabricType: '', month: m, year: y, serial: '', mrp: '', rate: '', min: '', unit: 'Pcs', remark: '', fabricCost: '', workCost: '', laceCost: '', margin: '' });

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let cur: string[] = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { cur.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; cur.push(f); f = ''; if (cur.some(x => x.trim())) rows.push(cur); cur = []; } else f += c; }
  cur.push(f); if (cur.some(x => x.trim())) rows.push(cur); return rows;
}

export function ItemsView({ canCreate, canDelete, isOwner = false, initialCode = '' }: { canCreate: boolean; canDelete: boolean; isOwner?: boolean; initialCode?: string }) {
  const now = new Date(), thisYear = now.getFullYear();
  const [ls] = useLabelSettings();
  const [cats, setCats] = useState<Cat[]>([]); const [recs, setRecs] = useState<Rec[]>([]); const [loaded, setLoaded] = useState(false);
  const [f, setF] = useState(empty(pad(now.getMonth() + 1, 2), String(thisYear))); const [sel, setSel] = useState<Rec | null>(null);
  const [tab, setTab] = useState<'img' | 'label' | 'info'>('img'); const [preset, setPreset] = useState('');
  const [showCosts, setShowCosts] = useState(false);
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [per, setPer] = useState(10); const [page, setPage] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null); const formRef = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch('/api/items'), fetch('/api/records')]);
    if (a.ok) setCats((await a.json() as Cat[]).filter(c => c.active)); if (b.ok) setRecs(await b.json()); setLoaded(true);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!f.item && cats[0]) setF(x => ({ ...x, item: cats[0].code })); }, [cats, f.item]);
  const editing = !!sel;
  const nameOf = (c: string) => cats.find(x => x.code === c)?.name ?? '';
  // next free serial for a new item
  useEffect(() => {
    if (editing || !f.item) return;
    fetch(`/api/records?next=${f.item}&month=${f.month}&year=${f.year.slice(-2)}`).then(r => r.ok ? r.json() : null).then(j => j && setF(x => ({ ...x, serial: j.serial })));
  }, [editing, f.item, f.month, f.year, recs.length]);

  const g = generateCode({ itemCode: f.item, month: f.month, year: f.year, serial: f.serial, rate: f.rate }, mapFromKey(ls.rateKey) ?? undefined);
  const mrpN = parseFloat(f.mrp);
  const prevRec: LabelRec | null = sel ? { code: sel.code, itemName: sel.itemName, month: sel.month, year: sel.year, serial: sel.serial, mrp: sel.mrp } : g.ok ? { code: g.code, itemName: nameOf(f.item), month: g.parts.month, year: g.parts.year, serial: g.parts.serial, mrp: Number.isFinite(mrpN) && mrpN > 0 ? mrpN : null } : null;
  const p = getPreset(ls, preset || undefined);
  const prev = useMemo(() => prevRec ? labelHTML(prevRec, ls.label, p, ls.shopName, qrOpts(ls), linkOrigin(ls)) : null, [prevRec?.code, prevRec?.mrp, ls, p]); // eslint-disable-line react-hooks/exhaustive-deps
  const wholesaleRate = useMemo(() => {
    const n = (v: string) => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; };
    const sum = n(f.fabricCost) + n(f.workCost) + n(f.laceCost) + n(f.margin);
    return sum > 0 ? sum : null;
  }, [f.fabricCost, f.workCost, f.laceCost, f.margin]);

  const pick = (r: Rec | null) => { setMsg(null); setSel(r); setShowCosts(isOwner && !!(r && (r.fabricCost != null || r.workCost != null || r.laceCost != null || r.margin != null))); setF(r ? { item: r.itemCode, design: r.design ?? '', fabricType: r.fabricType ?? '', month: r.month, year: '20' + r.year, serial: r.serial, mrp: r.mrp ? String(r.mrp) : '', rate: r.rate == null ? '' : String(r.rate), min: r.minStock == null ? '' : String(r.minStock), unit: r.unit ?? 'Pcs', remark: r.remark ?? '', fabricCost: isOwner && r.fabricCost != null ? String(r.fabricCost) : '', workCost: isOwner && r.workCost != null ? String(r.workCost) : '', laceCost: isOwner && r.laceCost != null ? String(r.laceCost) : '', margin: isOwner && r.margin != null ? String(r.margin) : '' } : { ...empty(pad(now.getMonth() + 1, 2), String(thisYear)), item: cats[0]?.code ?? '' }); };
  const duplicate = (r: Rec) => { setSel(null); setTab('img'); setShowCosts(false); setF({ item: r.itemCode, design: r.design ?? '', fabricType: r.fabricType ?? '', month: r.month, year: '20' + r.year, serial: '', mrp: r.mrp ? String(r.mrp) : '', rate: r.rate == null ? '' : String(r.rate), min: r.minStock == null ? '' : String(r.minStock), unit: r.unit ?? 'Pcs', remark: r.remark ?? '', fabricCost: '', workCost: '', laceCost: '', margin: '' }); setMsg({ k: 'success', t: `Copied details of ${r.code}. A new serial is filled in; check the rate and press Save Item.` }); formRef.current?.scrollIntoView({ behavior: 'smooth' }); };
  const appliedInitial = useRef(false);
  useEffect(() => {
    if (appliedInitial.current || !initialCode || !loaded) return;
    appliedInitial.current = true;
    const r = recs.find(x => x.code === initialCode.toUpperCase());
    if (r) { pick(r); setTab('img'); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }
  }, [initialCode, loaded, recs]); // eslint-disable-line react-hooks/exhaustive-deps
  async function extras(code: string) {
    const r = await fetch('/api/records?code=' + code, { method: 'PATCH', headers: J, body: JSON.stringify({ minStock: f.min, unit: f.unit, remark: f.remark, design: f.design, fabricType: f.fabricType, mrp: f.mrp, ...(isOwner ? { fabricCost: f.fabricCost, workCost: f.workCost, laceCost: f.laceCost, margin: f.margin } : {}) }) });
    return r.ok ? '' : (await r.json().catch(() => ({}))).error ?? 'Could not save the extra details.';
  }
  async function save() {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/records', { method: 'POST', headers: J, body: JSON.stringify({ itemCode: f.item, month: f.month, year: f.year, serial: f.serial, rate: f.rate, mrp: f.mrp, design: f.design, fabricType: f.fabricType }) });
    const j = await r.json();
    if (!r.ok) { setMsg({ k: 'error', t: (j.errors ?? [j.error ?? 'Could not save']).join(' ') }); setBusy(false); return; }
    const e = await extras(j.code);
    await load(); setMsg({ k: e ? 'error' : 'success', t: e || `Saved ${j.code}. You can now add its photo.` });
    const fresh = await (await fetch('/api/records')).json() as Rec[]; const mine = fresh.find(x => x.code === j.code); if (mine) { setRecs(fresh); setSel(mine); setF(x => ({ ...x, year: '20' + mine.year })); setTab('img'); }
    setBusy(false);
  }
  async function update() {
    if (!sel) return; setBusy(true); const e = await extras(sel.code); setBusy(false);
    setMsg({ k: e ? 'error' : 'success', t: e || 'Item updated. (The code itself never changes.)' }); if (!e) { await load(); const fresh = await (await fetch('/api/records')).json() as Rec[]; setRecs(fresh); setSel(fresh.find(x => x.code === sel.code) ?? null); }
  }
  async function del(r: Rec) {
    if (!confirm(`Delete ${r.code}? Its serial number stays reserved and is never reused.`)) return;
    const res = await fetch('/api/records?code=' + r.code, { method: 'DELETE' }); const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? { k: 'success', t: 'Deleted ' + r.code } : { k: 'error', t: j.error ?? 'Could not delete.' }); if (res.ok) { if (sel?.code === r.code) pick(null); load(); }
  }
  const shown = useMemo(() => { const Q = q.trim().toUpperCase(); return recs.filter(r => (!cat || r.itemCode === cat) && (!Q || r.code.includes(Q) || r.itemName.toUpperCase().includes(Q) || (r.design ?? '').toUpperCase().includes(Q))); }, [recs, q, cat]);
  useEffect(() => setPage(1), [q, cat, per]);
  const pages = Math.max(1, Math.ceil(shown.length / per)); const cur = Math.min(page, pages); const slice = shown.slice((cur - 1) * per, cur * per);
  const pageNums = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - cur) <= 2);
  const ratesShown = recs.some(r => r.rate != null) || !recs.length;
  const exportCsv = () => downloadCsv('av-item-master.csv', ['Item Code', 'Item Name', 'Design', 'MRP', ...(ratesShown ? ['Last Rate'] : []), 'Stock', 'Min Stock', 'Unit', 'Remark'], shown.map(r => [r.code, r.itemName, r.design ?? '', r.mrp ?? '', ...(ratesShown ? [r.rate ?? ''] : []), r.stock, r.minStock ?? '', r.unit ?? '', r.remark ?? '']));
  const template = () => downloadCsv('av-item-import-template.csv', ['itemCode', 'month', 'year', 'serial', 'rate', 'mrp', 'design', 'minStock', 'unit', 'remark'], [['BLS', 12, 2026, 7, 600, 800, 'Hand Work', 5, 'Pcs', 'Red blouse']]);
  async function importCsv(file: File | undefined) {
    if (!file) return; setBusy(true); setMsg(null);
    const rows = parseCsv(await file.text()); const head = (rows.shift() ?? []).map(h => h.trim().toLowerCase());
    const col = (n: string) => head.indexOf(n.toLowerCase());
    if (col('itemcode') < 0 || col('rate') < 0 || !rows.length) { setMsg({ k: 'error', t: 'The file needs a header row with itemCode, month, year, serial, rate (use "Import template").' }); setBusy(false); return; }
    let ok = 0; const bad: string[] = [];
    for (const [i, r] of rows.slice(0, 300).entries()) {
      const v = (n: string) => (col(n) >= 0 ? (r[col(n)] ?? '').trim() : '');
      const res = await fetch('/api/records', { method: 'POST', headers: J, body: JSON.stringify({ itemCode: v('itemcode').toUpperCase(), month: v('month') || pad(now.getMonth() + 1, 2), year: v('year') || String(thisYear), serial: v('serial'), rate: v('rate'), mrp: v('mrp'), design: v('design') }) });
      const j = await res.json().catch(() => ({}));
      if (res.ok) { ok++; if (v('minstock') || v('unit') || v('remark')) await fetch('/api/records?code=' + j.code, { method: 'PATCH', headers: J, body: JSON.stringify({ minStock: v('minstock'), unit: v('unit'), remark: v('remark') }) }); }
      else bad.push(`Row ${i + 2}: ${(j.errors ?? [j.error ?? 'failed']).join(' ')}`);
    }
    setBusy(false); if (fileRef.current) fileRef.current.value = ''; await load();
    setMsg({ k: bad.length ? 'error' : 'success', t: `${ok} item(s) saved.` + (bad.length ? ` ${bad.length} row(s) skipped: ${bad.slice(0, 4).join(' | ')}` : '') });
  }
  const years = Array.from({ length: 6 }, (_, i) => thisYear - 2 + i);
  const lockCode = editing;
  return (
    <>
      <PageActions>
        {canCreate && <><button className="btn btn-pinkline" disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} /> Import Excel</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e => importCsv(e.target.files?.[0])} /></>}
        <button className="btn btn-pinkline" onClick={exportCsv}><Icon name="download" size={16} /> Export Excel</button>
        {canCreate && <button className="btn btn-rose" onClick={() => { pick(null); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }}><Icon name="plus" size={16} /> Add New Item</button>}
      </PageActions>
      {msg && <div className={'msg show ' + msg.k} style={{ marginBottom: 12 }}>{msg.t}</div>}
      <div className="two" ref={formRef}>
        <div className="card">
          <h2>{editing ? 'Edit Item – ' + sel!.code : 'Add Item'}</h2>
          <div className="fields f3">
            <div className="field"><label htmlFor="imItem">Item Name *</label><select id="imItem" disabled={lockCode || !canCreate} value={f.item} onChange={e => setF({ ...f, item: e.target.value, design: '' })}>{cats.map(c => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select></div>
            <div className="field"><label htmlFor="imCat">Category *</label><input id="imCat" readOnly tabIndex={-1} value={nameOf(f.item)} /></div>
            <div className="field"><label htmlFor="design">Design / Type</label><DesignPicker value={f.design} onChange={d => setF({ ...f, design: d })} canAdd={canCreate} forItem={f.item} /></div>
            <div className="field"><label htmlFor="fabric">Fabric Type</label><FabricPicker value={f.fabricType} onChange={d => setF({ ...f, fabricType: d })} canAdd={canCreate} /></div>
            <div className="field"><label htmlFor="imMonth">Month *</label><select id="imMonth" disabled={lockCode} value={f.month} onChange={e => setF({ ...f, month: e.target.value })}>{MONTH_NAMES.map((n, i) => <option key={n} value={pad(i + 1, 2)}>{pad(i + 1, 2)} – {n}</option>)}</select></div>
            <div className="field"><label htmlFor="imYear">Year *</label><select id="imYear" disabled={lockCode} value={f.year} onChange={e => setF({ ...f, year: e.target.value })}>{years.map(y => <option key={y} value={y}>{y} ({String(y).slice(2)})</option>)}</select></div>
            <div className="field"><label htmlFor="imSerial">Serial No. *</label><input id="imSerial" inputMode="numeric" maxLength={5} disabled={lockCode} value={f.serial} onChange={e => setF({ ...f, serial: e.target.value.replace(/\D/g, '') })} /></div>
            <div className="field"><label htmlFor="imMrp">MRP (₹) *</label><div className="rupee"><span>₹</span><input id="imMrp" inputMode="decimal" maxLength={10} value={f.mrp} onChange={e => setF({ ...f, mrp: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
            <div className="field"><label htmlFor="imRate">Last Rate (₹) {!editing && '*'}</label><div className="rupee"><span>₹</span><input id="imRate" inputMode="numeric" maxLength={9} disabled={lockCode} placeholder={editing && !ratesShown ? '•••' : ''} value={f.rate} onChange={e => setF({ ...f, rate: e.target.value.replace(/\D/g, '') })} /></div>{!editing && f.rate && !isValidRate(f.rate) && <div className="hint err">₹10 or more, no leading zero.</div>}</div>
            <div className="field"><label htmlFor="imMin">Min Stock</label><input id="imMin" type="number" min={0} placeholder={String(cats.find(c => c.code === f.item)?.minStock ?? 2)} value={f.min} onChange={e => setF({ ...f, min: e.target.value.replace(/\D/g, '') })} /></div>
            <div className="field"><label htmlFor="imUnit">Unit</label><select id="imUnit" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></div>
          </div>
          <div className="field" style={{ marginTop: 10 }}><label htmlFor="imRem">Remark / Note <small>(optional)</small></label><input id="imRem" maxLength={190} value={f.remark} onChange={e => setF({ ...f, remark: e.target.value })} /></div>
          {isOwner && <div style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-pinkline btn-sm" onClick={() => setShowCosts(x => !x)}>💰 {showCosts ? 'Hide' : 'Add/Edit'} cost details (Owner only)</button>
            {showCosts && <div className="fields f3" style={{ marginTop: 10 }}>
              <div className="field"><label htmlFor="imFabCost">Fabric Cost (₹)</label><div className="rupee"><span>₹</span><input id="imFabCost" inputMode="decimal" maxLength={10} value={f.fabricCost} onChange={e => setF({ ...f, fabricCost: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
              <div className="field"><label htmlFor="imWorkCost">Work on Fabric (₹)</label><div className="rupee"><span>₹</span><input id="imWorkCost" inputMode="decimal" maxLength={10} value={f.workCost} onChange={e => setF({ ...f, workCost: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
              <div className="field"><label htmlFor="imLaceCost">Lace (₹)</label><div className="rupee"><span>₹</span><input id="imLaceCost" inputMode="decimal" maxLength={10} value={f.laceCost} onChange={e => setF({ ...f, laceCost: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
              <div className="field"><label htmlFor="imMargin">Margin (₹)</label><div className="rupee"><span>₹</span><input id="imMargin" inputMode="decimal" maxLength={10} value={f.margin} onChange={e => setF({ ...f, margin: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
              <div className="field"><label htmlFor="imWholesale">Wholesale Rate (₹) (auto)</label><div className="rupee"><span>₹</span><input id="imWholesale" readOnly tabIndex={-1} value={wholesaleRate ?? ''} /></div></div>
            </div>}
          </div>}
          {editing && <p className="hint">Item, month, year, serial and rate are part of the barcode, so they cannot be changed. To change them, make a new item.</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-rose btn-big" style={{ flex: 1, marginTop: 0 }} disabled={busy || !canCreate || editing || !g.ok} onClick={save}><Icon name="records" size={16} /> Save Item</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={busy || !canCreate || !editing} onClick={update}><Icon name="edit" size={16} /> Update</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={() => pick(null)}><Icon name="refresh" size={16} /> Clear</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={!editing} onClick={() => pick(null)}><Icon name="close" size={16} /> Cancel</button>
          </div>
          {!editing && !g.ok && f.rate && <div className="hint">{g.errors?.[0]}</div>}
        </div>
        <div className="card">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'img'} className={tab === 'img' ? 'on' : ''} onClick={() => setTab('img')}><Icon name="photo" size={16} /> Product Image</button>
            <button role="tab" aria-selected={tab === 'label'} className={tab === 'label' ? 'on' : ''} onClick={() => setTab('label')}><Icon name="generate" size={16} /> Barcode / Label Preview</button>
            <button role="tab" aria-selected={tab === 'info'} className={tab === 'info' ? 'on' : ''} onClick={() => setTab('info')}><Icon name="help" size={16} /> Additional Info</button>
          </div>
          {tab === 'img' && (sel ? <PhotoBox key={sel.code} code={sel.code} has={sel.hasPhoto} canEdit={canCreate} canDelete={canDelete} onChange={load} /> : <p className="sub" style={{ padding: '30px 0' }}>Save the item first (or pick one from the list), then add its photo here.</p>)}
          {tab === 'label' && <>
            <div className="field" style={{ maxWidth: 260, marginLeft: 'auto' }}><label htmlFor="imSize">Label Size</label><select id="imSize" value={preset || ls.defaultPreset} onChange={e => setPreset(e.target.value)}>{allPresets(ls).map(x => <option key={x.id} value={x.id}>{presetName(x)}</option>)}</select></div>
            {prev ? <><div className="preview-stage small" style={{ marginTop: 10 }}><div className="preview-zoom" dangerouslySetInnerHTML={{ __html: prev.html }} /></div>{prev.warn.map(w => <div className="warnline" key={w}>{w}</div>)}</> : <p className="sub" style={{ padding: '24px 0' }}>Fill item, month, year, serial and rate to see the label.</p>}
            <button className="btn btn-primary" style={{ marginTop: 10 }} disabled={!sel} onClick={() => sel && printLabels([{ rec: { code: sel.code, itemName: sel.itemName, month: sel.month, year: sel.year, serial: sel.serial, mrp: sel.mrp }, copies: 1 }], ls, preset || undefined)}><Icon name="print" size={16} /> Print Label</button></>}
          {tab === 'info' && (sel ? <dl className="kv2 kvdl"><dt>Code</dt><dd className="mono">{sel.code}</dd><dt>Created</dt><dd>{new Date(sel.createdAt).toLocaleString('en-IN')}</dd><dt>Unit</dt><dd>{sel.unit ?? '—'}</dd><dt>Min stock</dt><dd>{sel.minStock ?? 'item default'}</dd><dt>Stock now</dt><dd>{sel.stock} {sel.unit ?? 'Pcs'}</dd><dt>Times printed</dt><dd>{sel.printCount}</dd><dt>Remark</dt><dd>{sel.remark ?? '—'}</dd>
            {isOwner && (sel.fabricCost != null || sel.workCost != null || sel.laceCost != null || sel.margin != null || sel.wholesaleRate != null) && <>
              <dt>Fabric Cost</dt><dd>{sel.fabricCost != null ? formatINR(sel.fabricCost) : '—'}</dd>
              <dt>Work on Fabric</dt><dd>{sel.workCost != null ? formatINR(sel.workCost) : '—'}</dd>
              <dt>Lace</dt><dd>{sel.laceCost != null ? formatINR(sel.laceCost) : '—'}</dd>
              <dt>Margin</dt><dd>{sel.margin != null ? formatINR(sel.margin) : '—'}</dd>
              <dt>Wholesale Rate</dt><dd>{sel.wholesaleRate != null ? formatINR(sel.wholesaleRate) : '—'}</dd>
            </>}
          </dl> : <p className="sub" style={{ padding: '30px 0' }}>Pick an item from the list to see its details.</p>)}
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="toolbar" style={{ marginTop: 0 }}>
          <h2 style={{ marginRight: 'auto' }}>Item List ({shown.length} Items)</h2>
          <div className="field" style={{ minWidth: 220 }}><input aria-label="Search" placeholder="Search by code, item or design…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <div className="field"><select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}><option value="">All Category</option>{cats.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
          <div className="field"><select aria-label="Rows per page" value={per} onChange={e => setPer(Number(e.target.value))}>{[10, 25, 50].map(n => <option key={n} value={n}>View: {n}</option>)}</select></div>
          {canCreate && <button className="btn btn-ghost btn-sm" onClick={template}>Import template</button>}
        </div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Photo</th><th>Item No.</th><th>Item Code</th><th>Item Name</th><th>Category</th><th>Design / Type</th><th className="num">MRP (₹)</th>{ratesShown && <th className="num">Last Rate (₹)</th>}<th className="num">Stock</th><th className="num">Min Stock</th><th>Action</th></tr></thead>
          <tbody>{slice.map((r, i) => { const min = r.minStock ?? cats.find(c => c.code === r.itemCode)?.minStock ?? 2; return (
            <tr key={r.code} className={sel?.code === r.code ? 'sel' : ''}><td data-l="#">{(cur - 1) * per + i + 1}</td><td data-l="Photo">{r.hasPhoto ? <img className="thumb" loading="lazy" alt="" src={'/api/photos?code=' + r.code} /> : <div className="nophoto">No photo</div>}</td>
              <td className="mono" data-l="No.">{r.serial}</td><td className="mono" data-l="Code">{r.code}</td><td data-l="Item">{r.itemName}</td><td data-l="Category"><span className="pill rose">{r.itemName}</span></td><td data-l="Design">{r.design ?? '—'}</td>
              <td className="num" data-l="MRP">{r.mrp ? formatINR(r.mrp) : '—'}</td>{ratesShown && <td className="num" data-l="Last Rate">{r.rate == null ? '₹ •••' : formatINR(r.rate)}</td>}
              <td className="num" data-l="Stock"><span className={'stockbadge' + (r.stock <= 0 ? ' zero' : r.stock <= min ? ' low' : '')}>{r.stock}</span></td><td className="num" data-l="Min">{min}</td>
              <td data-l="Action"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="iconbtn" title="Edit" onClick={() => { pick(r); setTab('img'); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }}><Icon name="edit" size={16} /></button>
                {canCreate && <button className="iconbtn" title="Copy details into a new item" onClick={() => duplicate(r)}><Icon name="copy" size={16} /></button>}
                <button className="iconbtn" title="Print label" onClick={() => printLabels([{ rec: { code: r.code, itemName: r.itemName, month: r.month, year: r.year, serial: r.serial, mrp: r.mrp }, copies: 1 }], ls, preset || undefined)}><Icon name="print" size={16} /></button>
                {canDelete && <button className="iconbtn danger" title="Delete" onClick={() => del(r)}><Icon name="trash" size={16} /></button>}</div></td></tr>); })}
            {!slice.length && <tr className="empty-row"><td colSpan={12}>{loaded ? 'No items found.' : 'Loading…'}</td></tr>}</tbody></table></div>
        <div className="pager"><span>Showing {shown.length ? (cur - 1) * per + 1 : 0} to {Math.min(cur * per, shown.length)} of {shown.length} items</span>
          <div className="pg"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page">«</button>
            {pageNums.map((n, i) => <span key={n} style={{ display: 'contents' }}>{i > 0 && n - pageNums[i - 1] > 1 && <button disabled>…</button>}<button className={n === cur ? 'on' : ''} onClick={() => setPage(n)}>{n}</button></span>)}
            <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page">»</button></div></div>
      </div>
    </>
  );
}
