import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { SettingsView } from './view';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const s = await getSession(); if (!s) redirect('/login');
  return <Shell name={s.name} role={s.role} scanOnly={!!s.scanOnly}><section className="page"><SettingsView canEdit={canS(s, 'settings.write')} isOwner={canS(s, 'user.manage')} limited={!canS(s, 'settings.write') && !canS(s, 'user.manage')} /></section></Shell>;
}
