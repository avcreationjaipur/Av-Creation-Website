'use client';
import { useCallback, useEffect, useState } from 'react';
import { when } from '@/lib/format';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/icons';
import { formatINR } from '@/lib/core/helpers';

interface DItem { code: string; name: string; deletedAt: string | null; deletedBy: string | null }
interface DRec { code: string; itemName: string; month: string; year: string; serial: string; mrp: number | null; deletedAt: string | null; deletedBy: string | null }

export function RecycleBinView({ canRecordAction, canItemAction }: { canRecordAction: boolean; canItemAction: boolean }) {
  const [items, setItems] = useState<DItem[]>([]); const [records, setRecords] = useState<DRec[]>([]); const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<'records' | 'items'>('records');
  const [toast, setToast] = useState(''); const [busy, setBusy] = useState(false);
  const [confirmDlg, setConfirmDlg] = useState<{ kind: 'item' | 'record'; code: string; label: string } | null>(null);
  const [emptyDlg, setEmptyDlg] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/recycle-bin');
    if (r.ok) { const j = await r.json(); setItems(j.items ?? []); setRecords(j.records ?? []); }
    setLoaded(true);
  }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3500); };

  async function restore(kind: 'item' | 'record', code: string) {
    setBusy(true);
    const r = await fetch('/api/recycle-bin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, code }) });
    const j = await r.json().catch(() => ({}));
    say(r.ok ? `Restored ${code}.` : (j.error ?? 'Could not restore.'));
    setBusy(false); if (r.ok) load();
  }
  async function purgeOne() {
    if (!confirmDlg) return; setBusy(true);
    const r = await fetch(`/api/recycle-bin?kind=${confirmDlg.kind}&code=${encodeURIComponent(confirmDlg.code)}`, { method: 'DELETE' });
    const j = await r.json().catch(() => ({}));
    say(r.ok ? `Removed ${confirmDlg.code} for good.` : (j.error ?? 'Could not remove.'));
    setBusy(false); setConfirmDlg(null); if (r.ok) load();
  }
  async function emptyBin() {
    setBusy(true);
    const r = await fetch('/api/recycle-bin?action=empty', { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    say(r.ok ? `Recycle Bin emptied: ${j.records} code(s), ${j.items} item(s) removed for good.${j.skipped ? ` ${j.skipped} skipped (has stock history).` : ''}` : (j.error ?? 'Could not empty the bin.'));
    setBusy(false); setEmptyDlg(false); if (r.ok) load();
  }

  const total = items.length + records.length;
  return (
    <>
      <div className="kpis">
        <div className="kpi p"><div className="kico"><Icon name="records" size={26} /></div><div><small>Deleted Barcodes</small><b>{records.length}</b></div></div>
        <div className="kpi g"><div className="kico"><Icon name="items" size={26} /></div><div><small>Deleted Items</small><b>{items.length}</b></div></div>
      </div>
      <div className="card">
        <div className="toolbar" style={{ marginTop: 0 }}>
          <div className="tabs" role="tablist" style={{ marginRight: 'auto' }}>
            <button role="tab" aria-selected={tab === 'records'} className={tab === 'records' ? 'on' : ''} onClick={() => setTab('records')}><Icon name="records" size={16} /> Deleted Barcodes ({records.length})</button>
            <button role="tab" aria-selected={tab === 'items'} className={tab === 'items' ? 'on' : ''} onClick={() => setTab('items')}><Icon name="items" size={16} /> Deleted Items ({items.length})</button>
          </div>
          {canItemAction && <button className="btn btn-rose" disabled={!total || busy} onClick={() => setEmptyDlg(true)}><Icon name="trash" size={16} /> Empty Recycle Bin</button>}
        </div>
        <p className="hint">Deleted items and barcodes stay here. Restore brings them back exactly as they were — nothing else changes. Removing for good cannot be undone.</p>

        {tab === 'records' && (
          <div className="tbl-wrap"><table className="stack">
            <thead><tr><th>#</th><th>Code</th><th>Item</th><th>Month/Year</th><th>Serial</th><th className="num">MRP (₹)</th><th>Deleted On</th><th>Actions</th></tr></thead>
            <tbody>{records.map((r, i) => (
              <tr key={r.code}>
                <td data-l="#">{i + 1}</td><td className="mono" data-l="Code"><b>{r.code}</b></td><td data-l="Item">{r.itemName}</td>
                <td data-l="Month/Year">{r.month}/20{r.year}</td><td className="mono" data-l="Serial">{r.serial}</td>
                <td className="num" data-l="MRP">{r.mrp ? formatINR(r.mrp) : '—'}</td><td data-l="Deleted">{r.deletedAt ? when(r.deletedAt) : '—'}</td>
                <td data-l="Actions"><div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                  {canRecordAction && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => restore('record', r.code)}><Icon name="refresh" size={14} /> Restore</button>}
                  {canRecordAction && <button className="iconbtn danger" title="Remove for good" disabled={busy} onClick={() => setConfirmDlg({ kind: 'record', code: r.code, label: r.code })}><Icon name="trash" size={16} /></button>}
                </div></td>
              </tr>))}
              {loaded && !records.length && <tr className="empty-row"><td colSpan={8}>Recycle Bin is empty. Deleted barcodes will show up here.</td></tr>}
            </tbody></table></div>
        )}
        {tab === 'items' && (
          <div className="tbl-wrap"><table className="stack">
            <thead><tr><th>#</th><th>Item Code</th><th>Item Name</th><th>Deleted On</th><th>Actions</th></tr></thead>
            <tbody>{items.map((it, i) => (
              <tr key={it.code}>
                <td data-l="#">{i + 1}</td><td className="mono" data-l="Code">{it.code}</td><td data-l="Name">{it.name}</td><td data-l="Deleted">{it.deletedAt ? when(it.deletedAt) : '—'}</td>
                <td data-l="Actions"><div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                  {canItemAction && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => restore('item', it.code)}><Icon name="refresh" size={14} /> Restore</button>}
                  {canItemAction && <button className="iconbtn danger" title="Remove for good" disabled={busy} onClick={() => setConfirmDlg({ kind: 'item', code: it.code, label: it.name })}><Icon name="trash" size={16} /></button>}
                </div></td>
              </tr>))}
              {loaded && !items.length && <tr className="empty-row"><td colSpan={5}>Recycle Bin is empty. Deleted items will show up here.</td></tr>}
            </tbody></table></div>
        )}
      </div>
      {confirmDlg && (
        <Modal title="Remove for good?" buttons={[{ text: 'Cancel', onClick: () => setConfirmDlg(null) }, { text: 'Remove for good', onClick: purgeOne, cls: 'btn-danger' }]}>
          Permanently remove <b>{confirmDlg.label}</b> from the Recycle Bin? This cannot be undone{confirmDlg.kind === 'record' ? ' — its serial number stays reserved forever' : ''}.
        </Modal>)}
      {emptyDlg && (
        <Modal title="Empty Recycle Bin?" buttons={[{ text: 'Cancel', onClick: () => setEmptyDlg(false) }, { text: 'Empty Recycle Bin', onClick: emptyBin, cls: 'btn-danger' }]}>
          This permanently removes every deleted item and barcode currently in the Recycle Bin ({total} total). This cannot be undone. Anything with stock history is kept back and skipped.
        </Modal>)}
      {toast && <div className="toast show">{toast}</div>}
    </>
  );
}
