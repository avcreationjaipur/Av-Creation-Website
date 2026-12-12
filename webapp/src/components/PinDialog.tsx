'use client';
import { useState } from 'react';
import { Modal } from './Modal';
export function PinDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const r = await fetch('/api/pin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) });
    setBusy(false);
    if (r.ok) { onDone(); return; }
    setErr((await r.json().catch(() => ({}))).error ?? 'Could not unlock.'); setPin('');
  }
  return (
    <Modal title="Enter PIN" buttons={[{ text: 'Cancel', onClick: onCancel }, { text: busy ? 'Checking…' : 'Unlock', cls: 'btn-rose', onClick: go }]}>
      <input autoFocus type="password" inputMode="numeric" maxLength={8} placeholder="PIN" autoComplete="off" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter' && pin) go(); }} style={{ width: '100%' }} />
      {err && <p className="hint err">{err}</p>}
    </Modal>
  );
}
