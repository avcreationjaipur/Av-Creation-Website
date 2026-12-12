'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';

interface Cat { code: string; name: string; saved: number; pieces: number }
interface Des { name: string; codes: number }

export function CategoriesView({ canManage, canAdd }: { canManage: boolean; canAdd: boolean }) {
  const [tab, setTab] = useState<'cat' | 'des'>('des');
  const [cats, setCats] = useState<Cat[]>([]); const [des, setDes] = useState<Des[]>([]);
  const [nv, setNv] = useState(''); const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [ren, setRen] = useState<Des | null>(null); const [renName, setRenName] = useState(''); const [del, setDel] = useState<Des | null>(null);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch('/api/items'), fetch('/api/designs?detail=1')]);
    if (a.ok) setCats(await a.json()); if (b.ok) setDes(await b.json());
  }, []);
  useEffect(() => { load(); }, [load]);
  async function add() {
    const r = await fetch('/api/designs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: nv }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: j.existed ? `"${j.name}" already exists.` : `Added design "${j.name}".` } : { k: 'error', t: j.error ?? 'Could not add.' });
    if (r.ok) { setNv(''); load(); }
  }
  async function rename() {
    if (!ren) return;
    const r = await fetch('/api/designs', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: ren.name, newName: renName }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: `Renamed to "${renName}".` } : { k: 'error', t: j.error ?? 'Could not rename.' }); if (r.ok) { setRen(null); load(); }
  }
  async function remove() {
    if (!del) return;
    const r = await fetch('/api/designs?name=' + encodeURIComponent(del.name), { method: 'DELETE' });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: `Deleted "${del.name}".` } : { k: 'error', t: j.error ?? 'Could not delete.' }); setDel(null); if (r.ok) load();
  }
  return (
    <>
      <div className="tabs">
        <button className={tab === 'cat' ? 'on' : ''} onClick={() => setTab('cat')}><Icon name="stock" size={16} /> Categories</button>
        <button className={tab === 'des' ? 'on' : ''} onClick={() => setTab('des')}><Icon name="labels" size={16} /> Designs</button>
      </div>
      {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
      {tab === 'cat' ? (
        <div className="card"><div className="card-head"><h2>Category List ({cats.length})</h2><Link className="btn btn-rose" style={{ marginLeft: 'auto' }} href="/items">Manage in Item Master</Link></div>
          <p className="sub">In this system the <b>Category is the Item Name</b> (its 3-letter code is the first part of every barcode). Add, rename or remove them in Item Master.</p>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Category (Item Name)</th><th>Code</th><th className="num">Saved codes</th><th className="num">Stock (Pcs)</th></tr></thead>
            <tbody>{cats.map((c, i) => <tr key={c.code}><td data-l="#">{i + 1}</td><td data-l="Category"><b>{c.name}</b></td><td data-l="Code"><span className="chip-code">{c.code}</span></td><td className="num" data-l="Codes">{c.saved}</td><td className="num" data-l="Stock">{c.pieces}</td></tr>)}
              {!cats.length && <tr className="empty-row"><td colSpan={5}>No categories.</td></tr>}</tbody></table></div></div>
      ) : (
        <div className="card"><h2>Design / Type List ({des.length})</h2>
          <p className="sub">Designs are extra information on a code (for filters and reports). They are not part of the barcode.</p>
          {canAdd && <div className="row" style={{ margin: '10px 0' }}><input placeholder="New design name (e.g. Hand Work)" maxLength={40} style={{ maxWidth: 300 }} value={nv} onChange={e => setNv(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} /><button className="btn btn-rose" onClick={add}>+ Add Design</button></div>}
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Design Name</th><th className="num">Saved codes</th><th>Actions</th></tr></thead>
            <tbody>{des.map((d, i) => <tr key={d.name}><td data-l="#">{i + 1}</td><td data-l="Design"><b>{d.name}</b></td><td className="num" data-l="Codes">{d.codes}</td>
              <td data-l="Actions">{canManage && <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="iconbtn" title="Rename" onClick={() => { setRen(d); setRenName(d.name); }}><Icon name="items" size={16} /></button>
                <button className="iconbtn danger" title={d.codes ? 'In use – cannot delete' : 'Delete'} disabled={d.codes > 0} onClick={() => setDel(d)}><Icon name="alert" size={16} /></button></div>}</td></tr>)}
              {!des.length && <tr className="empty-row"><td colSpan={4}>No designs yet. Add one above, or from the Generate screen.</td></tr>}</tbody></table></div></div>
      )}
      {ren && <Modal title={'Rename ' + ren.name} buttons={[{ text: 'Cancel', onClick: () => setRen(null) }, { text: 'Save', cls: 'btn-primary', onClick: rename }]}><input autoFocus maxLength={40} value={renName} onChange={e => setRenName(e.target.value)} /><p className="hint">{ren.codes} saved codes using it will show the new name.</p></Modal>}
      {del && <Modal title="Delete design?" buttons={[{ text: 'Cancel', onClick: () => setDel(null) }, { text: 'Delete', cls: 'btn-danger', onClick: remove }]}>Delete “{del.name}”? No saved code uses it.</Modal>}
    </>
  );
}
