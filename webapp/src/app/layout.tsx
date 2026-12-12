import './legacy.css';
import { RegisterSW } from '@/components/RegisterSW';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'AV Creation – Item Code System', manifest: '/manifest.webmanifest', icons: { icon: '/icon-192.png', apple: '/icon-192.png' } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<style id="printPageStyle" /><RegisterSW /><div id="printArea" /></body></html>;
}
export const viewport = { themeColor: '#102D24', viewportFit: 'cover' as const };
