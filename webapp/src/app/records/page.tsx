import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { RecordsView } from './view';
export const dynamic = 'force-dynamic';
export default async function Records() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  return <Shell name={s.name} role={s.role}><section className="page dash"><RecordsView canEdit={can(s.role, 'record.create')} canDelete={can(s.role, 'record.delete')} /></section></Shell>;
}
