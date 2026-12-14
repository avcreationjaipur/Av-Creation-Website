/** Decodes a photo File to a drawable image. Tries the fast path first (createImageBitmap),
 *  and falls back to an <img> element — some phone browsers / photo formats (e.g. certain
 *  camera JPEGs, some HEIC-saved-as-JPEG files) fail the fast path but still decode via <img>. */
async function decode(file: File): Promise<{ draw: CanvasImageSource; w: number; h: number; cleanup: () => void }> {
  try {
    const bmp = await createImageBitmap(file);
    return { draw: bmp, w: bmp.width, h: bmp.height, cleanup: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('unsupported'));
        im.src = url;
      });
      return { draw: img, w: img.naturalWidth, h: img.naturalHeight, cleanup: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new Error('This photo could not be read. Try a JPG or PNG photo (iPhone: turn off "High Efficiency" / HEIC in Camera settings, or choose the photo from Gallery instead of the camera).');
    }
  }
}

/** Shrinks a photo in the browser to a JPEG (longest side 900 px) so uploads stay small. */
export async function resizeToJpeg(file: File, max = 900): Promise<Blob> {
  const { draw, w, h, cleanup } = await decode(file);
  try {
    if (!w || !h) throw new Error('This photo could not be read. Please try another photo.');
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d'); if (!g) throw new Error('Canvas not available');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(draw, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.7, 0.55, 0.4]) {
      const b = await new Promise<Blob | null>(res => c.toBlob(res, 'image/jpeg', q));
      if (b && b.size <= 380 * 1024) return b;
    }
    throw new Error('Photo is too large even after shrinking.');
  } finally {
    cleanup();
  }
}
