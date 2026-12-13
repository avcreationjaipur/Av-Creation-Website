import './legacy.css';
import { RegisterSW } from '@/components/RegisterSW';
import { BrandProvider } from '@/components/BrandProvider';
import { getBrand } from '@/lib/brand';
import { themeCss } from '@/lib/theme';
import type { Metadata } from 'next';
export async function generateMetadata(): Promise<Metadata> {
  const b = await getBrand();
  return { title: `${b.company} – Item Code System`, manifest: '/manifest.webmanifest', icons: { icon: '/icon-192.png', apple: '/icon-192.png' } };
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const brand = await getBrand(); const css = themeCss(brand); // chosen colour theme (empty = original AV green & rose)
  return <html lang="en"><head>{css && <style id="av-theme" dangerouslySetInnerHTML={{ __html: css }} />}</head><body><BrandProvider brand={brand}>{children}</BrandProvider><style id="printPageStyle" /><RegisterSW /><div id="printArea" /></body></html>;
}
export const viewport = { themeColor: '#102D24', viewportFit: 'cover' as const };
export const dynamic = 'force-dynamic'; // the company theme is read from the database on every page
