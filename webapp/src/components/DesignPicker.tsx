'use client';
import { useEffect, useState } from 'react';

/** Design / Type: pick one (optional) or add a new name. Extra information only, never part of the code. */
export function DesignPicker({ value, onChange, canAdd, id = 'design', forItem }: { value: string; onChange: (v: string) => void; canAdd: boolean; id?: string; forItem?: string }) {
  const [list, setList] = useState<string[]>([]); const [adding, setAdding] = useState(false); const [nv, setNv] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { fetch('/api/designs' + (forItem ? '?item=' + encodeURIComponent(forItem) : '')).then(r => r.ok ? r.json() : []).then(setList).catch(() => {}); }, [forItem]);
  async function add() {
    setErr('');
    const r = await fetch('/api/designs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: nv, itemCode: forItem }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? 'Could not add.'); return; }
    setList(l => l.includes(j.name) ? l : [...l, j.name].sort()); onChange(j.name); setAdding(false); setNv('');
  }
  if (adding) return (
    <div><div className="row" style={{ flexWrap: 'nowrap' }}><input id={id} autoFocus maxLength={40} placeholder="New design name" value={nv} onChange={e => setNv(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
      <button type="button" className="btn btn-rose btn-sm" onClick={add}>Add</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setAdding(false); setErr(''); }}>Cancel</button></div>
      {err && <div className="hint err">{err}</div>}</div>
  );
  return (
    <select id={id} value={value} onChange={e => { if (e.target.value === '__new') setAdding(true); else onChange(e.target.value); }}>
      <option value="">— none —</option>{list.map(d => <option key={d} value={d}>{d}</option>)}{canAdd && <option value="__new">＋ Add new design…</option>}
    </select>
  );
}
