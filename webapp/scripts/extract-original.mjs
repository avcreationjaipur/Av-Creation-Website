// Extracts PART 1-3 (pure logic) from the ORIGINAL HTML so tests can compare the TypeScript port against it.
// Usage: node scripts/extract-original.mjs <original.html> <out.cjs>
import fs from 'node:fs';
const [src, out] = process.argv.slice(2);
const html = fs.readFileSync(src, 'utf8');
const start = html.indexOf('PART 1 — CORE CODING LOGIC');
const end = html.indexOf('PART 4 — APP');
if (start < 0 || end < 0) throw new Error('markers not found');
let js = html.slice(start, end);
js = js.slice(js.indexOf('const DIGIT_TO_LETTER'));
js = js.slice(0, js.lastIndexOf('/* ====')) + '\nmodule.exports.TEST_CASES=TEST_CASES;module.exports.RATE_CASES=RATE_CASES;module.exports.C128=C128;module.exports.barcodeSVG=barcodeSVG;\n';
// label engine (pure parts) + minimal stand-ins for the helpers it uses
const grab = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('label markers not found: ' + from); return html.slice(a, b); };
const labelPart = [
  grab('const BUILTIN_PRESETS', 'const DEFAULT_SETTINGS'),
  grab('const q8 =', 'function getPreset'),
  grab('const ptToMm', 'function printLabels'),
].join('\n');
js += `\nconst esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const num = (v, d = 0) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };
const int = (v, d = 0) => { const x = parseInt(v, 10); return Number.isFinite(x) ? x : d; };
let __shop = 'AV Creation'; const getSetting = k => (k === 'shopName' ? __shop : undefined);
module.exports.setShop = s => { __shop = s; };
` + labelPart + '\nmodule.exports.labelHTML=labelHTML;module.exports.BUILTIN_PRESETS=BUILTIN_PRESETS;module.exports.DEFAULT_LABEL=DEFAULT_LABEL;module.exports.presetPageW=presetPageW;module.exports.fillPlaceholders=fillPlaceholders;\n';
fs.writeFileSync(out, js);
console.log('wrote', out, js.length, 'bytes');
