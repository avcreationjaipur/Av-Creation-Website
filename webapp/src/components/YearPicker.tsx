'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

/** Year field with a pop-up year calendar (12 years per page). Value is the full year as text, e.g. "2026". */
export function YearPicker({ id, value, onChange, min = 2000, max = 2099 }: { id?: string; value: string; onChange: (y: string) => void; min?: number; max?: number }) {
  const cur = new Date().getFullYear(); const sel = Number(value) || cur;
  const [open, setOpen] = useState(false); const [start, setStart] = useState(sel - (sel % 12));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', off);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', off); };
  }, [open]);
  const years = Array.from({ length: 12 }, (_, i) => start + i);
  return (
    <div className="yp" ref={box}>
      <button id={id} type="button" className="yp-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setStart(sel - (sel % 12)); setOpen(o => !o); }}>
        <span>{sel} <small>({String(sel).slice(2)})</small></span><Icon name="calendar" size={18} />
      </button>
      {open && <div className="yp-pop" role="dialog" aria-label="Choose year">
        <div className="yp-head">
          <button type="button" aria-label="Earlier years" disabled={start <= min} onClick={() => setStart(s => s - 12)}>‹</button>
          <b>{start} – {start + 11}</b>
          <button type="button" aria-label="Later years" disabled={start + 11 >= max} onClick={() => setStart(s => s + 12)}>›</button>
        </div>
        <div className="yp-grid">{years.map(y => (
          <button type="button" key={y} disabled={y < min || y > max} className={(y === sel ? 'on ' : '') + (y === cur ? 'now' : '')} onClick={() => { onChange(String(y)); setOpen(false); }}>{y}</button>))}
        </div>
        <button type="button" className="yp-today" onClick={() => { onChange(String(cur)); setOpen(false); }}>This year ({cur})</button>
      </div>}
    </div>
  );
}
