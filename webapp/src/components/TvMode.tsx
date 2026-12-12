'use client';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { enterTv, exitTv, isTv } from '@/lib/tv';

/** Dashboard button that switches TV mode on / off (the TV layer in the Shell does the rest). */
export function TvMode() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(isTv()); f(); window.addEventListener('av:tv', f); return () => window.removeEventListener('av:tv', f); }, []);
  return <button type="button" className={'btn ' + (on ? 'btn-rose' : 'btn-soft') + ' tvbtn'} onClick={() => (on ? exitTv() : enterTv())} title={on ? 'Leave TV mode (Esc)' : 'Full screen TV mode'}>
    <Icon name={on ? 'close' : 'eye'} size={16} /> {on ? 'Exit TV mode' : 'TV mode'}</button>;
}
