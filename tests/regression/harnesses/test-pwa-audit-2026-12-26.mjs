// فحص PWA 2026-12-26: CSP يسمح بميزات العميل نفسها فقط (blob للمعاينة،
// data/blob للصوت، ميكروفون للذات)، push لا يفتح أصلاً خارجياً، manifest
// بأيقونات PNG حقيقية، PIN يرفض صيغاً فاسدة/مكلفة، ووسوم وصول أساسية.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
// publish/ سواء شُغّل من tests/regression/harnesses أو من files/ محلياً
const root = ['../../..', '../publish'].map((c) => join(here, c))
  .find((c) => existsSync(join(c, 'public/_headers'))) || join(here, '../../..');
const read = (p) => readFileSync(join(root, p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'ok' : 'FAIL'} - ${name}`); };

const headers = read('public/_headers');
const csp = (headers.match(/Content-Security-Policy:[^\n]*/) || [''])[0];
const directive = (n) => (csp.match(new RegExp(`${n} ([^;]*)`)) || [, ''])[1].trim().split(/\s+/);
check('img-src يسمح blob: (معاينة صورة/إطارات) بلا wildcard', directive('img-src').includes('blob:') && !csp.includes('*'));
check("media-src 'self' blob: data: (فيديو معاينة + نطق data)",
  ['\'self\'', 'blob:', 'data:'].every((v) => directive('media-src').includes(v)));
check("worker-src/manifest-src 'self'", directive('worker-src').join() === "'self'" && directive('manifest-src').join() === "'self'");
check('script-src يبقى self فقط', directive('script-src').join() === "'self'");
check('Permissions-Policy: ميكروفون للذات فقط، كاميرا/موقع مغلقان',
  /microphone=\(self\)/.test(headers) && /camera=\(\)/.test(headers) && /geolocation=\(\)/.test(headers));
check('sw.js/manifest بلا كاش HTTP قديم (must-revalidate)',
  /\/sw\.js\s*\n\s*Cache-Control: public, max-age=0, must-revalidate/.test(headers)
  && /\/manifest\.json\s*\n\s*Cache-Control: public, max-age=0, must-revalidate/.test(headers));
check('SW لا يخزّن icon-192.png (لا يصل نصياً فيرجع HTML حياً)',
  !read('public/sw.js').includes('icon-192.png')
  && read('public/sw.js').includes("'/icon-192.svg'"));
check('أصول Vite المُجزّأة immutable', /\/assets\/\*\s*\n\s*Cache-Control: public, max-age=31536000, immutable/.test(headers));

const manifest = JSON.parse(read('public/manifest.json'));
const icon = (sizes, purpose) => manifest.icons.find((i) => i.sizes === sizes && i.purpose === purpose);
// قناة دفع GitHub نصية فقط: الأيقونات PNG حقيقية مغلفة داخل SVG نصية
check('manifest: أيقونات 192 any + 512 any + 512 maskable',
  icon('192x192', 'any')?.type === 'image/svg+xml' && icon('512x512', 'any')?.type === 'image/svg+xml'
  && icon('512x512', 'maskable')?.type === 'image/svg+xml');
for (const i of manifest.icons.filter((x) => x.sizes !== 'any')) {
  const p = join(root, 'public', i.src.replace(/^\//, ''));
  const svg = existsSync(p) ? readFileSync(p, 'utf8') : '';
  const b64 = (svg.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/) || [])[1] || '';
  const buf = Buffer.from(b64, 'base64');
  const dims = buf.length > 24 ? `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}` : 'missing';
  check(`أيقونة ${i.src} PNG مضمنة بأبعاد ${i.sizes}`, dims === i.sizes);
}
check('manifest: id/scope/lang/dir', manifest.id === '/' && manifest.scope === '/' && manifest.lang === 'ar' && manifest.dir === 'rtl');
const index = read('index.html');
check('theme-color في index يطابق manifest', index.includes(`name="theme-color" content="${manifest.theme_color}"`));
check('apple-touch-icon', /rel="apple-touch-icon"[^>]*icon-192\.svg/.test(index));

const main = read('src/main.js');
check('حقل الرسالة له اسم وصول', /id="msg-input"[^>]*aria-label=/.test(main));
check('حقل اسم الجهاز له اسم وصول', /id="device-label"[^>]*aria-label=/.test(main));
check('نافذة الإعدادات dialog معلنة', /id="settings-modal" role="dialog" aria-modal="true" aria-label=/.test(main));
check('DOMPurify يمنع وسوم/سمات تفاعلية وstyle',
  main.includes("FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed']")
  && main.includes("FORBID_ATTR: ['style', 'srcset', 'formaction']"));

// SW سلوكياً في vm: push برابط بروتوكول-نسبي لا يخرج عن الأصل.
const listeners = {};
const shown = [];
const opened = [];
const sandbox = {
  URL, Promise, console,
  self: {
    location: { origin: 'https://rouks.pages.dev' },
    addEventListener: (n, fn) => { listeners[n] = fn; },
    skipWaiting() {}, clients: { claim() {} },
    registration: { showNotification: async (t, o) => shown.push({ t, o }) },
  },
  caches: { open: async () => ({ addAll() {}, put() {} }), keys: async () => [], match: async () => undefined },
  clients: { matchAll: async () => [], openWindow: async (u) => opened.push(u) },
  fetch: async () => { throw new Error('offline'); },
};
sandbox.self.clients = sandbox.clients;
vm.createContext(sandbox);
vm.runInContext(read('public/sw.js'), sandbox);
for (const bad of ['//evil.example/phish', '/\\evil.example', 'https://evil.example/', 'javascript:alert(1)']) {
  shown.length = 0;
  let p; listeners.push({ data: { json: () => ({ title: 'x', url: bad }) }, waitUntil: (q) => { p = q; } });
  await p;
  check(`push url مرفوض خارج الأصل: ${bad}`, shown[0]?.o?.data?.url === '/');
}
shown.length = 0;
let p; listeners.push({ data: { json: () => ({ title: 'x', url: '/chat?x=1' }) }, waitUntil: (q) => { p = q; } });
await p;
check('push url داخلي يمر', shown[0]?.o?.data?.url === '/chat?x=1');
let q; listeners.notificationclick({ notification: { close() {}, data: { url: '//evil.example/' } }, waitUntil: (r) => { q = r; } });
await q;
check('notificationclick لا يفتح أصلاً خارجياً', opened.length === 1 && opened[0] === '/');

// PIN سلوكياً
const auth = await import(join(root, 'src/auth.js'));
const stored = await auth.hashPin('1234');
check('PIN صحيح يتحقق وخاطئ يُرفض', await auth.verifyPin('1234', stored) && !(await auth.verifyPin('9999', stored)));
const t0 = Date.now();
check('iterations مفرطة تُرفض فوراً بلا حساب', !(await auth.verifyPin('1234', `pbkdf2$999999999$${'00'.repeat(16)}$${'00'.repeat(32)}`)) && Date.now() - t0 < 1000);
check('salt/hash غير hex أو قصير يُرفض', !(await auth.verifyPin('1234', `pbkdf2$150000$zz$${'00'.repeat(32)}`))
  && !(await auth.verifyPin('1234', 'pbkdf2$150000$00$00')));
check('legacy غير hex يُرفض', !(await auth.verifyPin('1234', 'not-a-hash')));

console.log(`pwa-audit: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
