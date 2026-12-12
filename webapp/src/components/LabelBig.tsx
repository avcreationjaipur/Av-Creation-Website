'use client';
import { useMemo } from 'react';
import { labelHTML, type LabelRec } from '@/lib/core/label';
import { getPreset, linkOrigin, qrOpts, useLabelSettings } from '@/lib/label-client';

/** The label exactly as it will print (default size and settings), shown larger. */
export function LabelBig({ rec }: { rec: LabelRec }) {
  const [s] = useLabelSettings();
  const p = getPreset(s);
  const prev = useMemo(() => labelHTML(rec, s.label, p, s.shopName, qrOpts(s), linkOrigin(s)), [rec, s, p]);
  return (
    <div className="preview-stage small" style={{ marginTop: 10, minHeight: 200 }} aria-label={'Label ' + rec.code}>
      <div className="preview-zoom" style={{ zoom: 1.9 }} dangerouslySetInnerHTML={{ __html: prev.html }} />
    </div>
  );
}
