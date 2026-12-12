/** TV mode (browser only): full screen, menu / top bar hidden. Stays on while moving between screens. */
export const isTv = () => typeof document !== 'undefined' && document.documentElement.classList.contains('tv');
const fire = () => window.dispatchEvent(new Event('av:tv'));
export async function enterTv() {
  document.documentElement.classList.add('tv'); try { sessionStorage.setItem('av_tv', '1'); } catch { /* private mode */ } fire();
  try { await document.documentElement.requestFullscreen?.(); } catch { /* full screen refused: the TV layout still works */ }
}
export async function exitTv() {
  document.documentElement.classList.remove('tv'); try { sessionStorage.removeItem('av_tv'); } catch { /* ignore */ } fire();
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
}
