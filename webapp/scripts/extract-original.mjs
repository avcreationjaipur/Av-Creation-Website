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
fs.writeFileSync(out, js);
console.log('wrote', out, js.length, 'bytes');
