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
        </div>
      </div>
    </div>
  );
}
