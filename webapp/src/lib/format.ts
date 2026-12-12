/** Small display helpers shared by the screens (India time). */
export const IST = 5.5 * 3600 * 1000, DAY = 86400000;
/** 13 Dec 2026, 03:45 am */
export const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
/** 13 Dec, 03:45 am */
export const whenShort = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
/** YYYY-MM-DD of an India day */
export const ymd = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
export const initials = (n: string) => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
