/** Download rows as a CSV file (opens in Excel). */
export function downloadCsv(name: string, head: string[], rows: (string | number | null)[][]): void {
  const line = (l: (string | number | null)[]) => l.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',');
  const blob = new Blob(['﻿' + [head, ...rows].map(line).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
