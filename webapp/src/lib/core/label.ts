/**
 * Label engine – TypeScript port of "LABEL ENGINE" in the original tool. Builds a label in real millimetres.
 * Pure functions (no DOM): the page injects the returned HTML into the print area.
 */
import { MONTH_NAMES, barcodeSVG, code128Widths } from './coding.ts';
import { qrSVG } from './qr.ts';
import { int } from './helpers.ts';

export interface Preset { id: string; w: number; h: number; cols: number; gap: number; margin: number; tpl?: Template }
export const BUILTIN_PRESETS: Preset[] = [
  { id: 'b50x25', w: 50, h: 25, cols: 1, gap: 0, margin: 0 },
  { id: 'b38x25x2', w: 38, h: 25, cols: 2, gap: 2, margin: 1 },
  { id: 'b50x25x2', w: 50, h: 25, cols: 2, gap: 2, margin: 1 },
  { id: 'b33x22x3', w: 33, h: 22, cols: 3, gap: 2, margin: 1 },
  { id: 'b50x38', w: 50, h: 38, cols: 1, gap: 0, margin: 0 },
  { id: 'b60x40', w: 60, h: 40, cols: 1, gap: 0, margin: 0 },
  { id: 'b75x50', w: 75, h: 50, cols: 1, gap: 0, margin: 0 },
  { id: 'b100x50', w: 100, h: 50, cols: 1, gap: 0, margin: 0 },
  { id: 'b100x75', w: 100, h: 75, cols: 1, gap: 0, margin: 0 },
  { id: 'b100x150', w: 100, h: 150, cols: 1, gap: 0, margin: 0 },
];
export const presetName = (p: Preset): string => (p.tpl ? `${p.tpl.name} · ${p.w} × ${p.h} mm` : `${p.w} × ${p.h} mm`);
export const presetPageW = (p: Preset): number => +(p.margin * 2 + p.cols * p.w + (p.cols - 1) * p.gap).toFixed(2);

interface Line { show: boolean; font: number; text?: string }
export interface LabelCfg {
  shop: Line; item: Line; code: Line; mrp: Line & { text: string }; line1: Line & { text: string }; line2: Line & { text: string };
  module: number; barH: number; pad: number; offX: number; offY: number; border: boolean;
  /** print bars 1 dot thinner (thermal printers make bars fatter) – on unless turned off */
  thin: boolean;
}
export const DEFAULT_LABEL: LabelCfg = {
  shop: { show: true, font: 8 }, item: { show: true, font: 7 }, code: { show: true, font: 8 }, mrp: { show: true, text: 'MRP ₹', font: 9 },
  line1: { show: false, text: '', font: 7 }, line2: { show: false, text: '', font: 7 },
  module: 0, barH: 0, pad: 1.5, offX: 0, offY: 0, border: false, thin: true,
};
export const DEFAULT_PRESET_ID = 'b50x25';
export const DEFAULT_SHOP = 'AV Creation';

/** Merge saved (partial) settings over the defaults – same as the original getLabelCfg(). */
export function mergeLabelCfg(c: Record<string, unknown> | null | undefined): LabelCfg {
  const d = DEFAULT_LABEL; const x: Record<string, unknown> = c ?? {};
  const m = <T extends object>(k: string, base: T): T => ({ ...base, ...((x[k] as object | undefined) ?? {}) });
  const n = (k: string, dflt: number): number => (x[k] as number | undefined) ?? dflt;
  return {
    shop: m('shop', d.shop), item: m('item', d.item), code: m('code', d.code), mrp: m('mrp', d.mrp), line1: m('line1', d.line1), line2: m('line2', d.line2),
    module: n('module', d.module), barH: n('barH', d.barH), pad: n('pad', d.pad), offX: n('offX', d.offX), offY: n('offY', d.offY), border: !!x.border, thin: x.thin === undefined ? d.thin : !!x.thin,
  };
}

export const ptToMm = (pt: number): number => pt * 0.3528;
const num = (v: unknown, d = 0): number => { const x = parseFloat(String(v)); return Number.isFinite(x) ? x : d; };
export const q8 = (mm: unknown): number => Math.round(num(mm) * 8) / 8;
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export const fmtMrp = (v: unknown): string => Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export interface LabelRec { code: string; itemName: string; month: string; year: string; serial: string; mrp: number | string | null }

export function fillPlaceholders(text: string, rec: LabelRec, shopName: string): string {
  return String(text || '').replace(/\{(ITEM|CODE|MONTH|MONTHNAME|YEAR|SERIAL|SHOP|MRP)\}/g, (_, k: string) => (({
    ITEM: rec.itemName, CODE: rec.code, MONTH: rec.month, MONTHNAME: MONTH_NAMES[int(rec.month) - 1] || '', YEAR: '20' + rec.year, SERIAL: rec.serial, SHOP: shopName, MRP: rec.mrp ? fmtMrp(rec.mrp) : '',
  } as Record<string, string>)[k] ?? ''));
}

/** Optional QR on the label: scanning it with a phone camera opens `${origin}/decode?code=…` in the app. */
export interface QrOpts { origin: string; mm: number }
export const QR_SIZES = [10, 12, 14, 16] as const;


/* ---------- Custom label templates (made in the Label Designer) ---------- */
export type ElType = 'text' | 'barcode' | 'qr' | 'logo' | 'image' | 'shape' | 'line' | 'rect';
export interface TplEl { id: string; type: ElType; x: number; y: number; w: number; h: number; text?: string; font?: number; bold?: boolean; italic?: boolean; underline?: boolean; align?: 'left' | 'center' | 'right'; color?: string; bg?: string; src?: string }
export interface Template { id: string; name: string; w: number; h: number; radius: number; border: boolean; elements: TplEl[] }
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Checks a template that came from the browser before it is stored (sizes in mm, colours, image size). */
export function validTemplate(t: unknown): t is Template {
  const x = t as Template; const n = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  if (!x || typeof x.id !== 'string' || !/^t[\w-]{1,30}$/.test(x.id) || typeof x.name !== 'string' || !x.name.trim() || x.name.length > 40) return false;
  if (!n(x.w, 20, 108) || !n(x.h, 10, 200) || !n(x.radius, 0, 20) || typeof x.border !== 'boolean' || !Array.isArray(x.elements) || x.elements.length > 40) return false;
  return x.elements.every(e => !!e && typeof e.id === 'string' && e.id.length <= 30 && ['text', 'barcode', 'qr', 'logo', 'image', 'shape', 'line', 'rect'].includes(e.type)
    && n(e.x, -50, 200) && n(e.y, -50, 250) && n(e.w, 0, 200) && n(e.h, 0, 250) && (e.text === undefined || (typeof e.text === 'string' && e.text.length <= 120)) && (e.font === undefined || n(e.font, 4, 60))
    && (e.color === undefined || HEX.test(e.color)) && (e.bg === undefined || e.bg === '' || HEX.test(e.bg)) && (e.align === undefined || ['left', 'center', 'right'].includes(e.align))
    && (e.src === undefined || (typeof e.src === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(e.src) && e.src.length <= 120000)));
}

export function templateHTML(rec: LabelRec, t: Template, shopName: string, origin?: string | null): { html: string; warn: string[]; dots: number; barW: number } {
  const warn: string[] = []; let dots = 0, barW = 0;
  const org = (origin || (typeof location !== 'undefined' ? location.origin : '')).replace(/\/$/, '');
  const box = (e: TplEl, extra: string) => `position:absolute;left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;height:${e.h}mm;${extra}`;
  const parts = t.elements.map(e => {
    if (e.type === 'text') {
      const just = e.align === 'right' ? 'flex-end' : e.align === 'center' ? 'center' : 'flex-start';
      return `<div style="${box(e, `display:flex;align-items:center;justify-content:${just};overflow:hidden;white-space:nowrap;line-height:1;font-family:Arial,Helvetica,sans-serif;font-size:${e.font ?? 8}pt;font-weight:${e.bold ? 700 : 400};font-style:${e.italic ? 'italic' : 'normal'};text-decoration:${e.underline ? 'underline' : 'none'};color:${e.color ?? '#000000'};${e.bg ? 'background:' + e.bg + ';' : ''}`)}">${esc(fillPlaceholders(e.text ?? '', rec, shopName))}</div>`;
    }
    if (e.type === 'barcode') {
      const m = code128Widths(rec.code).reduce((a, b) => a + b, 0);
      let d = 1; let ok = false; for (let k = 4; k >= 1; k--) if (m * k * 0.125 + 2 * Math.max(10 * k * 0.125, 1.5) <= e.w) { d = k; ok = true; break; }
      if (!ok) warn.push(`The barcode box (${e.w} mm) is too narrow for this code. Make it wider.`); else if (d === 1) warn.push('Bars are 1 dot thin here. Do a test scan before printing many.');
      dots = d; barW = m * d * 0.125;
      return `<div style="${box(e, 'display:flex;justify-content:center;align-items:flex-start;overflow:hidden;line-height:0')}">${barcodeSVG(rec.code, d * 0.125, Math.max(3, e.h), d >= 2 ? 0.125 : 0)}</div>`;
    }
    if (e.type === 'qr') {
      let svg = ''; const side = Math.min(e.w, e.h);
      try { svg = qrSVG(`${org}/d/${encodeURIComponent(rec.code)}`, side); } catch { warn.push('The QR link is too long to print.'); }
      return `<div style="${box(e, 'line-height:0;overflow:hidden')}">${svg}</div>`;
    }
    if (e.type === 'logo') return `<img alt="" src="/api/logo" style="${box(e, 'object-fit:contain')}">`;
    if (e.type === 'image') return e.src ? `<img alt="" src="${e.src}" style="${box(e, 'object-fit:contain')}">` : '';
    if (e.type === 'line') return `<div style="${box({ ...e, h: 0 }, `border-top:0.3mm solid ${e.color ?? '#000000'}`)}"></div>`;
    if (e.type === 'rect') return `<div style="${box(e, `border:0.3mm solid ${e.color ?? '#000000'};box-sizing:border-box;${e.bg ? 'background:' + e.bg + ';' : ''}`)}"></div>`;
    return `<div style="${box(e, `border-radius:${Math.min(e.w, e.h) / 4}mm;background:${e.bg || e.color || '#000000'}`)}"></div>`; // shape: filled rounded box
  });
  const html = `<div class="lbl tpl" style="display:block;position:relative;overflow:hidden;padding:0;width:${t.w}mm;height:${t.h}mm;border-radius:${t.radius}mm;${t.border ? 'outline:0.2mm solid #000;outline-offset:-0.3mm;' : ''}">${parts.join('')}</div>`;
  return { html, warn, dots, barW };
}

export function labelHTML(rec: LabelRec, cfg: LabelCfg, p: Preset, shopName: string, qr?: QrOpts | null, linkOrigin?: string | null): { html: string; warn: string[]; dots: number; barW: number } {
  if (p.tpl) return templateHTML(rec, p.tpl, shopName, qr?.origin ?? linkOrigin ?? '');
  if (qr && qr.origin && qr.mm > 0 && qr.mm + 20 <= p.w) {
    const gap = 1;
    const left = labelHTML(rec, { ...cfg, border: false }, { ...p, w: +(p.w - qr.mm - gap).toFixed(2) }, shopName, null, linkOrigin);
    const url = `${qr.origin.replace(/\/$/, '')}/d/${encodeURIComponent(rec.code)}`;
    let svg = ''; try { svg = qrSVG(url, qr.mm); } catch { left.warn.push('The QR link is too long to print.'); }
    const html = `<div class="lbl lblq" style="width:${p.w}mm;height:${p.h}mm;${cfg.border ? 'outline:0.2mm solid #000;outline-offset:-0.3mm;' : ''}">${left.html}<div class="qrbox" style="width:${qr.mm}mm;height:${qr.mm}mm;margin-left:${gap}mm;align-self:center;flex:none;line-height:0">${svg}</div></div>`;
    return { ...left, html };
  }
  const top: { t: string; f: number; cls: string }[] = [], bottom: { t: string; f: number; cls: string }[] = [];
  if (cfg.shop.show) top.push({ t: shopName, f: cfg.shop.font, cls: 'b' });
  if (cfg.item.show) top.push({ t: rec.itemName, f: cfg.item.font, cls: '' });
  if (cfg.code.show) bottom.push({ t: rec.code, f: cfg.code.font, cls: 'code' });
  if (cfg.mrp.show && rec.mrp !== '' && rec.mrp != null && Number(rec.mrp) > 0) bottom.push({ t: (cfg.mrp.text || '') + fmtMrp(rec.mrp), f: cfg.mrp.font, cls: 'b' });
  for (const k of ['line1', 'line2'] as const) if (cfg[k].show && cfg[k].text) bottom.push({ t: fillPlaceholders(cfg[k].text, rec, shopName), f: cfg[k].font, cls: '' });
  const lines = [...top, ...bottom];
  const textH = lines.reduce((a, l) => a + ptToMm(l.f) * 1.15, 0) + 0.4 * lines.length;
  const padMm = Math.max(0, cfg.pad);

  // Link barcode: host/d/CODE. If even 1-dot bars would not fit the label, fall back to the plain code (never print a cut-off barcode).
  let bcText = rec.code; let linkWarn = '';
  if (linkOrigin) {
    const lt = `${linkOrigin.replace(/^https?:\/\//, '').replace(/\/$/, '')}/d/${rec.code}`;
    const lm = code128Widths(lt).reduce((a, b) => a + b, 0);
    if (lm * 0.25 + 3 <= p.w) bcText = lt; else linkWarn = `The link barcode needs about ${(lm * 0.25 + 3).toFixed(0)} mm for scannable (2-dot) bars, so it does not fit this ${p.w} mm label. The plain code barcode is printed instead.`;
  }
  const modules = code128Widths(bcText).reduce((a, b) => a + b, 0);
  const fits = (d: number) => modules * d * 0.125 + 2 * Math.max(10 * d * 0.125, 1.5) <= p.w;
  let dots = int(cfg.module);
  if (!dots) { dots = 1; for (let d = 4; d >= 1; d--) if (fits(d)) { dots = d; break; } }
  const barW = modules * dots * 0.125;
  let barH = num(cfg.barH) > 0 ? num(cfg.barH) : Math.min(22, p.h - 2 * padMm - textH - 0.4);
  const warn: string[] = [];
  if (!fits(dots)) warn.push(`Barcode (${barW.toFixed(1)} mm) is too wide for a ${p.w} mm label. Choose thinner bars or a wider label.`);
  if (barH < 4) { warn.push('Too little height left for the barcode. Turn off a line or reduce font sizes.'); barH = Math.max(barH, 3); }
  if (linkWarn) warn.push(linkWarn);
  if (dots === 1 && !warn.length) warn.push('Bars are 1 dot thin on this size. Do a test scan before printing many.');
  const offX = q8(cfg.offX);
  const barLeft = Math.max(0, q8((p.w - barW) / 2 + offX) - dots * 0.125);
  const line = (l: { t: string; f: number; cls: string }) => `<div class="t ${l.cls}" style="font-size:${l.f}pt;max-width:${(p.w - 2 * padMm).toFixed(2)}mm;transform:translateX(${offX}mm)">${esc(l.t)}</div>`;
  const html = `<div class="lbl" style="width:${p.w}mm;height:${p.h}mm;padding:${padMm}mm 0;${cfg.border ? 'outline:0.2mm solid #000;outline-offset:-0.3mm;' : ''}">` +
    `<div class="lbl-in" style="transform:translateY(${num(cfg.offY)}mm)">${top.map(line).join('')}<div class="bcrow" style="padding-left:${barLeft}mm">${barcodeSVG(bcText, dots * 0.125, barH, cfg.thin && dots >= 2 ? 0.125 : 0)}</div>${bottom.map(line).join('')}</div></div>`;
  return { html, warn, dots, barW };
}

/** HTML for the print area (one .pp page per row of labels) plus the @page rule. entries: [{rec, copies}] */
export function printSheet(entries: { rec: LabelRec; copies: number }[], p: Preset, cfg: LabelCfg, shopName: string, qr?: QrOpts | null, linkOrigin?: string | null): { pageCss: string; html: string; count: number } {
  const list: LabelRec[] = [];
  entries.forEach(e => { for (let i = 0; i < Math.max(0, int(e.copies, 1)); i++) list.push(e.rec); });
  const pageW = presetPageW(p);
  const rows: LabelRec[][] = []; for (let i = 0; i < list.length; i += p.cols) rows.push(list.slice(i, i + p.cols));
  const cache = new Map<string, string>();
  const lab = (r: LabelRec) => { if (!cache.has(r.code)) cache.set(r.code, labelHTML(r, cfg, p, shopName, qr, linkOrigin).html); return cache.get(r.code) as string; };
  return {
    pageCss: `@page{size:${pageW}mm ${p.h}mm;margin:0}`, count: list.length,
    html: rows.map(r => `<div class="pp" style="width:${pageW}mm;height:${(p.h - 0.4).toFixed(2)}mm;padding-left:${p.margin}mm;gap:${p.gap}mm">${r.map(lab).join('')}</div>`).join(''),
  };
}
