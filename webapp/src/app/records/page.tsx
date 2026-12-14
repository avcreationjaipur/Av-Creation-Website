import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { RecordsView } from './view';
export const dynamic = 'force-dynamic';
export default async function Records({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const { from, to } = await searchParams;
  return <Shell name={s.name} role={s.role}><section className="page dash"><RecordsView canEdit={canS(s, 'record.create')} canDelete={canS(s, 'record.delete')} initialFrom={from ?? ''} initialTo={to ?? ''} /></section></Shell>;
}
