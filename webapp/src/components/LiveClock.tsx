'use client';
import { useEffect, useState } from 'react';

/** Digital clock for the dashboard (India time). Shows nothing until the browser takes over, so server and browser never disagree. */
export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const z = { timeZone: 'Asia/Kolkata' } as const;
  const parts = now ? new Intl.DateTimeFormat('en-IN', { ...z, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).formatToParts(now) : [];
  const p = (t: string) => parts.find(x => x.type === t)?.value ?? '--';
  return (
    <div className="lclock" aria-live="off" aria-label={now ? now.toLocaleString('en-IN', z) : 'Clock'}>
      <div className="lc-time"><span>{p('hour')}</span><i>:</i><span>{p('minute')}</span><small>{p('second')}</small><em>{p('dayPeriod').toUpperCase()}</em></div>
      <div className="lc-date">{now ? now.toLocaleDateString('en-IN', { ...z, weekday: 'long' }) + ' · ' + now.toLocaleDateString('en-IN', { ...z, day: '2-digit', month: 'short', year: 'numeric' }) : ' '}</div>
    </div>
  );
}
