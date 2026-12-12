'use client';
import { useEffect, useState } from 'react';
import { Icon } from './icons';

/** Top-bar branch switch. Stock and barcodes on every screen follow the branch chosen here. */
export function BranchPicker() {
  const [list, setList] = useState<string[]>([]); const [cur, setCur] = useState<string>(''); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/branch').then(r => r.ok ? r.json() : null).then(j => { if (j) { setList(j.branches); setCur(j.current ?? ''); } }).catch(() => {}); }, []);
  if (list.length === 0) return null;
  async function pick(v: string) {
    setBusy(true); setCur(v);
    const r = await fetch('/api/branch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ branch: v || null }) });
    if (r.ok) window.location.reload(); else setBusy(false);
  }
  return (
    <label className="branchpick" title="Branch you are working in">
      <Icon name="store" size={18} />
      <select aria-label="Branch" value={cur} disabled={busy} onChange={e => pick(e.target.value)}>
        <option value="">All branches</option>
        {list.map(b => <option key={b} value={b}>{b}</option>)}
      </select>
    </label>
  );
}
