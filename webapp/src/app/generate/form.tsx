'use client';
import { whenShort as when } from '@/lib/format';
import { YearPicker } from '@/components/YearPicker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MONTH_NAMES, barcodeSVG, encodeRate, generateCode, mapFromKey, isValidRate, isValidSerial, SERIAL_MAX_DIGITS, pad } from '@/lib/core/coding';
import { labelHTML, presetName, type LabelRec } from '@/lib/core/label';
import { allPresets, getPreset, linkOrigin, printLabels, qrOpts, useLabelSettings } from '@/lib/label-client';
import { DesignPicker } from '@/components/DesignPicker';
import { FabricPicker } from '@/components/FabricPicker';
import { resizeToJpeg } from '@/lib/resize-photo';
import { Icon } from '@/components/icons';
import { formatINR } from '@/lib/core/helpers';

interface Saved extends LabelRec { itemCode: string; rateCode: string }
interface Recent { code: string; itemName: string; month: string; year: string; serial: string; mrp: number | null; stock: number; createdAt: string }
interface Draft { id: string; itemCode: string; itemName: string; design: string | null; fabricType: string | null; month: string | null; year: string | null; serial: string | null; rate: string | null; mrp: string | null; qty: string | null; fabricCost: string | null; workCost: string | null; laceCost: string | null; margin: string | null; createdAt: string }

export function GenerateForm({ items, canCreate, canStock, canDelete, isOwner }: { items: { code: string; name: string }[]; canCreate: boolean; canStock: boolean; canDelete: boolean; isOwner: boolean }) {
  const now = new Date(), thisYear = now.getFullYear();
  const [base] = useLabelSettings();
  // Changes made here apply to this screen only (preview, print, download); they are not saved to Settings.
  const [ov, setOv] = useState<{ shop?: boolean; item?: boolean; code?: boolean; mrp?: boolean; qr?: boolean; link?: boolean; barH?: string; extra?: string }>({});
  const ls = useMemo<typeof base>(() => {
    const L = base.label, barH = parseFloat(ov.barH ?? '');
    const ex = ov.extra !== undefined ? { show: ov.extra.trim() !== '', text: ov.extra } : null;
    return {
      ...base,
      label: { ...L, shop: { ...L.shop, show: ov.shop ?? L.shop.show }, item: { ...L.item, show: ov.item ?? L.item.show }, code: { ...L.code, show: ov.code ?? L.code.show }, mrp: { ...L.mrp, show: ov.mrp ?? L.mrp.show },
        ...(barH > 0 ? { barH } : {}), ...(ex ? { line1: { ...L.line1, ...ex } } : {}) },
      qr: ov.qr === undefined ? base.qr : { show: ov.qr, mm: base.qr?.mm || 12 },
      linkBarcode: ov.link ?? base.linkBarcode,
    };
  }, [base, ov]);
  const [showCustom, setShowCustom] = useState(false);
  const rmap = useMemo(() => mapFromKey(base.rateKey) ?? undefined, [base.rateKey]);
  const [item, setItem] = useState(items[0]?.code ?? ''); const [design, setDesign] = useState(''); const [fabricType, setFabricType] = useState('');
  const [month, setMonth] = useState(pad(now.getMonth() + 1, 2)); const [year, setYear] = useState(String(thisYear));
  const [serial, setSerial] = useState(''); const [serialAuto, setSerialAuto] = useState(true);
  const [rate, setRate] = useState(''); const [mrp, setMrp] = useState('');
  const [photo, setPhoto] = useState<File | null>(null); const [photoUrl, setPhotoUrl] = useState('');
  const choosePhoto = (f: File | null) => { setPhotoUrl(old => { if (old) URL.revokeObjectURL(old); return f ? URL.createObjectURL(f) : ''; }); setPhoto(f); };
  const [addStock, setAddStock] = useState(canStock); const [qty, setQty] = useState('1');
  const [err, setErr] = useState<string[]>([]); const [info, setInfo] = useState('');
  const [saved, setSaved] = useState<Saved | null>(null);
  const [preset, setPreset] = useState(''); const [copies, setCopies] = useState('1');
  const [recent, setRecent] = useState<Recent[]>([]);
  const [showCosts, setShowCosts] = useState(false);
  const [fabricCost, setFabricCost] = useState(''); const [workCost, setWorkCost] = useState(''); const [laceCost, setLaceCost] = useState(''); const [margin, setMargin] = useState('');
  // Wholesale Rate = Fabric Cost + Work on Fabric + Lace + Margin, recalculated live as any of these change. The server computes and saves the same sum.
  const wholesaleRate = useMemo(() => {
    const n = (v: string) => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; };
    const sum = n(fabricCost) + n(workCost) + n(laceCost) + n(margin);
    return sum > 0 ? sum : null;
  }, [fabricCost, workCost, laceCost, margin]);
  const [drafts, setDrafts] = useState<Draft[]>([]); const [draftId, setDraftId] = useState<string | null>(null);
  const loadDrafts = useCallback(async () => { const r = await fetch('/api/drafts'); if (r.ok) setDrafts(await r.json()); }, []);
  useEffect(() => { if (canCreate) loadDrafts(); }, [canCreate, loadDrafts]);

  const loadSerial = useCallback(async () => {
    const r = await fetch(`/api/records?next=${item}&month=${month}&year=${year.slice(-2)}`);
    if (r.ok) setSerial((await r.json()).serial);
  }, [item, month, year]);
  useEffect(() => { if (serialAuto && item) loadSerial(); }, [serialAuto, item, month, year, loadSerial]);
  const loadRecent = useCallback(async () => { const r = await fetch('/api/records?recent=5'); if (r.ok) setRecent(await r.json()); }, []);
  useEffect(() => { loadRecent(); }, [loadRecent]);

  const s = serial.trim(), r = rate.trim();
  const serialHint = s ? (isValidSerial(s) ? 'Will be used exactly as: ' + s : `Digits only, 1 to ${SERIAL_MAX_DIGITS}.`) : 'Type it the way you want: 7, 12, 012 or 00012.';
  const rateOk = isValidRate(r);
  const rateHint = r ? (rateOk ? 'Hidden as: ' + encodeRate(r, rmap) : 'Enter a whole number of ₹10 or more, with no leading zero.') : 'Hidden as: —';
  const itemName = items.find(i => i.code === item)?.name ?? '';
  const mrpNum = parseFloat(mrp);

  // live label preview (before saving): the code is worked out here with the same code logic the server uses
  const live = useMemo(() => {
    const g = generateCode({ itemCode: item, month, year, serial, rate }, rmap);
    if (!g.ok) return null;
    return { code: g.code, itemName, month: g.parts.month, year: g.parts.year, serial: g.parts.serial, mrp: Number.isFinite(mrpNum) && mrpNum > 0 ? mrpNum : null } as LabelRec;
  }, [item, month, year, serial, rate, mrpNum, itemName, rmap]);
  const shown: LabelRec | null = saved ?? live;
  const p = getPreset(ls, preset || undefined);
  const prev = useMemo(() => shown ? labelHTML(shown, ls.label, p, ls.shopName, qrOpts(ls), linkOrigin(ls)) : null, [shown, ls, p]);

  async function generate(): Promise<Saved | null> {
    setErr([]); setInfo('');
    const res = await fetch('/api/records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemCode: item, month, year, serial, rate, mrp, design, fabricType, ...(isOwner ? { fabricCost, workCost, laceCost, margin } : {}) }) });
    const j = await res.json();
    if (!res.ok) { setErr(j.errors ?? [j.error ?? 'Could not save']); return null; }
    const rec: Saved = { code: j.code, itemCode: j.itemCode, itemName: j.itemName, month: j.month, year: j.year, serial: j.serial, rateCode: j.rateCode, mrp: j.mrp == null ? null : Number(j.mrp) };
    setSaved(rec);
    let t = `Saved ${j.code}` + (j.mrp ? ` · MRP ₹${Number(j.mrp).toLocaleString('en-IN')}` : '') + '.';
    const n = parseInt(qty, 10) || 0;
    if (addStock && canStock && n > 0) {
      const sr = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: j.code, type: 'IN', qty: n, note: 'On generate' }) });
      t += sr.ok ? ` ${n} pieces added to stock.` : ' Stock could not be added: ' + ((await sr.json().catch(() => ({}))).error ?? 'error') + '.';
    }
    if (photo) {
      try {
        const b = await resizeToJpeg(photo);
        const pr = await fetch('/api/photos?code=' + encodeURIComponent(j.code), { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: b });
        t += pr.ok ? ' Photo saved.' : ' Photo could not be saved: ' + ((await pr.json().catch(() => ({}))).error ?? 'error') + '. Add it later from Saved Codes.';
      } catch (e) { t += ' Photo could not be saved: ' + (e instanceof Error ? e.message : 'error') + '. Add it later from Saved Codes.'; }
      choosePhoto(null);
    }
    if (draftId) { await fetch('/api/drafts?id=' + draftId, { method: 'DELETE' }).catch(() => {}); setDraftId(null); loadDrafts(); }
    setInfo(t); setSerialAuto(true); loadSerial(); loadRecent();
    return rec;
  }
  function another() { choosePhoto(null); setSaved(null); setErr([]); setInfo(''); }
  function reset() { choosePhoto(null); setSaved(null); setErr([]); setInfo(''); setRate(''); setMrp(''); setDesign(''); setFabricType(''); setQty('1'); setSerialAuto(true); setFabricCost(''); setWorkCost(''); setLaceCost(''); setMargin(''); setDraftId(null); }
  /** "Add Item": save everything filled in so far WITHOUT generating the barcode. It can be loaded back later, or removed, from Pending Items. */
  async function addDraft() {
    setErr([]); setInfo('');
    if (!item) { setErr(['Pick an item first.']); return; }
    const res = await fetch('/api/drafts', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ itemCode: item, itemName, design, fabricType, month, year, serial, rate, mrp, qty, ...(isOwner ? { fabricCost, workCost, laceCost, margin } : {}) }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr([j.error ?? 'Could not save.']); return; }
    setInfo('Saved as a pending item (no barcode generated yet). Find it below in Pending Items.');
    reset(); loadDrafts();
  }
  /** Loads a pending item's saved details back into the form so it can be reviewed and turned into a real barcode. */
  function useDraft(d: Draft) {
    setErr([]); setSaved(null);
    setItem(d.itemCode); setDesign(d.design ?? ''); setFabricType(d.fabricType ?? '');
    if (d.month) setMonth(d.month); if (d.year) setYear(d.year);
    setSerialAuto(false); setSerial(d.serial ?? ''); setRate(d.rate ?? ''); setMrp(d.mrp ?? ''); setQty(d.qty || '1');
    if (isOwner) { setFabricCost(d.fabricCost ?? ''); setWorkCost(d.workCost ?? ''); setLaceCost(d.laceCost ?? ''); setMargin(d.margin ?? ''); if (d.fabricCost || d.workCost || d.laceCost || d.margin) setShowCosts(true); }
    setDraftId(d.id);
    setInfo(`Loaded pending item (${d.itemName}). Check the details and press Generate Code.`);
  }
  async function removeDraft(id: string) {
    if (!confirm('Remove this pending item? This cannot be undone.')) return;
    const r = await fetch('/api/drafts?id=' + id, { method: 'DELETE' });
    if (r.ok) { if (draftId === id) setDraftId(null); loadDrafts(); } else setErr(['Could not remove.']);
  }
  async function copy(code: string) { try { await navigator.clipboard.writeText(code); setInfo('Copied ' + code); } catch { setInfo('Copy is not allowed here.'); } }
  function download() { if (!shown) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([barcodeSVG(shown.code, 0.5, 18)], { type: 'image/svg+xml' })); a.download = shown.code + '.svg'; a.click(); URL.revokeObjectURL(a.href); }
  async function del(code: string) {
    if (!confirm('Delete ' + code + '? Its serial number stays reserved and is never reused.')) return;
    const r = await fetch('/api/records?code=' + code, { method: 'DELETE' }); const j = await r.json().catch(() => ({}));
    setInfo(r.ok ? 'Deleted ' + code : j.error ?? 'Could not delete.'); if (r.ok) { if (saved?.code === code) setSaved(null); loadRecent(); loadSerial(); }
  }
  const printRec = (rec: LabelRec, n: number) => { if (!printLabels([{ rec, copies: n }], ls, preset || undefined)) setErr(['Nothing to print.']); };
  /** Print / Save-as-PDF: prints the saved code; if the code is not saved yet, saves it first (same as Generate Code) and then prints. */
  async function printNow(pdf: boolean) {
    const n = parseInt(copies, 10) || 1;
    let rec: LabelRec | null = saved;
    if (!rec) { if (!canCreate) { setErr(['You are not allowed to create codes.']); return; } if (!live) { setErr(['Fill item, month, year, serial and rate first.']); return; } rec = await generate(); if (!rec) return; }
    if (pdf) setInfo(i => (i ? i + ' ' : '') + 'In the print window choose “Save as PDF” as the printer.');
    printRec(rec, n);
  }
  const [big, setBig] = useState(false); const [bigZ, setBigZ] = useState(3);
  const openBig = () => { const w = typeof window === 'undefined' ? 1000 : window.innerWidth; setBigZ(Math.round(Math.max(1.5, Math.min(5, (Math.min(w * 0.8, 560)) / (p.w * 3.78))) * 10) / 10); setBig(true); };
  return (
    <>
      <div className="two">
        <div className="card">
          <h2>Item Details</h2>
          <div className="fields f3">
            <div className="field"><label htmlFor="gItem">Item Name *</label>
              <select id="gItem" value={item} onChange={e => setItem(e.target.value)}>{items.map(i => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}</select></div>
            <div className="field"><label htmlFor="gCat">Category</label><input id="gCat" readOnly tabIndex={-1} value={itemName} /></div>
            <div className="field"><label htmlFor="design">Design / Type <small>(optional)</small></label><DesignPicker value={design} onChange={setDesign} canAdd={canCreate} forItem={item} /></div>
            <div className="field"><label htmlFor="fabric">Fabric Type <small>(optional)</small></label><FabricPicker value={fabricType} onChange={setFabricType} canAdd={canCreate} /></div>
            <div className="field"><label htmlFor="gMonth">Month *</label>
              <select id="gMonth" value={month} onChange={e => setMonth(e.target.value)}>{MONTH_NAMES.map((n, i) => <option key={n} value={pad(i + 1, 2)}>{pad(i + 1, 2)} – {n}</option>)}</select></div>
            <div className="field"><label htmlFor="gYear">Year *</label>
              <YearPicker id="gYear" value={year} onChange={setYear} /></div>
            <div className="field">
              <label htmlFor="gSerial">Serial Number *</label>
              <input id="gSerial" inputMode="numeric" maxLength={5} placeholder="e.g. 12 or 012" autoComplete="off" value={serial} onChange={e => { setSerialAuto(false); setSerial(e.target.value.replace(/\D/g, '')); }} />
              <div className="hint">{serialHint}{!serialAuto && <> · <a href="#" onClick={e => { e.preventDefault(); setSerialAuto(true); }}>use next number</a></>}</div>
            </div>
            <div className="field"><label htmlFor="gMrp">MRP (₹) <small>(label only)</small></label>
              <div className="rupee"><span>₹</span><input id="gMrp" inputMode="decimal" maxLength={10} placeholder="e.g. 999" autoComplete="off" value={mrp} onChange={e => setMrp(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
            <div className="field"><label htmlFor="gRate">Last Rate (₹) *</label>
              <div className="rupee"><span>₹</span><input id="gRate" inputMode="numeric" maxLength={9} placeholder="e.g. 500" autoComplete="off" value={rate} onChange={e => setRate(e.target.value.replace(/\D/g, ''))} /></div>
              <div className={'hint' + (r && !rateOk ? ' err' : '')}>{rateHint}</div></div>
            {canStock && <div className="field"><label htmlFor="gQty">Quantity (Stock)</label><input id="gQty" type="number" min={1} max={1000000} disabled={!addStock} value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} /></div>}
          </div>
          {canStock && <label className="switch" style={{ marginTop: 14 }}><input type="checkbox" checked={addStock} onChange={e => setAddStock(e.target.checked)} /><i /> <span>Add to stock after generation</span></label>}
          {isOwner && (
            <div style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowCosts(v => !v)}>{showCosts ? '▲ Hide cost details (Owner only)' : '💰 Cost details (Owner only)'}</button>
              {showCosts && (
                <div className="fields f3" style={{ marginTop: 10 }}>
                  <div className="field"><label htmlFor="gFabricCost">Fabric Cost (₹)</label><div className="rupee"><span>₹</span><input id="gFabricCost" inputMode="decimal" maxLength={10} placeholder="e.g. 200" autoComplete="off" value={fabricCost} onChange={e => setFabricCost(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
                  <div className="field"><label htmlFor="gWorkCost">Work on Fabric (₹)</label><div className="rupee"><span>₹</span><input id="gWorkCost" inputMode="decimal" maxLength={10} placeholder="e.g. 150" autoComplete="off" value={workCost} onChange={e => setWorkCost(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
                  <div className="field"><label htmlFor="gLaceCost">Lace (₹)</label><div className="rupee"><span>₹</span><input id="gLaceCost" inputMode="decimal" maxLength={10} placeholder="e.g. 50" autoComplete="off" value={laceCost} onChange={e => setLaceCost(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
                  <div className="field"><label htmlFor="gMargin">Margin (₹)</label><div className="rupee"><span>₹</span><input id="gMargin" inputMode="decimal" maxLength={10} placeholder="e.g. 100" autoComplete="off" value={margin} onChange={e => setMargin(e.target.value.replace(/[^\d.]/g, ''))} /></div></div>
                  <div className="field"><label htmlFor="gWholesale">Wholesale Rate (₹) <small>(auto)</small></label><div className="rupee"><span>₹</span><input id="gWholesale" readOnly tabIndex={-1} value={wholesaleRate !== null ? wholesaleRate.toLocaleString('en-IN') : ''} placeholder="—" /></div></div>
                </div>
              )}
              <div className="hint">These are visible to the Owner only — never shown to any other user. Wholesale Rate adds up automatically and is saved with the code.</div>
            </div>
          )}
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="gPhoto">Photo (optional)</label>
            <div className="row" style={{ alignItems: 'center', gap: 12 }}>
              {photoUrl ? <img src={photoUrl} alt="Selected photo" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10, border: '1px solid #dbe6e0', display: 'block' }} /> : <div className="nophoto" style={{ width: 64, height: 64 }}>No photo</div>}
              <label className="btn btn-outline btn-sm" htmlFor="gPhoto" style={{ cursor: 'pointer', margin: 0 }}>{photo ? 'Change photo' : '📷 Add photo'}</label>
              {photo && <button type="button" className="btn btn-outline btn-sm" onClick={() => choosePhoto(null)}>Remove</button>}
              <input id="gPhoto" type="file" accept="image/*" hidden onChange={e => { choosePhoto(e.target.files?.[0] ?? null); e.target.value = ''; }} />
            </div>
            <div className="hint">Saved together with the code when you press Generate.</div>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn btn-rose btn-big" style={{ flex: 1, marginTop: 0 }} onClick={generate} disabled={!canCreate}><Icon name="generate" size={18} /> Generate Code</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={reset}><Icon name="refresh" size={16} /> Reset</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={another} disabled={!saved}>+ Generate Another</button>
          </div>
          {canCreate && <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-outline btn-big" style={{ flex: 1, marginTop: 0 }} onClick={addDraft}><Icon name="plus" size={16} /> Add Item <small style={{ fontWeight: 400 }}>(save details only, no barcode yet)</small></button>
          </div>}
          {err.length > 0 && <div className="msg error show">{err.length > 1 ? <ul>{err.map(e => <li key={e}>{e}</li>)}</ul> : err[0]}</div>}
          {info && <div className="msg success show">{info}</div>}
          {saved && <div className="segments" style={{ marginTop: 12 }}>
            {([['Code', saved.code], ['Item', saved.itemCode], ['Month', saved.month], ['Year', saved.year], ['Serial', saved.serial], ['Rate', saved.rateCode]] as const).map(([l, x]) => <div className="seg" key={l}><b>{x}</b>{l}</div>)}
          </div>}
        </div>
        <div className="card">
          <div className="card-head"><h2>Label Preview</h2>
            <div className="field" style={{ marginLeft: 'auto', minWidth: 190 }}><select aria-label="Label size" value={preset || ls.defaultPreset} onChange={e => setPreset(e.target.value)}>
              {allPresets(ls).map(x => <option key={x.id} value={x.id}>{presetName(x)} · {x.cols} across{x.id === ls.defaultPreset ? ' (default)' : ''}</option>)}</select></div></div>
          {prev ? <><div className="preview-stage small" style={{ marginTop: 10 }}><div className="preview-zoom" dangerouslySetInnerHTML={{ __html: prev.html }} /></div>{prev.warn.map(w => <div className="warnline" key={w}>{w}</div>)}</>
            : <p className="sub" style={{ margin: '16px 0' }}>Fill item, month, year, serial and rate to see the label.</p>}
          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10, marginRight: 8 }} disabled={!prev} onClick={openBig}>🔍 Preview (big)</button>
          <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => setShowCustom(v => !v)}>{showCustom ? '▲ Hide label options' : '⚙ Change label (what to print)'}</button>
          {showCustom && (
            <div className="customlabel">
              <div className="cl-grid">
                {([['shop', 'Shop name', ls.label.shop.show], ['item', 'Item name', ls.label.item.show], ['code', 'Code text under barcode', ls.label.code.show], ['mrp', 'MRP', ls.label.mrp.show]] as const).map(([k, l, v]) =>
                  <label className="switch" key={k}><input type="checkbox" checked={v} onChange={e => setOv(o => ({ ...o, [k]: e.target.checked }))} /><i /> <span>{l}</span></label>)}
                <label className="switch"><input type="checkbox" checked={!!ls.qr?.show} onChange={e => setOv(o => ({ ...o, qr: e.target.checked }))} /><i /> <span>QR code</span></label>
                <label className="switch"><input type="checkbox" checked={!!ls.linkBarcode} onChange={e => setOv(o => ({ ...o, link: e.target.checked }))} /><i /> <span>Barcode opens link (long)</span></label>
              </div>
              <div className="row" style={{ marginTop: 10, gap: 12 }}>
                <div className="field" style={{ width: 130 }}><label htmlFor="gBarH">Barcode height (mm)</label><input id="gBarH" inputMode="decimal" maxLength={4} placeholder="auto" value={ov.barH ?? ''} onChange={e => setOv(o => ({ ...o, barH: e.target.value.replace(/[^0-9.]/g, '') }))} /></div>
                <div className="field" style={{ flex: 1, minWidth: 160 }}><label htmlFor="gExtra">Extra line (e.g. Size: M)</label><input id="gExtra" maxLength={40} autoComplete="off" value={ov.extra ?? ls.label.line1.text} onChange={e => setOv(o => ({ ...o, extra: e.target.value }))} /></div>
              </div>
              <div className="hint">These changes are for this label only. To change them for every label, use Settings or Label Designer.</div>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setOv({})}>Reset to saved label</button>
            </div>)}
          <div className="row" style={{ marginTop: 12, alignItems: 'flex-end' }}>
            <div className="field" style={{ width: 110 }}><label htmlFor="gCopies">Labels</label><input id="gCopies" inputMode="numeric" maxLength={4} value={copies} onChange={e => setCopies(e.target.value.replace(/\D/g, ''))} /></div>
            <button className="btn btn-primary" disabled={!shown} onClick={() => printNow(false)}><Icon name="print" size={16} /> Print Label</button>
            <button className="btn btn-soft" disabled={!shown} title="Opens the print window: choose Save as PDF" onClick={() => printNow(true)}><Icon name="records" size={16} /> Print PDF</button>
            <button className="btn btn-soft" disabled={!shown} onClick={download}><Icon name="download" size={16} /> Download</button>
          </div>
          <div className="hint">{saved ? 'Print opens the print window: choose your TVS printer, or “Save as PDF”.' : 'If the code is not saved yet, Print saves it first and then prints.'}</div>
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h2>Recently Generated Codes</h2><a className="btn btn-pinkline btn-sm" style={{ marginLeft: 'auto' }} href="/records">View All →</a></div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Code</th><th>Item Name</th><th>Month / Year</th><th>Serial</th><th className="num">MRP (₹)</th><th className="num">Qty</th><th>Created On</th><th>Action</th></tr></thead>
          <tbody>{recent.map((x, i) => (
            <tr key={x.code}><td data-l="#">{i + 1}</td><td className="mono" data-l="Code">{x.code}</td><td data-l="Item">{x.itemName}</td><td data-l="Month / Year">{x.month}/20{x.year}</td><td data-l="Serial">{x.serial}</td>
              <td className="num" data-l="MRP">{x.mrp ? formatINR(x.mrp) : '—'}</td><td className="num" data-l="Stock">{x.stock}</td><td data-l="Created">{when(x.createdAt)}</td>
              <td data-l="Action"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="iconbtn" title="Print label" onClick={() => printRec({ code: x.code, itemName: x.itemName, month: x.month, year: x.year, serial: x.serial, mrp: x.mrp }, 1)}><Icon name="print" size={16} /></button>
                <button className="iconbtn" title="Copy code" onClick={() => copy(x.code)}><Icon name="copy" size={16} /></button>
                {canDelete && <button className="iconbtn danger" title="Delete" onClick={() => del(x.code)}><Icon name="trash" size={16} /></button>}</div></td></tr>))}
            {!recent.length && <tr className="empty-row"><td colSpan={9}>No codes yet.</td></tr>}</tbody></table></div>
      </div>
      {canCreate && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h2>Pending Items <small style={{ fontWeight: 400 }}>(saved, barcode not generated yet)</small></h2></div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Item Name</th><th>Design / Fabric</th><th>Month / Year</th><th>Serial</th><th className="num">Rate (₹)</th><th className="num">Qty</th><th>Saved On</th><th>Action</th></tr></thead>
            <tbody>{drafts.map((d, i) => (
              <tr key={d.id}><td data-l="#">{i + 1}</td><td data-l="Item">{d.itemName}</td><td data-l="Design/Fabric">{[d.design, d.fabricType].filter(Boolean).join(' · ') || '—'}</td>
                <td data-l="Month/Year">{d.month && d.year ? `${d.month}/${d.year}` : '—'}</td><td data-l="Serial">{d.serial || '—'}</td>
                <td className="num" data-l="Rate">{d.rate || '—'}</td><td className="num" data-l="Qty">{d.qty || '—'}</td><td data-l="Saved">{when(d.createdAt)}</td>
                <td data-l="Action"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => useDraft(d)}>Use</button>
                  <button className="btn btn-ghost btn-sm" style={{ color: '#c0392b' }} onClick={() => removeDraft(d.id)}>Remove</button>
                </div></td></tr>))}
              {!drafts.length && <tr className="empty-row"><td colSpan={9}>No pending items.</td></tr>}</tbody></table></div>
          <p className="hint">“Add Item” saves these details without making a barcode. Press “Use” to load one back into the form, check it, then press Generate Code — the pending item is then removed automatically.</p>
        </div>
      )}
      {big && prev && shown && (
        <div className="modal-bg show" onClick={() => setBig(false)}>
          <div className="modal" style={{ maxWidth: 'min(94vw, 760px)', width: 'auto', minWidth: 'min(94vw, 340px)', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h3>Label preview</h3>
            <div style={{ overflow: 'auto', maxHeight: '48vh', background: '#fff', border: '1px solid #dbe6e0', borderRadius: 10, padding: 10, display: 'inline-block', maxWidth: '100%' }}>
              <div style={{ zoom: bigZ }} dangerouslySetInnerHTML={{ __html: prev.html }} />
            </div>
            <div className="mono" style={{ fontSize: 16, marginTop: 8, letterSpacing: 2 }}>{shown.code}</div>
            <div className="row" style={{ justifyContent: 'center', alignItems: 'center', marginTop: 10, gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Smaller" onClick={() => setBigZ(z => Math.max(1, Math.round((z - 0.5) * 10) / 10))}>−</button>
              <input type="range" aria-label="Zoom" min={1} max={8} step={0.1} value={bigZ} onChange={e => setBigZ(parseFloat(e.target.value))} style={{ width: 180 }} />
              <button type="button" className="btn btn-outline btn-sm" aria-label="Bigger" onClick={() => setBigZ(z => Math.min(8, Math.round((z + 0.5) * 10) / 10))}>+</button>
              <span className="hint" style={{ margin: 0 }}>{Math.round(bigZ * 100 / 3)}%</span>
            </div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button className="btn btn-primary" onClick={() => { setBig(false); printNow(false); }}><Icon name="print" size={16} /> Print Label</button>
              <button className="btn btn-soft" onClick={() => setBig(false)}>Close</button>
            </div>
          </div>
        </div>)}
    </>
  );
}
