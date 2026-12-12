'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { templateHTML, type LabelRec, type Template, type TplEl, type ElType } from '@/lib/core/label';
import { printLabels, useLabelSettings } from '@/lib/label-client';
import { Icon } from '@/components/icons';

export const SAMPLE: LabelRec = { code: 'BLS12260006HH', itemName: 'Blouse', month: '12', year: '26', serial: '006', mrp: 800 };
const PX_MM = 96 / 25.4; const snap = (v: number) => Math.round(v * 2) / 2; const uid = () => 'e' + Math.random().toString(36).slice(2, 9);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const newTemplate = (name = 'My label', w = 50, h = 25): Template => ({ id: 't' + Math.random().toString(36).slice(2, 10), name, w, h, radius: 2, border: true, elements: starter('classic', w, h) });

/** Ready-made layouts that fit the chosen label size. */
export function starter(kind: string, w: number, h: number): TplEl[] {
  const m = 1.5, iw = w - 2 * m; const bw = (v: number) => +(v).toFixed(1);
  const bar = (y: number, hh: number, x = m, ww = iw): TplEl => ({ id: uid(), type: 'barcode', x, y, w: ww, h: bw(hh) });
  const tx = (text: string, x: number, y: number, ww: number, hh: number, font = 8, o: Partial<TplEl> = {}): TplEl => ({ id: uid(), type: 'text', text, x, y, w: ww, h: hh, font, align: 'center', color: '#000000', ...o });
  if (kind === 'barcode') return [bar(m, h - 9, m, iw), tx('{CODE}', m, h - 6.5, iw, 5, 8, { bold: true })];
  if (kind === 'qr') { const q = Math.min(h - 2 * m, 14); return [tx('{ITEM}', m, m, w - q - 3 * m, 4, 9, { bold: true, align: 'left' }), bar(m + 5, h - 16, m, w - q - 3 * m), tx('{CODE}', m, h - 7, w - q - 3 * m, 4, 7, { align: 'left' }), { id: uid(), type: 'qr', x: w - q - m, y: m, w: q, h: q }, tx('MRP ₹{MRP}', w - q - m, h - 7, q, 5, 8, { bold: true })]; }
  if (kind === 'minimal') return [tx('{ITEM}', m, m, iw * 0.6, 4, 9, { bold: true, align: 'left' }), tx('₹{MRP}', m + iw * 0.6, m, iw * 0.4, 4, 9, { bold: true, align: 'right' }), bar(m + 5, h - 13, m, iw), tx('{CODE}', m, h - 6.5, iw, 5, 8)];
  if (kind === 'bold') return [tx('{SHOP}', m, m, iw, 4.5, 10, { bold: true }), { id: uid(), type: 'line', x: m, y: m + 5, w: iw, h: 0, color: '#000000' }, tx('{ITEM}', m, m + 6, iw, 4, 8), bar(m + 10.5, h - 21, m, iw), tx('{CODE}', m, h - 9.5, iw * 0.6, 4, 7, { align: 'left' }), tx('MRP ₹{MRP}', m + iw * 0.55, h - 9.5, iw * 0.45, 5, 9, { bold: true, align: 'right' })];
  return [{ id: uid(), type: 'logo', x: (w - 18) / 2, y: m, w: 18, h: 6 }, tx('{ITEM}', m, m + 6.5, iw, 4, 9, { bold: true }), bar(m + 11, h - 22, m, iw), tx('{CODE}', m, h - 9.5, iw * 0.6, 4, 7, { align: 'left' }), tx('MRP ₹{MRP}', m + iw * 0.55, h - 9.5, iw * 0.45, 5, 9, { bold: true, align: 'right' })];
}
const STARTERS: [string, string][] = [['classic', 'Classic'], ['minimal', 'Minimal'], ['barcode', 'Barcode only'], ['qr', 'With QR'], ['bold', 'Bold']];
const ADD: [ElType, string, string][] = [['text', 'Text (A)', 'items'], ['barcode', 'Barcode', 'generate'], ['qr', 'QR Code', 'scan'], ['logo', 'Logo', 'dashboard'], ['image', 'Image', 'photo'], ['shape', 'Shape', 'bulk'], ['line', 'Line', 'minus'], ['rect', 'Rectangle', 'labels']];
const CHIPS = ['{ITEM}', '{CODE}', '{MRP}', '{MONTHNAME}', '{YEAR}', '{SERIAL}', '{SHOP}'];

function shrinkImage(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 400 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); if (!g) { rej(new Error('No canvas')); return; } g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const out = c.toDataURL('image/jpeg', 0.7); out.length > 110000 ? rej(new Error('Image is too big, use a smaller picture.')) : res(out); };
    img.onerror = () => rej(new Error('Could not read that image.')); img.src = url;
  });
}

export function Designer({ initial, canEdit, onSaved }: { initial: Template; canEdit: boolean; onSaved: () => void }) {
  const [s, reload] = useLabelSettings();
  const [tpl, setTpl] = useState<Template>(initial); const [sel, setSel] = useState<string | null>(null);
  const past = useRef<Template[]>([]); const future = useRef<Template[]>([]); const [, bump] = useState(0);
  const [zoom, setZoom] = useState(1); const [rec, setRec] = useState<LabelRec>(SAMPLE); const [copies, setCopies] = useState('1');
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null); const wrap = useRef<HTMLDivElement>(null); const [cw, setCw] = useState(560);
  const fileRef = useRef<HTMLInputElement>(null); const drag = useRef<{ id: string; mode: 'move' | 'size'; sx: number; sy: number; o: TplEl } | null>(null);
  useEffect(() => { setTpl(initial); setSel(null); past.current = []; future.current = []; }, [initial]);
  useEffect(() => { fetch('/api/records?recent=1').then(r => r.ok ? r.json() : []).then((l: { code: string; itemName: string; month: string; year: string; serial: string; mrp: number | null }[]) => { if (l[0]) setRec({ code: l[0].code, itemName: l[0].itemName, month: l[0].month, year: l[0].year, serial: l[0].serial, mrp: l[0].mrp }); }); }, []);
  useEffect(() => { const f = () => setCw(wrap.current?.clientWidth ?? 560); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const S = clamp(((cw - 56) / tpl.w), 3, 14) * zoom; // screen px per mm
  const push = useCallback((t: Template) => { past.current = [...past.current.slice(-49), t]; future.current = []; bump(n => n + 1); }, []);
  const change = (fn: (t: Template) => Template, record = true) => setTpl(t => { if (record) push(t); return fn(t); });
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(tpl); setTpl(p); bump(n => n + 1); } };
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(tpl); setTpl(f); bump(n => n + 1); } };
  const el = tpl.elements.find(e => e.id === sel) ?? null;
  const setEl = (id: string, p: Partial<TplEl>, record = true) => change(t => ({ ...t, elements: t.elements.map(e => e.id === id ? { ...e, ...p } : e) }), record);
  function add(type: ElType) {
    if (type === 'image') { fileRef.current?.click(); return; }
    const d: Record<ElType, Partial<TplEl>> = { text: { w: 30, h: 5, text: '{ITEM}', font: 9, align: 'left', color: '#000000' }, barcode: { w: Math.min(tpl.w - 4, 46), h: 8 }, qr: { w: 12, h: 12 }, logo: { w: 16, h: 6 }, image: {}, shape: { w: 10, h: 5, bg: '#000000' }, line: { w: tpl.w - 4, h: 0, color: '#000000' }, rect: { w: 20, h: 8, color: '#000000' } };
    const e: TplEl = { id: uid(), type, x: 2, y: 2, w: 10, h: 5, ...d[type] }; change(t => ({ ...t, elements: [...t.elements, e] })); setSel(e.id);
  }
  async function pickImage(f: File | undefined) { if (!f) return; try { const src = await shrinkImage(f); const e: TplEl = { id: uid(), type: 'image', x: 2, y: 2, w: 12, h: 12, src }; change(t => ({ ...t, elements: [...t.elements, e] })); setSel(e.id); } catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Image failed.' }); } if (fileRef.current) fileRef.current.value = ''; }
  function down(e: React.PointerEvent, id: string, mode: 'move' | 'size') {
    e.stopPropagation(); e.preventDefault(); setSel(id); const o = tpl.elements.find(x => x.id === id); if (!o) return;
    push(tpl); drag.current = { id, mode, sx: e.clientX, sy: e.clientY, o };
    const mv = (ev: PointerEvent) => { const d = drag.current; if (!d) return; const dx = (ev.clientX - d.sx) / S, dy = (ev.clientY - d.sy) / S;
      setTpl(t => ({ ...t, elements: t.elements.map(x => x.id !== d.id ? x : d.mode === 'move' ? { ...x, x: clamp(snap(d.o.x + dx), -5, t.w), y: clamp(snap(d.o.y + dy), -5, t.h) } : { ...x, w: clamp(snap(d.o.w + dx), 1, t.w * 2), h: clamp(snap(d.o.h + dy), x.type === 'line' ? 0 : 1, t.h * 2) }) })); };
    const up = () => { drag.current = null; window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function key(e: React.KeyboardEvent) {
    const tag = (e.target as HTMLElement).tagName; if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (!el) return; const st = e.shiftKey ? 2 : 0.5;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); setEl(el.id, { x: el.x + (e.key === 'ArrowRight' ? st : e.key === 'ArrowLeft' ? -st : 0), y: el.y + (e.key === 'ArrowDown' ? st : e.key === 'ArrowUp' ? -st : 0) }); }
  }
  const remove = () => { if (!el) return; change(t => ({ ...t, elements: t.elements.filter(x => x.id !== el.id) })); setSel(null); };
  const dup = () => { if (!el) return; const c = { ...el, id: uid(), x: el.x + 2, y: el.y + 2 }; change(t => ({ ...t, elements: [...t.elements, c] })); setSel(c.id); };
  const front = () => { if (!el) return; change(t => ({ ...t, elements: [...t.elements.filter(x => x.id !== el.id), el] })); };
  const alignTo = (a: 'l' | 'c' | 'r') => { if (el) setEl(el.id, { x: snap(a === 'l' ? 0 : a === 'c' ? (tpl.w - el.w) / 2 : tpl.w - el.w) }); };
  const prev = useMemo(() => templateHTML(rec, tpl, s.shopName, typeof window !== 'undefined' ? window.location.origin : ''), [rec, tpl, s.shopName]);

  async function save() {
    const others = (s.templates ?? []).filter(t => t.id !== tpl.id); const list = [...others, { ...tpl, name: tpl.name.trim() || 'My label' }];
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ templates: list }) });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? { k: 'success', t: `Template "${tpl.name}" saved. It is now in the label size list on Generate, Bulk and Saved Codes.` } : { k: 'error', t: j.error ?? 'Could not save.' });
    if (r.ok) { await reload(); onSaved(); }
  }
  const print = () => { const n = printLabels([{ rec, copies: clamp(parseInt(copies, 10) || 1, 1, 500) }], { ...s, templates: [...(s.templates ?? []).filter(t => t.id !== tpl.id), tpl] }, 'tpl:' + tpl.id); if (!n) setMsg({ k: 'error', t: 'Nothing to print.' }); };
  const ticks = Array.from({ length: Math.floor(tpl.w / 10) + 1 }, (_, i) => i * 10); const vticks = Array.from({ length: Math.floor(tpl.h / 10) + 1 }, (_, i) => i * 10);
  const tb = (icon: string, title: string, fn: () => void, dis = false) => <button type="button" className="iconbtn" title={title} aria-label={title} disabled={dis} onClick={fn}><Icon name={icon} size={17} /></button>;
  const num = (label: string, v: number, fn: (n: number) => void, step = 0.5, min = -50, max = 250) => <div className="field"><label>{label}</label><input type="number" step={step} min={min} max={max} value={v} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) fn(clamp(n, min, max)); }} /></div>;
  return (
    <div className="designer" onKeyDown={key} tabIndex={-1}>
      {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
      <div className="dz">
        <div className="card dz-add"><h3>Add Elements</h3>
          <div className="addgrid">{ADD.map(([t, l, ic]) => <button key={t} type="button" className="addbtn" disabled={!canEdit} onClick={() => add(t)}><Icon name={ic} size={22} />{l}</button>)}</div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={e => pickImage(e.target.files?.[0])} />
          <p className="hint">Drag an element to move it, drag its pink corner to resize. Arrow keys nudge by 0.5 mm.</p>
        </div>
        <div className="card dz-canvas">
          <div className="dz-bar">{tb('refresh', 'Undo (Ctrl+Z)', undo, !past.current.length)}<button type="button" className="iconbtn" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!future.current.length} onClick={redo}><span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Icon name="refresh" size={17} /></span></button><span className="sep" />{tb('copy', 'Duplicate', dup, !el)}{tb('trash', 'Delete', remove, !el)}<span className="sep" />
            <button type="button" className="iconbtn" title="Align left" disabled={!el} onClick={() => alignTo('l')}>⇤</button><button type="button" className="iconbtn" title="Center" disabled={!el} onClick={() => alignTo('c')}>↔</button><button type="button" className="iconbtn" title="Align right" disabled={!el} onClick={() => alignTo('r')}>⇥</button>{tb('bulk', 'Bring to front', front, !el)}
            <span className="grow" />{tb('minus', 'Zoom out', () => setZoom(z => Math.max(0.5, +(z - 0.25).toFixed(2))))}<b className="zoomv">{Math.round(zoom * 100)}%</b>{tb('plus', 'Zoom in', () => setZoom(z => Math.min(2.5, +(z + 0.25).toFixed(2))))}</div>
          <div className="dz-stage" ref={wrap}>
            <div className="ruler-h" style={{ marginLeft: 22, width: tpl.w * S }}>{ticks.map(t => <span key={t} style={{ left: t * S }}>{t}</span>)}<em>mm</em></div>
            <div style={{ display: 'flex' }}>
              <div className="ruler-v" style={{ height: tpl.h * S }}>{vticks.map(t => <span key={t} style={{ top: t * S }}>{t}</span>)}</div>
              <div className="dz-label" style={{ width: tpl.w * S, height: tpl.h * S }} onPointerDown={() => setSel(null)}>
                <div style={{ transform: `scale(${S / PX_MM})`, transformOrigin: '0 0', width: tpl.w + 'mm', height: tpl.h + 'mm', pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: prev.html }} />
                {tpl.elements.map(e => <div key={e.id} className={'dz-el' + (e.id === sel ? ' on' : '')} style={{ left: e.x * S, top: e.y * S, width: Math.max(6, e.w * S), height: Math.max(8, e.h * S) }} onPointerDown={ev => canEdit && down(ev, e.id, 'move')}>
                  {e.id === sel && canEdit && <i className="rh" onPointerDown={ev => down(ev, e.id, 'size')} />}</div>)}
              </div>
            </div>
          </div>
          {prev.warn.map(w => <div className="warnline" key={w}>{w}</div>)}
          <div className="row" style={{ marginTop: 8, alignItems: 'center' }}><span className="sub">Preview uses code <b className="mono">{rec.code}</b></span></div>
        </div>
        <div className="card dz-props">
          {!el ? <>
            <h3>Label Settings</h3>
            <div className="field"><label htmlFor="tName">Template name</label><input id="tName" maxLength={40} disabled={!canEdit} value={tpl.name} onChange={e => setTpl({ ...tpl, name: e.target.value })} /></div>
            <div className="fields" style={{ marginTop: 8 }}>{num('Width (mm)', tpl.w, n => change(t => ({ ...t, w: clamp(n, 20, 108) })), 1, 20, 108)}{num('Height (mm)', tpl.h, n => change(t => ({ ...t, h: clamp(n, 10, 200) })), 1, 10, 200)}</div>
            <div className="fields" style={{ marginTop: 8 }}>{num('Corner radius (mm)', tpl.radius, n => change(t => ({ ...t, radius: clamp(n, 0, 20) })), 0.5, 0, 20)}
              <label className="switch" style={{ alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" checked={tpl.border} onChange={e => change(t => ({ ...t, border: e.target.checked }))} /><i /> <span>Border</span></label></div>
            <p className="hint">Click an element on the label to edit it. The TVS LP 46 Dlite label is 50 × 25 mm.</p>
          </> : <>
            <h3>{ADD.find(a => a[0] === el.type)?.[1].replace(' (A)', '')} settings</h3>
            {el.type === 'text' && <><div className="field"><label htmlFor="eText">Text</label><input id="eText" maxLength={120} value={el.text ?? ''} onChange={e => setEl(el.id, { text: e.target.value }, false)} onFocus={() => push(tpl)} /></div>
              <div className="chips">{CHIPS.map(c => <button key={c} type="button" className="chipbtn" onClick={() => setEl(el.id, { text: (el.text ?? '') + c })}>{c}</button>)}</div>
              <div className="fields" style={{ marginTop: 8 }}>{num('Font size (pt)', el.font ?? 8, n => setEl(el.id, { font: n }), 0.5, 4, 60)}
                <div className="field"><label>Style</label><div className="row" style={{ gap: 6 }}><button type="button" className={'btn btn-sm ' + (el.bold ? 'btn-primary' : 'btn-soft')} onClick={() => setEl(el.id, { bold: !el.bold })}><b>B</b></button><button type="button" className={'btn btn-sm ' + (el.italic ? 'btn-primary' : 'btn-soft')} onClick={() => setEl(el.id, { italic: !el.italic })}><i>I</i></button><button type="button" className={'btn btn-sm ' + (el.underline ? 'btn-primary' : 'btn-soft')} onClick={() => setEl(el.id, { underline: !el.underline })}><u>U</u></button></div></div></div>
              <div className="field" style={{ marginTop: 8 }}><label htmlFor="eAlign">Align</label><select id="eAlign" value={el.align ?? 'left'} onChange={e => setEl(el.id, { align: e.target.value as 'left' | 'center' | 'right' })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></div></>}
            {(el.type === 'text' || el.type === 'line' || el.type === 'rect') && <div className="fields" style={{ marginTop: 8 }}><div className="field"><label htmlFor="eCol">{el.type === 'text' ? 'Text color' : 'Line color'}</label><input id="eCol" type="color" value={el.color ?? '#000000'} onChange={e => setEl(el.id, { color: e.target.value }, false)} onFocus={() => push(tpl)} /></div>
              {el.type !== 'line' && <div className="field"><label htmlFor="eBg">Fill color</label><div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}><input id="eBg" type="color" value={el.bg || '#ffffff'} onChange={e => setEl(el.id, { bg: e.target.value }, false)} onFocus={() => push(tpl)} /><button type="button" className="btn btn-soft btn-sm" onClick={() => setEl(el.id, { bg: '' })}>None</button></div></div>}</div>}
            {el.type === 'shape' && <div className="field" style={{ marginTop: 8 }}><label htmlFor="eBg2">Shape color</label><input id="eBg2" type="color" value={el.bg || '#000000'} onChange={e => setEl(el.id, { bg: e.target.value }, false)} onFocus={() => push(tpl)} /></div>}
            {el.type === 'logo' && <p className="hint">Prints your shop logo (change it in Settings → Business Setup).</p>}
            <div className="fields f4" style={{ marginTop: 10 }}>{num('X (mm)', el.x, n => setEl(el.id, { x: n }))}{num('Y (mm)', el.y, n => setEl(el.id, { y: n }))}{num('W (mm)', el.w, n => setEl(el.id, { w: n }), 0.5, 0, 200)}{el.type !== 'line' && num('H (mm)', el.h, n => setEl(el.id, { h: n }), 0.5, 0, 250)}</div>
            {el.type === 'qr' && <p className="hint">The QR opens this app’s page for the code. On a 50 × 25 mm label a QR beside the barcode makes the barcode thin; test-scan first.</p>}
          </>}
        </div>
      </div>
      <div className="card dz-foot">
        <h3>Template Presets</h3>
        <div className="presets">{STARTERS.map(([k, l]) => <button key={k} type="button" className="preset" disabled={!canEdit} onClick={() => { change(t => ({ ...t, elements: starter(k, t.w, t.h) })); setSel(null); }}>{l}</button>)}</div>
        <div className="row" style={{ marginLeft: 'auto', alignItems: 'flex-end' }}>
          <div className="field" style={{ width: 86 }}><label htmlFor="dzCopies">Copies</label><input id="dzCopies" type="number" min={1} max={500} value={copies} onChange={e => setCopies(e.target.value)} /></div>
          <button type="button" className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={!canEdit} onClick={save}><Icon name="records" size={16} /> Save Template</button>
          <button type="button" className="btn btn-rose btn-big" style={{ marginTop: 0 }} onClick={print}><Icon name="print" size={16} /> Print Label</button>
        </div>
      </div>
    </div>
  );
}
