/** Print / Save-as-PDF for table reports (Saved Codes, Stock). Uses the same hidden #printArea as label printing. */
import { reportPdfName, withTitle } from './print-name';
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

export function printReport(title: string, head: string[], rows: (string | number)[][], shop: string): void {
  const style = document.getElementById('printPageStyle'), area = document.getElementById('printArea');
  if (!style || !area) return;
  const when = new Date().toLocaleString('en-IN');
  style.textContent = '@page{size:A4 landscape;margin:10mm}';
  area.innerHTML = `<div style="font-family:system-ui,Arial,sans-serif;color:#000"><h2 style="margin:0 0 2px">${esc(shop)} – ${esc(title)}</h2><div style="font-size:11px;margin-bottom:8px">${esc(when)} · ${rows.length} rows</div>` +
    `<table style="border-collapse:collapse;width:100%;font-size:11px"><thead><tr>${head.map(h => `<th style="text-align:left;border-bottom:2px solid #000;padding:3px 6px">${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(r => `<tr>${r.map(c => `<td style="border-bottom:1px solid #bbb;padding:3px 6px">${esc(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
  setTimeout(() => withTitle(reportPdfName(title), () => { try { window.print(); } catch { alert('Printing is blocked here. Open this page directly in Google Chrome and try again.'); } }), 60);
}
