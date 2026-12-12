'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Icon } from './icons';
import { exitTv, isTv } from '@/lib/tv';

/**
 * While TV mode is on: links lose their address (so the browser never shows a link preview at the bottom of the screen)
 * but still open the screen when clicked; a small Dashboard / Exit bar floats in the corner; the screen refreshes every minute.
 */
export function TvLayer() {
  const [on, setOn] = useState(false); const router = useRouter(); const path = usePathname();
  useEffect(() => { const f = () => setOn(isTv()); f(); window.addEventListener('av:tv', f); return () => window.removeEventListener('av:tv', f); }, []);
  useEffect(() => { const f = () => { if (!document.fullscreenElement && isTv()) exitTv(); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  useEffect(() => {
    if (!on) { document.querySelectorAll<HTMLElement>('[data-tv-href]').forEach(a => { a.setAttribute('href', a.dataset.tvHref!); delete a.dataset.tvHref; }); return; }
    const hide = () => document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(a => {
      const h = a.getAttribute('href')!; if (/^(https?:|tel:|mailto:)/.test(h) && !h.startsWith(location.origin)) return;
      a.dataset.tvHref = h; a.removeAttribute('href'); a.setAttribute('role', a.getAttribute('role') ?? 'link'); if (a.tabIndex < 0) a.tabIndex = 0;
    });
    hide(); const mo = new MutationObserver(hide); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    const click = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest<HTMLElement>('[data-tv-href]'); if (!a) return; e.preventDefault(); router.push(a.dataset.tvHref!); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Enter') { const a = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-tv-href]'); if (a) router.push(a.dataset.tvHref!); } };
    document.addEventListener('click', click); document.addEventListener('keydown', key);
    const t = setInterval(() => router.refresh(), 60_000);
    return () => { mo.disconnect(); document.removeEventListener('click', click); document.removeEventListener('keydown', key); clearInterval(t); };
  }, [on, router]);
  if (!on) return null;
  return (
    <div className="tvbar">
      {path !== '/dashboard' && <button type="button" onClick={() => router.push('/dashboard')}><Icon name="dashboard" size={16} /> Dashboard</button>}
      <button type="button" className="x" onClick={() => exitTv()}><Icon name="close" size={16} /> Exit TV</button>
    </div>
  );
}
