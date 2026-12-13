import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { cleanBrand } from '@/lib/theme';
import { audit } from '@/lib/audit';
import { getRateKey, addKeyVersion } from '@/lib/rate-key';
import { DEFAULT_KEY, mapFromKey } from '@/lib/core/coding';
import { canS } from '@/lib/auth/roles';
import { pinConfig, setPinOptions, rateRoles, setRateRoles, RATE_ROLE_CHOICES, scanOnlyRoles, lastRateOnlyRoles, setRoleList, rateAccess } from '@/lib/auth/pin';
import { BUILTIN_PRESETS, DEFAULT_PRESET_ID, DEFAULT_SHOP, mergeLabelCfg, presetPageW, QR_SIZES, validTemplate, type Preset, type Template } from '@/lib/core/label';
import type { Session } from '@/lib/auth/session';

const KEYS = ['shopName', 'defaultPreset', 'customPresets', 'label', 'qr', 'linkBarcode', 'templates', 'business', 'brand'] as const;

/**
 * The live rate key (letter <-> digit cipher) is only safe to hand out to someone who is actually
 * allowed to know a rate: either they're allowed to see existing rates (rateAccess, same PIN/role gate
 * used by /api/rate-key), or they're allowed to create new codes (record.create — they type the rate
 * in themselves to generate a label, so they already know it). A scan-only role never needs it, even
 * if some permission bit is ticked, since every other route already blocks it from doing anything else.
 */
async function rateKeyFor(s: Session): Promise<string | null> {
  if (!s.scanOnly && canS(s, 'record.create')) return getRateKey();
  return (await rateAccess(s)) === 'ok' ? getRateKey() : null;
}

const normQr = (v: unknown): { show: boolean; mm: number } => { const o = (v ?? {}) as { show?: unknown; mm?: unknown }; const mm = Number(o.mm); return { show: o.show === true, mm: (QR_SIZES as readonly number[]).includes(mm) ? mm : 12 }; };

async function load() {
  const rows = await db.setting.findMany({ where: { key: { in: [...KEYS] } } });
  const m: Record<string, unknown> = {};
  for (const r of rows) { try { m[r.key] = JSON.parse(r.value); } catch { /* ignore bad row */ } }
  const custom = Array.isArray(m.customPresets) ? (m.customPresets as Preset[]) : [];
  return { brand: cleanBrand(m.brand), shopName: typeof m.shopName === 'string' && m.shopName ? m.shopName : DEFAULT_SHOP, defaultPreset: typeof m.defaultPreset === 'string' ? m.defaultPreset : DEFAULT_PRESET_ID, customPresets: custom, templates: (Array.isArray(m.templates) ? (m.templates as unknown[]).filter(validTemplate) : []) as Template[], qr: normQr(m.qr), linkBarcode: m.linkBarcode === true, business: (m.business && typeof m.business === 'object' ? m.business : {}) as Record<string, string>, label: mergeLabelCfg(m.label as Record<string, unknown> | undefined) };
}

export const GET = route(async () => { const s = await requirePermission('record.read'); const c = await pinConfig(); return Response.json({ ...(await load()), rateKey: await rateKeyFor(s), hideRates: c.hideRates, autoLock: c.autoLock, rateRoles: await rateRoles(), scanOnlyRoles: await scanOnlyRoles(), lastRateOnlyRoles: await lastRateOnlyRoles() }); });

const validPreset = (p: unknown): p is Preset => {
  const x = p as Preset; const n = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  return !!x && typeof x.id === 'string' && /^c[\w-]{1,30}$/.test(x.id) && n(x.w, 10, 108) && n(x.h, 8, 300) && Number.isInteger(x.cols) && n(x.cols, 1, 4) && n(x.gap, 0, 20) && n(x.margin, 0, 20) && presetPageW(x) <= 108;
};

/** Partial update: any of shopName, defaultPreset, customPresets, label. */
export const PUT = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const set: Record<string, unknown> = {};
  if ('shopName' in b) { const v = String(b.shopName ?? '').trim().slice(0, 40); if (!v) return Response.json({ error: 'Shop name cannot be empty.' }, { status: 422 }); set.shopName = v; }
  if ('customPresets' in b) { if (!Array.isArray(b.customPresets) || !b.customPresets.every(validPreset)) return Response.json({ error: 'Invalid label size.' }, { status: 422 }); set.customPresets = b.customPresets; }
  if ('templates' in b) { if (!Array.isArray(b.templates) || b.templates.length > 20 || !b.templates.every(validTemplate)) return Response.json({ error: 'Invalid label template.' }, { status: 422 }); set.templates = b.templates; }
  if ('label' in b) { if (typeof b.label !== 'object' || b.label === null) return Response.json({ error: 'Invalid label settings.' }, { status: 422 }); set.label = mergeLabelCfg(b.label as Record<string, unknown>); }
  if ('brand' in b) set.brand = cleanBrand(b.brand); // company name, tagline, banner texts, theme
  if ('business' in b) { const o = (b.business ?? {}) as Record<string, unknown>; const t = (k: string, n: number) => String(o[k] ?? '').trim().slice(0, n); const em = t('email', 80); if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return Response.json({ error: 'Email address is not valid.' }, { status: 422 }); set.business = { gstin: t('gstin', 20), mobile: t('mobile', 20), email: em, address: t('address', 160) }; }
  if ('linkBarcode' in b) { if (typeof b.linkBarcode !== 'boolean') return Response.json({ error: 'Invalid value.' }, { status: 422 }); set.linkBarcode = b.linkBarcode; }
  if ('qr' in b) { const q = normQr(b.qr); set.qr = q; }
  if ('defaultPreset' in b) {
    const cur = await load(); const custom = (set.customPresets as Preset[] | undefined) ?? cur.customPresets;
    const tpls = ((set.templates as Template[] | undefined) ?? cur.templates).map(t => ({ id: 'tpl:' + t.id }));
    if (![...BUILTIN_PRESETS, ...custom, ...tpls].some(p => p.id === b.defaultPreset)) return Response.json({ error: 'Unknown label size.' }, { status: 422 });
    set.defaultPreset = b.defaultPreset;
  }
  if ('rateKey' in b) {
    if (!canS(s, 'user.manage')) return Response.json({ error: 'Only the Owner can change the rate letters.' }, { status: 403 });
    const k = String(b.rateKey ?? '').toUpperCase();
    if (!mapFromKey(k)) return Response.json({ error: 'Rate letters must be 10 different capital letters (one for each digit 0 to 9).' }, { status: 422 });
    const before = await getRateKey();
    if (k !== before) await addKeyVersion(k, s.uid);
    await db.setting.upsert({ where: { key: 'rateKey' }, update: { value: JSON.stringify(k) }, create: { key: 'rateKey', value: JSON.stringify(k) } });
    await audit(s.uid, 'rates.key', { from: before === DEFAULT_KEY ? 'BLACKSMITH' : 'custom', to: k === DEFAULT_KEY ? 'BLACKSMITH' : 'custom' });
  }
  if ('rateRoles' in b) {
    if (!canS(s, 'user.manage')) return Response.json({ error: 'Only the Owner can change who sees rates.' }, { status: 403 });
    const r = b.rateRoles; if (!Array.isArray(r) || !r.every(x => (RATE_ROLE_CHOICES as readonly string[]).includes(x as string))) return Response.json({ error: 'Invalid roles.' }, { status: 422 });
    await setRateRoles(r as string[]); await audit(s.uid, 'rates.roles', { roles: r });
  }
  for (const k of ['scanOnlyRoles', 'lastRateOnlyRoles'] as const) if (k in b) {
    if (!canS(s, 'user.manage')) return Response.json({ error: 'Only the Owner can change role access.' }, { status: 403 });
    const r = b[k]; if (!Array.isArray(r) || !r.every(x => (RATE_ROLE_CHOICES as readonly string[]).includes(x as string))) return Response.json({ error: 'Invalid roles.' }, { status: 422 });
    await setRoleList(k, r as string[]); await audit(s.uid, 'roles.' + k, { roles: r });
  }
  const po: { hideRates?: boolean; autoLock?: number } = {};
  if ('hideRates' in b) { if (typeof b.hideRates !== 'boolean') return Response.json({ error: 'Invalid value.' }, { status: 422 }); po.hideRates = b.hideRates; }
  if ('autoLock' in b) { const a = Number(b.autoLock); if (!Number.isInteger(a) || a < 1 || a > 120) return Response.json({ error: 'Auto-lock must be 1 to 120 minutes.' }, { status: 422 }); po.autoLock = a; }
  if (Object.keys(po).length) { await setPinOptions(po); set.pinOptions = po; }
  for (const [key, v] of Object.entries(set).filter(([k]) => k !== 'pinOptions')) await db.setting.upsert({ where: { key }, update: { value: JSON.stringify(v) }, create: { key, value: JSON.stringify(v) } });
  await audit(s.uid, 'settings.update', { keys: Object.keys(set) });
  const c = await pinConfig(); return Response.json({ ...(await load()), rateKey: await rateKeyFor(s), hideRates: c.hideRates, autoLock: c.autoLock, rateRoles: await rateRoles(), scanOnlyRoles: await scanOnlyRoles(), lastRateOnlyRoles: await lastRateOnlyRoles() });
});
