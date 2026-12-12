'use client';
import { useState } from 'react';
import { DIGIT_TO_LETTER, decodeRate, encodeRate, isValidRate } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';

export function ChartView({ unlocked, blocked }: { unlocked: boolean; blocked: boolean }) {
  const [rate, setRate] = useState(''); const [rc, setRc] = useState('');
  if (blocked) return <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}><h2>BLACKSMITH Rate Chart</h2><p className="sub">Your role is not allowed to see the rate chart. Ask the Owner.</p></div>;
  if (!unlocked) return (
    <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
      <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#fbe6ea', margin: '0 auto 16px', display: 'grid', placeItems: 'center', fontSize: 34 }} aria-hidden>🔒</div>
      <h2>BLACKSMITH Rate Chart is locked</h2>
      <p className="sub">Enter your PIN to see the secret rate chart.</p>
      <button className="btn btn-rose" onClick={() => window.dispatchEvent(new Event('av:askpin'))}>Enter PIN</button>
    </div>
  );
  const ok = isValidRate(rate);
  const rcOk = /^[1-9][HBLACKSMIT]+$/.test(rc); let back = ''; if (rcOk) { try { back = formatINR(decodeRate(rc)); } catch { back = ''; } }
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>BLACKSMITH Rate Chart</h2>
        <button className="btn btn-outline btn-sm" onClick={async () => { await fetch('/api/pin', { method: 'DELETE' }); window.location.reload(); }}>Lock now</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(60px,1fr))', gap: 10, margin: '14px 0' }}>
        {Object.entries(DIGIT_TO_LETTER).map(([d, l]) => (
          <div key={d} style={{ borderRadius: 10, overflow: 'hidden', textAlign: 'center', border: '1px solid #f0d6dc' }}>
            <div style={{ background: '#0f3d2e', color: '#fff', fontWeight: 700, padding: '8px 0' }}>{d}</div>
            <div style={{ background: '#fbe6ea', color: '#a3405d', fontFamily: 'monospace', fontWeight: 700, fontSize: 20, padding: '10px 0' }}>{l}</div>
          </div>))}
      </div>
      <p style={{ textAlign: 'center', letterSpacing: '.7em', fontFamily: 'monospace', fontWeight: 700, color: '#0f3d2e' }}>B L A C K S M I T H</p>
      <div className="msg info show" style={{ background: '#fff7e0', borderColor: '#f0dfa8', color: '#7a5a10' }}>Rule: the <b>first digit</b> of the rate always stays a number. Only the remaining digits are converted. ₹500 → 5HH · ₹240 → 2CH · ₹2501 → 2KHB</div>
      <div className="field" style={{ marginTop: 14 }}><label htmlFor="cTry">Try a rate</label>
        <div className="row" style={{ alignItems: 'center' }}>
          <div className="rupee" style={{ maxWidth: 250 }}><span>₹</span><input id="cTry" inputMode="numeric" maxLength={9} placeholder="500" autoComplete="off" value={rate} onChange={e => setRate(e.target.value.replace(/\D/g, ''))} /></div>
          <span className="chip-code" style={{ minWidth: 40, textAlign: 'center' }} title={ok ? formatINR(Number(rate)) : 'Enter a rate of ₹10 or more'}>{ok ? encodeRate(rate) : '−'}</span>
        </div></div>
      <div className="field" style={{ marginTop: 14 }}><label htmlFor="cBack">Read a rate code <small>(first digit + letters, e.g. 5HH)</small></label>
        <div className="row" style={{ alignItems: 'center' }}>
          <input id="cBack" style={{ maxWidth: 250 }} maxLength={10} placeholder="5HH" autoComplete="off" value={rc} onChange={e => setRc(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} />
          <span className="chip-code" style={{ minWidth: 60, textAlign: 'center' }}>{rcOk && back ? back : '−'}</span>
        </div></div>
    </div>
  );
}
