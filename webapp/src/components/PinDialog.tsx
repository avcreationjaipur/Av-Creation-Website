'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { Modal } from './Modal';
export function PinDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPin(''), 150); return () => clearTimeout(t); }, []); // wipe anything a browser auto-filled
  async function go() {
    setBusy(true);
    const r = await fetch('/api/pin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) });
    setBusy(false);
    if (r.ok) { onDone(); return; }
    setErr((await r.json().catch(() => ({}))).error ?? 'Could not unlock.'); setPin('');
  }
  return (
    <Modal title="Enter PIN" buttons={[{ text: 'Cancel', onClick: onCancel }, { text: busy ? 'Checking…' : 'Unlock', cls: 'btn-rose', onClick: go }]}>
      <input autoFocus type="text" name="av-pin-field" inputMode="numeric" maxLength={8} placeholder="PIN" autoComplete="off" autoCorrect="off" spellCheck={false} data-lpignore="true" data-1p-ignore="true" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter' && pin) go(); }} style={{ width: '100%', WebkitTextSecurity: 'disc' } as CSSProperties} />
      {err && <p className="hint err">{err}</p>}
    </Modal>
  );
}
