'use client';
import { useRef, useState } from 'react';
import { resizeToJpeg } from '@/lib/resize-photo';

/** Table cell: shows the photo; when there is none and the user may edit, click it to pick / take a photo and upload at once. */
export function PhotoCell({ code, has, canEdit, onDone }: { code: string; has: boolean; canEdit: boolean; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function pick(f: File | undefined) {
    if (!f) return; setBusy(true); setErr('');
    try {
      const b = await resizeToJpeg(f);
      const r = await fetch('/api/photos?code=' + encodeURIComponent(code), { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: b });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Upload failed'); }
    setBusy(false); if (input.current) input.current.value = '';
  }
  if (has) return <img className="thumb" loading="lazy" alt="" src={'/api/photos?code=' + encodeURIComponent(code)} />;
  if (!canEdit) return <div className="nophoto">No photo</div>;
  return (
    <>
      <button type="button" className="nophoto addphoto" disabled={busy} title="Click to add photo" onClick={() => input.current?.click()}>{busy ? 'Uploading…' : err ? 'Retry' : '+ Add photo'}</button>
      <input ref={input} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
      {err && <div className="hint" style={{ color: '#b3294f', fontSize: 11 }}>{err}</div>}
    </>
  );
}
