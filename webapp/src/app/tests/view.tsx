'use client';
import { useState } from 'react';
import { MONTH_NAMES } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';
import { runCodeTests } from '@/lib/core/cases';

export function TestsView() {
  const [rows, setRows] = useState(() => runCodeTests());
  const pass = rows.filter(r => r.pass).length;
  return (
    <div className="card">
      <h2>Sample Test Cases</h2>
      <p className="sub">Each case is generated, then decoded back with the same logic, and its barcode is checked.</p>
      <button className="btn btn-ghost btn-sm" onClick={() => setRows(runCodeTests())}>Run tests again</button>
      <p style={{ fontWeight: 700, margin: '14px 0', color: pass === rows.length ? '#1b7f55' : '#b3261e' }}>{pass} of {rows.length} test cases passed</p>
      <div className="tbl-wrap"><table><thead><tr><th>Input</th><th>Expected</th><th>Generated</th><th>Decoded back</th><th>Barcode</th><th>Result</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}><td>{r.t.name}, {MONTH_NAMES[r.t.month - 1]} {r.t.year}, Serial {r.t.serial}, {formatINR(r.t.rate)}</td>
            <td className="mono">{r.t.expected}</td><td className="mono">{r.generated}</td>
            <td>{r.decoded ? `${r.decoded.itemName}, ${r.decoded.monthName} ${r.decoded.fullYear}, ${r.decoded.serial}, ${formatINR(r.decoded.rate)}` : '—'}</td>
            <td style={{ fontWeight: 700, color: r.bcOk ? '#1b7f55' : '#b3261e' }}>{r.bcOk ? 'Reads back' : 'FAIL'}</td>
            <td style={{ fontWeight: 700, color: r.pass ? '#1b7f55' : '#b3261e' }}>{r.pass ? 'PASS' : 'FAIL'}</td></tr>))}</tbody></table></div>
      <p className="sub" style={{ marginTop: 10 }}>The last three cases check 2-, 5- and 1-digit serial numbers. Two codes in the original brief had an extra digit: JNS112511104TH is tested as JNS11251041TH, and JKT122601015HH as JKT12260105HH.</p>
    </div>
  );
}
