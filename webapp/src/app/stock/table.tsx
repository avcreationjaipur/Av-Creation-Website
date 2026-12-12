'use client';
import { useCallback, useEffect, useState } from 'react';
import { formatINR, fmtMrp } from '@/lib/core/helpers';

interface Row { code: string; itemName: string; rate: number; mrp: number | null; in: number; out: number; stock: number }

export function StockTable({ canWrite }: { canWrite: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const load = useCallback(async () => { const r = await fetch('/api/stock'); if (r.ok) setRows(await r.json()); }, []);
  useEffect(() => { load(); }, [load]);

  async function move(code: string, type: 'IN' | 'OUT') {
    const r = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, type, qty: qty[code] }) });
    const j = await r.json();
    setMsg({ ok: r.ok, text: r.ok ? `${type === 'IN' ? 'Added' : 'Removed'} ${qty[code]} for ${code}` : j.error });
    if (r.ok) { setQty({ ...qty, [code]: '' }); load(); }
  }
  const shown = rows.filter(r => !q || r.code.includes(q.toUpperCase()) || r.itemName.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <input className="inp max-w-sm" placeholder="Search code or item" value={q} onChange={e => setQ(e.target.value)} />
      {msg && <p role="status" className={msg.ok ? 'text-green-800' : 'text-red-700'}>{msg.text}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th>Code</th><th>Item</th><th>Rate</th><th>MRP</th><th>In</th><th>Out</th><th>Stock</th>{canWrite && <th>Qty</th>}{canWrite && <th></th>}</tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.code} className="border-t">
              <td className="font-mono">{r.code}</td><td>{r.itemName}</td><td>{formatINR(r.rate)}</td><td>{r.mrp === null ? '–' : '₹' + fmtMrp(r.mrp)}</td>
              <td>{r.in}</td><td>{r.out}</td><td className="font-bold">{r.stock}</td>
              {canWrite && <td><input className="inp w-20" inputMode="numeric" value={qty[r.code] ?? ''} onChange={e => setQty({ ...qty, [r.code]: e.target.value })} /></td>}
              {canWrite && <td className="space-x-1 whitespace-nowrap"><button className="btn" onClick={() => move(r.code, 'IN')}>+ In</button><button className="btn" onClick={() => move(r.code, 'OUT')}>− Out</button></td>}
            </tr>))}
            {!shown.length && <tr><td colSpan={9} className="py-3 opacity-60">No codes yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
