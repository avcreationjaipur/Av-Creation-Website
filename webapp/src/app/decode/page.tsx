import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { Shell } from '@/components/Shell';
import { DecodeForm } from './form';
export const dynamic = 'force-dynamic';
export default async function Decode() {
  const s = await getSession(); if (!s) redirect('/login');
  return <Shell name={s.name} role={s.role}><h1 className="text-2xl font-bold mb-4">Decode Item Code</h1><DecodeForm /></Shell>;
}
