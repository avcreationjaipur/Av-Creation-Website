/** A scan can be the plain item code or the link barcode (`host/d/CODE`, `https://host/decode?code=CODE`). Returns the item code, upper case. */
export function extractCode(text: string): string {
  const t = String(text ?? '').trim();
  const m = /\/d\/([A-Za-z0-9]{3,40})/i.exec(t) ?? /[?&]code=([A-Za-z0-9]{3,40})/i.exec(t);
  return (m ? m[1] : t).toUpperCase();
}
