/**
 * Small QR Code generator (byte mode, error correction M, versions 1-10 = up to 213 bytes).
 * Used for the optional QR on labels: scanning it with a phone camera opens the item in the app.
 */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenerator(deg: number): number[] {
  let g = [1];
  for (let i = 0; i < deg; i++) { const n = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { n[j] ^= g[j]; n[j + 1] ^= mul(g[j], EXP[i]); } g = n; }
  return g;
}
function rsRemainder(data: number[], deg: number): number[] {
  const g = rsGenerator(deg); const r = new Array(deg).fill(0);
  for (const b of data) { const f = b ^ r.shift()!; r.push(0); if (f) for (let i = 0; i < deg; i++) r[i] ^= mul(g[i + 1], f); }
  return r;
}

// version -> [ecc per block, [blocks, dataCw] group1, [blocks, dataCw] group2]
const M_TABLE: Record<number, [number, [number, number], [number, number]]> = {
  1: [10, [1, 16], [0, 0]], 2: [16, [1, 28], [0, 0]], 3: [26, [1, 44], [0, 0]], 4: [18, [2, 32], [0, 0]], 5: [24, [2, 43], [0, 0]],
  6: [16, [4, 27], [0, 0]], 7: [18, [4, 31], [0, 0]], 8: [22, [2, 38], [2, 39]], 9: [22, [3, 36], [2, 37]], 10: [26, [4, 43], [1, 44]],
};
const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const dataCapacity = (v: number) => { const t = M_TABLE[v]; return t[1][0] * t[1][1] + t[2][0] * t[2][1]; };

function bch(value: number, poly: number, bits: number): number {
  let r = value << bits; const top = poly.toString(2).length;
  while (r.toString(2).length >= top) r ^= poly << (r.toString(2).length - top);
  return (value << bits) | r;
}

/** Returns the QR matrix (true = dark). Throws if the text is longer than 213 bytes. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 0; for (let v = 1; v <= 10; v++) { const cc = v < 10 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCapacity(v) * 8) { ver = v; break; } }
  if (!ver) throw new Error('QR text too long');
  const [eccLen, g1, g2] = M_TABLE[ver]; const cap = dataCapacity(ver);

  // bit stream
  const bits: number[] = []; const push = (val: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(0b0100, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
  push(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw: number[] = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; cw.length < cap; pad ^= 0xec ^ 0x11) cw.push(pad);

  // blocks + ECC, interleave
  const blocks: { d: number[]; e: number[] }[] = []; let pos = 0;
  for (const [n, len] of [g1, g2]) for (let i = 0; i < n; i++) { const d = cw.slice(pos, pos + len); pos += len; blocks.push({ d, e: rsRemainder(d, eccLen) }); }
  const out: number[] = []; const maxD = Math.max(...blocks.map(b => b.d.length));
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < eccLen; i++) for (const b of blocks) out.push(b.e[i]);

  const size = ver * 4 + 17;
  const mod: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x: number, y: number, v: boolean) => { mod[y][x] = v; fn[y][x] = true; };
  const finder = (cx: number, cy: number) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= size || y >= size) continue; const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const ap = ALIGN[ver];
  for (const cy of ap) for (const cx of ap) { if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  const drawFormat = (mask: number) => {
    const f = bch((0b00 << 3) | mask, 0x537, 10) ^ 0x5412; const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) { const v = bch(ver, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = ((v >>> i) & 1) === 1; const a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, b); set(c, a, b); } }

  // data placement
  const dbits: number[] = []; out.forEach(b => push2(b)); function push2(b: number) { for (let i = 7; i >= 0; i--) dbits.push((b >>> i) & 1); }
  const place = (mask: number): boolean[][] => {
    const m = mod.map(r => r.slice()); let k = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
        if (fn[y][x]) continue;
        let bit = k < dbits.length ? dbits[k] === 1 : false; k++;
        const inv = [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][mask];
        if (inv) bit = !bit; m[y][x] = bit;
      }
    }
    return m;
  };
  const penalty = (m: boolean[][]): number => {
    let p = 0;
    for (let pass = 0; pass < 2; pass++) for (let a = 0; a < size; a++) {
      let run = 1;
      for (let b = 1; b < size; b++) { const cur = pass ? m[b][a] : m[a][b], prev = pass ? m[b - 1][a] : m[a][b - 1]; if (cur === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
    }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    const pat = [true, false, true, true, true, false, true, false, false, false, false];
    for (let pass = 0; pass < 2; pass++) for (let a = 0; a < size; a++) for (let b = 0; b + 11 <= size; b++) {
      let f1 = true, f2 = true;
      for (let i = 0; i < 11; i++) { const c = pass ? m[b + i][a] : m[a][b + i]; if (c !== pat[i]) f1 = false; if (c !== pat[10 - i]) f2 = false; }
      if (f1) p += 40; if (f2) p += 40;
    }
    let dark = 0; for (const r of m) for (const c of r) if (c) dark++;
    p += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    return p;
  };
  let best = -1, bestP = Infinity, bestM: boolean[][] = mod;
  for (let mask = 0; mask < 8; mask++) {
    drawFormat(mask); const m = place(mask);
    // copy the format bits (function modules) into the placed matrix
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (fn[y][x]) m[y][x] = mod[y][x];
    const pe = penalty(m); if (pe < bestP) { bestP = pe; best = mask; bestM = m; }
  }
  void best; return bestM;
}

/** SVG string, `mm` wide and high, with a 2-module quiet zone. */
export function qrSVG(text: string, mm: number): string {
  const m = qrMatrix(text), n = m.length, q = 2, total = n + 2 * q; let d = '';
  for (let y = 0; y < n; y++) { let x = 0; while (x < n) { if (m[y][x]) { let e = x; while (e < n && m[y][e]) e++; d += `M${x + q},${y + q}h${e - x}v1h-${e - x}z`; x = e; } else x++; } }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${mm}mm" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
