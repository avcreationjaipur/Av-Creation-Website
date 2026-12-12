'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { scanImage } from '@/lib/core/scanrow';

interface Detector { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (o?: { formats: string[] }): Detector };

/** Live camera scanner (Code 128 + QR) with Flash, Switch Camera and Full Screen. Uses the browser's BarcodeDetector when it has one (Android Chrome, Mac); otherwise a built-in reader that reads Code 128 barcodes only (no QR) in any browser with a camera. */
export function CameraScanner({ onCode, height = 300 }: { onCode: (code: string) => void; height?: number }) {
  const video = useRef<HTMLVideoElement>(null); const wrap = useRef<HTMLDivElement>(null); const track = useRef<MediaStreamTrack | null>(null);
  const cb = useRef(onCode); cb.current = onCode;
  const [err, setErr] = useState(''); const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [torch, setTorch] = useState(false); const [torchOk, setTorchOk] = useState(false);
  useEffect(() => {
    let stream: MediaStream | null = null; let stop = false; let timer: ReturnType<typeof setTimeout>;
    setErr(''); setTorch(false); setTorchOk(false);
    (async () => {
      const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
      if (!navigator.mediaDevices?.getUserMedia) { setErr('Camera is not available (it needs https).'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false }); }
      catch { setErr('Camera permission was not given. Allow the camera for this site and try again.'); return; }
      if (stop || !video.current) { stream.getTracks().forEach(t => t.stop()); return; }
      track.current = stream.getVideoTracks()[0] ?? null;
      try { const caps = (track.current?.getCapabilities?.() ?? {}) as { torch?: boolean }; setTorchOk(!!caps.torch); } catch { /* no torch info */ }
      video.current.srcObject = stream; await video.current.play().catch(() => {});
      let det: Detector | null = null;
      if (Ctor) {
        let formats = ['code_128', 'qr_code'];
        try { const sup = await (Ctor as unknown as { getSupportedFormats?: () => Promise<string[]> }).getSupportedFormats?.(); if (sup) formats = formats.filter(f => sup.includes(f)); } catch { /* keep default */ }
        det = new Ctor({ formats: formats.length ? formats : ['code_128'] });
      }
      const cv = document.createElement('canvas'); const cx = cv.getContext('2d', { willReadFrequently: true });
      let last = '', lastAt = 0;
      const found = (v: string | undefined) => { if (v && (v !== last || Date.now() - lastAt > 2500)) { last = v; lastAt = Date.now(); cb.current(v); } };
      const tick = async () => {
        if (stop || !video.current) return;
        try {
          if (det) { const r = await det.detect(video.current); found(r[0]?.rawValue?.trim().toUpperCase()); }
          else if (cx && video.current.videoWidth) { const k = Math.min(1, 960 / video.current.videoWidth); cv.width = Math.round(video.current.videoWidth * k); cv.height = Math.round(video.current.videoHeight * k); cx.drawImage(video.current, 0, 0, cv.width, cv.height); const im = cx.getImageData(0, 0, cv.width, cv.height); found(scanImage(im.data, cv.width, cv.height)?.toUpperCase()); }
        } catch { /* frame not ready */ }
        timer = setTimeout(tick, det ? 250 : 200);
      };
      tick();
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); track.current = null; };
  }, [facing]);
  async function flash() { const t = track.current; if (!t) return; try { await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); } catch { setErr('Flash is not supported on this camera.'); } }
  function full() { const el = wrap.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => setErr('Full screen is not allowed here.')); }
  return (
    <div className="camscan" ref={wrap}>
      <div className="camview" style={{ height }}>
        {err ? <p className="hint err" style={{ padding: 16, color: '#fff' }}>{err}</p> : <>
          <video ref={video} playsInline muted />
          <div className="camframe"><i /><i /><i /><i /><span /></div></>}
      </div>
      <div className="camctl">
        <button type="button" className="btn btn-ghost btn-sm" disabled={!torchOk} title={torchOk ? 'Turn flash on or off' : 'This camera has no flash control'} onClick={flash}><Icon name="bolt" size={16} /> Flash{torch ? ' (on)' : ''}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFacing(facing === 'environment' ? 'user' : 'environment')}><Icon name="refresh" size={16} /> Switch Camera</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={full}><Icon name="scan" size={16} /> Full Screen</button>
      </div>
    </div>
  );
}
