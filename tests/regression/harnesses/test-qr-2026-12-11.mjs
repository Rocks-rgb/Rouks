// تحقق فكّي مستقل لمشفّر QR في العميل (بند 12، موجة د 2026-12-11)
// تشغيل: node files/test-qr-2026-12-11.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// يقرأ مشفّر QR من main.js المشحون نفسه بين العلامتين
const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');
const start = main.indexOf('// QR-ENCODER-START');
const end = main.indexOf('// QR-ENCODER-END');
if (start < 0 || end < 0) { console.log('FAIL علامتا QR مفقودتان في main.js'); process.exit(1); }
const src = main.slice(start, end);
const api = new Function(`${src}; return { qrMatrix, qrFormatBits, qrVersionBits, qrRsEcc, qrRsDivisor, QR_EC_M, QR_ALIGN, QR_REMAINDER, QR_TOTAL_CW };`)();
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};

// قيم معروفة قياسية
check('format L mask0 معروف', api.qrFormatBits(0b01, 0) === 0b111011111000100,
  api.qrFormatBits(0b01, 0).toString(2));
check('format M mask0 معروف', api.qrFormatBits(0b00, 0) === 0b101010000010010);
check('version info V7 معروف', api.qrVersionBits(7) === 0x07c94, api.qrVersionBits(7).toString(16));
check('version info V10 معروف', api.qrVersionBits(10) === 0x0a4d3);

// فكّ مستقل: خريطة وحدات وظيفية من الصفر، قراءة متعرجة، فك قناع،
// فك تشابك، متلازمة RS لكل كتلة، واستخراج الحمولة.
function decode(modules, size, version) {
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (r, c) => { if (r >= 0 && r < size && c >= 0 && c < size) fn[r][c] = true; };
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) mark(r0 + dr, c0 + dc);
  };
  finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
  const centers = api.QR_ALIGN[version - 1];
  for (const r of centers) for (const c of centers) {
    if ((r === centers[0] && c === centers[0])
      || (r === centers[0] && c === centers[centers.length - 1])
      || (r === centers[centers.length - 1] && c === centers[0])) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(r + dr, c + dc);
  }
  for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) { mark(8, size - 1 - i); mark(size - 1 - i, 8); }
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      mark(Math.floor(i / 3), size - 11 + (i % 3));
      mark(size - 11 + (i % 3), Math.floor(i / 3));
    }
  }
  // قراءة الصيغة: قناع من البتات 10-12 بعد فك 0x5412
  let fmt = 0;
  for (let i = 0; i <= 5; i++) fmt |= modules[8][i] << i;
  fmt |= modules[8][7] << 6;
  fmt |= modules[8][8] << 7;
  fmt |= modules[7][8] << 8;
  for (let i = 9; i < 15; i++) fmt |= modules[14 - i][8] << i;
  const fmtData = (fmt ^ 0x5412) >> 10;
  const mask = fmtData & 7;
  const ecBits = fmtData >> 3;
  const maskBit = (r, c) => {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        if (!fn[r][c]) bits.push(modules[r][c] ^ (maskBit(r, c) ? 1 : 0));
      }
    }
  }
  const totalCw = api.QR_TOTAL_CW[version - 1];
  const cw = [];
  for (let i = 0; i < totalCw; i++) {
    cw.push(bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
  }
  const remainder = bits.slice(totalCw * 8);
  // فك التشابك
  const [ecPerBlock, groups] = api.QR_EC_M[version - 1];
  const blockSizes = [];
  for (const [n, d] of groups) for (let i = 0; i < n; i++) blockSizes.push(d);
  const blocks = blockSizes.map((d) => ({ data: new Array(d), ecc: new Array(ecPerBlock) }));
  let idx = 0;
  const maxData = Math.max(...blockSizes);
  for (let i = 0; i < maxData; i++) {
    for (const b of blocks) if (i < b.data.length) b.data[i] = cw[idx++];
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const b of blocks) b.ecc[i] = cw[idx++];
  }
  // متلازمة RS: ECC المعاد حسابه من البيانات يطابق المخزن
  const divisor = api.qrRsDivisor(ecPerBlock);
  const syndromeOk = blocks.every((b) => {
    const ecc = api.qrRsEcc(b.data, divisor);
    return ecc.every((v, i) => v === b.ecc[i]);
  });
  // الحمولة من كلمات البيانات بترتيب الكتل
  const dataBytes = blocks.flatMap((b) => b.data);
  const dbits = [];
  for (const b of dataBytes) for (let i = 7; i >= 0; i--) dbits.push((b >> i) & 1);
  const read = (pos, len) => dbits.slice(pos, pos + len).reduce((a, b) => (a << 1) | b, 0);
  const mode = read(0, 4);
  const lenBits = version <= 9 ? 8 : 16;
  const len = read(4, lenBits);
  const payload = [];
  for (let i = 0; i < len; i++) payload.push(read(4 + lenBits + i * 8, 8));
  return {
    mask, ecBits, syndromeOk, remainder,
    text: new TextDecoder().decode(new Uint8Array(payload)),
    mode, len,
  };
}

for (const sample of [
  'HELLO',
  'https://rouks.pages.dev',
  'أهلاً أحمد — Rouks QR محلي',
  'x'.repeat(100),
  'y'.repeat(200),
  'نص عربي طويل '.repeat(8),
]) {
  const qr = api.qrMatrix(sample);
  check(`توليد v${qr && qr.version} لطول ${[...new TextEncoder().encode(sample)].length}B`, !!qr);
  if (!qr) continue;
  const dec = decode(qr.modules, qr.size, qr.version);
  check(`فك مستقل يطابق الحمولة v${qr.version}`, dec.text === sample,
    JSON.stringify(dec.text.slice(0, 40)));
  check(`متلازمة RS صفر v${qr.version}`, dec.syndromeOk);
  check(`صيغة M وقناع صالح v${qr.version}`, dec.ecBits === 0 && dec.mask >= 0 && dec.mask <= 7);
  check(`بتات باقية صفر v${qr.version}`,
    dec.remainder.length === api.QR_REMAINDER[qr.version - 1]
    && dec.remainder.every((b) => b === 0));
  check(`وحدة داكنة v${qr.version}`, qr.modules[qr.size - 8][8] === 1);
}
check('تجاوز السعة يرجع null', api.qrMatrix('z'.repeat(300)) === null);
check('حتمية', JSON.stringify(api.qrMatrix('abc').modules)
  === JSON.stringify(api.qrMatrix('abc').modules));

console.log(`\nQR: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
