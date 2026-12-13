'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Icon } from './icons';
import { exitTv, isTv } from '@/lib/tv';

const SPEEDS = [10, 20, 30, 60];
const store = { get: (k: string, d: string) => { try { return sessionStorage.getItem(k) ?? d; } catch { return d; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } } };

/**
 * TV mode strip: every screen in turn (slideshow) with a running progress line, or pick one yourself.
 * Links lose their address while TV mode is on (no link preview at the bottom) but still open the screen.
 */
export function TvLayer({ pages }: { pages: { href: string; title: string }[] }) {
  const [on, setOn] = useState(false); const router = useRouter(); const path = usePathname();
  const [play, setPlay] = useState(true); const [sec, setSec] = useState(20); const [tick, setTick] = useState(0);
  useEffect(() => { setPlay(store.get('av_tv_play', '1') === '1'); setSec(Number(store.get('av_tv_sec', '20')) || 20); }, []);
  useEffect(() => { const f = () => setOn(isTv()); f(); window.addEventListener('av:tv', f); return () => window.removeEventListener('av:tv', f); }, []);
  useEffect(() => { const f = () => { if (!document.fullscreenElement && isTv()) exitTv(); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const idx = Math.max(0, pages.findIndex(p => path.startsWith(p.href)));
  const go = (i: number) => { const n = pages.length; if (!n) return; setTick(t => t + 1); router.push(pages[((i % n) + n) % n].href); };
  // slideshow: next screen after `sec` seconds; the line restarts on every screen change
  useEffect(() => { if (!on || !play || pages.length < 2) return; const t = setTimeout(() => go(idx + 1), sec * 1000); return () => clearTimeout(t); }, [on, play, sec, path, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!on) return; const t = setInterval(() => router.refresh(), 60_000); return () => clearInterval(t); }, [on, router]);
  useEffect(() => {
    if (!on) { document.querySelectorAll<HTMLElement>('[data-tv-href]').forEach(a => { a.setAttribute('href', a.dataset.tvHref!); delete a.dataset.tvHref; }); return; }
    const hide = () => document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(a => {
      const h = a.getAttribute('href')!; if (/^(https?:|tel:|mailto:)/.test(h) && !h.startsWith(location.origin)) return;
      a.dataset.tvHref = h; a.removeAttribute('href'); a.setAttribute('role', a.getAttribute('role') ?? 'link'); if (a.tabIndex < 0) a.tabIndex = 0;
    });
    hide(); const mo = new MutationObserver(hide); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    const click = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest<HTMLElement>('[data-tv-href]'); if (!a) return; e.preventDefault(); router.push(a.dataset.tvHref!); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { const a = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-tv-href]'); if (a) router.push(a.dataset.tvHref!); }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement as HTMLElement | null)?.tagName ?? '');
      if (!typing && e.key === 'ArrowRight') go(idx + 1); if (!typing && e.key === 'ArrowLeft') go(idx - 1);
    };
    document.addEventListener('click', click); document.addEventListener('keydown', key);
    return () => { mo.disconnect(); document.removeEventListener('click', click); document.removeEventListener('keydown', key); };
  }, [on, router, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null;
  return (
    <div className="tvstrip">
      <div className="tvrow">
        <button type="button" className="tvnav" aria-label="Previous screen" onClick={() => go(idx - 1)}>‹</button>
        <div className="tvchips">{pages.map((p, i) => <button type="button" key={p.href} className={i === idx ? 'on' : ''} onClick={() => go(i)}>{p.title}</button>)}</div>
        <button type="button" className="tvnav" aria-label="Next screen" onClick={() => go(idx + 1)}>›</button>
        <button type="button" className="tvplay" onClick={() => { const v = !play; setPlay(v); store.set('av_tv_play', v ? '1' : '0'); setTick(t => t + 1); }}>{play ? '⏸ Pause' : '▶ Play'}</button>
        <select aria-label="Seconds per screen" value={sec} onChange={e => { const v = Number(e.target.value); setSec(v); store.set('av_tv_sec', String(v)); setTick(t => t + 1); }}>{SPEEDS.map(s => <option key={s} value={s}>{s} sec</option>)}</select>
        <button type="button" className="tvx" onClick={() => exitTv()}><Icon name="close" size={14} /> Exit TV</button>
      </div>
      <div className="tvline"><i key={path + tick + (play ? 'p' : 's')} style={play && pages.length > 1 ? { animationDuration: sec + 's' } : { animation: 'none', width: 0 }} /></div>
    </div>
  );
}
