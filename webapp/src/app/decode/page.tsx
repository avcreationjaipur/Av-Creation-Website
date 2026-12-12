import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { DecodeForm } from './form';
export const dynamic = 'force-dynamic';
export default async function Decode({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login');
  const { code } = await searchParams;
  return <Shell name={s.name} role={s.role} scanOnly={!!s.scanOnly}><section className="page dash"><DecodeForm initial={code ?? ''} canCreate={can(s.role, 'record.create')} canDelete={can(s.role, 'record.delete')} /></section></Shell>;
}
