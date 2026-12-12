import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { BUILTIN_PRESETS, DEFAULT_LABEL, DEFAULT_PRESET_ID, DEFAULT_SHOP, mergeLabelCfg, presetPageW, type Preset } from '@/lib/core/label';

const KEYS = ['shopName', 'defaultPreset', 'customPresets', 'label'] as const;

async function load() {
  const rows = await db.setting.findMany({ where: { key: { in: [...KEYS] } } });
  const m: Record<string, unknown> = {};
  for (const r of rows) { try { m[r.key] = JSON.parse(r.value); } catch { /* ignore bad row */ } }
  const custom = Array.isArray(m.customPresets) ? (m.customPresets as Preset[]) : [];
  return { shopName: typeof m.shopName === 'string' && m.shopName ? m.shopName : DEFAULT_SHOP, defaultPreset: typeof m.defaultPreset === 'string' ? m.defaultPreset : DEFAULT_PRESET_ID, customPresets: custom, label: mergeLabelCfg(m.label as Record<string, unknown> | undefined) };
}

export const GET = route(async () => { await requirePermission('record.read'); return Response.json(await load()); });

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
  if ('label' in b) { if (typeof b.label !== 'object' || b.label === null) return Response.json({ error: 'Invalid label settings.' }, { status: 422 }); set.label = mergeLabelCfg(b.label as Record<string, unknown>); }
  if ('defaultPreset' in b) {
    const cur = await load(); const custom = (set.customPresets as Preset[] | undefined) ?? cur.customPresets;
    if (![...BUILTIN_PRESETS, ...custom].some(p => p.id === b.defaultPreset)) return Response.json({ error: 'Unknown label size.' }, { status: 422 });
    set.defaultPreset = b.defaultPreset;
  }
  for (const [key, v] of Object.entries(set)) await db.setting.upsert({ where: { key }, update: { value: JSON.stringify(v) }, create: { key, value: JSON.stringify(v) } });
  await audit(s.uid, 'settings.update', { keys: Object.keys(set) });
  return Response.json(await load());
});
