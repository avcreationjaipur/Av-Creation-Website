/** Shop-counter beep after a scan: one high beep = found, two low beeps = problem. Browser only. */
const KEY = 'av_beep';
export const beepOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const setBeepOn = (v: boolean) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode */ } };

let ctx: AudioContext | null = null;
function tone(freq: number, start: number, ms: number) {
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + start;
  o.type = 'square'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
}
export function scanBeep(ok: boolean) {
  if (!beepOn()) return;
  try { if (ok) tone(1750, 0, 140); else { tone(320, 0, 160); tone(320, 0.22, 160); } } catch { /* no audio */ }
}
