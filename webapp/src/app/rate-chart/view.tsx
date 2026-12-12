'use client';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { Donut } from '@/components/Donut';
import { PageActions } from '@/components/PageActions';
import { downloadCsv } from '@/lib/csv';
import { printReport } from '@/lib/report-print';

interface R { code: string; serial: string; itemName: string; design: string | null; rate: number | null; rateCode: string; mrp: number | null; createdAt: string; hasPhoto: boolean }
const ddmmm = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
import { DEFAULT_KEY, decodeRate, encodeRate, isValidRate, mapFromKey } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';

export function ChartView({ unlocked, blocked, isOwner }: { unlocked: boolean; blocked: boolean; isOwner: boolean }) {
  const [rkey, setRkey] = useState(DEFAULT_KEY); const [draft, setDraft] = useState<string[]>(DEFAULT_KEY.split('')); const [editK, setEditK] = useState(false); const [kmsg, setKmsg] = useState(''); const [kbusy, setKbusy] = useState(false);
  useEffect(() => { fetch('/api/settings').then(r => r.ok ? r.json() : null).then(j => { if (j && mapFromKey(j.rateKey)) { setRkey(j.rateKey); setDraft(j.rateKey.split('')); } }); }, []);
  const rmap = useMemo(() => mapFromKey(rkey)!, [rkey]);
  const draftKey = draft.join(''); const draftOk = !!mapFromKey(draftKey);
  async function saveKey(k: string) {
    setKbusy(true); setKmsg('');
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rateKey: k }) });
    const j = await r.json().catch(() => ({})); setKbusy(false);
    if (!r.ok) { setKmsg(j.error ?? 'Could not save.'); return; }
    setRkey(j.rateKey); setDraft(String(j.rateKey).split('')); setEditK(false); setKmsg('Saved. New codes use these letters. Old codes are not changed.');
  }
  const [rate, setRate] = useState(''); const [rc, setRc] = useState('');
  const [tab, setTab] = useState<'chart' | 'codes'>('chart'); const [rows, setRows] = useState<R[]>([]); const [fc, setFc] = useState(''); const [fd, setFd] = useState(''); const [fq, setFq] = useState('');
  useEffect(() => { fetch('/api/records').then(r => r.ok ? r.json() : []).then(setRows); }, []);
  const shown = useMemo(() => rows.filter(r => (!fc || r.itemName === fc) && (!fd || r.design === fd) && (!fq || (r.code + ' ' + r.itemName + ' ' + (r.design ?? '')).toLowerCase().includes(fq.toLowerCase()))), [rows, fc, fd, fq]);
  const cats = useMemo(() => [...new Set(rows.map(r => r.itemName))].sort(), [rows]); const designs = useMemo(() => [...new Set(rows.map(r => r.design).filter((d): d is string => !!d))].sort(), [rows]);
  const summary = useMemo(() => cats.map(c => { const rr = rows.filter(r => r.itemName === c && r.rate !== null).map(r => r.rate as number); return { name: c, n: rows.filter(r => r.itemName === c).length, avg: rr.length ? Math.round(rr.reduce((a, b) => a + b, 0) / rr.length) : null, min: rr.length ? Math.min(...rr) : null, max: rr.length ? Math.max(...rr) : null }; }), [rows, cats]);
  const head = ['Code', 'Item', 'Design / Type', 'Rate', 'Rate code', 'MRP', 'Date'];
  const body = () => shown.map(r => [r.code, r.itemName, r.design ?? '', r.rate ?? '', r.rateCode, r.mrp ?? '', ddmmm(r.createdAt)]);
  const last = rows.reduce((m, r) => r.createdAt > m ? r.createdAt : m, '');
  if (blocked) return <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}><h2>BLACKSMITH Rate Chart</h2><p className="sub">Your role is not allowed to see the rate chart. Ask the Owner.</p></div>;
  if (!unlocked) return (
    <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
      <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#fbe6ea', margin: '0 auto 16px', display: 'grid', placeItems: 'center', fontSize: 34 }} aria-hidden>🔒</div>
      <h2>BLACKSMITH Rate Chart is locked</h2>
      <p className="sub">Enter your PIN to see the secret rate chart.</p>
      <button className="btn btn-rose" onClick={() => window.dispatchEvent(new Event('av:askpin'))}>Enter PIN</button>
    </div>
  );
  const ok = isValidRate(rate);
  const rcOk = /^[1-9][A-Z]+$/.test(rc); let back = ''; if (rcOk) { try { back = formatINR(decodeRate(rc, rmap)); } catch { try { back = formatINR(decodeRate(rc)); } catch { back = ''; } } }
  const lockNow = async () => { await fetch('/api/pin', { method: 'DELETE' }); window.location.reload(); };
  const keyCard = (
<div className="card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>BLACKSMITH Rate Chart</h2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(60px,1fr))', gap: 10, margin: '14px 0' }}>
        {Object.entries(rmap).map(([d, l]) => (
          <div key={d} style={{ borderRadius: 10, overflow: 'hidden', textAlign: 'center', border: '1px solid #f0d6dc' }}>
            <div style={{ background: '#0f3d2e', color: '#fff', fontWeight: 700, padding: '8px 0' }}>{d}</div>
            <div style={{ background: '#fbe6ea', color: '#a3405d', fontFamily: 'monospace', fontWeight: 700, fontSize: 20, padding: '10px 0' }}>{l}</div>
          </div>))}
      </div>
      <p style={{ textAlign: 'center', letterSpacing: '.7em', fontFamily: 'monospace', fontWeight: 700, color: '#0f3d2e' }}>{(rkey.slice(1) + rkey[0]).split('').join(' ')}</p>
      <div className="msg info show" style={{ background: '#fff7e0', borderColor: '#f0dfa8', color: '#7a5a10' }}>Rule: the <b>first digit</b> of the rate always stays a number. Only the remaining digits are converted. ₹500 → 5HH · ₹240 → 2CH · ₹2501 → 2KHB</div>
      <div className="field" style={{ marginTop: 14 }}><label htmlFor="cTry">Try a rate</label>
        <div className="row" style={{ alignItems: 'center' }}>
          <div className="rupee" style={{ maxWidth: 250 }}><span>₹</span><input id="cTry" inputMode="numeric" maxLength={9} placeholder="500" autoComplete="off" value={rate} onChange={e => setRate(e.target.value.replace(/\D/g, ''))} /></div>
          <span className="chip-code" style={{ minWidth: 40, textAlign: 'center' }} title={ok ? formatINR(Number(rate)) : 'Enter a rate of ₹10 or more'}>{ok ? encodeRate(rate, rmap) : '−'}</span>
        </div></div>
      <div className="field" style={{ marginTop: 14 }}><label htmlFor="cBack">Read a rate code <small>(first digit + letters, e.g. 5HH)</small></label>
        <div className="row" style={{ alignItems: 'center' }}>
          <input id="cBack" style={{ maxWidth: 250 }} maxLength={10} placeholder="5HH" autoComplete="off" value={rc} onChange={e => setRc(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} />
          <span className="chip-code" style={{ minWidth: 60, textAlign: 'center' }}>{rcOk && back ? back : '−'}</span>
        </div></div>
      {isOwner && <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px dashed #f0d6dc' }}>
        <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <b>Change the rate letters</b>
          {!editK && <button className="btn btn-outline btn-sm" onClick={() => { setEditK(true); setKmsg(''); }}>Change letters</button>}
        </div>
        {!editK && <p className="hint" style={{ margin: '6px 0 0' }}>{rkey === DEFAULT_KEY ? 'Now using the original BLACKSMITH letters.' : 'Now using your own letters.'} Only new codes use changed letters. Saved codes and printed labels keep their old rate and are not changed.</p>}
        {editK && <>
          <p className="hint" style={{ margin: '8px 0' }}>Type one different letter (A–Z) for each digit. The rule stays the same: the first digit of the rate remains a number.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(56px,1fr))', gap: 8 }}>
            {draft.map((l, d) => <div key={d} style={{ textAlign: 'center' }}><div style={{ background: '#0f3d2e', color: '#fff', fontWeight: 700, borderRadius: '8px 8px 0 0', padding: '4px 0' }}>{d}</div>
              <input aria-label={'Letter for digit ' + d} maxLength={1} value={l} autoComplete="off" style={{ width: '100%', textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, fontSize: 18, borderRadius: '0 0 8px 8px' }}
                onChange={e => { const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(-1); setDraft(x => x.map((y, i) => i === d ? v : y)); }} /></div>)}
          </div>
          {!draftOk && <div className="hint err" style={{ marginTop: 6 }}>Use 10 different letters, one for each digit.</div>}
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <button className="btn btn-rose btn-sm" disabled={!draftOk || kbusy || draftKey === rkey} onClick={() => { if (confirm('Change the rate letters?\n\nNew codes will use the new letters. Codes already saved and labels already printed will NOT change.')) saveKey(draftKey); }}>Save letters</button>
            <button className="btn btn-soft btn-sm" disabled={kbusy || rkey === DEFAULT_KEY} onClick={() => { if (confirm('Go back to the original BLACKSMITH letters for new codes?')) saveKey(DEFAULT_KEY); }}>Back to BLACKSMITH</button>
            <button className="btn btn-outline btn-sm" onClick={() => { setEditK(false); setDraft(rkey.split('')); setKmsg(''); }}>Cancel</button>
          </div></>}
        {kmsg && <div className={'msg show ' + (kmsg.startsWith('Saved') ? 'success' : 'error')} style={{ marginTop: 8 }}>{kmsg}</div>}
      </div>}
    </div>
  );
  return (<>
    <PageActions><button className="btn btn-soft" onClick={lockNow}><Icon name="lock" size={16} /> Lock now</button></PageActions>
    <div className="kpis">{[['g', 'items', 'Total Items', cats.length], ['p', 'bulk', 'Total Designs', designs.length], ['g', 'records', 'Rate Entries', rows.length], ['p', 'clock', 'Last Updated', last ? ddmmm(last) : '—']].map(([c, i, l, v]) => <div className={'kpi ' + c} key={String(l)}><div className="kico"><Icon name={String(i)} size={26} /></div><div><small>{l}</small><b style={typeof v === 'string' ? { fontSize: 18 } : undefined}>{v}</b></div></div>)}</div>
    <div className="tabs wide" role="tablist"><button role="tab" aria-selected={tab === 'chart'} className={tab === 'chart' ? 'on' : ''} onClick={() => setTab('chart')}>Rate Chart</button><button role="tab" aria-selected={tab === 'codes'} className={tab === 'codes' ? 'on' : ''} onClick={() => setTab('codes')}>BLACKSMITH Code Chart</button></div>
    {tab === 'chart' && <>
      {keyCard}
      <div style={{ height: 16 }} />
      <div className="g2" style={{ alignItems: 'start' }}>
        <div className="card"><h2>Rate Chart Summary</h2><p className="sub">By category (item), from the rates of saved codes.</p>
          <div className="tbl-wrap"><table className="stack"><thead><tr><th>Category</th><th className="num">Codes</th><th className="num">Avg rate</th><th className="num">Min</th><th className="num">Max</th></tr></thead><tbody>
            {summary.map(c => <tr key={c.name}><td data-l="Category"><b>{c.name}</b></td><td className="num" data-l="Codes">{c.n}</td><td className="num" data-l="Avg">{c.avg === null ? '—' : formatINR(c.avg)}</td><td className="num" data-l="Min">{c.min === null ? '—' : formatINR(c.min)}</td><td className="num" data-l="Max">{c.max === null ? '—' : formatINR(c.max)}</td></tr>)}
            {!summary.length && <tr className="empty-row"><td colSpan={5}>No codes yet.</td></tr>}</tbody></table></div></div>
        <div className="card"><h2>Rate Entries by Category</h2><Donut data={summary.filter(c => c.n).map(c => ({ label: c.name, value: c.n }))} centre={String(rows.length)} /></div>
      </div>
      <div className="card" style={{ marginTop: 16 }}><h2>Item-wise Rates</h2>
        <div className="toolbar">
          <div className="field" style={{ flex: 1, minWidth: 180 }}><label htmlFor="rcQ">Search</label><input id="rcQ" placeholder="Code, item or design…" value={fq} onChange={e => setFq(e.target.value)} /></div>
          <div className="field"><label htmlFor="rcC">Category</label><select id="rcC" value={fc} onChange={e => setFc(e.target.value)}><option value="">All</option>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label htmlFor="rcD">Design / Type</label><select id="rcD" value={fd} onChange={e => setFd(e.target.value)}><option value="">All</option>{designs.map(c => <option key={c}>{c}</option>)}</select></div>
          <button className="btn btn-soft" onClick={() => downloadCsv('av-rate-chart.csv', head, body())}><Icon name="download" size={16} /> Export Excel (CSV)</button>
          <button className="btn btn-soft" onClick={() => printReport('Rate Chart', head, body(), 'AV Creation')}><Icon name="print" size={16} /> Print</button>
        </div>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>Photo</th><th>Item No.</th><th>Item Code</th><th>Category</th><th>Design / Type</th><th className="num">Rate</th><th>Rate code</th><th className="num">MRP</th><th>Last Updated</th></tr></thead><tbody>
          {shown.slice(0, 300).map(r => <tr key={r.code}><td data-l="Photo">{r.hasPhoto ? <img className="thumb" loading="lazy" alt="" src={'/api/photos?code=' + r.code} /> : <div className="nophoto">No photo</div>}</td><td className="mono" data-l="No.">{r.serial}</td><td className="mono" data-l="Code">{r.code}</td><td data-l="Category"><span className="pill rose">{r.itemName}</span></td><td data-l="Design">{r.design ?? '—'}</td>
            <td className="num" data-l="Rate">{r.rate === null ? '₹ •••' : formatINR(r.rate)}</td><td className="mono" data-l="Rate code">{r.rateCode}</td><td className="num" data-l="MRP">{r.mrp === null ? '—' : formatINR(r.mrp)}</td><td data-l="Updated">{ddmmm(r.createdAt)}</td></tr>)}
          {!shown.length && <tr className="empty-row"><td colSpan={9}>No rates found.</td></tr>}</tbody></table></div>
        <p className="sub">{shown.length > 300 ? `Showing the first 300 of ${shown.length}; export for all. ` : ''}A rate is set when the code is generated (Generate Barcode); to change it, create a new code. Making / job-work rates with work details are not part of this version.</p></div>
    </>}
    {tab === 'codes' && keyCard}
  </>);
}
