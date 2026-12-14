import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { ItemsView } from './view';
export const dynamic = 'force-dynamic';
export default async function Items() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  return <Shell name={s.name} role={s.role}><section className="page dash"><ItemsView canCreate={canS(s, 'record.create')} canDelete={canS(s, 'record.delete')} isOwner={s.role === 'OWNER'} /></section></Shell>;
}
