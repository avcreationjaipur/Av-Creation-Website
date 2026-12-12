import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { ActivityView } from './view';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  if (!can(s.role, 'settings.write')) redirect('/dashboard');
  return <Shell name={s.name} role={s.role}><section className="page"><ActivityView /></section></Shell>;
}
