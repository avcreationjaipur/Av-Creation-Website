'use client';
import { useMemo, useState } from 'react';
import { labelHTML, presetName, type LabelRec } from '@/lib/core/label';
import { allPresets, getPreset, linkOrigin, printLabels, qrOpts, useLabelSettings } from '@/lib/label-client';

/** Label preview + size + copies + PRINT button (same layout as the original "Print label" panel). */
export function PrintPanel({ rec, className = 'printpanel show' }: { rec: LabelRec; className?: string }) {
  const [s] = useLabelSettings();
  const [preset, setPreset] = useState(''); const [copies, setCopies] = useState('1'); const [msg, setMsg] = useState('');
  const p = getPreset(s, preset || undefined);
  const prev = useMemo(() => labelHTML(rec, s.label, p, s.shopName, qrOpts(s), linkOrigin(s)), [rec, s, p]);
  return (
    <div className={className}>
      <h3 style={{ marginTop: 0 }}>Print label</h3>
      <div className="pp-grid">
        <div><div className="preview-stage small"><div className="preview-zoom" dangerouslySetInnerHTML={{ __html: prev.html }} /></div>
          {prev.warn.map(w => <div className="warnline" key={w}>{w}</div>)}</div>
        <div>
          <div className="field"><label htmlFor="pSize">Label size</label>
            <select id="pSize" value={preset || s.defaultPreset} onChange={e => setPreset(e.target.value)}>
              {allPresets(s).map(x => <option key={x.id} value={x.id}>{presetName(x)} · {x.cols} across{x.id === s.defaultPreset ? ' (default)' : ''}</option>)}</select></div>
          <div className="field" style={{ marginTop: 10 }}><label htmlFor="pCopies">Number of labels</label>
            <input id="pCopies" inputMode="numeric" maxLength={4} value={copies} onChange={e => setCopies(e.target.value.replace(/\D/g, ''))} autoComplete="off" /></div>
          <button className="btn btn-primary btn-big" style={{ marginTop: 12 }} onClick={() => setMsg(printLabels([{ rec, copies: parseInt(copies, 10) || 1 }], s, preset || undefined) ? '' : 'Nothing to print')}>PRINT LABEL</button>
          <div className="hint">{msg || 'MRP shows on the label only if the MRP line is on in Label & Barcode Settings.'}</div>
          <PrinterHelp />
        </div>
      </div>
    </div>
  );
}

/** One-time printer setup for the shop's TVS LP46 Dlite (50 × 25 mm labels). A web page cannot change printer settings itself. */
export function PrinterHelp() {
  return (
    <details className="prhelp"><summary>Printer setup (TVS LP46 Dlite · 50×25 mm) – one time</summary>
      <ol>
        <li><b>Print window:</b> Destination = TVS printer (or Save as PDF) · Margins = <b>None</b> · Scale = <b>100 / Default</b> · Headers and footers = off.</li>
        <li><b>Printing a saved PDF</b> (Adobe): choose <b>Actual size</b>, not Fit. Fit shrinks the label to 99% and the barcode can stop scanning.</li>
        <li><b>Printer Properties → Page Setup:</b> Stock 50×25 mm, Portrait.</li>
        <li><b>Graphics:</b> 8 dpmm (203 dpi) · Dithering <b>None</b> (sharper text than Halftone) · Monochrome.</li>
        <li><b>Stock:</b> Labels With Gaps, gap 3 mm. Print method: <b>Thermal Transfer</b> only if a ribbon is fitted; without ribbon choose <b>Direct Thermal</b>.</li>
        <li>Saved PDFs get their own name every time (AV-Label_code_date_time).</li>
      </ol>
    </details>
  );
}
