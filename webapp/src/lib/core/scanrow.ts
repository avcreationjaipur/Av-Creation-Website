import { C128, code128Read } from './coding.ts';

/** Reads a Code 128 barcode from ONE row of grayscale pixels (0 = black, 255 = white). Works at any size, both directions. Returns null when there is none. */
export function scanRow(gray: ArrayLike<number>): string | null {
  const n = gray.length; if (n < 40) return null;
  const sorted = Array.from({ length: n }, (_, i) => gray[i]).sort((a, b) => a - b);
  const lo = sorted[Math.floor(n * 0.05)], hi = sorted[Math.floor(n * 0.95)];
  if (hi - lo < 40) return null; // flat row: no bars
  const thr = (lo + hi) / 2;
  const runs: number[] = []; let dark = gray[0] < thr, len = 0; const startsDark = dark;
  for (let i = 0; i < n; i++) { const d = gray[i] < thr; if (d === dark) len++; else { runs.push(len); len = 1; dark = d; } }
  runs.push(len);
  // runs[k] is a bar when (k even) === startsDark
  return tryRuns(runs, startsDark) ?? tryRuns([...runs].reverse(), ((runs.length - 1) % 2 === 0) === startsDark);
}

/** Edge-to-similar-edge sums (bar+space, space+bar …) do not change when ink spreads, so printed bars that came out
 *  fatter or thinner still read correctly. Key = those sums in modules, value = the true element widths. */
const eKey = (w: number[]) => w.slice(0, -1).map((x, k) => x + w[k + 1]).join(',');
const E6 = new Map<string, number[]>(), E7 = new Map<string, number[]>();
C128.forEach(p => { const w = p.split('').map(Number); (w.length === 7 ? E7 : E6).set(eKey(w), w); });

function symbolAt(runs: number[], i: number, count: number): number[] | null {
  if (i + count > runs.length) return null;
  const part = runs.slice(i, i + count); const sum = part.reduce((a, b) => a + b, 0); const mod = count === 7 ? 13 : 11;
  const byEdges = (count === 7 ? E7 : E6).get(part.slice(0, -1).map((r, k) => Math.round(((r + part[k + 1]) * mod) / sum)).join(','));
  if (byEdges) return byEdges;
  const w = part.map(r => Math.round((r * mod) / sum));
  if (w.some(x => x < 1 || x > 4) || w.reduce((a, b) => a + b, 0) !== mod) return null;
  return w;
}

function tryRuns(runs: number[], firstIsBar: boolean): string | null {
  for (let s = firstIsBar ? 0 : 1; s + 6 < runs.length; s += 2) { // s must be a bar run
    const first = symbolAt(runs, s, 6); if (!first) continue;
    const v = C128.indexOf(first.join('')); if (v < 103 || v > 105) continue; // start A / B / C
    const widths: number[] = [...first]; let i = s + 6, ok = false;
    for (let guard = 0; guard < 60; guard++) {
      const stop = symbolAt(runs, i, 7);
      if (stop && stop.join('') === C128[106]) { widths.push(...stop); ok = true; break; }
      const sym = symbolAt(runs, i, 6); if (!sym || C128.indexOf(sym.join('')) < 0) break;
      widths.push(...sym); i += 6;
    }
    if (!ok) continue;
    const text = code128Read(widths);
    if (text) return text;
  }
  return null;
}

/** Scans several rows of an RGBA image (like canvas getImageData) and returns the first barcode found. */
export function scanImage(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): string | null {
  const rows = 15;
  for (let k = 0; k < rows; k++) {
    const y = Math.floor(h * (0.25 + (0.5 * k) / (rows - 1)));
    const row = new Array<number>(w);
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; row[x] = (rgba[o] * 299 + rgba[o + 1] * 587 + rgba[o + 2] * 114) / 1000; }
    const r = scanRow(row); if (r) return r;
  }
  return null;
}
