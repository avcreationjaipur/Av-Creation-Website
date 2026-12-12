import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { StockTable } from './table';
export const dynamic = 'force-dynamic';
export default async function Stock() {
  const s = await getSession(); if (!s) redirect('/login');
  return <Shell name={s.name} role={s.role}><h1 className="text-2xl font-bold mb-4">Stock</h1><StockTable canWrite={can(s.role, 'stock.write')} /></Shell>;
}
