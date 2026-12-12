import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { SettingsView } from './view';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const s = await getSession(); if (!s) redirect('/login');
  return <Shell name={s.name} role={s.role} scanOnly={!!s.scanOnly}><section className="page"><SettingsView canEdit={can(s.role, 'settings.write')} isOwner={can(s.role, 'user.manage')} /></section></Shell>;
}
