'use client';
import { useState } from 'react';
import { barcodeSVG, type DecodeResult } from '@/lib/core/coding';
import { formatINR } from '@/lib/core/helpers';

export function DecodeForm() {
  const [code, setCode] = useState('');
  const [res, setRes] = useState<DecodeResult | null>(null);
  async function decode(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/decode?code=' + encodeURIComponent(code));
    setRes(r.ok ? await r.json() : { ok: false, errors: ['Could not decode (are you signed in?)'] });
  }
  return (
    <div className="card max-w-xl space-y-3">
      <form onSubmit={decode} className="flex gap-2">
        <input className="inp" placeholder="e.g. JKT1226125HH" value={code} onChange={e => setCode(e.target.value)} autoCapitalize="characters" />
        <button className="btn">Decode</button>
      </form>
      {res && !res.ok && <p role="alert" className="text-red-700">{res.errors.join(' ')}</p>}
      {res && res.ok && (
        <div className="space-y-2">
          <dl className="grid grid-cols-2 gap-1 text-sm">
            <dt>Item</dt><dd>{res.data.itemName ?? '(unknown)'} ({res.data.itemCode})</dd>
            <dt>Month / Year</dt><dd>{res.data.monthName} {res.data.fullYear}</dd>
            <dt>Serial</dt><dd>{res.data.serial}</dd>
            <dt>Rate code</dt><dd>{res.data.rateCode}</dd>
            <dt>Rate</dt><dd>{formatINR(res.data.rate)}</dd>
          </dl>
          <div dangerouslySetInnerHTML={{ __html: barcodeSVG(res.data.code, 0.4, 14) }} />
        </div>
      )}
    </div>
  );
}
