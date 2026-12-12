'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './icons';

/** TV mode: full screen, menu and top bar hidden, numbers refresh every minute. Esc (or the button) leaves it. */
export function TvMode() {
  const [on, setOn] = useState(false); const router = useRouter();
  const set = useCallback((v: boolean) => { setOn(v); document.documentElement.classList.toggle('tv', v); }, []);
  const toggle = async () => {
    if (!on) { set(true); try { await document.documentElement.requestFullscreen?.(); } catch { /* full screen refused: TV layout still works */ } }
    else { set(false); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); }
  };
  useEffect(() => {
    const f = () => { if (!document.fullscreenElement) set(false); };
    document.addEventListener('fullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.documentElement.classList.remove('tv'); };
  }, [set]);
  useEffect(() => { if (!on) return; const t = setInterval(() => router.refresh(), 60_000); return () => clearInterval(t); }, [on, router]);
  return <button type="button" className={'btn ' + (on ? 'btn-rose' : 'btn-soft') + ' tvbtn'} onClick={toggle} title={on ? 'Leave TV mode (Esc)' : 'Full screen TV mode'}>
    <Icon name={on ? 'close' : 'eye'} size={16} /> {on ? 'Exit TV mode' : 'TV mode'}</button>;
}
