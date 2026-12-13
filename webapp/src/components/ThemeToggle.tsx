'use client';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { getStoredMode, applyMode, wipeToMode, type ThemeMode } from '@/lib/dark-mode';

/** Sun / moon pair in the sidebar – switches light/dark with a circular reveal from the button pressed. */
export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode | null>(null); // null until mounted, so we never render the wrong one for a split second
  useEffect(() => { const m = getStoredMode(); setMode(m); applyMode(m); }, []);
  if (!mode) return <div className="theme-toggle" aria-hidden="true" />; // same size, keeps layout stable
  const go = (m: ThemeMode) => (e: React.MouseEvent<HTMLButtonElement>) => { if (m === mode) return; setMode(m); wipeToMode(m, e.currentTarget); };
  return (
    <div className="theme-toggle" role="group" aria-label="Light or dark mode">
      <button type="button" className={mode === 'light' ? 'on' : ''} aria-pressed={mode === 'light'} title="Light mode" onClick={go('light')}><Icon name="sun" size={15} /></button>
      <button type="button" className={mode === 'dark' ? 'on' : ''} aria-pressed={mode === 'dark'} title="Dark mode" onClick={go('dark')}><Icon name="moon" size={15} /></button>
    </div>
  );
}
