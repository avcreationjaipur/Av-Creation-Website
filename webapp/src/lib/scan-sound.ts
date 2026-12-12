/** Shop-counter feedback after a scan: a beep (high = found, low double = problem) and an optional spoken line. Browser only. */
const KEY = { beep: 'av_beep', voice: 'av_voice' } as const;
const get = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const put = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* private mode */ } };
export const soundPrefs = () => ({ beep: get(KEY.beep, true), voice: get(KEY.voice, true) });
export const setSoundPref = (k: 'beep' | 'voice', v: boolean) => put(KEY[k], v);

let ctx: AudioContext | null = null;
function tone(freq: number, start: number, ms: number) {
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + start;
  o.type = 'square'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
}
function say(text: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text); const vs = speechSynthesis.getVoices();
  const v = vs.find(x => x.lang === 'hi-IN') ?? vs.find(x => x.lang === 'en-IN') ?? vs.find(x => x.lang.startsWith('en'));
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'hi-IN';
  u.rate = 0.95; speechSynthesis.cancel(); speechSynthesis.speak(u);
}
/** ok = code found; text = what to say (item name …). */
export function scanFeedback(ok: boolean, text: string) {
  const p = soundPrefs();
  try { if (p.beep) { if (ok) tone(1750, 0, 140); else { tone(320, 0, 160); tone(320, 0.22, 160); } } } catch { /* no audio */ }
  if (p.voice) setTimeout(() => { try { say(text); } catch { /* no voice */ } }, p.beep ? 250 : 0);
}
