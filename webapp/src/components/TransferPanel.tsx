'use client';
import { useCallback, useEffect, useState } from 'react';
import { extractCode } from '@/lib/core/scan';
import { Icon } from '@/components/icons';
import { Modal } from '@/components/Modal';
import { PhotoBox } from '@/components/PhotoBox';
import { printReport } from '@/lib/report-print';
import { whenShort as when } from '@/lib/format';

interface Item { id: string; code: string; itemName: string; qty: number; receivedQty: number }
interface Transfer { id: string; transferNo: string; fromLocation: string; toLocation: string; status: string; refNo: string | null; remarks: string | null; transportName: string | null; vehicleNo: string | null; dispatchedBy: string | null; receivedBy: string | null; createdAt: string; dispatchedAt: string | null; receivedAt: string | null; cancelledAt: string | null; items: Item[] }
const PILL: Record<string, string> = { DRAFT: 'pink', DISPATCHED: 'rose', PARTIAL: 'rose', RECEIVED: 'green', CANCELLED: 'rose' };

export function TransferPanel({ canWrite, locList }: { canWrite: boolean; locList: string[] }) {
  const [list, setList] = useState<Transfer[]>([]);
  const [from, setFrom] = useState(locList[0] ?? ''); const [to, setTo] = useState(locList[1] ?? locList[0] ?? '');
  const [refNo, setRefNo] = useState(''); const [remarks, setRemarks] = useState(''); const [transport, setTransport] = useState(''); const [vehicle, setVehicle] = useState(''); const [dispatchedBy, setDispatchedBy] = useState('');
  const [itemCode, setItemCode] = useState(''); const [itemQty, setItemQty] = useState('1'); const [items, setItems] = useState<{ code: string; qty: number }[]>([]);
  const [msg, setMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const [recv, setRecv] = useState<Transfer | null>(null); const [recvQty, setRecvQty] = useState<Record<string, string>>({}); const [recvBy, setRecvBy] = useState('');
  const [open, setOpen] = useState<Transfer | null>(null); const [openHasPhoto, setOpenHasPhoto] = useState(false);

  const load = useCallback(async () => { const r = await fetch('/api/transfers'); if (r.ok) setList(await r.json()); }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!from && locList[0]) setFrom(locList[0]); if (!to && locList.length) setTo(locList.find(l => l !== from) ?? locList[0]); }, [locList, from, to]);

  function addItem() {
    const c = itemCode.trim().toUpperCase(); const q = parseInt(itemQty, 10) || 0;
    if (!c || q < 1) { setMsg({ k: 'error', t: 'Enter an item code and quantity.' }); return; }
    setItems(x => { const i = x.findIndex(y => y.code === c); if (i >= 0) { const n = [...x]; n[i] = { code: c, qty: n[i].qty + q }; return n; } return [...x, { code: c, qty: q }]; });
    setItemCode(''); setItemQty('1'); setMsg(null);
  }
  const removeItem = (c: string) => setItems(x => x.filter(y => y.code !== c));

  async function create(dispatch: boolean) {
    if (!from || !to) { setMsg({ k: 'error', t: 'Choose source and destination branch.' }); return; }
    if (from === to) { setMsg({ k: 'error', t: 'Source and destination branch must be different.' }); return; }
    if (!items.length) { setMsg({ k: 'error', t: 'Add at least one item.' }); return; }
    setBusy(true); setMsg(null);
    const r = await fetch('/api/transfers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fromLocation: from, toLocation: to, refNo, remarks, transportName: transport, vehicleNo: vehicle, dispatchedBy, items, dispatch }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ k: 'error', t: j.error ?? 'Could not save.' }); return; }
    setMsg({ k: 'success', t: `${dispatch ? 'Dispatched' : 'Saved as draft'}: ${j.transferNo}` });
    setItems([]); setRefNo(''); setRemarks(''); setTransport(''); setVehicle(''); setDispatchedBy('');
    load();
  }
  async function dispatchNow(t: Transfer) {
    if (!confirm(`Dispatch ${t.transferNo}? Stock will be removed from ${t.fromLocation} now.`)) return;
    const r = await fetch('/api/transfers?id=' + t.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'dispatch' }) });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? { k: 'success', t: `${t.transferNo} dispatched.` } : { k: 'error', t: j.error ?? 'Could not dispatch.' }); if (r.ok) load();
  }
  async function cancel(t: Transfer) {
    if (!confirm(`Cancel ${t.transferNo}? Any undelivered quantity is returned to ${t.fromLocation}.`)) return;
    const r = await fetch('/api/transfers?id=' + t.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'cancel' }) });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? { k: 'success', t: `${t.transferNo} cancelled.` } : { k: 'error', t: j.error ?? 'Could not cancel.' }); if (r.ok) load();
  }
  function openReceive(t: Transfer) { setRecv(t); setRecvBy(''); const d: Record<string, string> = {}; for (const it of t.items) d[it.id] = String(it.qty - it.receivedQty); setRecvQty(d); }
  async function saveReceive() {
    if (!recv) return;
    const payload = recv.items.map(it => ({ id: it.id, qty: parseInt(recvQty[it.id] || '0', 10) || 0 })).filter(x => x.qty > 0);
    const r = await fetch('/api/transfers?id=' + recv.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'receive', receivedBy: recvBy, items: payload }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: 'success', t: `${recv.transferNo}: received ${j.status === 'RECEIVED' ? 'in full' : 'partially'}.` } : { k: 'error', t: j.error ?? 'Could not save.' });
    if (r.ok) { setRecv(null); load(); }
  }
  async function openDetail(t: Transfer) { setOpen(t); const r = await fetch('/api/photos?code=' + encodeURIComponent('XFR~' + t.transferNo)); setOpenHasPhoto(r.ok); }
  function challan(t: Transfer) {
    printReport(`Transfer Challan ${t.transferNo} (${t.fromLocation} -> ${t.toLocation})`, ['Item Code', 'Item Name', 'Qty', 'Received', 'Pending'], t.items.map(i => [i.code, i.itemName, i.qty, i.receivedQty, i.qty - i.receivedQty]), 'AV Creation');
  }
  const pending = (t: Transfer) => t.items.reduce((a, i) => a + (i.qty - i.receivedQty), 0);

  return (
    <>
      <div className="card">
        <h2>New Stock Transfer</h2>
        <div className="fields f3">
          <div className="field"><label htmlFor="xFrom">Source Branch *</label><select id="xFrom" value={from} onChange={e => setFrom(e.target.value)}>{locList.map(l => <option key={l}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="xTo">Destination Branch *</label><select id="xTo" value={to} onChange={e => setTo(e.target.value)}>{locList.map(l => <option key={l}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="xRef">Reference No. <small>(optional)</small></label><input id="xRef" maxLength={60} value={refNo} onChange={e => setRefNo(e.target.value)} /></div>
          <div className="field"><label htmlFor="xTrans">Transport Name</label><input id="xTrans" maxLength={120} value={transport} onChange={e => setTransport(e.target.value)} /></div>
          <div className="field"><label htmlFor="xVeh">Vehicle No.</label><input id="xVeh" maxLength={40} value={vehicle} onChange={e => setVehicle(e.target.value)} /></div>
          <div className="field"><label htmlFor="xDispBy">Dispatch Person</label><input id="xDispBy" maxLength={120} value={dispatchedBy} onChange={e => setDispatchedBy(e.target.value)} /></div>
        </div>
        <div className="field" style={{ marginTop: 10 }}><label htmlFor="xRem">Remarks <small>(optional)</small></label><input id="xRem" maxLength={255} value={remarks} onChange={e => setRemarks(e.target.value)} /></div>

        <h3 style={{ marginTop: 16 }}>Items</h3>
        <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
          <input className="scanbox" placeholder="Scan / enter item code" style={{ flex: 2 }} value={itemCode} onChange={e => setItemCode(extractCode(e.target.value))} onKeyDown={e => { if (e.key === 'Enter') addItem(); }} />
          <input type="number" min={1} style={{ flex: 1 }} value={itemQty} onChange={e => setItemQty(e.target.value.replace(/\D/g, ''))} />
          <button type="button" className="btn btn-outline" onClick={addItem}><Icon name="plus" size={16} /> Add</button>
        </div>
        {!!items.length && <div className="tbl-wrap" style={{ marginTop: 10 }}><table className="stack"><thead><tr><th>Code</th><th className="num">Qty</th><th></th></tr></thead>
          <tbody>{items.map(i => <tr key={i.code}><td className="mono">{i.code}</td><td className="num">{i.qty}</td><td><button type="button" className="iconbtn danger" onClick={() => removeItem(i.code)}><Icon name="trash" size={14} /></button></td></tr>)}</tbody></table></div>}

        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn btn-soft btn-big" style={{ marginTop: 0 }} disabled={busy || !canWrite} onClick={() => create(false)}>Save as Draft</button>
          <button className="btn btn-rose btn-big" style={{ flex: 1, marginTop: 0 }} disabled={busy || !canWrite} onClick={() => create(true)}><Icon name="generate" size={16} /> Create &amp; Dispatch Now</button>
        </div>
        {msg && <div className={'msg show ' + msg.k} style={{ marginTop: 10 }}>{msg.t}</div>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Transfer History ({list.length})</h2>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Transfer No.</th><th>Date</th><th>From → To</th><th className="num">Items</th><th className="num">Pending</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{list.map((t, i) => (
            <tr key={t.id}>
              <td data-l="#">{i + 1}</td><td className="mono" data-l="No."><button type="button" className="linklike" style={{ background: 'none', border: 0, padding: 0, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }} onClick={() => openDetail(t)}>{t.transferNo}</button></td>
              <td data-l="Date">{when(t.createdAt)}</td><td data-l="From/To">{t.fromLocation} → {t.toLocation}</td>
              <td className="num" data-l="Items">{t.items.length}</td><td className="num" data-l="Pending">{pending(t)}</td>
              <td data-l="Status"><span className={'pill ' + (PILL[t.status] ?? 'pink')}>{t.status}</span></td>
              <td data-l="Actions"><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                {canWrite && t.status === 'DRAFT' && <button className="btn btn-ghost btn-sm" onClick={() => dispatchNow(t)}>Dispatch</button>}
                {canWrite && (t.status === 'DISPATCHED' || t.status === 'PARTIAL') && <button className="btn btn-ghost btn-sm" onClick={() => openReceive(t)}>Receive</button>}
                {canWrite && (t.status === 'DRAFT' || t.status === 'DISPATCHED' || t.status === 'PARTIAL') && <button className="btn btn-ghost btn-sm" onClick={() => cancel(t)}>Cancel</button>}
                <button className="iconbtn" title="Print Challan" onClick={() => challan(t)}><Icon name="print" size={16} /></button>
              </div></td>
            </tr>))}
            {!list.length && <tr className="empty-row"><td colSpan={8}>No transfers yet.</td></tr>}</tbody></table></div>
      </div>

      {recv && (
        <Modal title={`Receive – ${recv.transferNo}`} buttons={[{ text: 'Cancel', onClick: () => setRecv(null) }, { text: 'Save Receipt', cls: 'btn-rose', onClick: saveReceive }]}>
          <div className="field"><label htmlFor="rvBy">Received By</label><input id="rvBy" maxLength={120} value={recvBy} onChange={e => setRecvBy(e.target.value)} /></div>
          <div className="tbl-wrap" style={{ marginTop: 10 }}><table className="stack"><thead><tr><th>Code</th><th>Item</th><th className="num">Pending</th><th className="num">Receive now</th></tr></thead>
            <tbody>{recv.items.map(it => { const pend = it.qty - it.receivedQty; return pend <= 0 ? null : (
              <tr key={it.id}><td className="mono">{it.code}</td><td>{it.itemName}</td><td className="num">{pend}</td>
                <td className="num"><input type="number" min={0} max={pend} style={{ width: 80 }} value={recvQty[it.id] ?? ''} onChange={e => setRecvQty(x => ({ ...x, [it.id]: e.target.value.replace(/\D/g, '') }))} /></td></tr>
            ); })}</tbody></table></div>
          <p className="hint">Leave a row at 0 to receive it later (short quantities stay pending until received or the transfer is cancelled).</p>
        </Modal>)}

      {open && (
        <Modal title={`Transfer ${open.transferNo}`} buttons={[{ text: 'Close', onClick: () => setOpen(null) }]}>
          <dl className="kv2"><dt>From</dt><dd>{open.fromLocation}</dd><dt>To</dt><dd>{open.toLocation}</dd><dt>Status</dt><dd>{open.status}</dd>
            <dt>Reference</dt><dd>{open.refNo ?? '—'}</dd><dt>Transport</dt><dd>{open.transportName ?? '—'} {open.vehicleNo ?? ''}</dd>
            <dt>Dispatched by</dt><dd>{open.dispatchedBy ?? '—'}{open.dispatchedAt ? ' · ' + when(open.dispatchedAt) : ''}</dd>
            <dt>Received by</dt><dd>{open.receivedBy ?? '—'}{open.receivedAt ? ' · ' + when(open.receivedAt) : ''}</dd>
            <dt>Remarks</dt><dd>{open.remarks ?? '—'}</dd></dl>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>Code</th><th>Item</th><th className="num">Qty</th><th className="num">Received</th></tr></thead>
            <tbody>{open.items.map(it => <tr key={it.id}><td className="mono">{it.code}</td><td>{it.itemName}</td><td className="num">{it.qty}</td><td className="num">{it.receivedQty}</td></tr>)}</tbody></table></div>
          <div style={{ marginTop: 10 }}><label>Attachment / Photo</label><PhotoBox key={open.transferNo} code={'XFR~' + open.transferNo} has={openHasPhoto} canEdit={canWrite} canDelete={canWrite} /></div>
        </Modal>)}
    </>
  );
}
