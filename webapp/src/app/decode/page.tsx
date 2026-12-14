import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { DecodeForm } from './form';
export const dynamic = 'force-dynamic';
export default async function Decode({ searchParams }: { searchParams: Promise<{ code?: string; t?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login');
  const { code, t } = await searchParams;
  return <Shell name={s.name} role={s.role} scanOnly={!!s.scanOnly}><section className="page dash"><DecodeForm scanOnly={!!s.scanOnly} key={code ? code + (t ?? '') : 'none'} initial={code ?? ''} canCreate={canS(s, 'record.create')} canDelete={canS(s, 'record.delete')} isOwner={s.role === 'OWNER'} /></section></Shell>;
}
