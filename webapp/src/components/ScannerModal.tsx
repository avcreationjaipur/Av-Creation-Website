'use client';
import { Modal } from './Modal';
import { CameraScanner } from './CameraScanner';

/** Camera scanner in a pop-up (used by the top-bar scan button). */
export function ScannerModal({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  return (
    <Modal title="Scan barcode" buttons={[{ text: 'Close', onClick: onClose }]}>
      <CameraScanner onCode={onCode} height={300} />
      <p className="sub" style={{ marginTop: 8 }}>Hold the label steady in front of the camera.</p>
    </Modal>
  );
}
