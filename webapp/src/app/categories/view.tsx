'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { GalleryBox } from '@/components/GalleryBox';

interface Cat { code: string; name: string; active: boolean; description: string; hasPhoto: boolean; saved: number }
interface Des { name: string; code: string; itemCode: string; active: boolean; hasPhoto: boolean; coverId: string | null; codes: number }
type Msg = { k: 'success' | 'error'; t: string } | null;
const J = { 'content-type': 'application/json' };

export function CategoriesView({ canManage, canAdd }: { canManage: boolean; canAdd: boolean }) {
  const [cats, setCats] = useState<Cat[]>([]); const [des, setDes] = useState<Des[]>([]);
  const [msg, setMsg] = useState<Msg>(null); const [tab, setTab] = useState<'cat' | 'des'>('cat');
  const [cSel, setCSel] = useState<Cat | null>(null); const [cf, setCf] = useState({ name: '', code: '', description: '' });
  const [dSel, setDSel] = useState<Des | null>(null); const [df, setDf] = useState({ name: '', code: '', itemCode: '' });
  const [dq, setDq] = useState(''); const [dCat, setDCat] = useState('');
  const catRef = useRef<HTMLDivElement>(null); const desRef = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch('/api/items'), fetch('/api/designs?detail=1')]);
    if (a.ok) setCats(await a.json()); if (b.ok) setDes(await b.json());
  }, []);
  useEffect(() => { load(); }, [load]);
  const nameOf = useMemo(() => new Map(cats.map(c => [c.code, c.name])), [cats]);
  async function call(url: string, method: string, body: unknown, ok: string): Promise<{ ok: boolean; j: Record<string, unknown> }> {
    const r = await fetch(url, { method, headers: J, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? { k: 'success', t: ok } : { k: 'error', t: String(j.error ?? (j.errors ?? ['Could not save.'])[0]) });
    if (r.ok) await load(); return { ok: r.ok, j };
  }
  const pickCat = (c: Cat | null) => { setCSel(c); setCf(c ? { name: c.name, code: c.code, description: c.description } : { name: '', code: '', description: '' }); };
  const pickDes = (d: Des | null) => { setDSel(d); setDf(d ? { name: d.name, code: d.code, itemCode: d.itemCode } : { name: '', code: '', itemCode: '' }); };
  async function saveCat() {
    const code = cf.code.trim().toUpperCase();
    const r = await call('/api/items', 'POST', { name: cf.name, code }, 'Category saved.');
    if (r.ok && cf.description.trim()) await call('/api/items', 'PATCH', { code, description: cf.description.trim() }, 'Category saved.');
    if (r.ok) { const res = await fetch('/api/items'); if (res.ok) { const l: Cat[] = await res.json(); pickCat(l.find(x => x.code === code) ?? null); } }
  }
  async function updCat() { if (cSel) { const r = await call('/api/items', 'PATCH', { code: cSel.code, name: cf.name, description: cf.description }, 'Category updated.'); if (r.ok) setCSel({ ...cSel, name: cf.name.trim(), description: cf.description.trim() }); } }
  async function delCat(c: Cat) {
    if (c.saved) { setMsg({ k: 'error', t: `${c.name} has ${c.saved} saved codes, so it cannot be deleted. Switch it to Inactive instead.` }); return; }
    if (!confirm(`Delete category ${c.name}?`)) return;
    const r = await call('/api/items?code=' + c.code, 'DELETE', undefined, 'Category deleted.'); if (r.ok && cSel?.code === c.code) pickCat(null);
  }
  async function saveDes() {
    const r = await call('/api/designs', 'POST', { name: df.name, code: df.code, itemCode: df.itemCode }, 'Design saved.');
    if (r.ok) { const res = await fetch('/api/designs?detail=1'); if (res.ok) { const l: Des[] = await res.json(); pickDes(l.find(x => x.name.toLowerCase() === df.name.trim().replace(/\s+/g, ' ').toLowerCase()) ?? null); } }
  }
  async function updDes() { if (dSel) { const r = await call('/api/designs', 'PATCH', { name: dSel.name, newName: df.name, code: df.code, itemCode: df.itemCode }, 'Design updated.'); if (r.ok) pickDes(null); } }
  async function delDes(d: Des) {
    if (d.codes) { setMsg({ k: 'error', t: `${d.name} is used by ${d.codes} saved codes, so it cannot be deleted. Switch it to Inactive instead.` }); return; }
    if (!confirm(`Delete design ${d.name}?`)) return;
    const r = await call('/api/designs?name=' + encodeURIComponent(d.name), 'DELETE', undefined, 'Design deleted.'); if (r.ok && dSel?.name === d.name) pickDes(null);
  }
  const shownDes = des.filter(d => (!dCat || d.itemCode === dCat) && (!dq || (d.name + ' ' + d.code).toLowerCase().includes(dq.toLowerCase())));
  const go = (t: 'cat' | 'des') => { setTab(t); (t === 'cat' ? catRef : desRef).current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const status = (a: boolean) => <span className={'pill ' + (a ? 'green' : 'rose')}>{a ? 'Active' : 'Inactive'}</span>;
  const thumb = (d: Des) => d.coverId ? <img className="thumb" loading="lazy" alt="" src={'/api/gallery?id=' + d.coverId} /> : d.hasPhoto ? <img className="thumb" loading="lazy" alt="" src={'/api/photos?code=' + encodeURIComponent('DES~' + d.name.toUpperCase())} /> : <div className="nophoto">No Image</div>;
  return (
    <>
      <div className="tabs wide" role="tablist">
        <button role="tab" aria-selected={tab === 'cat'} className={tab === 'cat' ? 'on' : ''} onClick={() => go('cat')}><Icon name="items" size={18} /> Categories</button>
        <button role="tab" aria-selected={tab === 'des'} className={tab === 'des' ? 'on' : ''} onClick={() => go('des')}><Icon name="labels" size={18} /> Designs</button>
      </div>
      {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
      <div className="two cd" ref={catRef}>
        <div className="card">
          <div className="card-head"><h2>Category List ({cats.length})</h2>{canManage && <button className="btn btn-rose btn-sm" style={{ marginLeft: 'auto' }} onClick={() => pickCat(null)}><Icon name="plus" size={15} /> Add Category</button>}</div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Category Name</th><th>Code</th><th className="num">Items</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{cats.map((c, i) => <tr key={c.code} className={cSel?.code === c.code ? 'sel' : ''}><td data-l="#">{i + 1}</td><td data-l="Name">{c.name}</td><td data-l="Code"><span className="chip-code">{c.code}</span></td><td className="num" data-l="Items">{c.saved}</td><td data-l="Status">{status(c.active)}</td>
              <td data-l="Action"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><button className="iconbtn" title="Edit" onClick={() => pickCat(c)}><Icon name="edit" size={16} /></button>{canManage && <button className="iconbtn danger" title="Delete" onClick={() => delCat(c)}><Icon name="trash" size={16} /></button>}</div></td></tr>)}
              {!cats.length && <tr className="empty-row"><td colSpan={6}>No categories yet.</td></tr>}</tbody></table></div>
        </div>
        <div className="card">
          <h2>{cSel ? 'Edit Category' : 'Add Category'}</h2>
          <div className="fields">
            <div className="field"><label htmlFor="cName">Category Name *</label><input id="cName" maxLength={30} disabled={!canManage} value={cf.name} onChange={e => setCf({ ...cf, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="cCode">Category Code * <small>(3 letters, used in the barcode)</small></label><input id="cCode" maxLength={3} disabled={!canManage || !!cSel} value={cf.code} onChange={e => setCf({ ...cf, code: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} title={cSel ? 'The code cannot change after codes are made, so barcodes stay valid' : ''} /></div>
          </div>
          <div className="field" style={{ marginTop: 10 }}><label htmlFor="cDesc">Description <small>(optional)</small></label><textarea id="cDesc" rows={3} maxLength={190} disabled={!canManage} value={cf.description} onChange={e => setCf({ ...cf, description: e.target.value })} /></div>
          {cSel ? <div style={{ marginTop: 8 }}><label>Category Images</label><GalleryBox key={cSel.code} code={'CAT~' + cSel.code} canEdit={canManage} canDelete={canManage} onChange={load} /></div> : <p className="hint">Save the category first, then you can add its images.</p>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn btn-rose btn-big" style={{ flex: 1, marginTop: 0 }} disabled={!canManage || !!cSel} onClick={saveCat}><Icon name="records" size={16} /> Save Category</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={!canManage || !cSel} onClick={updCat}><Icon name="edit" size={16} /> Update</button>
            {cSel && canManage && <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={async () => { await call('/api/items', 'PATCH', { code: cSel.code, active: !cSel.active }, cSel.active ? 'Category set to Inactive (hidden from Generate).' : 'Category set to Active.'); setCSel({ ...cSel, active: !cSel.active }); }}>{cSel.active ? 'Set Inactive' : 'Set Active'}</button>}
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={() => pickCat(null)}><Icon name="refresh" size={16} /> Clear</button>
          </div>
        </div>
      </div>
      <div className="two cd" ref={desRef} style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head"><h2>Design List ({des.length})</h2>{canAdd && <button className="btn btn-rose btn-sm" style={{ marginLeft: 'auto' }} onClick={() => pickDes(null)}><Icon name="plus" size={15} /> Add Design</button>}</div>
          <div className="toolbar" style={{ marginTop: 0 }}>
            <div className="field" style={{ flex: 1, minWidth: 160 }}><input aria-label="Search design" placeholder="Search design name or code…" value={dq} onChange={e => setDq(e.target.value)} /></div>
            <div className="field"><select aria-label="Category" value={dCat} onChange={e => setDCat(e.target.value)}><option value="">All Category</option>{cats.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
          </div>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Design Image</th><th>Design Name</th><th>Design Code</th><th>Category</th><th className="num">Items</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{shownDes.map((d, i) => <tr key={d.name} className={dSel?.name === d.name ? 'sel' : ''}><td data-l="#">{i + 1}</td><td data-l="Image"><button type="button" className="imgbtn" title="Click to add/manage images" onClick={() => { pickDes(d); go('des'); }} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }}>{thumb(d)}</button></td><td data-l="Name">{d.name}</td><td data-l="Code">{d.code ? <span className="chip-code">{d.code}</span> : '—'}</td>
              <td data-l="Category">{d.itemCode ? <span className="pill rose">{nameOf.get(d.itemCode) ?? d.itemCode}</span> : '—'}</td><td className="num" data-l="Items">{d.codes}</td><td data-l="Status">{status(d.active)}</td>
              <td data-l="Action"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><button className="iconbtn" title="Edit" onClick={() => pickDes(d)}><Icon name="edit" size={16} /></button>{canManage && <button className="iconbtn danger" title="Delete" onClick={() => delDes(d)}><Icon name="trash" size={16} /></button>}</div></td></tr>)}
              {!shownDes.length && <tr className="empty-row"><td colSpan={8}>No designs found.</td></tr>}</tbody></table></div>
        </div>
        <div className="card">
          <h2>{dSel ? 'Edit Design' : 'Add Design'}</h2>
          <div className="fields">
            <div className="field"><label htmlFor="dName">Design Name *</label><input id="dName" maxLength={40} disabled={!canAdd} value={df.name} onChange={e => setDf({ ...df, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="dCode">Design Code *</label><input id="dCode" maxLength={6} disabled={!canAdd} value={df.code} onChange={e => setDf({ ...df, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></div>
            <div className="field"><label htmlFor="dItem">Category *</label><select id="dItem" disabled={!canAdd} value={df.itemCode} onChange={e => setDf({ ...df, itemCode: e.target.value })}><option value="">Select category</option>{cats.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
          </div>
          {dSel ? <div style={{ marginTop: 8 }}><label>Design Images <small>(tap the box to add, tap a photo to zoom/replace/delete)</small></label><GalleryBox key={dSel.name} code={'DES~' + dSel.name.toUpperCase()} canEdit={canManage} canDelete={canManage} onChange={load} /></div> : <p className="hint">Save the design first, then you can add its images.</p>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn btn-rose btn-big" style={{ flex: 1, marginTop: 0 }} disabled={!canAdd || !!dSel || !df.itemCode || !df.code} onClick={saveDes}><Icon name="records" size={16} /> Save Design</button>
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={!canManage || !dSel} onClick={updDes}><Icon name="edit" size={16} /> Update</button>
            {dSel && canManage && <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={async () => { await call('/api/designs', 'PATCH', { name: dSel.name, active: !dSel.active }, dSel.active ? 'Design set to Inactive (hidden from pickers).' : 'Design set to Active.'); setDSel({ ...dSel, active: !dSel.active }); }}>{dSel.active ? 'Set Inactive' : 'Set Active'}</button>}
            <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} onClick={() => pickDes(null)}><Icon name="refresh" size={16} /> Clear</button>
          </div>
        </div>
      </div>
    </>
  );
}
