// أيقونة Rouks «المقنّع بعيني الدوائر» (اختيار أحمد 2026-12-13).
// يفحص بايتات العميل المشحونة نفسها (شعار الترويسة صورة مع بقاء
// حركات الحالات على الحاوية) وأصول public: manifest صالح يشير
// لأيقونة موجودة، icon.svg يضمّن PNG ‏512، وملفات PNG بالمقاسات
// الصحيحة. صفر شبكة وصفر توليد.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

// شعار الترويسة: صورة الأيقونة داخل حاوية rk-logo
check('حاوية الشعار موجودة', main.includes('id="rk-logo"'));
check('الشعار صورة /icon.svg', main.includes('<img src="/icon.svg"'));
check('لا عيون R القديمة', !main.includes('rk-eye'));
check('الصورة تملأ الحاوية', main.includes('.rk-logo img'));
for (const st of ['typing', 'send', 'waiting', 'done', 'menu', 'copy', 'error']) {
  check(`حالة الشعار ${st} باقية`, main.includes(`rk-logo--${st}`));
}
check('تقليل الحركة يشمل الشعار', /prefers-reduced-motion[\s\S]{0,900}\.rk-logo/.test(main));

// أصول public
const pubCandidates = [
  ...(process.env.ROUKS_PUBLIC_DIR ? [process.env.ROUKS_PUBLIC_DIR] : []),
  join(here, '../public'),
  join(here, '../../publish/public'),
  '/home/hatch/workspace/goals/rouks-pwa/publish/public',
];
const pub = pubCandidates.find((d) => existsSync(join(d, 'manifest.json')));
check('مجلد public موجود', Boolean(pub));
if (pub) {
  let manifest = null;
  try { manifest = JSON.parse(readFileSync(join(pub, 'manifest.json'), 'utf8')); } catch {}
  check('manifest JSON صالح', Boolean(manifest));
  const icons = manifest?.icons || [];
  check('manifest فيه أيقونة واحدة على الأقل', icons.length >= 1);
  check('أيقونة manifest هي /icon.svg بأي مقاس maskable',
    icons.some((i) => i.src === '/icon.svg' && i.sizes === 'any' && String(i.purpose).includes('maskable')));
  const svg = readFileSync(join(pub, 'icon.svg'), 'utf8');
  const m = svg.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
  check('icon.svg يضمّن PNG', Boolean(m));
  if (m) {
    const png = Buffer.from(m[1], 'base64');
    check('PNG المضمّن توقيعه صحيح', png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
    check('PNG المضمّن 512×512', png.readUInt32BE(16) === 512 && png.readUInt32BE(20) === 512);
  }
  for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) {
    const p = join(pub, file);
    const ok = existsSync(p) && (() => {
      const b = readFileSync(p);
      return b.readUInt32BE(16) === size && b.readUInt32BE(20) === size;
    })();
    check(`${file} موجود ${size}×${size}`, ok);
  }
}


// تفاعل المقنّع مع حالات المحادثة (طلب أحمد 2026-12-13)
const mainSrc = readFileSync(join(here, 'main.js'), 'utf8');
for (const [state, needle] of [
  ['typing', ".rk-logo--typing img { transform:scale(1.14); filter:brightness(1.35)"],
  ['send', 'animation:rk-logo-send .5s ease'],
  ['waiting', 'animation:rk-logo-breathe 1.2s ease-in-out infinite'],
  ['done', 'animation:rk-logo-done .55s ease'],
  ['error', 'animation:rk-logo-shake .45s ease'],
  ['menu', '.rk-logo--menu { transform:rotate(9deg) scale(1.07)'],
]) {
  check(`حالة ${state} مربوطة بحركتها على الحاوية/الصورة`,
    mainSrc.includes(needle) && mainSrc.includes(`'${state}'`));
}
check('تقليل الحركة يشمل صورة الشعار',
  mainSrc.includes('.rk-logo, .rk-logo img { animation: none !important; transition: none !important; }'));
check('الشعار صورة المقنّع في الترويسة',
  /id="rk-logo" class="rk-logo"[^>]*><img src="\/icon\.svg"/.test(mainSrc));

console.log(`icon: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
