import { redirect } from 'next/navigation';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { GenerateForm } from './form';
export const dynamic = 'force-dynamic';
export default async function Generate() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  const items = await db.item.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
  return (
    <Shell name={s.name} role={s.role}>
      <section className="page dash"><GenerateForm items={items.map(i => ({ code: i.code, name: i.name }))} canCreate={can(s.role, 'record.create')} canStock={can(s.role, 'stock.write')} canDelete={can(s.role, 'record.delete')} /></section>
    </Shell>
  );
}
