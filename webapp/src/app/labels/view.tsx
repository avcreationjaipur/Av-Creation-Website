'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LABEL, DEFAULT_PRESET_ID, labelHTML, QR_SIZES, presetName, presetPageW, type LabelCfg, type LabelRec, type Preset } from '@/lib/core/label';
import { allPresets, getPreset, printLabels, qrOpts, linkOrigin, FALLBACK_SETTINGS, type LabelSettings } from '@/lib/label-client';
import { code128Widths } from '@/lib/core/coding';
import { Modal } from '@/components/Modal';

type LineKey = 'shop' | 'item' | 'code' | 'mrp' | 'line1' | 'line2';
const ROWS: [LineKey, string][] = [['shop', 'Shop / brand name'], ['item', 'Item full name'], ['code', 'Code text under barcode'], ['mrp', 'MRP (text before the amount)'], ['line1', 'Extra line 1'], ['line2', 'Extra line 2']];
const SAMPLE: LabelRec = { code: 'SHT03260125HH', itemName: 'Shirt', month: '03', year: '26', serial: '012', mrp: 999 };
const n = (v: string, d = 0) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };

export function LabelSettingsView({ canEdit }: { canEdit: boolean }) {
  const [s, setS] = useState<LabelSettings>(FALLBACK_SETTINGS); const [loaded, setLoaded] = useState(false);
  const [cfg, setCfg] = useState<LabelCfg>(DEFAULT_LABEL);
  const [prevId, setPrevId] = useState(''); const [rec, setRec] = useState<LabelRec>(SAMPLE);
  const [np, setNp] = useState({ w: '', h: '', cols: '1', gap: '2', margin: '0' }); const [perr, setPerr] = useState<string[]>([]);
  const [toast, setToast] = useState(''); const [confirm, setConfirm] = useState<'restore' | { del: Preset } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null); const stage = useRef<HTMLDivElement>(null); const [stageW, setStageW] = useState(400);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2200); };

  useEffect(() => {
    (async () => {
      const r = await fetch('/api/settings'); if (r.ok) { const j: LabelSettings = await r.json(); setS(j); setCfg(j.label); }
      const rr = await fetch('/api/records'); if (rr.ok) { const l = await rr.json(); if (l[0]) setRec({ code: l[0].code, itemName: l[0].itemName, month: l[0].month, year: l[0].year, serial: l[0].serial, mrp: l[0].mrp }); }
      setLoaded(true);
    })();
  }, []);
  useEffect(() => { const f = () => setStageW(stage.current?.clientWidth ?? 400); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [loaded]);

  async function put(body: Record<string, unknown>): Promise<boolean> {
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { say((await r.json()).error ?? 'Could not save'); return false; }
    const j: LabelSettings = await r.json(); setS(j); return true;
  }
  function change(next: LabelCfg) { setCfg(next); if (!canEdit) return; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => { put({ label: next }); }, 700); }
  const setLine = (k: LineKey, patch: Partial<{ show: boolean; font: number; text: string }>) => change({ ...cfg, [k]: { ...cfg[k], ...patch } } as unknown as LabelCfg);

  const p = getPreset(s, prevId || undefined);
  const qrNow = s.qr ?? { show: false, mm: 12 };
  const L = useMemo(() => labelHTML(rec, cfg, p, s.shopName, qrOpts({ ...s, qr: qrNow }), linkOrigin(s)), [rec, cfg, p, s, qrNow]);
  const scale = Math.min(2.2, Math.max(0.4, (stageW - 48) / (presetPageW(p) * 3.78)));
  const one = L.html;

  async function addSize() {
    const x: Preset = { id: 'c' + Date.now().toString(36), w: n(np.w), h: n(np.h), cols: parseInt(np.cols, 10) || 1, gap: n(np.gap), margin: n(np.margin) }; const errs: string[] = [];
    if (!(x.w >= 10 && x.w <= 108)) errs.push('Width must be between 10 and 108 mm.');
    if (!(x.h >= 8 && x.h <= 300)) errs.push('Height must be between 8 and 300 mm.');
    if (x.gap < 0 || x.margin < 0) errs.push('Gap and margin cannot be negative.');
    if (!errs.length && presetPageW(x) > 108) errs.push(`Total width ${presetPageW(x)} mm is more than the printer's 108 mm.`);
    setPerr(errs); if (errs.length) return;
    if (await put({ customPresets: [...s.customPresets, x] })) { say('Added ' + presetName(x)); setNp({ ...np, w: '', h: '' }); setPrevId(x.id); }
  }
  async function removeSize(x: Preset) {
    const ok = await put({ customPresets: s.customPresets.filter(c => c.id !== x.id) });
    if (ok && s.defaultPreset === x.id) await put({ defaultPreset: DEFAULT_PRESET_ID });
    setConfirm(null);
  }

  return (
    <div className="g2" style={{ alignItems: 'start' }}>
      <div>
        <div className="card">
          <h2>Label size</h2>
          <p className="sub">Pick the size of the labels loaded in the printer. The starred size is used by default. Max print width on the TVS LP 46 Dlite is 108 mm.</p>
          <div className="tbl-wrap"><table className="preset-list"><thead><tr><th>Default</th><th>Size</th><th>Across</th><th></th></tr></thead>
            <tbody>{allPresets(s).map(x => (
              <tr key={x.id}><td><button className={'star' + (x.id === s.defaultPreset ? ' on' : '')} title="Make default" disabled={!canEdit} onClick={async () => { if (await put({ defaultPreset: x.id })) say('Default size: ' + presetName(x)); }}>★</button></td>
                <td><b>{presetName(x)}</b><div className="sub" style={{ margin: 0 }}>Page {presetPageW(x)} × {x.h} mm{x.cols > 1 ? ` · gap ${x.gap} mm` : ''}</div></td><td>{x.cols}</td>
                <td>{canEdit && x.id.startsWith('c') && <button className="del" title="Remove" onClick={() => setConfirm({ del: x })}>×</button>}</td></tr>))}</tbody></table></div>
          {canEdit && <>
            <h3>Add your own size</h3>
            <div className="fields f3">
              <div className="field"><label htmlFor="pW">Width (mm)</label><input id="pW" inputMode="decimal" placeholder="50" value={np.w} onChange={e => setNp({ ...np, w: e.target.value })} /></div>
              <div className="field"><label htmlFor="pH">Height (mm)</label><input id="pH" inputMode="decimal" placeholder="25" value={np.h} onChange={e => setNp({ ...np, h: e.target.value })} /></div>
              <div className="field"><label htmlFor="pCols">Labels across</label><select id="pCols" value={np.cols} onChange={e => setNp({ ...np, cols: e.target.value })}>{[1, 2, 3, 4].map(c => <option key={c}>{c}</option>)}</select></div>
              <div className="field"><label htmlFor="pGap">Gap between (mm)</label><input id="pGap" inputMode="decimal" value={np.gap} onChange={e => setNp({ ...np, gap: e.target.value })} /></div>
              <div className="field"><label htmlFor="pMargin">Side margin (mm)</label><input id="pMargin" inputMode="decimal" value={np.margin} onChange={e => setNp({ ...np, margin: e.target.value })} /></div>
              <div className="field" style={{ alignSelf: 'end' }}><button className="btn btn-primary" style={{ width: '100%' }} onClick={addSize}>Add size</button></div>
            </div>
            {perr.length > 0 && <div className="msg error show">{perr.length > 1 ? <ul>{perr.map(e => <li key={e}>{e}</li>)}</ul> : perr[0]}</div>}
          </>}
        </div>

        <div className="card">
          <h2>What prints on the label</h2>
          <p className="sub">Turn each line on or off and set its size in points. The actual rate is never printed. MRP prints only when the code has an MRP saved.</p>
          <div className="tbl-wrap"><table><thead><tr><th>Show</th><th>Line</th><th>Text</th><th>Size (pt)</th></tr></thead>
            <tbody>{ROWS.map(([k, name]) => (
              <tr key={k}><td><input type="checkbox" aria-label={'Show ' + name} disabled={!canEdit} checked={!!cfg[k].show} onChange={e => setLine(k, { show: e.target.checked })} /></td><td>{name}</td>
                <td>{k === 'mrp' || k === 'line1' || k === 'line2'
                  ? <input maxLength={k === 'mrp' ? 20 : 40} placeholder={k === 'mrp' ? 'MRP ₹' : 'e.g. Size: M / {MONTHNAME} {YEAR}'} disabled={!canEdit} value={(cfg[k] as { text?: string }).text ?? ''} onChange={e => setLine(k, { text: e.target.value })} />
                  : <span className="sub">{k === 'shop' ? `From Settings (${s.shopName})` : 'Automatic'}</span>}</td>
                <td><input inputMode="decimal" style={{ width: 70 }} disabled={!canEdit} value={String(cfg[k].font)} onChange={e => setLine(k, { font: Math.min(30, Math.max(4, n(e.target.value, 7))) })} /></td></tr>))}</tbody></table></div>
          <p className="hint" style={{ marginTop: 8 }}>Extra lines can use: {['{ITEM}', '{CODE}', '{MONTH}', '{MONTHNAME}', '{YEAR}', '{SERIAL}', '{SHOP}', '{MRP}'].map(t => <code className="k" key={t}>{t} </code>)}</p>
        </div>

        <div className="card">
          <h2>Barcode settings</h2>
          <p className="sub">Code 128 barcode. Bar width follows the printer&apos;s 203 dpi dots (1 dot = 0.125 mm) so every scanner reads it cleanly.</p>
          <div className="fields">
            <div className="field"><label htmlFor="lModule">Bar width</label>
              <select id="lModule" disabled={!canEdit} value={String(cfg.module)} onChange={e => change({ ...cfg, module: parseInt(e.target.value, 10) })}>
                <option value="0">Auto (widest that fits)</option><option value="1">1 dot – 0.125 mm (thin)</option><option value="2">2 dots – 0.25 mm (recommended)</option><option value="3">3 dots – 0.375 mm</option><option value="4">4 dots – 0.5 mm (thick)</option></select></div>
            <div className="field"><label htmlFor="lThin">Thermal printer fix</label>
              <select id="lThin" disabled={!canEdit} value={cfg.thin ? '1' : '0'} onChange={e => change({ ...cfg, thin: e.target.value === '1' })}>
                <option value="1">On – bars 1 dot thinner (recommended)</option><option value="0">Off – exact bars</option></select></div>
            <div className="field"><label htmlFor="lBarH">Barcode height (mm) <small>0 = auto</small></label><input id="lBarH" inputMode="decimal" disabled={!canEdit} value={String(cfg.barH)} onChange={e => change({ ...cfg, barH: Math.max(0, n(e.target.value)) })} /></div>
            <div className="field"><label htmlFor="lPad">Inner padding (mm)</label><input id="lPad" inputMode="decimal" disabled={!canEdit} value={String(cfg.pad)} onChange={e => change({ ...cfg, pad: Math.max(0, n(e.target.value, 1.5)) })} /></div>
            <div className="field"><label htmlFor="lOffX">Move right / left (mm)</label><input id="lOffX" inputMode="decimal" disabled={!canEdit} value={String(cfg.offX)} onChange={e => change({ ...cfg, offX: n(e.target.value) })} /></div>
            <div className="field"><label htmlFor="lOffY">Move down / up (mm)</label><input id="lOffY" inputMode="decimal" disabled={!canEdit} value={String(cfg.offY)} onChange={e => change({ ...cfg, offY: n(e.target.value) })} /></div>
            <div className="field" style={{ alignSelf: 'end' }}><label className="check"><input type="checkbox" disabled={!canEdit} checked={cfg.border} onChange={e => change({ ...cfg, border: e.target.checked })} /> Print border (for alignment)</label></div>
          </div>
          {!canEdit && <p className="hint">Only an Owner or Admin can change these settings. You can still preview and test print.</p>}
        </div>

        <div className="card">
          <h2>Link inside the barcode</h2>
          <p className="sub">Off: the barcode holds only the item code (as before). On: it holds <b>{typeof window !== 'undefined' ? window.location.host : 'your-site'}/d/CODE</b>. A barcode scanner still gives the right code, and a phone that reads the barcode can open the item.</p>
          <label className="check"><input type="checkbox" disabled={!canEdit} checked={!!s.linkBarcode} onChange={e => put({ linkBarcode: e.target.checked })} /> Put the link inside the barcode</label>
          {(() => { const t = (typeof window !== 'undefined' ? window.location.host : 'x') + '/d/' + rec.code; const m = code128Widths(t).reduce((a, b) => a + b, 0); return <p className="hint">This link barcode is about <b>{(m * 0.25).toFixed(0)} mm</b> wide with normal 2-dot bars (<b>{(m * 0.125).toFixed(0)} mm</b> with thin 1-dot bars). Your label is {p.w} mm wide{p.w < m * 0.125 + 3 ? ' – too small for this, use a wider label or keep this off.' : '.'}</p>; })()}
          <p className="hint">The link has this site&apos;s address in it. Print link labels only once the final address is live – labels printed now stop opening if the address changes.</p>
        </div>

        <div className="card">
          <h2>QR code on the label</h2>
          <p className="sub">Add a small QR next to the barcode. Scanning it with the normal phone camera opens the item in this app (sign in once on that phone) and shows the details. The barcode stays as it is, for the barcode scanner.</p>
          <label className="check"><input type="checkbox" disabled={!canEdit} checked={qrNow.show} onChange={e => put({ qr: { ...qrNow, show: e.target.checked } })} /> Print a QR code on labels</label>
          <div className="field" style={{ marginTop: 12, maxWidth: 260 }}><label htmlFor="qrMm">QR size</label>
            <select id="qrMm" disabled={!canEdit} value={String(qrNow.mm)} onChange={e => put({ qr: { ...qrNow, mm: parseInt(e.target.value, 10) } })}>{QR_SIZES.map(m => <option key={m} value={m}>{m} mm{m === 12 ? ' (recommended)' : ''}</option>)}</select></div>
          {(() => { const a = labelHTML(rec, cfg, p, s.shopName).dots, b = labelHTML(rec, cfg, p, s.shopName, { origin: 'https://x.example', mm: qrNow.mm }).dots; return b < a ? <p className="hint err"><b>On this label ({p.w} × {p.h} mm) the QR makes the barcode thinner: {a} dots → {b} dot{b > 1 ? 's' : ''}.</b> Thin bars are harder for a laser scanner. Keep the QR off if scanning speed matters.</p> : null; })()}
          <p className="hint">The QR needs room: on a 50 × 25 mm label the barcode gets narrower. Do a test print and scan it with the phone before printing many.</p>
        </div>
      </div>

      <div>
        <div className="card" style={{ position: 'sticky', top: 80 }}>
          <h2>Live preview</h2>
          <p className="sub">Page size for the printer driver: {presetPageW(p)} × {p.h} mm · bars {L.dots} dot{L.dots > 1 ? 's' : ''} ({(L.dots * 0.125).toFixed(3)} mm) · barcode {L.barW.toFixed(1)} mm wide</p>
          <div className="field" style={{ marginBottom: 12 }}><label htmlFor="lPrev">Preview size</label>
            <select id="lPrev" value={prevId || s.defaultPreset} onChange={e => setPrevId(e.target.value)}>{allPresets(s).map(x => <option key={x.id} value={x.id}>{presetName(x)} · {x.cols} across{x.id === s.defaultPreset ? ' (default)' : ''}</option>)}</select></div>
          <div className="preview-stage" ref={stage}>
            <div className="preview-zoom" style={{ transform: `scale(${scale.toFixed(2)})`, margin: `${(p.h * 3.78 * 0.5).toFixed(0)}px 0` }}>
              <div style={{ display: 'flex', background: '#fff', paddingLeft: p.margin + 'mm', paddingRight: p.margin + 'mm', boxShadow: '0 2px 10px rgba(0,0,0,.15)' }}
                dangerouslySetInnerHTML={{ __html: Array(p.cols).fill(one).join(`<div style="width:${p.gap}mm;flex:none"></div>`) }} />
            </div>
          </div>
          <div className="warnline">{L.warn.join(' ')}</div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" onClick={() => printLabels([{ rec, copies: p.cols }], { ...s, label: { ...cfg, border: true } }, p.id)}>Test print</button>
            {canEdit && <button className="btn btn-outline" onClick={() => setConfirm('restore')}>Restore defaults</button>}
          </div>
          <h3>Printer setup (one time)</h3>
          <ol className="steps">
            <li>Install the TVS LP 46 Dlite Windows driver from the TVS website.</li>
            <li>In the driver&apos;s <b>Printing Preferences</b>, create a stock with the page size shown above, and choose <b>Thermal Transfer</b> (ribbon).</li>
            <li>In Chrome&apos;s print window pick the TVS printer, set <b>Margins: None</b>, <b>Scale: Default</b>, and turn off <b>Headers and footers</b>.</li>
            <li>Use <b>Test print</b> with the border on, and adjust Move right/down until it sits centred.</li>
          </ol>
        </div>
      </div>
      {confirm === 'restore' && <Modal title="Restore label defaults?" buttons={[{ text: 'Cancel', onClick: () => setConfirm(null) }, { text: 'Restore', cls: 'btn-primary', onClick: async () => { setCfg(DEFAULT_LABEL); await put({ label: DEFAULT_LABEL }); setConfirm(null); } }]}>Line settings and barcode settings go back to the defaults.</Modal>}
      {confirm && typeof confirm === 'object' && <Modal title="Remove size?" buttons={[{ text: 'Cancel', onClick: () => setConfirm(null) }, { text: 'Remove', cls: 'btn-danger', onClick: () => removeSize(confirm.del) }]}>Remove this custom label size?</Modal>}
      {toast && <div className="toast show">{toast}</div>}
    </div>
  );
}
