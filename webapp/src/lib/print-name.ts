/**
 * Chrome / Edge name a "Save as PDF" file after the page title. Before every print we set a fresh title
 * (what + code + date-time), so each saved PDF gets its own name and never overwrites the last one.
 */
const stamp = () => { const d = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString(); return d.slice(0, 10) + '_' + d.slice(11, 19).replace(/:/g, '-'); };
const safe = (s: string) => s.replace(/[^A-Za-z0-9 _-]+/g, '-').replace(/-+/g, '-').trim().slice(0, 60);

/** e.g. AV-Label_BLS12260019HH_2026-12-13_10-56-04  ·  AV-Labels_BLS12260019HH_+4_2026-12-13_10-56-04 */
export function labelPdfName(codes: string[]): string {
  const u = [...new Set(codes)];
  return `AV-Label${codes.length > 1 ? 's' : ''}_${safe(u[0] ?? 'label')}${u.length > 1 ? `_+${u.length - 1}` : ''}${codes.length > 1 ? `_${codes.length}pcs` : ''}_${stamp()}`;
}
export const reportPdfName = (title: string) => `AV-${safe(title).replace(/ /g, '-')}_${stamp()}`;

/** Runs the print with the page title set to `name`, then puts the old title back. */
export function withTitle(name: string, run: () => void): void {
  const old = document.title; let done = false;
  const back = () => { if (done) return; done = true; document.title = old; window.removeEventListener('afterprint', back); };
  document.title = name; window.addEventListener('afterprint', back);
  try { run(); } finally { setTimeout(back, 60_000); } // safety net if the browser never sends afterprint
}
