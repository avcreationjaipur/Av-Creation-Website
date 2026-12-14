import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { RecycleBinView } from './view';
export const dynamic = 'force-dynamic';
export default async function RecycleBinPage() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  return <Shell name={s.name} role={s.role}><section className="page dash"><RecycleBinView canRecordAction={canS(s, 'record.delete')} canItemAction={canS(s, 'item.manage')} /></section></Shell>;
}
