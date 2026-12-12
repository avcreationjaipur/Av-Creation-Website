import { headers } from 'next/headers';
import { db } from './db/prisma';

/** "Chrome 131 · Windows" style summary from a User-Agent string. */
export function deviceOf(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const br = /Edg\/([\d]+)/.exec(ua) ? ['Edge', RegExp.$1] : /OPR\/([\d]+)/.exec(ua) ? ['Opera', RegExp.$1] : /Chrome\/([\d]+)/.exec(ua) ? ['Chrome', RegExp.$1] : /Firefox\/([\d]+)/.exec(ua) ? ['Firefox', RegExp.$1] : /Version\/([\d]+).*Safari/.exec(ua) ? ['Safari', RegExp.$1] : null;
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  const out = [br ? br[0] + ' ' + br[1] : null, os].filter(Boolean).join(' · ');
  return (out || ua).slice(0, 250);
}

export async function audit(userId: string | null, action: string, detail?: unknown): Promise<void> {
  let ip: string | null = null, device: string | null = null;
  try { const h = await headers(); ip = (h.get('x-forwarded-for')?.split(',')[0] || h.get('x-real-ip') || '').trim().slice(0, 64) || null; device = deviceOf(h.get('user-agent')); } catch { /* outside a request */ }
  const base = { userId, action, detail: detail === undefined ? null : JSON.stringify(detail) };
  try { await db.auditLog.create({ data: { ...base, ip, device } }); }
  catch { await db.auditLog.create({ data: base }); } // e.g. the ip/device columns are not there yet: never lose the entry
}
