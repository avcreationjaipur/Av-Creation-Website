import { redirect } from 'next/navigation';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { Shell } from '@/components/Shell';
import { GenerateForm } from './form';
export const dynamic = 'force-dynamic';
export default async function Generate() {
  const s = await getSession(); if (!s) redirect('/login');
  const items = await db.item.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
  return <Shell name={s.name} role={s.role}><h1 className="text-2xl font-bold mb-4">Generate Item Code</h1><GenerateForm items={items.map(i => ({ code: i.code, name: i.name }))} canWrite={s.role !== 'VIEWER'} /></Shell>;
}
