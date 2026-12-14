'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { resizeToJpeg } from '@/lib/resize-photo';

interface Img { id: string; size: number; createdAt: string }

/** Multiple images for a Category/Design code ('CAT~<code>' / 'DES~<NAME>'). The image box (or "No Image"
 *  placeholder) is itself clickable and opens the picker directly; computer and mobile (camera/gallery) both
 *  work via the browser's own file picker. Thumbnails support preview/zoom, replace and delete. */
export function GalleryBox({ code, canEdit, canDelete, onChange }: { code: string; canEdit: boolean; canDelete: boolean; onChange?: () => void }) {
  const [imgs, setImgs] = useState<Img[]>([]); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const [zoom, setZoom] = useState<string | null>(null); const [v, setV] = useState(0);
  const addInput = useRef<HTMLInputElement>(null); const replaceInput = useRef<HTMLInputElement>(null); const replaceId = useRef<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch('/api/gallery?code=' + encodeURIComponent(code));
    if (r.ok) setImgs(await r.json());
  }, [code]);
  useEffect(() => { load(); }, [load]);

  async function addFiles(files: FileList | null) {
    if (!files || !files.length) return; setBusy(true); setMsg('');
    for (const f of Array.from(files).slice(0, 12 - imgs.length)) {
      try {
        const b = await resizeToJpeg(f);
        const r = await fetch('/api/gallery?code=' + encodeURIComponent(code), { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      } catch (e) { setMsg(e instanceof Error ? e.message : 'Upload failed'); }
    }
    await load(); onChange?.(); setBusy(false); if (addInput.current) addInput.current.value = '';
  }
  async function replaceFile(f: File | undefined) {
    const id = replaceId.current; if (!f || !id) return; setBusy(true); setMsg('');
    try {
      const b = await resizeToJpeg(f);
      const r = await fetch('/api/gallery?id=' + id, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: b });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      setV(Date.now());
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Upload failed'); }
    setBusy(false); if (replaceInput.current) replaceInput.current.value = ''; replaceId.current = null;
  }
  async function remove(id: string) {
    if (!confirm('Remove this image?')) return; setBusy(true);
    const r = await fetch('/api/gallery?id=' + id, { method: 'DELETE' }); setBusy(false);
    if (r.ok) { setImgs(x => x.filter(i => i.id !== id)); if (zoom === id) setZoom(null); onChange?.(); } else setMsg('Could not remove');
  }
  const src = (id: string) => `/api/gallery?id=${id}&v=${v}`;

  return (
    <div style={{ margin: '14px 0' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {imgs.map(im => (
          <div key={im.id} style={{ position: 'relative', width: 90, height: 90 }}>
            <img src={src(im.id)} alt="" onClick={() => setZoom(im.id)} style={{ width: 90, height: 90, objectFit: 'cover', borderRadius: 10, border: '1px solid #dbe6e0', cursor: 'pointer', display: 'block' }} />
          </div>
        ))}
        {canEdit && imgs.length < 12 && (
          <button type="button" disabled={busy} onClick={() => addInput.current?.click()}
            style={{ width: 90, height: 90, borderRadius: 10, border: '1px dashed #c7d6ce', background: '#f7faf8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', cursor: busy ? 'default' : 'pointer', color: '#5b7265', fontSize: 12, gap: 4 }}
            aria-label="Add image">
            <span style={{ fontSize: 22, lineHeight: 1 }}>＋</span>{busy ? 'Please wait…' : (imgs.length ? 'Add more' : 'No Image — tap to add')}
          </button>
        )}
      </div>
      <input ref={addInput} type="file" accept="image/*" multiple hidden onChange={e => addFiles(e.target.files)} />
      <input ref={replaceInput} type="file" accept="image/*" hidden onChange={e => replaceFile(e.target.files?.[0])} />
      {msg && <div className="msg error show" style={{ marginTop: 8 }}>{msg}</div>}
      {!canEdit && !imgs.length && <p className="sub" style={{ margin: '0' }}>No images yet.</p>}

      {zoom && (() => { const im = imgs.find(x => x.id === zoom); if (!im) return null; return (
        <div role="dialog" aria-modal="true" onClick={() => setZoom(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.72)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={e => e.stopPropagation()} style={{ maxWidth: '92vw', maxHeight: '92vh', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <img src={src(im.id)} alt="" style={{ maxWidth: '92vw', maxHeight: '78vh', borderRadius: 10, objectFit: 'contain', background: '#fff' }} />
            <div className="row" style={{ gap: 8 }}>
              {canEdit && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => { replaceId.current = im.id; replaceInput.current?.click(); }}>Replace</button>}
              {canDelete && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => remove(im.id)}>Delete</button>}
              <button className="btn btn-soft btn-sm" onClick={() => setZoom(null)}>Close</button>
            </div>
          </div>
        </div>
      ); })()}
    </div>
  );
}
