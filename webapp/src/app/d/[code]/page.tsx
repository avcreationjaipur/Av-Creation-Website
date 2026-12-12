import { redirect } from 'next/navigation';
/** Short link used by the link barcode / QR: /d/CODE opens the Decode page for that code (login is asked first if needed). */
export default async function Short({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  redirect('/decode?code=' + encodeURIComponent(code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40)));
}
