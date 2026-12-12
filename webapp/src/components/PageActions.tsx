'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Puts buttons into the right side of the page header (the slot is drawn by Shell). */
export function PageActions({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => { setEl(document.getElementById('pha')); }, []);
  return el ? createPortal(children, el) : null;
}
