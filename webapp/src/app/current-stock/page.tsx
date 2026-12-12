import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { CurrentStockView } from './view';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  if (!can(s.role, 'stock.read')) redirect('/dashboard');
  const { status } = await searchParams;
  return <Shell name={s.name} role={s.role}><section className="page dash"><CurrentStockView canWrite={can(s.role, 'stock.write')} initialStatus={status === 'low' || status === 'in' || status === 'out' ? status : 'all'} /></section></Shell>;
}
