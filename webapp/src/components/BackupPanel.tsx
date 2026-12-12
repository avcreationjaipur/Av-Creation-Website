'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

interface Counts { items: number; designs: number; records: number; stockMoves: number }
interface Snap { id: string; createdAt: string; kind: string; counts: Counts | null; size: number }
interface Plan { items: number; designs: number; locations: number; roles: number; records: number; stockMoves: number }
const KIND: Record<string, string> = { auto: 'Automatic (daily)', manual: 'Manual', 'before-restore': 'Safety copy before a restore' };
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
const kb = (n: number) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/** Owner only: daily automatic backup, backup now, download, and a SAFE restore that only adds what is missing. */
export function BackupPanel() {
  const [snaps, setSnaps] = useState<Snap[]>([]); const [auto, setAuto] = useState(true); const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ k: 'success' | 'error' | 'info'; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => { const r = await fetch('/api/backup/snapshots'); if (r.ok) { const j = await r.json(); setSnaps(j.snapshots); setAuto(j.auto); } setLoaded(true); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (k: 'success' | 'error' | 'info', t: string) => setMsg({ k, t });

  async function backupNow() { setBusy(true); const r = await fetch('/api/backup/snapshots', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); setBusy(false); if (r.ok) { say('success', 'Backup saved.'); load(); } else say('error', 'Could not make the backup.'); }
  async function toggle(on: boolean) { setAuto(on); const r = await fetch('/api/backup/snapshots', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ auto: on }) }); if (r.ok) say('success', on ? 'Daily automatic backup is ON.' : 'Daily automatic backup is OFF.'); else { setAuto(!on); say('error', 'Could not change it.'); } }
  async function del(s: Snap) { if (!confirm('Delete this backup copy (' + when(s.createdAt) + ')? Your real data is not touched.')) return; const r = await fetch('/api/backup/snapshots?id=' + s.id, { method: 'DELETE' }); if (r.ok) load(); else say('error', 'Could not delete.'); }
  async function restore(body: { id?: string; data?: unknown }, label: string) {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/backup/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, dry: true }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { say('error', j.error ?? 'Could not read this backup.'); return; }
    const p: Plan = j.plan; const total = p.items + p.designs + p.locations + p.roles + p.records + p.stockMoves;
    if (!total) { say('info', 'Nothing is missing. Everything in this backup is already in the app, so nothing was changed.'); return; }
    const lines = [`Codes: ${p.records}`, `Stock entries: ${p.stockMoves}`, `Items: ${p.items}`, `Designs: ${p.designs}`, `Locations: ${p.locations}`, `Roles: ${p.roles}`].filter(l => !l.endsWith(' 0')).join('\n');
    if (!confirm(`Restore from ${label}?\n\nThese are missing in the app and will be ADDED back:\n${lines}\n\nNothing that exists now is changed or deleted. A safety copy of today's data is saved first.`)) return;
    setBusy(true); const r2 = await fetch('/api/backup/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j2 = await r2.json().catch(() => ({})); setBusy(false);
    if (r2.ok) { say('success', `Restored. Added ${j2.added.records} codes and ${j2.added.stockMoves} stock entries (plus items/designs/locations that were missing).`); load(); } else say('error', j2.error ?? 'Restore failed. Nothing was changed.');
  }
  async function pickFile(f: File | undefined) {
    if (!f) return; if (f.size > 25 * 1048576) { say('error', 'This file is too big.'); return; }
    let data: unknown; try { data = JSON.parse(await f.text()); } catch { say('error', 'This is not a valid backup file.'); if (file.current) file.current.value = ''; return; }
    await restore({ data }, 'the file "' + f.name + '"'); if (file.current) file.current.value = '';
  }

  return (
    <div style={{ marginTop: 14 }}>
      <label className="switch"><input type="checkbox" checked={auto} onChange={e => toggle(e.target.checked)} /><i /> <span>Daily automatic backup <small className="sub">(keeps the last 14 days, saved inside the app)</small></span></label>
      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        <button className="btn btn-rose" disabled={busy} onClick={backupNow}><Icon name="shield" size={16} /> Backup now</button>
        <button className="btn btn-soft" disabled={busy} onClick={() => file.current?.click()}><Icon name="upload" size={16} /> Restore from a backup file</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => pickFile(e.target.files?.[0])} />
      </div>
      <p className="hint" style={{ marginTop: 6 }}>Restore is safe: it only adds back what is missing (for example a code that was deleted by mistake). It never changes or deletes anything that exists now. Photos are not part of these backups. The Hostinger panel keeps its own daily copy of the whole database as well.</p>
      {msg && <div className={'msg show ' + msg.k}>{msg.t}</div>}
      <div className="tbl-wrap" style={{ marginTop: 10 }}><table className="stack"><thead><tr><th>Saved on</th><th>Type</th><th className="num">Codes</th><th className="num">Stock entries</th><th>Size</th><th>Actions</th></tr></thead><tbody>
        {snaps.map(s => <tr key={s.id}><td data-l="Saved on">{when(s.createdAt)}</td><td data-l="Type">{KIND[s.kind] ?? s.kind}</td><td className="num" data-l="Codes">{s.counts?.records ?? '—'}</td><td className="num" data-l="Stock">{s.counts?.stockMoves ?? '—'}</td><td data-l="Size">{kb(s.size)}</td>
          <td data-l="Actions"><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <a className="btn btn-outline btn-sm" href={'/api/backup/snapshots?download=1&id=' + s.id}>Download</a>
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => restore({ id: s.id }, 'the backup of ' + when(s.createdAt))}>Restore missing</button>
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => del(s)}>Delete</button></div></td></tr>)}
        {loaded && !snaps.length && <tr className="empty-row"><td colSpan={6}>No backups yet. The first automatic backup is made within a day, or press Backup now.</td></tr>}
        {!loaded && <tr className="empty-row"><td colSpan={6}>Loading…</td></tr>}</tbody></table></div>
    </div>
  );
}
