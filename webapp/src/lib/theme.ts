/** Company look: name, tagline, banner texts and colour theme. Stored in the "brand" setting. */
export interface Brand {
  company: string; tagline: string; sideNote: string;      // sidebar under the logo
  bannerTitle: string; bannerSub: string; bannerArt: boolean; // dashboard banner ("Welcome Back, {NAME}!")
  theme: string; primary: string; accent: string;          // theme id or 'custom' with two colours
}
export const DEFAULT_BRAND: Brand = {
  company: 'AV Creation', tagline: 'Tradition Meets Technology', sideNote: 'Create • Print • Manage',
  bannerTitle: 'Welcome Back, {NAME}!', bannerSub: 'Smart Barcode • Smart Inventory • Smart Business', bannerArt: true,
  theme: 'av', primary: '#0f3d2e', accent: '#d9738f',
};
export const THEMES: { id: string; name: string; primary: string; accent: string }[] = [
  { id: 'av', name: 'AV Green & Rose (original)', primary: '#0f3d2e', accent: '#d9738f' },
  { id: 'royal', name: 'Royal Blue & Gold', primary: '#13294b', accent: '#c9a227' },
  { id: 'maroon', name: 'Bridal Maroon & Gold', primary: '#5a1020', accent: '#d4a017' },
  { id: 'purple', name: 'Purple & Pink', primary: '#3b1f5c', accent: '#e05297' },
  { id: 'teal', name: 'Teal & Coral', primary: '#0b4f5c', accent: '#f07c5a' },
  { id: 'black', name: 'Black & Gold', primary: '#1d1d1f', accent: '#c6a36a' },
];
const HEX = /^#[0-9a-fA-F]{6}$/;
const s = (v: unknown, n: number, d: string) => (typeof v === 'string' ? v.trim().slice(0, n) : d);

export function cleanBrand(x: unknown): Brand {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>; const d = DEFAULT_BRAND;
  const theme = typeof o.theme === 'string' && (o.theme === 'custom' || THEMES.some(t => t.id === o.theme)) ? o.theme : d.theme;
  return {
    company: s(o.company, 40, d.company) || d.company, tagline: s(o.tagline, 60, d.tagline), sideNote: s(o.sideNote, 40, d.sideNote),
    bannerTitle: s(o.bannerTitle, 60, d.bannerTitle), bannerSub: s(o.bannerSub, 90, d.bannerSub), bannerArt: o.bannerArt === undefined ? d.bannerArt : !!o.bannerArt,
    theme, primary: typeof o.primary === 'string' && HEX.test(o.primary) ? o.primary : d.primary, accent: typeof o.accent === 'string' && HEX.test(o.accent) ? o.accent : d.accent,
  };
}
/** The two colours of the chosen theme. */
export function themeColours(b: Brand): { primary: string; accent: string } {
  if (b.theme === 'custom') return { primary: b.primary, accent: b.accent };
  const t = THEMES.find(x => x.id === b.theme) ?? THEMES[0]; return { primary: t.primary, accent: t.accent };
}
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** mix colour h with white (t > 0) or black (t < 0) */
const mix = (h: string, t: number) => { const c = rgb(h); return hex(c.map(v => (t > 0 ? v + (255 - v) * t : v * (1 + t)))); };

/** CSS custom properties for the whole app (same names the stylesheet uses). The original theme returns '' (stylesheet defaults). */
export function themeCss(b: Brand): string {
  const { primary: p, accent: a } = themeColours(b);
  if (p.toLowerCase() === '#0f3d2e' && a.toLowerCase() === '#d9738f') return '';
  const v: Record<string, string> = {
    g9: mix(p, -0.25), g8: p, g7: mix(p, 0.1), g6: mix(p, 0.22), g1: mix(p, 0.9),
    r8: mix(a, -0.28), r7: mix(a, -0.08), r6: mix(a, -0.04), r5: a, r4: mix(a, 0.35), r1: mix(a, 0.88),
  };
  return ':root{' + Object.entries(v).map(([k, c]) => `--${k}:${c}`).join(';') + '}';
}
