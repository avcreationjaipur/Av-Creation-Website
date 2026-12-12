import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'AV Creation – Item Code System', manifest: '/manifest.webmanifest', themeColor: '#102D24' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
