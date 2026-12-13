'use client';
import { useEffect, useState } from 'react';
import { BUILTIN_PRESETS, DEFAULT_LABEL, DEFAULT_PRESET_ID, DEFAULT_SHOP, printSheet, type QrOpts, type LabelCfg, type LabelRec, type Preset, type Template } from './core/label';
import { labelPdfName, withTitle } from './print-name';

export interface LabelSettings { templates?: Template[]; shopName: string; defaultPreset: string; customPresets: Preset[]; label: LabelCfg; qr?: { show: boolean; mm: number }; linkBarcode?: boolean; rateKey?: string }
export const FALLBACK_SETTINGS: LabelSettings = { shopName: DEFAULT_SHOP, defaultPreset: DEFAULT_PRESET_ID, customPresets: [], label: DEFAULT_LABEL };
/** QR options for labelHTML / printSheet (null = no QR). Needs the browser, because the link uses this site's address. */
export const qrOpts = (s: LabelSettings): QrOpts | null => (s.qr?.show && typeof window !== 'undefined' ? { origin: window.location.origin, mm: s.qr.mm } : null);
export const linkOrigin = (s: LabelSettings): string | null => (s.linkBarcode && typeof window !== 'undefined' ? window.location.origin : null);
export const tplPreset = (t: Template): Preset => ({ id: 'tpl:' + t.id, w: t.w, h: t.h, cols: 1, gap: 0, margin: 0, tpl: t });
export const allPresets = (s: LabelSettings): Preset[] => [...BUILTIN_PRESETS, ...s.customPresets, ...(s.templates ?? []).map(tplPreset)];
export const getPreset = (s: LabelSettings, id?: string): Preset => allPresets(s).find(p => p.id === id) ?? allPresets(s).find(p => p.id === s.defaultPreset) ?? BUILTIN_PRESETS[0];

export function useLabelSettings(): [LabelSettings, () => Promise<void>] {
  const [s, setS] = useState<LabelSettings>(FALLBACK_SETTINGS);
  const load = async () => { const r = await fetch('/api/settings'); if (r.ok) setS(await r.json()); };
  useEffect(() => { load(); }, []);
  return [s, load];
}

/** Puts the labels into #printArea and opens the browser print window (falls back to a new tab if printing is blocked). Returns the number of labels. */
export function printLabels(entries: { rec: LabelRec; copies: number }[], s: LabelSettings, presetId?: string): number {
  const sheet = printSheet(entries, getPreset(s, presetId), s.label, s.shopName, qrOpts(s), linkOrigin(s));
  if (!sheet.count) return 0;
  const style = document.getElementById('printPageStyle'), area = document.getElementById('printArea');
  if (!style || !area) return 0;
  style.textContent = sheet.pageCss; area.innerHTML = sheet.html;
  fetch('/api/records/printed', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codes: entries.map(e => e.rec.code) }) }).catch(() => {}); // print count (best effort)
  setTimeout(() => {
    let opened = false; const mark = () => { opened = true; };
    window.addEventListener('beforeprint', mark);
    const name = labelPdfName(entries.flatMap(e => Array(Math.max(1, e.copies | 0)).fill(e.rec.code)));
    withTitle(name, () => { try { window.print(); } catch { /* blocked */ } });
    setTimeout(() => {
      window.removeEventListener('beforeprint', mark);
      if (opened) return;
      const head = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map(n => n.outerHTML).join('\n');
      const w = window.open('', '_blank');
      if (w) {
        w.document.open();
        w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${labelPdfName(entries.map(e => e.rec.code))}</title>${head}<style>@media screen{#printArea{display:block!important;padding:10px}.pp{display:flex;margin-bottom:6px;outline:1px dashed #ccc}}</style></head><body><div id="printArea">${area.innerHTML}</div><script>setTimeout(function(){window.print()},400)<\/script></body></html>`);
        w.document.close();
      } else alert('Printing is blocked here. Open this page directly in Google Chrome and print again.');
    }, 250);
  }, 60);
  return sheet.count;
}
