'use client';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';

interface Detector { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (o?: { formats: string[] }): Detector };

/** Camera barcode scanner (Code 128). Uses the browser's built-in BarcodeDetector (Chrome / Edge / Android). */
export function ScannerModal({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null); const [err, setErr] = useState('');
  useEffect(() => {
    let stream: MediaStream | null = null; let stop = false; let timer: ReturnType<typeof setTimeout>;
    (async () => {
      const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
      if (!Ctor) { setErr('This browser cannot scan with the camera. Use Chrome on Android or a computer, or a USB / Bluetooth scanner (type in the Scan box).'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { setErr('Camera is not available (it needs https).'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
      catch { setErr('Camera permission was not given. Allow the camera for this site and try again.'); return; }
      if (stop || !video.current) return;
      video.current.srcObject = stream; await video.current.play().catch(() => {});
      const det = new Ctor({ formats: ['code_128'] });
      const tick = async () => {
        if (stop || !video.current) return;
        try { const r = await det.detect(video.current); if (r[0]?.rawValue) { stop = true; onCode(r[0].rawValue.trim().toUpperCase()); return; } } catch { /* frame not ready */ }
        timer = setTimeout(tick, 200);
      };
      tick();
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, [onCode]);
  return (
    <Modal title="Scan barcode" buttons={[{ text: 'Close', onClick: onClose }]}>
      {err ? <p className="hint err">{err}</p> : <><video ref={video} playsInline muted style={{ width: '100%', borderRadius: 10, background: '#000', maxHeight: '50vh' }} /><p className="sub" style={{ marginTop: 8 }}>Hold the label steady in front of the camera.</p></>}
    </Modal>
  );
}
