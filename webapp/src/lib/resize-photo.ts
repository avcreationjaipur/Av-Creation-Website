/** Shrinks a photo in the browser to a JPEG (longest side 900 px) so uploads stay small. */
export async function resizeToJpeg(file: File, max = 900): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); if (!g) throw new Error('Canvas not available');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const b = await new Promise<Blob | null>(res => c.toBlob(res, 'image/jpeg', q));
    if (b && b.size <= 380 * 1024) return b;
  }
  throw new Error('Photo is too large even after shrinking.');
}
