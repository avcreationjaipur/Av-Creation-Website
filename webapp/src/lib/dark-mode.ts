'use client';
/**
 * Light/dark mode switch with the circular "wipe" reveal (expands from the button you clicked),
 * built on the standard View Transition API pattern. Client-only: nothing here runs on the server.
 * The choice is a per-device preference (localStorage), separate from the shop's own Company & Theme
 * colours in Settings — dark mode only inverts the page chrome (backgrounds/text), the brand colours stay.
 */
export type ThemeMode = 'light' | 'dark';
const KEY = 'av_dark';

export function getStoredMode(): ThemeMode {
  try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}
function setStoredMode(m: ThemeMode): void { try { localStorage.setItem(KEY, m); } catch { /* private mode / blocked storage */ } }
export function applyMode(m: ThemeMode): void { document.documentElement.setAttribute('data-theme', m); }

/**
 * Switches mode. If a click origin element is given (and the browser supports it, and the person
 * hasn't asked for reduced motion), the new mode is revealed as a circle expanding from that element;
 * otherwise it just switches instantly.
 */
export function wipeToMode(mode: ThemeMode, origin?: Element | null): void {
  const change = () => { setStoredMode(mode); applyMode(mode); };
  const supportsVT = typeof document !== 'undefined' && 'startViewTransition' in document;
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!origin || !supportsVT || reduced) { change(); return; }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (document as any).startViewTransition(change).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 620, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
}
