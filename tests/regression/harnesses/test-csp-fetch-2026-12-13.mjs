// إصلاح «Failed to fetch» في إعدادات Rouks (بلاغ أحمد 2026-12-13):
// CSP في public/_headers كان يسمح wss:// للعامل فقط، فحجب المتصفح
// كل apiFetch عبر https:// (تصدير/استيراد/أجهزة/push/وسائط) قبل
// الشبكة. الفحوص على البايتات المشحونة: CSP يسمح https+wss للعامل
// وحده بلا توسيع، وapiFetch يحوّل فشل الشبكة لرسالة عربية صادقة.
// صفر شبكة.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');
const headerCandidates = [
  join(here, '_headers'),
  join(here, '../../public/_headers'),
  join(here, '../publish/public/_headers'),
];
const headersPath = headerCandidates.find((p) => existsSync(p));
const headers = headersPath ? readFileSync(headersPath, 'utf8') : '';

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

const csp = (headers.match(/Content-Security-Policy:[^\n]*/) || [''])[0];
const connect = (csp.match(/connect-src ([^;]*);/) || [, ''])[1].trim();
check('ملف _headers موجود ومقروء', !!headersPath && !!csp);
check('connect-src يسمح https للعامل (apiFetch)',
  connect.includes('https://rouks-agent.am1558272.workers.dev'));
check('connect-src يسمح wss للعامل (الدردشة)',
  connect.includes('wss://rouks-agent.am1558272.workers.dev'));
check('connect-src ضيق: self + العامل فقط بلا wildcard',
  connect.split(/\s+/).sort().join(' ')
    === "'self' https://rouks-agent.am1558272.workers.dev wss://rouks-agent.am1558272.workers.dev");
check('بقية CSP صارمة كما كانت',
  csp.includes("default-src 'self'") && csp.includes("script-src 'self'")
  && csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'"));

check('httpBase يطابق أصل https المسموح في CSP',
  main.includes("const httpBase = 'https://rouks-agent.am1558272.workers.dev'"));
check('apiFetch يلتقط فشل fetch ويحوّله لرسالة عربية',
  /catch \{\s*\/\/ فشل شبكة\/حجب متصفح[\s\S]{0,200}throw new Error\('تعذر الاتصال بالخادم/.test(main));
check('لا «Failed to fetch» خام في العميل', !main.includes('Failed to fetch'));
check('تصدير/استيراد عبر apiFetch للمسارين الصحيحين',
  main.includes('`/bridge/export?user=${encodeURIComponent(getUserId())}`')
  && main.includes("apiFetch('/bridge/import'"));
check('401 ما زال رسالة عربية مغلقة لا نجاحاً وهمياً',
  main.includes("'رمز الوكيل غير صحيح — تحقق منه في الإعدادات (⚙️).'"));

console.log(`csp-fetch: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
