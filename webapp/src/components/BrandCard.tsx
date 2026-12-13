'use client';
import { useEffect, useRef, useState } from 'react';
import { COLOR_PARTS, DEFAULT_BRAND, THEMES, brandCss, partDefault, themeColours, type Brand, type ColorKey } from '@/lib/theme';

/** Shrinks a banner picture in the browser (max 1600 px wide, JPG). */
async function shrinkBanner(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 1600 / bmp.width);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.7, 0.55]) { const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= 880 * 1024) return b; }
  throw new Error('This picture is too large even after shrinking.');
}

/** Settings → Company & Theme: company name, tagline, banner texts and picture, ready-made colour themes. */
export function BrandCard({ canEdit }: { canEdit: boolean }) {
  const [b, setB] = useState<Brand>(DEFAULT_BRAND); const [busy, setBusy] = useState(false); const [v, setV] = useState(0); const [hasBanner, setHasBanner] = useState(false);
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null); const file = useRef<HTMLInputElement>(null);
  useEffect(() => { fetch('/api/settings').then(r => r.json()).then(j => j.brand && setB(j.brand)).catch(() => {}); fetch('/api/logo?kind=banner', { method: 'HEAD' }).then(r => setHasBanner(r.ok)).catch(() => {}); }, []);
  const dis = !canEdit || busy; const set = (p: Partial<Brand>) => setB(x => ({ ...x, ...p }));
  const col = themeColours(b);
  // live preview on this screen: the page re-colours while you choose; leaving without saving puts the saved look back
  useEffect(() => {
    const el = document.getElementById('av-theme'); if (!el) return; // the root layout always renders it
    if (el.dataset.saved === undefined) el.dataset.saved = el.textContent ?? '';
    el.textContent = brandCss(b);
    return () => { el.textContent = el.dataset.saved ?? ''; };
  }, [b]);
  const setColor = (k: ColorKey, v: string | null) => setB(x => { const c = { ...x.colors }; if (v) c[k] = v; else delete c[k]; return { ...x, colors: c }; });
  async function save() {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brand: b }) });
    if (r.ok) { setMsg({ k: 'success', t: 'Saved. Applying the new look…' }); setTimeout(() => window.location.reload(), 700); }
    else { setMsg({ k: 'error', t: (await r.json().catch(() => ({}))).error ?? 'Could not save.' }); setBusy(false); }
  }
  async function upload(f?: File) {
    if (!f) return; setBusy(true); setMsg(null);
    try { const blob = await shrinkBanner(f); const r = await fetch('/api/logo?kind=banner', { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? 'Upload failed'); setHasBanner(true); setV(Date.now()); setMsg({ k: 'success', t: 'Banner picture saved. It shows on the dashboard.' }); }
    catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Upload failed' }); }
    setBusy(false); if (file.current) file.current.value = '';
  }
  async function removeBanner() { if (!confirm('Remove your banner picture and use the AV Creation art again?')) return; setBusy(true); const r = await fetch('/api/logo?kind=banner', { method: 'DELETE' }); setBusy(false); if (r.ok) { setHasBanner(false); setMsg({ k: 'success', t: 'Banner picture removed.' }); } }
  const T = (id: keyof Brand, label: string, max: number, hint?: string) => (
    <div className="field"><label htmlFor={'br-' + id}>{label}{hint && <small> {hint}</small>}</label>
      <input id={'br-' + id} maxLength={max} disabled={dis} autoComplete="off" value={String(b[id])} onChange={e => set({ [id]: e.target.value } as Partial<Brand>)} /></div>);
  return (<>
    <div className="card"><h2>Company</h2><p className="sub">Shown on the menu, the dashboard banner and the browser tab. The name printed on labels is set separately (Barcode &amp; Label).</p>
      <div className="fields">{T('company', 'Company name', 40)}{T('tagline', 'Tagline', 60, '(under the name on the banner)')}{T('sideNote', 'Menu line under the logo', 40)}</div></div>

    <div className="card"><h2>Ready-made themes</h2><p className="sub">One click changes the colours of every screen for everyone. You can always go back to the original.</p>
      <div className="themes">
        {THEMES.map(t => <button key={t.id} type="button" disabled={dis} className={'theme' + (b.theme === t.id ? ' on' : '')} onClick={() => set({ theme: t.id })}>
          <span className="sw" style={{ background: `linear-gradient(135deg,${t.primary} 0 62%,${t.accent} 62% 100%)` }} /><b>{t.name}</b></button>)}
        <button type="button" disabled={dis} className={'theme' + (b.theme === 'custom' ? ' on' : '')} onClick={() => set({ theme: 'custom' })}>
          <span className="sw" style={{ background: `linear-gradient(135deg,${b.primary} 0 62%,${b.accent} 62% 100%)` }} /><b>My own colours</b></button>
      </div>
      {b.theme === 'custom' && <div className="fields" style={{ marginTop: 12 }}>
        <div className="field"><label htmlFor="brP">Main colour (menu, buttons)</label><input id="brP" type="color" disabled={dis} value={b.primary} onChange={e => set({ primary: e.target.value })} /></div>
        <div className="field"><label htmlFor="brA">Accent colour (highlights)</label><input id="brA" type="color" disabled={dis} value={b.accent} onChange={e => set({ accent: e.target.value })} /></div></div>}
    </div>

    <div className="card"><h2>Pick colours one by one</h2><p className="sub">Choose a colour for any part. Each box shows the colour in use now; parts left on “Theme” follow the theme above and change with it. The page changes as you pick (saved only when you press Save).</p>
      <div className="cparts">{(Object.keys(COLOR_PARTS) as ColorKey[]).map(k => { const v = b.colors[k]; return (
        <div className={'cpart' + (v ? ' set' : '')} key={k}>
          <label htmlFor={'cp-' + k}>{COLOR_PARTS[k].label}</label>
          <input id={'cp-' + k} type="color" disabled={dis} value={v ?? partDefault(b, k)} onChange={e => setColor(k, e.target.value)} />
          {v ? <button type="button" disabled={dis} onClick={() => setColor(k, null)} title="Use the theme colour">Theme</button> : <small>Theme</small>}
        </div>); })}</div>
      {Object.keys(b.colors).length > 0 && <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} disabled={dis} onClick={() => setB(x => ({ ...x, colors: {} }))}>Clear all picked colours</button>}
    </div>

    <div className="card"><h2>Dashboard banner</h2><p className="sub">Use {'{NAME}'} in the title for the signed-in person&apos;s name.</p>
      <div className="fields">{T('bannerTitle', 'Banner title', 60)}{T('bannerSub', 'Banner line', 90)}
        <div className="field"><label htmlFor="brArt">AV Creation art (bride &amp; palace)</label><select id="brArt" disabled={dis} value={b.bannerArt ? '1' : '0'} onChange={e => set({ bannerArt: e.target.value === '1' })}><option value="1">Show</option><option value="0">Hide</option></select></div></div>
      <div className="brprev" style={{ background: hasBanner ? `linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.15)),url(/api/logo?kind=banner&v=${v}) center/cover` : `linear-gradient(110deg,${col.primary},${col.primary}cc)` }}>
        <div><b>{b.bannerTitle.replace(/\{NAME\}/g, 'Owner')}</b><span>{b.bannerSub}</span></div><div className="r"><b>{b.company}</b><span style={{ borderColor: col.accent }}>{b.tagline}</span></div></div>
      {canEdit && <div className="row" style={{ marginTop: 10, gap: 8 }}>
        <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => file.current?.click()}>{hasBanner ? 'Change banner picture' : 'Upload banner picture'}</button>
        {hasBanner && <button className="btn btn-outline btn-sm" disabled={busy} onClick={removeBanner}>Remove picture</button>}
        <input ref={file} type="file" accept="image/png,image/jpeg" hidden onChange={e => upload(e.target.files?.[0])} /></div>}
      <p className="hint">A wide picture works best (for example 1600 × 400). Text stays readable on top of it.</p>
    </div>
    {canEdit && <div className="row" style={{ gap: 8 }}>
      <button className="btn btn-rose" disabled={busy} onClick={save}>Save company &amp; theme</button>
      <button className="btn btn-soft" disabled={busy} onClick={() => { if (confirm('Go back to the original AV Creation look (texts and colours)?')) setB(DEFAULT_BRAND); }}>Back to original</button></div>}
    {msg && <div className={'msg show ' + msg.k} style={{ marginTop: 8 }}>{msg.t}</div>}
  </>);
}
