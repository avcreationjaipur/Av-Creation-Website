'use client';
import { useEffect, useState } from 'react';
import { qrSVG } from '@/lib/core/qr';
import { PageActions } from '@/components/PageActions';
import { MONTH_NAMES } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { runCodeTests } from '@/lib/core/cases';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';

export function TestsView() {
  const [rows, setRows] = useState(() => runCodeTests());
  const pass = rows.filter(r => r.pass).length;
  const [ranAt, setRanAt] = useState<Date | null>(null); const [log, setLog] = useState<string[]>([]);
  const [health, setHealth] = useState<{ name: string; ok: boolean; note: string }[] | null>(null); const [hErr, setHErr] = useState('');
  const [qr, setQr] = useState<{ ok: boolean; note: string } | null>(null);
  const stamp = () => new Date().toLocaleTimeString('en-IN', { hour12: true, timeZone: 'Asia/Kolkata' });
  const runCodes = () => { const r = runCodeTests(); setRows(r); const p = r.filter(x => x.pass).length; setRanAt(new Date()); setLog(l => [`${stamp()} – Code tests: ${p}/${r.length} passed`, ...l].slice(0, 12)); };
  async function runHealth() { setHErr(''); const r = await fetch('/api/health'); if (!r.ok) { setHErr('Only Owner / Admin can run the system check.'); return; } const j = await r.json(); setHealth(j.checks); setLog(l => [`${stamp()} – System check: ${j.checks.filter((c: { ok: boolean }) => c.ok).length}/${j.checks.length} OK`, ...l].slice(0, 12)); }
  function runQr() { try { const svg = qrSVG('https://example.com/d/BLS12260006HH', 120); const ok = typeof svg === 'string' && svg.includes('<svg'); setQr({ ok, note: ok ? 'QR image is created correctly' : 'QR could not be created' }); setLog(l => [`${stamp()} – QR check: ${ok ? 'OK' : 'FAILED'}`, ...l].slice(0, 12)); } catch { setQr({ ok: false, note: 'QR could not be created' }); } }
  useEffect(() => { setRanAt(new Date()); }, []);
  const hOk = health ? Math.round((health.filter(c => c.ok).length / health.length) * 100) : null;
  return (<>
    <PageActions><button className="btn btn-rose" onClick={() => { runCodes(); runHealth(); runQr(); }}><Icon name="play" size={16} /> Run All Tests</button></PageActions>
    <div className="g2" style={{ alignItems: 'start', marginBottom: 16 }}>
      <div className="card"><h2>System Health {hOk !== null && <span className={'pill ' + (hOk === 100 ? 'green' : 'rose')}>{hOk}%</span>}</h2>
        <p className="sub">Real checks on the database and your data. Nothing is changed.</p>
        <button className="btn btn-soft btn-sm" onClick={runHealth}><Icon name="refresh" size={15} /> Run system check</button>
        {hErr && <div className="msg error show">{hErr}</div>}
        {health && <ul className="rules" style={{ listStyle: 'none', paddingLeft: 0 }}>{health.map(c => <li key={c.name}><span className={'pill ' + (c.ok ? 'green' : 'rose')}>{c.ok ? 'OK' : 'FAIL'}</span> {c.name} <small className="sub">– {c.note}</small></li>)}</ul>}</div>
      <div className="card"><h2>System QR Check</h2><p className="sub">Checks that this app can draw a QR code. (Scanning with a phone is still a manual test.)</p>
        <button className="btn btn-soft btn-sm" onClick={runQr}><Icon name="scan" size={15} /> Verify QR</button>
        {qr && <p><span className={'pill ' + (qr.ok ? 'green' : 'rose')}>{qr.ok ? 'OK' : 'FAIL'}</span> {qr.note}</p>}
        <h3 style={{ marginTop: 14 }}>Test Logs (this visit)</h3>
        {log.length ? <ul className="rules">{log.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="sub">Nothing run yet.</p>}</div>
    </div>
    <div className="card">
      <h2>Sample Test Cases</h2>
      <p className="sub">Each case is generated, then decoded back with the same logic, and its barcode is checked.</p>
      <div className="kpis" style={{ margin: '12px 0' }}>{[['g', 'tests', 'Total Tests', rows.length], ['p', 'check', 'Passed', pass], ['g', 'alert', 'Failed', rows.length - pass], ['p', 'clock', 'Last Run', ranAt ? ranAt.toLocaleTimeString('en-IN', { hour12: true, timeZone: 'Asia/Kolkata' }) : '—']].map(([c, i, l, v]) => <div className={'kpi ' + c} key={String(l)}><div className="kico"><Icon name={String(i)} size={26} /></div><div><small>{l}</small><b>{v}</b></div></div>)}</div>
      <div className="row"><button className="btn btn-primary btn-sm" onClick={runCodes}>Run tests again</button>
        <button className="btn btn-rose btn-sm" onClick={() => downloadCsv('av-test-cases.csv', ['Input', 'Expected', 'Generated', 'Decoded', 'Barcode', 'Result'], rows.map(r => [`${r.t.name} ${MONTH_NAMES[r.t.month - 1]} ${r.t.year} serial ${r.t.serial} rate ${r.t.rate}`, r.t.expected, r.generated, r.decoded ? `${r.decoded.itemName} ${r.decoded.monthName} ${r.decoded.fullYear} ${r.decoded.serial} ${r.decoded.rate}` : '', r.bcOk ? 'Reads back' : 'FAIL', r.pass ? 'PASS' : 'FAIL']))}>Export CSV</button></div>
      <p style={{ fontWeight: 700, margin: '14px 0', color: pass === rows.length ? '#1b7f55' : '#b3261e' }}>{pass} of {rows.length} test cases passed</p>
      <div className="tbl-wrap"><table><thead><tr><th>Input</th><th>Expected</th><th>Generated</th><th>Decoded back</th><th>Barcode</th><th>Result</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}><td>{r.t.name}, {MONTH_NAMES[r.t.month - 1]} {r.t.year}, Serial {r.t.serial}, {formatINR(r.t.rate)}</td>
            <td className="mono">{r.t.expected}</td><td className="mono">{r.generated}</td>
            <td>{r.decoded ? `${r.decoded.itemName}, ${r.decoded.monthName} ${r.decoded.fullYear}, ${r.decoded.serial}, ${formatINR(r.decoded.rate)}` : '—'}</td>
            <td style={{ fontWeight: 700, color: r.bcOk ? '#1b7f55' : '#b3261e' }}>{r.bcOk ? 'Reads back' : 'FAIL'}</td>
            <td><span className={'pill ' + (r.pass ? 'green' : 'rose')}>{r.pass ? 'PASS' : 'FAIL'}</span></td></tr>))}</tbody></table></div>
      <p className="sub" style={{ marginTop: 10 }}>The last three cases check 2-, 5- and 1-digit serial numbers. Two codes in the original brief had an extra digit: JNS112511104TH is tested as JNS11251041TH, and JKT122601015HH as JKT12260105HH.</p>
    </div>
  </>);
}
