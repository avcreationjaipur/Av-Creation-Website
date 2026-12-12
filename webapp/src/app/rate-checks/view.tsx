'use client';
import { formatINR } from '@/lib/core/helpers';
import { runRateTests } from '@/lib/core/cases';

export function RateChecksView() {
  const rows = runRateTests(); const pass = rows.filter(r => r.pass).length;
  return (
    <div className="card">
      <h2>Rate Code Checks</h2>
      <p className="sub">Every example rate is encoded with BLACKSMITH and decoded back.</p>
      <p style={{ fontWeight: 700, margin: '14px 0', color: pass === rows.length ? '#1b7f55' : '#b3261e' }}>{pass} of {rows.length} rate checks passed</p>
      <div className="tbl-wrap"><table><thead><tr><th>Rate</th><th>Expected</th><th>Encoded</th><th>Decoded</th><th>Result</th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.t.rate}><td>{formatINR(r.t.rate)}</td><td className="mono">{r.t.expected}</td><td className="mono">{r.enc}</td><td>{formatINR(r.dec)}</td>
            <td style={{ fontWeight: 700, color: r.pass ? '#1b7f55' : '#b3261e' }}>{r.pass ? 'PASS' : 'FAIL'}</td></tr>))}</tbody></table></div>
      <p className="sub" style={{ marginTop: 10 }}>Two rates in the original brief broke the chart: ₹185 is 1IK (not 1SK, since 8 = I), and ₹2501 is 2KHB (not 2HHB, since 5 = K).</p>
    </div>
  );
}
