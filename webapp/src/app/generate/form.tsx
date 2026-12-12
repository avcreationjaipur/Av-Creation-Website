'use client';
import { useState } from 'react';
import { barcodeSVG } from '@/lib/core/coding';

export function GenerateForm({ items, canWrite }: { items: { code: string; name: string }[]; canWrite: boolean }) {
  const now = new Date();
  const [f, setF] = useState({ itemCode: items[0]?.code ?? '', month: String(now.getMonth() + 1), year: String(now.getFullYear()), serial: '', rate: '', mrp: '' });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function suggestSerial() {
    const yy = f.year.slice(-2), mm = f.month.padStart(2, '0');
    const r = await fetch(`/api/records?next=${f.itemCode}&month=${mm}&year=${yy}`);
    if (r.ok) { const { serial } = await r.json(); setF(x => ({ ...x, serial })); }
  }
  async function generate() {
    const r = await fetch('/api/records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
    const j = await r.json();
    if (!r.ok) { setMsg({ ok: false, text: (j.errors ?? [j.error]).join(' ') }); return; }
    setSaved(j.code); setMsg({ ok: true, text: `Saved ${j.code}` });
    suggestSerial(); // advance to the next serial
  }
  async function addStock() {
    const r = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: saved, type: 'IN', qty }) });
    const j = await r.json(); setMsg({ ok: r.ok, text: r.ok ? `Added ${qty} pieces to stock` : j.error }); if (r.ok) setQty('');
  }
  return (
    <div className="card max-w-xl space-y-3">
      <select className="inp" value={f.itemCode} onChange={set('itemCode')}>{items.map(i => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}</select>
      <div className="grid grid-cols-2 gap-2"><input className="inp" placeholder="Month" value={f.month} onChange={set('month')} /><input className="inp" placeholder="Year" value={f.year} onChange={set('year')} /></div>
      <div className="flex gap-2"><input className="inp" placeholder="Serial" value={f.serial} onChange={set('serial')} /><button type="button" className="btn" onClick={suggestSerial}>Auto</button></div>
      <input className="inp" placeholder="Rate (₹10 or more)" value={f.rate} onChange={set('rate')} inputMode="numeric" />
      <input className="inp" placeholder="MRP (optional, not part of code)" value={f.mrp} onChange={set('mrp')} inputMode="decimal" />
      <button className="btn" onClick={generate} disabled={!canWrite}>Generate & Save</button>
      {msg && <p role="status" className={msg.ok ? 'text-green-800' : 'text-red-700'}>{msg.text}</p>}
      {saved && (<div className="space-y-2">
        <div dangerouslySetInnerHTML={{ __html: barcodeSVG(saved, 0.4, 14) }} />
        <div className="flex gap-2"><input className="inp" placeholder="Quantity in" value={qty} onChange={e => setQty(e.target.value)} inputMode="numeric" /><button className="btn" onClick={addStock}>Add to stock</button></div>
      </div>)}
    </div>
  );
}
