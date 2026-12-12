'use client';
import { Icon } from './icons';
/** Dashboard tile that opens the camera scanner (handled in Shell). */
export function ScanTile({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event('av:scan'))}><Icon name="scan" size={26} /><span>Scan Barcode</span></button>;
}
