import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { StockView } from './table';
export const dynamic = 'force-dynamic';
export default async function Stock({ searchParams }: { searchParams: Promise<{ code?: string; mode?: string; from?: string; to?: string }> }) {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const { code, mode, from, to } = await searchParams;
  return <Shell name={s.name} role={s.role}><section className="page dash"><StockView canWrite={canS(s, 'stock.write')} initialCode={code ?? ''} initialMode={mode === 'OUT' ? 'OUT' : 'IN'} initialFrom={from ?? ''} initialTo={to ?? ''} /></section></Shell>;
}
