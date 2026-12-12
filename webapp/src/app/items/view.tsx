'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';

interface It { code: string; name: string; saved: number; pieces: number; minStock: number }

export function ItemsView({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<It[]>([]); const [q, setQ] = useState('');
  const [name, setName] = useState(''); const [code, setCode] = useState('');
  const [errs, setErrs] = useState<string[]>([]); const [toast, setToast] = useState('');
  const [del, setDel] = useState<It | null>(null); const [edit, setEdit] = useState<It | null>(null); const [editName, setEditName] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => { const r = await fetch('/api/items'); if (r.ok) setItems(await r.json()); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3000); };
  const shown = useMemo(() => items.filter(i => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.code.includes(q.toUpperCase())), [items, q]);

  async function add() {
    const r = await fetch('/api/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, code }) });
    const j = await r.json();
    if (!r.ok) { setErrs(j.errors ?? [j.error]); return; }
    setErrs([]); say(`Added ${name} (${code})`); setName(''); setCode(''); load();
  }
  async function restore() { const r = await fetch('/api/items?restore=1', { method: 'POST' }); const j = await r.json(); say(j.added ? `Added ${j.added} default items` : 'All default items are already there'); load(); }
  async function remove() {
    if (!del) return;
    const r = await fetch('/api/items?code=' + del.code, { method: 'DELETE' });
    if (!r.ok) setErrs([(await r.json()).error]); else setErrs([]);
    setDel(null); load();
  }
  async function patch(body: Record<string, unknown>, ok: string) {
    const r = await fetch('/api/items', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { setErrs([j.error ?? 'Could not save.']); return false; }
    setErrs([]); say(ok); load(); return true;
  }
  async function importCsv(f: File | undefined) {
    if (!f) return; const lines = (await f.text()).replace(/^﻿/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let ok = 0; const bad: string[] = [];
    for (const l of lines) {
      const cells = l.split(',').map(c => c.replace(/^"|"$/g, '').trim()); const [n, c] = cells;
      if (!n || !c || /^item\s*name$/i.test(n)) continue;
      const r = await fetch('/api/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n, code: c }) });
      if (r.ok) ok++; else bad.push(`${n} (${c}): ${((await r.json().catch(() => ({}))).errors ?? ['failed'])[0]}`);
    }
    if (file.current) file.current.value = '';
    setErrs(bad.slice(0, 5)); say(`Imported ${ok} items.` + (bad.length ? ` ${bad.length} skipped.` : '')); load();
  }
  return (
    <>
      <div className="card">
        <div className="toolbar" style={{ marginTop: 0 }}><h2 style={{ marginRight: 'auto' }}>Item List ({items.length} items)</h2>
          <div className="field"><input placeholder="Search by item name or code…" aria-label="Search items" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn btn-outline" onClick={() => downloadCsv('av-items.csv', ['Item Name', 'Code', 'Saved codes', 'Pieces in stock', 'Min stock'], items.map(i => [i.name, i.code, i.saved, i.pieces, i.minStock]))}>Export CSV</button>
          {canManage && <><button className="btn btn-outline" onClick={() => file.current?.click()}>Import CSV</button><input ref={file} type="file" accept=".csv,text/csv" hidden onChange={e => importCsv(e.target.files?.[0])} /></>}
        </div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Item Name</th><th>Code</th><th className="num">Saved codes</th><th className="num">Stock (Pcs)</th><th className="num">Min stock</th><th>Actions</th></tr></thead>
          <tbody>{shown.map((i, n) => <tr key={i.code}><td data-l="#">{n + 1}</td><td data-l="Item"><b>{i.name}</b></td><td data-l="Code"><span className="chip-code">{i.code}</span></td><td className="num" data-l="Saved">{i.saved}</td>
            <td className="num" data-l="Stock"><span className={'stockbadge' + (i.pieces <= 0 ? ' zero' : i.pieces <= i.minStock ? ' low' : '')}>{i.pieces}</span></td>
            <td className="num" data-l="Min stock">{canManage ? <input aria-label={'Minimum stock for ' + i.name} inputMode="numeric" maxLength={5} style={{ width: 70, textAlign: 'right' }} defaultValue={i.minStock} key={i.code + i.minStock}
              onBlur={e => { const v = parseInt(e.target.value, 10); if (Number.isInteger(v) && v >= 0 && v !== i.minStock) patch({ code: i.code, minStock: v }, `Minimum stock for ${i.name}: ${v}`); else e.target.value = String(i.minStock); }} /> : i.minStock}</td>
            <td data-l="Actions">{canManage && <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <button className="iconbtn" title="Rename" onClick={() => { setEdit(i); setEditName(i.name); }}><Icon name="items" size={16} /></button>
              <button className="iconbtn danger" title="Remove" onClick={() => setDel(i)}><Icon name="alert" size={16} /></button></div>}</td></tr>)}
            {!shown.length && <tr className="empty-row"><td colSpan={7}>No items.</td></tr>}</tbody></table></div>
        <p className="hint">Min stock: when an item's pieces are at or below this number it shows as low stock (bell, dashboard, Current Stock). The 3-letter code never changes, so printed barcodes stay valid.</p>
      </div>
      {canManage && <div className="card" style={{ marginTop: 16 }}>
        <h2>Add New Item</h2>
        <div className="row" style={{ marginTop: 10 }}>
          <input placeholder="Item name (e.g. Saree)" maxLength={30} style={{ maxWidth: 260 }} value={name} onChange={e => setName(e.target.value)} />
          <input className="codein" placeholder="SAR" maxLength={3} style={{ maxWidth: 120, fontSize: 16 }} value={code}
            onChange={e => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
          <button className="btn btn-rose" onClick={add}>+ Add Item</button>
          <button className="btn btn-ghost" onClick={restore}>Add missing default items</button>
        </div>
        <p className="hint">Import CSV: each line is <b>Item Name,CODE</b> (code = 3 letters).</p>
      </div>}
      {errs.length > 0 && <div className="msg error show">{errs.length > 1 ? <ul>{errs.map(e => <li key={e}>{e}</li>)}</ul> : errs[0]}</div>}
      {del && <Modal title="Remove item?" buttons={[{ text: 'Cancel', onClick: () => setDel(null) }, { text: 'Remove', onClick: remove, cls: 'btn-danger' }]}>
        Remove {del.name} ({del.code})?{del.saved ? ` ${del.saved} saved codes use it; they will stay saved.` : ''}</Modal>}
      {edit && <Modal title={'Rename ' + edit.name} buttons={[{ text: 'Cancel', onClick: () => setEdit(null) }, { text: 'Save', cls: 'btn-primary', onClick: async () => { if (await patch({ code: edit.code, name: editName }, 'Renamed to ' + editName)) setEdit(null); } }]}>
        <input maxLength={30} autoFocus value={editName} onChange={e => setEditName(e.target.value)} /><p className="hint">Saved codes of this item show the new name. The code {edit.code} stays the same.</p></Modal>}
      {toast && <div className="toast show">{toast}</div>}
    </>
  );
}
