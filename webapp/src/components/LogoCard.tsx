'use client';
import { useRef, useState } from 'react';

/** Shrinks a logo in the browser (max 600 px wide) and keeps transparency (PNG); falls back to JPG if still too big. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d'); if (!g) throw new Error('Canvas not available');
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const png = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'));
  if (png && png.size <= 380 * 1024) return png;
  const g2 = document.createElement('canvas'); g2.width = c.width; g2.height = c.height; const x = g2.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, g2.width, g2.height); x.drawImage(c, 0, 0);
  for (const q of [0.85, 0.7, 0.5]) { const j = await new Promise<Blob | null>(r => g2.toBlob(r, 'image/jpeg', q)); if (j && j.size <= 380 * 1024) return j; }
  throw new Error('This logo is too large even after shrinking.');
}

/** Shop logo: shown on the screens and printed on labels (Logo element of the Label Designer). */
export function LogoCard({ canEdit }: { canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null); const [v, setV] = useState(0); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  async function pick(f: File | undefined) {
    if (!f) return; setBusy(true); setMsg(null);
    try {
      const b = await shrink(f);
      const r = await fetch('/api/logo', { method: 'PUT', headers: { 'content-type': b.type }, body: b });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? 'Upload failed');
      setV(Date.now()); setMsg({ k: 'success', t: 'Logo saved. Press Ctrl+F5 to see it everywhere.' });
    } catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Upload failed' }); }
    setBusy(false); if (input.current) input.current.value = '';
  }
  async function reset() {
    if (!confirm('Go back to the AV Creation logo?')) return;
    setBusy(true); const r = await fetch('/api/logo', { method: 'DELETE' }); setBusy(false);
    if (r.ok) { setV(Date.now()); setMsg({ k: 'success', t: 'Back to the AV Creation logo.' }); } else setMsg({ k: 'error', t: 'Could not reset.' });
  }
  return (
    <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px dashed var(--line)' }}>
      <b>Logo</b>
      <p className="hint" style={{ margin: '4px 0 8px' }}>Shown on the menu and login screen, and printed on labels that have the Logo element. Use a simple PNG or JPG (a transparent PNG is best for labels).</p>
      <div style={{ background: 'repeating-conic-gradient(#eef3f0 0% 25%,#fff 0% 50%) 0 0/16px 16px', border: '1px solid var(--line)', borderRadius: 12, padding: 12, textAlign: 'center' }}>
        <img src={'/api/logo?v=' + v} alt="Current logo" style={{ maxWidth: '100%', maxHeight: 110, objectFit: 'contain' }} />
      </div>
      {canEdit && <div className="row" style={{ marginTop: 10, gap: 8 }}>
        <button className="btn btn-rose btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Please wait…' : 'Upload logo'}</button>
        <button className="btn btn-soft btn-sm" disabled={busy} onClick={reset}>Use AV Creation logo</button>
        <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={e => pick(e.target.files?.[0])} /></div>}
      {msg && <div className={'msg show ' + msg.k} style={{ marginTop: 8 }}>{msg.t}</div>}
    </div>
  );
}
