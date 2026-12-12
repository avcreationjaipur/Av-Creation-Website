import { redirect } from 'next/navigation';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { Shell } from '@/components/Shell';
export const dynamic = 'force-dynamic';
export default async function Dashboard() {
  const s = await getSession(); if (!s) redirect('/login');
  const [codes, items] = await Promise.all([db.itemRecord.count(), db.item.count()]);
  return (
    <Shell name={s.name} role={s.role}>
      <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
      <div className="grid gap-3 sm:grid-cols-2"><div className="card">Codes generated<div className="text-3xl font-bold">{codes}</div></div><div className="card">Items<div className="text-3xl font-bold">{items}</div></div></div>
    </Shell>
  );
}
