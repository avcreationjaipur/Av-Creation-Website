import type { NextConfig } from 'next';
// Everything (scripts, styles, fonts, images, the service worker) is self-hosted — no outside CDN or font host is used,
// so the policy can stay this tight. style-src needs 'unsafe-inline' because the app sets inline style="" attributes
// and a <style> tag (the Company & Theme colours) everywhere; tightening that further would need a nonce-based rewrite.
// script-src also needs 'unsafe-inline': Next.js's App Router injects the page's own render data via inline
// <script>self.__next_f.push(...)</script> tags on every single page load (this isn't something our own code writes —
// it's how Next.js hands React the data to hydrate with). Blocking inline scripts blocks that delivery, so React never
// mounts anything and the page renders completely blank, even though the HTML, CSS and external JS all load fine.
// A nonce-based CSP would avoid 'unsafe-inline' but needs a middleware change to mint and thread a per-request nonce;
// left as a possible follow-up rather than risked here.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: '/(.*)', headers: [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Content-Security-Policy', value: CSP },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  ] }],
};
export default config;
