/** Small stroke icons (24x24 grid) used by the sidebar and the dashboard. */
const P: Record<string, string> = {
  dashboard: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  generate: 'M4 5v14M7 5v14M11 5v14M14 5v14M18 5v14M20 5v14',
  bulk: 'M5 4h14v6H5zM5 14h14v6H5z',
  decode: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M8 9v6M12 9v6M16 9v6',
  stock: 'M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10',
  records: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  labels: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  items: 'M4 6h16M4 12h16M4 18h10',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  tests: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3',
  check: 'M5 12l4 4 10-10',
  users: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21c0-4 4-6 8-6s8 2 8 6',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z',
  scan: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  rupee: 'M7 5h10M7 9h10M7 5c6 0 6 8 0 8h-1l8 7',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  alert: 'M12 4l10 17H2zM12 10v5M12 18h.01',
  in: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  out: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  trophy: 'M8 4h8v6a4 4 0 01-8 0zM8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4M12 14v4M8 20h8',
  help: 'M4 14v-2a8 8 0 0116 0v2M4 14h3v5H4zM17 14h3v5h-3z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chev: 'M6 9l6 6 6-6',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? P.dashboard} /></svg>;
}
