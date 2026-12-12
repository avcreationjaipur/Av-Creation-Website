'use client';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';

interface It { code: string; name: string; saved: number }

export function ItemsView({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<It[]>([]);
  const [name, setName] = useState(''); const [code, setCode] = useState('');
  const [errs, setErrs] = useState<string[]>([]); const [toast, setToast] = useState('');
  const [del, setDel] = useState<It | null>(null);
  const load = useCallback(async () => { const r = await fetch('/api/items'); if (r.ok) setItems(await r.json()); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2500); };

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
  return (
    <div className="card">
      <h2>Item Name Master</h2>
      <p className="sub">Item names and their three-letter codes. Changes show on every device.</p>
      <div className="tbl-wrap"><table><thead><tr><th>Item Name</th><th>Code</th><th className="num">Saved codes</th><th></th></tr></thead>
        <tbody>{items.map(i => <tr key={i.code}><td>{i.name}</td><td><span className="chip-code">{i.code}</span></td><td className="num">{i.saved}</td>
          <td>{canManage && <button className="del" title="Remove" onClick={() => setDel(i)}>×</button>}</td></tr>)}</tbody></table></div>
      {canManage && <>
        <h3>Add item</h3>
        <div className="row">
          <input placeholder="Item name (e.g. Saree)" maxLength={30} style={{ maxWidth: 260 }} value={name} onChange={e => setName(e.target.value)} />
          <input className="codein" placeholder="SAR" maxLength={3} style={{ maxWidth: 120, fontSize: 16 }} value={code}
            onChange={e => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
          <button className="btn btn-primary" onClick={add}>+ Add item</button>
          <button className="btn btn-outline" onClick={restore}>Add missing default items</button>
        </div>
      </>}
      {errs.length > 0 && <div className="msg error show">{errs.length > 1 ? <ul>{errs.map(e => <li key={e}>{e}</li>)}</ul> : errs[0]}</div>}
      {del && <Modal title="Remove item?" buttons={[{ text: 'Cancel', onClick: () => setDel(null) }, { text: 'Remove', onClick: remove, cls: 'btn-danger' }]}>
        Remove {del.name} ({del.code})?{del.saved ? ` ${del.saved} saved codes use it; they will stay saved.` : ''}</Modal>}
      {toast && <div className="toast show">{toast}</div>}
    </div>
  );
}
