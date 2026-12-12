// إصلاح 2026-12-13: جلسة فتح PIN حتى إغلاق التبويب فقط (اختيار أحمد).
// يستخرج كتلة PIN-SESSION من بايتات العميل المشحونة نفسها ويشغّلها
// على تخزين وهمي: فتح ثم reload يدخل، بلا جلسة يطلب PIN، القفل
// اليدوي يمسح، القيمة الفاسدة/المزورة لا تفتح، الحظر المؤقت يمنع
// التجاوز. صفر شبكة وصفر توليد.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

const start = main.indexOf('// PIN-SESSION-START');
const end = main.indexOf('// PIN-SESSION-END');
check('كتلة PIN-SESSION موجودة في العميل المشحون', start >= 0 && end > start);
const block = main.slice(start, end);
const api = new Function(`${block}\nreturn { PIN_SESSION_KEY, makePinSessionValue, isValidPinSessionValue, markPinSessionUnlocked, clearPinSession, hasValidPinSession, isPinLockoutBlocking };`)();

function fakeStore(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m,
  };
}
const HASH = 'pbkdf2$150000$0123456789abcdef$fedcba9876543210';
const NOW = 1797200000000;

// 1) فتح صحيح ثم reload (نفس sessionStorage) يدخل مباشرة
const tab = fakeStore();
check('تثبيت الجلسة عند الفتح ينجح', api.markPinSessionUnlocked(tab, HASH, NOW) === true);
check('reload بنفس التبويب: جلسة صالحة تدخل بلا PIN',
  api.hasValidPinSession(tab, HASH, NOW + 5000) === true);

// 2) لا حالة جلسة (تبويب جديد/بعد إغلاق) يطلب PIN
check('بلا حالة جلسة: لا دخول مباشر',
  api.hasValidPinSession(fakeStore(), HASH, NOW) === false);

// 3) قفل يدوي يمسح الجلسة
api.clearPinSession(tab);
check('القفل اليدوي يمسح الجلسة فلا دخول بعدها',
  tab.getItem(api.PIN_SESSION_KEY) === null
  && api.hasValidPinSession(tab, HASH, NOW) === false);

// 4) قيم فاسدة/مزورة الشكل لا تفتح وتُمسح
for (const [label, value] of [
  ['نص حر', 'unlocked'],
  ['true', 'true'],
  ['JSON مزور', '{"unlocked":true}'],
  ['بصمة خاطئة', `v1.${NOW.toString(36)}.deadbeef`],
  ['طابع مستقبلي ببصمة صحيحة الشكل', api.makePinSessionValue(NOW + 3600000, HASH)],
  ['إصدار مجهول', api.makePinSessionValue(NOW, HASH).replace('v1.', 'v9.')],
  ['قيمة ضخمة', 'v1.' + 'z'.repeat(5000) + '.deadbeef'],
]) {
  const s = fakeStore({ [api.PIN_SESSION_KEY]: value });
  check(`قيمة ${label} لا تفتح وتُمسح`,
    api.hasValidPinSession(s, HASH, NOW) === false
    && s.getItem(api.PIN_SESSION_KEY) === null);
}

// جلسة مربوطة بتجزئة PIN الحالية: تغيير التجزئة يبطلها
const tab2 = fakeStore();
api.markPinSessionUnlocked(tab2, HASH, NOW);
check('تغيير تجزئة PIN يبطل جلسة قديمة',
  api.hasValidPinSession(tab2, 'pbkdf2$150000$aaaa$bbbb', NOW) === false);

// القيمة لا تحمل PIN ولا التجزئة نفسها
const stored = tab2.getItem(api.PIN_SESSION_KEY) || api.makePinSessionValue(NOW, HASH);
check('قيمة الجلسة بلا PIN وبلا تجزئة PIN',
  !stored.includes(HASH) && !stored.includes('pbkdf2') && stored.length < 40);

// الحظر المؤقت يمنع التجاوز، والفاسد يمنع، والمنتهي لا يمنع
check('حظر مؤقت نشط يمنع الدخول المباشر',
  api.isPinLockoutBlocking(fakeStore({ lockout_until: String(NOW + 60000) }), NOW) === true);
check('حظر منتهٍ لا يمنع',
  api.isPinLockoutBlocking(fakeStore({ lockout_until: String(NOW - 1) }), NOW) === false);
check('قيمة حظر فاسدة تمنع التجاوز (fail closed)',
  api.isPinLockoutBlocking(fakeStore({ lockout_until: 'garbage' }), NOW) === true);
check('بلا حظر لا منع', api.isPinLockoutBlocking(fakeStore(), NOW) === false);

// فشل التخزين: لا فتح دائم ولا انهيار
const throwing = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('denied'); },
  removeItem: () => { throw new Error('denied'); },
};
check('sessionStorage رافض: التثبيت يفشل بهدوء والقراءة لا تفتح',
  api.markPinSessionUnlocked(throwing, HASH, NOW) === false
  && api.hasValidPinSession(throwing, HASH, NOW) === false);

// توصيل العميل المشحون: sessionStorage فقط، بدء التشغيل، القفل، الفتح
check('الجلسة في sessionStorage لا localStorage',
  main.includes("const PIN_SESSION_KEY = 'rouks_pin_session'")
  && !main.includes("localStorage.setItem(PIN_SESSION_KEY")
  && !main.includes("localStorage.getItem(PIN_SESSION_KEY"));
check('بدء التشغيل: جلسة صالحة بلا حظر تدخل، وإلا شاشة PIN',
  main.includes('!isPinLockoutBlocking(localStorage, Date.now())')
  && main.includes('hasValidPinSession(sessionStorage, pinHash, Date.now())) renderChat()')
  && main.includes('else renderLogin()'));
check('renderLogin يمسح الجلسة (زر الخروج الحالي = قفل يدوي)',
  /function renderLogin\(\) \{\n  isAppUnlocked = false\n  clearPinSession\(sessionStorage\)/.test(main)
  && main.includes("logoutBtn.addEventListener('click'"));
check('renderChat يثبّت الجلسة عند كل فتح صحيح',
  main.includes('markPinSessionUnlocked(sessionStorage,'));

console.log(`${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
