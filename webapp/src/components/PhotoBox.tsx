'use client';
import { useRef, useState } from 'react';
import { resizeToJpeg } from '@/lib/resize-photo';

/** Photo of one saved code: shows it, and lets allowed users add / change / remove it (camera or gallery). */
export function PhotoBox({ code, has, canEdit, canDelete, onChange }: { code: string; has: boolean; canEdit: boolean; canDelete: boolean; onChange?: () => void }) {
  const input = useRef<HTMLInputElement>(null); const [v, setV] = useState(0); const [hasNow, setHas] = useState(has); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function pick(f: File | undefined) {
    if (!f) return; setBusy(true); setMsg('');
    try {
      const b = await resizeToJpeg(f);
      const r = await fetch('/api/photos?code=' + encodeURIComponent(code), { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: b });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      setHas(true); setV(Date.now()); onChange?.();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Upload failed'); }
    setBusy(false); if (input.current) input.current.value = '';
  }
  async function remove() { setBusy(true); const r = await fetch('/api/photos?code=' + encodeURIComponent(code), { method: 'DELETE' }); setBusy(false); if (r.ok) { setHas(false); onChange?.(); } else setMsg('Could not remove'); }
  return (
    <div style={{ margin: '14px 0' }}>
      {hasNow
        ? <img src={`/api/photos?code=${encodeURIComponent(code)}&v=${v}`} alt={'Photo of ' + code} style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 12, border: '1px solid #dbe6e0', display: 'block', marginBottom: 8 }} />
        : <p className="sub" style={{ margin: '0 0 8px' }}>No photo yet.</p>}
      <div className="row">
        {canEdit && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Please wait…' : hasNow ? 'Change photo' : '📷 Add photo'}</button>}
        {hasNow && canDelete && <button className="btn btn-outline btn-sm" disabled={busy} onClick={remove}>Remove photo</button>}
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={e => pick(e.target.files?.[0])} />
      {msg && <div className="msg error show" style={{ marginTop: 8 }}>{msg}</div>}
    </div>
  );
}
