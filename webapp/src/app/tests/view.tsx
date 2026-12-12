'use client';
import { useState } from 'react';
import { MONTH_NAMES } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { runCodeTests } from '@/lib/core/cases';
import { Icon } from '@/components/icons';
import { downloadCsv } from '@/lib/csv';

export function TestsView() {
  const [rows, setRows] = useState(() => runCodeTests());
  const pass = rows.filter(r => r.pass).length;
  return (
    <div className="card">
      <h2>Sample Test Cases</h2>
      <p className="sub">Each case is generated, then decoded back with the same logic, and its barcode is checked.</p>
      <div className="kpis" style={{ margin: '12px 0' }}>{[['g', 'tests', 'Total Cases', rows.length], ['p', 'check', 'Passed', pass], ['g', 'alert', 'Failed', rows.length - pass]].map(([c, i, l, v]) => <div className={'kpi ' + c} key={String(l)}><div className="kico"><Icon name={String(i)} size={26} /></div><div><small>{l}</small><b>{v}</b></div></div>)}</div>
      <div className="row"><button className="btn btn-primary btn-sm" onClick={() => setRows(runCodeTests())}>Run tests again</button>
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
  );
}
