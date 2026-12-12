import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { StockView } from './table';
export const dynamic = 'force-dynamic';
export default async function Stock({ searchParams }: { searchParams: Promise<{ code?: string; mode?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const { code, mode } = await searchParams;
  return <Shell name={s.name} role={s.role}><section className="page dash"><StockView canWrite={can(s.role, 'stock.write')} initialCode={code ?? ''} initialMode={mode === 'OUT' ? 'OUT' : 'IN'} /></section></Shell>;
}
