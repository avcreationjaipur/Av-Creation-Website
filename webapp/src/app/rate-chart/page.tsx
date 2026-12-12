import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { isUnlocked, rateRoles } from '@/lib/auth/pin';
import { canS } from '@/lib/auth/roles';
import { Shell } from '@/components/Shell';
import { ChartView } from './view';
export const dynamic = 'force-dynamic';
export default async function RateChart() {
  const s = await getSession(); if (!s) redirect('/login'); if (s.scanOnly) redirect('/decode');
  return <Shell name={s.name} role={s.role}><section className="page dash"><ChartView unlocked={await isUnlocked(s.uid)} blocked={!(await rateRoles()).includes(s.role)} isOwner={canS(s, 'user.manage')} /></section></Shell>;
}
