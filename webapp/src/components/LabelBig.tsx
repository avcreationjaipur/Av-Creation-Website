'use client';
import { useMemo } from 'react';
import { labelHTML, type LabelRec } from '@/lib/core/label';
import { getPreset, linkOrigin, qrOpts, useLabelSettings } from '@/lib/label-client';

/** The label exactly as it will print (default size and settings), shown larger — scaled to fit its own physical size (mm), not one fixed zoom for every label preset. */
export function LabelBig({ rec }: { rec: LabelRec }) {
  const [s] = useLabelSettings();
  const p = getPreset(s);
  const prev = useMemo(() => labelHTML(rec, s.label, p, s.shopName, qrOpts(s), linkOrigin(s)), [rec, s, p]);
  const vw = typeof window === 'undefined' ? 360 : window.innerWidth;
  const target = Math.min(vw * 0.7, 300); // on-screen target width in px
  const zoom = Math.max(1, Math.min(4, target / (p.w * 3.78)));
  return (
    <div className="preview-stage small" style={{ marginTop: 10 }} aria-label={'Label ' + rec.code}>
      <div className="preview-zoom" style={{ zoom }} dangerouslySetInnerHTML={{ __html: prev.html }} />
    </div>
  );
}
