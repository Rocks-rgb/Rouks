// استعادة PIN المنسي برمز الوكيل الرئيسي (أمر أحمد 2026-12-14،
// إصلاحات تدقيقَي Claude وChatGPT). يستخرج كتلة PIN-RECOVERY من
// بايتات العميل المشحونة نفسها ويشغّلها على تخزين وfetch وهميين:
// التحقق الناجح لا يغيّر أي تخزين (الرمز في الذاكرة)، commit وحده
// يكتب PIN الجديد ولا يستبدل رمزاً مخزّناً أبداً، nonce/جسم/role
// تُفحص كلها، 403 لا يُحتسب، مهلة حقيقية بلا AbortController،
// تأكيد PIN وأرقام عربية-هندية، قيم قفل فاسدة تحظر. صفر شبكة
// حقيقية وصفر أسرار حقيقية.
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

const start = main.indexOf('// PIN-RECOVERY-START');
const end = main.indexOf('// PIN-RECOVERY-END');
check('كتلة PIN-RECOVERY موجودة في العميل المشحون', start >= 0 && end > start);
const block = main.slice(start, end);
const api = new Function(`${block}\nreturn { normalizePinDigits, isValidPinDigits, validateNewPin, canonicalizeRecoveryToken, recoveryTokenError, probeLocalStorage, makeRecoveryNonce, recoveryLockoutRemainingMs, recoveryAttempts, readLoginGate, recordLoginFailure, commitPinSetup, attemptPinRecovery, PIN_RECOVERY_ATTEMPTS_KEY, PIN_RECOVERY_LOCKOUT_KEY };`)();

function fakeStore(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m,
  };
}
const snapshot = (store) => JSON.stringify([...store._map.entries()].sort());
const NOW = 1797200000000;
const BASE = 'https://rouks-agent.am1558272.workers.dev';
const OLD_HASH = 'pbkdf2$150000$0123456789abcdef$fedcba9876543210';
const NEW_HASH = 'pbkdf2$150000$aaaaaaaaaaaaaaaa$bbbbbbbbbbbbbbbb';
const seedLocal = (over = {}) => fakeStore({
  rouks_pin_hash: OLD_HASH,
  login_attempts: '3',
  lockout_until: String(NOW + 60000),
  rouks_agent_token: 'rdv_device-token-value',
  rouks_user_id: 'user-123',
  rouks_theme: 'dark',
  other_key: 'keep-me',
  ...over,
});
const seedSession = () => fakeStore({ rouks_pin_session: 'v1.abc.deadbeef' });
const NONCE = 'test-nonce_1234567890';
// fetch وهمي يرد جسم auth-check الصحيح مستخرجاً nonce من الرابط،
// أو جسماً مخصصاً عند تمرير bodyFn.
function fakeFetch(status, calls, bodyFn) {
  return async (url, opts) => {
    calls.push({ url, opts });
    const nonce = new URL(url).searchParams.get('nonce');
    const body = bodyFn ? bodyFn(nonce) : { ok: true, role: 'master', nonce };
    return {
      status,
      text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
      body: { cancel: async () => { calls.push({ cancelled: true }); } },
    };
  };
}
const attempt = (over) => api.attemptPinRecovery({
  rawToken: 'main-token', localStore: seedLocal(), fetchImpl: fakeFetch(200, []),
  httpBaseUrl: BASE, nowFn: () => NOW, nonceFn: () => NONCE, ...over,
});

// تطبيع أرقام وتأكيد PIN
check('أرقام عربية-هندية ٠-٩ و۰-۹ تُطبّع إلى 0-9',
  api.normalizePinDigits('١٢٣٤') === '1234'
  && api.normalizePinDigits('۱۲۳۴') === '1234'
  && api.normalizePinDigits('1٢3٤') === '1234');
check('PIN عربي الأرقام صالح بعد التطبيع و5 أرقام مرفوض',
  api.isValidPinDigits('٩٨٧٦') === true && api.isValidPinDigits('12345') === false);
check('إنشاء بأرقام عربية وتأكيد لاتيني متطابق يمر',
  api.validateNewPin('١٢٣٤', '1234').ok === true
  && api.validateNewPin('١٢٣٤', '1234').pin === '1234');
check('تأكيد غير متطابق مرفوض برسالة محددة',
  api.validateNewPin('1234', '1235').ok === false
  && api.validateNewPin('1234', '1235').message.includes('غير متطابقين'));
check('PIN قصير/غير رقمي مرفوض في الإنشاء',
  api.validateNewPin('123', '123').ok === false
  && api.validateNewPin('12a4', '12a4').ok === false);

// توحيد الرمز ورسائل سبب محددة
check('trim للطرفين', api.canonicalizeRecoveryToken('  main-token  ') === 'main-token');
check('فارغ/مسافات فقط مرفوض برسالة إدخال',
  api.canonicalizeRecoveryToken('') === null
  && api.recoveryTokenError('   ').includes('أدخل رمز الوكيل'));
check('غير ASCII/تحكم مرفوض برسالة «الصق الرمز كما هو»',
  api.canonicalizeRecoveryToken('رمز') === null
  && api.recoveryTokenError('a\nb').includes('الصق الرمز كما هو')
  && api.recoveryTokenError('رمز').includes('الصق الرمز كما هو'));
check('حد الطول: 1024 يقبل و1025 يرفض بلا قص',
  api.canonicalizeRecoveryToken('x'.repeat(1024)) === 'x'.repeat(1024)
  && api.canonicalizeRecoveryToken('x'.repeat(1025)) === null);
check('غير النص مرفوض', api.canonicalizeRecoveryToken(null) === null
  && api.canonicalizeRecoveryToken(42) === null);
check('nonce مولّد بصيغة الخادم المقبولة',
  /^[A-Za-z0-9_-]{16,64}$/.test(api.makeRecoveryNonce() || '')
  && api.makeRecoveryNonce(() => 'short') === null);

// مدخلات فاسدة: لا طلب أصلاً ولا تغيير
for (const [label, rawToken] of [['فارغ', ''], ['تحكم', 'a\nb'], ['طويل', 'x'.repeat(1025)]]) {
  const local = seedLocal(); const calls = []; const before = snapshot(local);
  const r = await attempt({ rawToken, localStore: local, fetchImpl: fakeFetch(200, calls) });
  check(`مدخل ${label}: رفض بلا طلب وبلا تغيير`,
    r.ok === false && r.code === 'invalid' && calls.length === 0
    && snapshot(local) === before);
}

// عطل تخزين محلي: رسالة منفصلة قبل أي طلب
{
  const local = seedLocal();
  local.setItem = () => { throw new Error('quota'); };
  const calls = [];
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(200, calls) });
  check('عطل تخزين: رسالة تخزين منفصلة وبلا طلب وبلا عدّ',
    r.ok === false && r.code === 'storage' && calls.length === 0
    && r.message.includes('التخزين المحلي'));
}

// نجاح التحقق: صفر تغيير تخزين، الرمز في الذاكرة فقط، ترك قبل
// commit يبقي PIN القديم والرمز المخزّن كما هما
{
  const local = seedLocal(); const session = seedSession(); const calls = [];
  local.setItem(api.PIN_RECOVERY_ATTEMPTS_KEY, '2');
  const beforeLocal = snapshot(local); const beforeSession = snapshot(session);
  const r = await attempt({ rawToken: '  main-token  ', localStore: local, fetchImpl: fakeFetch(200, calls) });
  check('200: نجاح والرمز مرجع في الذاكرة بعد trim',
    r.ok === true && r.code === 'ok' && r.token === 'main-token');
  check('200: لا تغيير تخزين إطلاقاً (ترك قبل commit آمن)',
    snapshot(local) === beforeLocal && snapshot(session) === beforeSession
    && local.getItem('rouks_pin_hash') === OLD_HASH
    && local.getItem('rouks_agent_token') === 'rdv_device-token-value');
  const req = calls.find((c) => c.url);
  check('طلب واحد GET إلى /bridge/auth-check بـnonce وترويسة Bearer فقط',
    calls.filter((c) => c.url).length === 1
    && req.url === `${BASE}/bridge/auth-check?nonce=${NONCE}`
    && req.opts.method === 'GET'
    && req.opts.headers.Authorization === 'Bearer main-token'
    && !req.url.includes('main-token'));
}

// commit بعد نجاح: PIN الجديد فقط، رمز جهاز مخزّن يبقى بلا استبدال
{
  const local = seedLocal(); const session = seedSession();
  local.setItem(api.PIN_RECOVERY_ATTEMPTS_KEY, '2');
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(200, []) });
  const c = api.commitPinSetup({
    localStore: local, sessionStore: session, newPinHash: NEW_HASH, verifiedToken: r.token,
  });
  check('commit: نجاح وتجزئة جديدة وعدّادات وجلسة ممسوحة',
    c.ok === true && local.getItem('rouks_pin_hash') === NEW_HASH
    && local.getItem('login_attempts') === null
    && local.getItem('lockout_until') === null
    && local.getItem(api.PIN_RECOVERY_ATTEMPTS_KEY) === null
    && session.getItem('rouks_pin_session') === null);
  check('commit: رمز جهاز مخزّن يبقى ولا يُستبدل بالرئيسي',
    local.getItem('rouks_agent_token') === 'rdv_device-token-value'
    && c.keptExistingToken === true && c.tokenSaved === false);
  check('commit: الهوية والثيم ومفاتيح أخرى باقية',
    local.getItem('rouks_user_id') === 'user-123'
    && local.getItem('rouks_theme') === 'dark'
    && local.getItem('other_key') === 'keep-me');
}

// لا رمز مخزّن: يُحفظ الرئيسي عند commit فقط لا عند التحقق
{
  const local = seedLocal({ rouks_agent_token: '' });
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(200, []) });
  check('لا رمز مخزّن: التحقق وحده لا يحفظ شيئاً',
    r.ok === true && local.getItem('rouks_agent_token') === '');
  const c = api.commitPinSetup({
    localStore: local, sessionStore: seedSession(), newPinHash: NEW_HASH, verifiedToken: r.token,
  });
  check('لا رمز مخزّن: commit يحفظ الرئيسي المتحقق منه',
    c.ok === true && c.tokenSaved === true
    && local.getItem('rouks_agent_token') === 'main-token');
}

// فشل جزئي في commit يُوصف بدقة ولا يدّعي عدم التغيير
{
  const local = seedLocal({ rouks_agent_token: '' });
  const origSet = local.setItem;
  local.setItem = (k, v) => { if (k === 'rouks_agent_token') throw new Error('quota'); origSet(k, v); };
  const c = api.commitPinSetup({
    localStore: local, sessionStore: seedSession(), newPinHash: NEW_HASH, verifiedToken: 'main-token',
  });
  check('commit جزئي (حفظ رمز فشل): PIN تغيّر فعلاً والرسالة تقوله',
    c.ok === false && c.code === 'partial' && c.changed.includes('pin')
    && local.getItem('rouks_pin_hash') === NEW_HASH
    && c.message.includes('حُفظ PIN الجديد فعلاً')
    && c.message.includes('تعذر حفظ رمز الوكيل'));
}
{
  const local = seedLocal();
  const origSet = local.setItem;
  local.setItem = (k, v) => { if (k === 'rouks_pin_hash') throw new Error('quota'); origSet(k, v); };
  const c = api.commitPinSetup({
    localStore: local, sessionStore: seedSession(), newPinHash: NEW_HASH, verifiedToken: 'main-token',
  });
  check('commit فشل تجزئة: PIN القديم باقٍ والرمز المخزّن باقٍ',
    c.ok === false && c.code === 'storage' && c.changed.length === 0
    && local.getItem('rouks_pin_hash') === OLD_HASH
    && local.getItem('rouks_agent_token') === 'rdv_device-token-value');
}

// جسم 200 فاسد: nonce خاطئ/role خاطئ/ok كاذب/نص فاسد/طويل = مغلق
for (const [label, bodyFn] of [
  ['nonce خاطئ', () => ({ ok: true, role: 'master', nonce: 'other-nonce_123456789' })],
  ['role خاطئ', (nonce) => ({ ok: true, role: 'device', nonce })],
  ['ok كاذب', (nonce) => ({ ok: false, role: 'master', nonce })],
  ['جسم فاسد', () => 'not-json{'],
  ['جسم طويل', (nonce) => JSON.stringify({ ok: true, role: 'master', nonce, pad: 'x'.repeat(2000) })],
]) {
  const local = seedLocal(); const before = snapshot(local);
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(200, [], bodyFn) });
  check(`200 ${label}: فشل مغلق بلا تغيير وبلا عدّ`,
    r.ok === false && snapshot(local) === before && api.recoveryAttempts(local) === 0);
}

// 401 يُحتسب ورسالته «غير صحيح»؛ 403 جهاز لا يُحتسب ورسالته مختلفة
{
  const local = seedLocal(); const before = snapshot(local);
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(401, []) });
  check('401: رمز غير صحيح ويُحتسب وPIN باقٍ',
    r.code === 'wrong' && r.attemptsLeft === 4
    && r.message.includes('غير صحيح') && api.recoveryAttempts(local) === 1
    && local.getItem('rouks_pin_hash') === OLD_HASH && snapshot(local) !== before);
}
{
  const local = seedLocal();
  let r;
  for (let i = 0; i < 6; i++) r = await attempt({ localStore: local, fetchImpl: fakeFetch(403, [], () => ({ error: 'master token required' })) });
  check('403: رمز جهاز صحيح بلا صلاحية، لا يُحتسب ولا يقفل',
    r.code === 'device' && r.message.includes('رمز جهاز صحيح')
    && r.message.includes('لا يملك صلاحية الاستعادة')
    && api.recoveryAttempts(local) === 0
    && api.recoveryLockoutRemainingMs(local, NOW) === 0
    && local.getItem('rouks_pin_hash') === OLD_HASH);
}
{
  const local = seedLocal();
  const r = await attempt({ localStore: local, fetchImpl: fakeFetch(403, [], () => 'blocked by waf') });
  check('403 بجسم غريب (WAF): unavailable لا ادعاء رمز جهاز، وبلا عدّ',
    r.code === 'unavailable' && api.recoveryAttempts(local) === 0
    && local.getItem('rouks_pin_hash') === OLD_HASH);
}

// 429/503/500/201/شبكة: لا عدّ ولا تغيير
for (const [label, fetchImpl, code] of [
  ['429', fakeFetch(429, []), 'rate'],
  ['503', fakeFetch(503, []), 'unavailable'],
  ['500', fakeFetch(500, []), 'unavailable'],
  ['201', fakeFetch(201, []), 'unavailable'],
  ['شبكة', async () => { throw new Error('down'); }, 'unavailable'],
]) {
  const local = seedLocal(); const before = snapshot(local);
  const r = await attempt({ localStore: local, fetchImpl });
  check(`${label}: فشل مغلق بلا عدّ وبلا تغيير`,
    r.ok === false && r.code === code && snapshot(local) === before);
}

// مهلة حقيقية بلا AbortController + نتيجة متأخرة مهملة + تحرر القفل
{
  const local = seedLocal(); const before = snapshot(local);
  const savedAbort = globalThis.AbortController;
  globalThis.AbortController = undefined;
  let releaseLate;
  const slow = () => new Promise((res) => {
    releaseLate = () => res({
      status: 200,
      text: async () => JSON.stringify({ ok: true, role: 'master', nonce: NONCE }),
      body: { cancel: async () => {} },
    });
  });
  let r;
  try {
    r = await attempt({ localStore: local, fetchImpl: slow, timeoutMs: 20 });
  } finally { globalThis.AbortController = savedAbort; }
  check('مهلة بلا AbortController: timeout بلا تغيير وبلا عدّ',
    r.ok === false && r.code === 'timeout' && snapshot(local) === before);
  releaseLate();
  await new Promise((res) => setTimeout(res, 60));
  check('نتيجة متأخرة بعد المهلة مهملة تماماً', snapshot(local) === before);
  const again = await attempt({ localStore: local, fetchImpl: fakeFetch(200, []) });
  check('inFlight تحرر بعد المهلة والمحاولة التالية تعمل', again.ok === true);
}

// قفل بعد 5×401: السادسة بلا طلب، وبعد الانتهاء تحقق بلا تغيير
{
  const local = seedLocal();
  let r;
  for (let i = 0; i < 5; i++) r = await attempt({ localStore: local, fetchImpl: fakeFetch(401, []) });
  check('الرفض الخامس يقفل 5 دقائق', r.code === 'wrong' && r.remainingMs === 300000
    && api.recoveryLockoutRemainingMs(local, NOW) === 300000);
  const calls = [];
  const blocked = await attempt({ localStore: local, fetchImpl: fakeFetch(200, calls) });
  check('أثناء القفل: لا طلب ولو برمز صحيح',
    blocked.code === 'locked' && calls.length === 0
    && local.getItem('rouks_pin_hash') === OLD_HASH);
  const beforeLater = snapshot(local);
  const later = await attempt({ localStore: local, fetchImpl: fakeFetch(200, []), nowFn: () => NOW + 300001 });
  check('بعد انتهاء القفل: التحقق ينجح بلا أي تغيير تخزين',
    later.ok === true && snapshot(local) === beforeLater);
}

// حالة استعادة فاسدة تقفل مؤقتاً فقط
{
  const garbage = seedLocal(); garbage.setItem(api.PIN_RECOVERY_LOCKOUT_KEY, 'garbage');
  const calls = [];
  const r = await attempt({ localStore: garbage, fetchImpl: fakeFetch(200, calls) });
  check('قفل استعادة فاسد: مقفل بلا طلب وأُعيدت كتابته سليماً',
    r.code === 'locked' && calls.length === 0
    && /^\d+$/.test(garbage.getItem(api.PIN_RECOVERY_LOCKOUT_KEY)));
  const far = seedLocal(); far.setItem(api.PIN_RECOVERY_LOCKOUT_KEY, String(NOW + 999999999));
  check('قفل بعيد جداً يُسقّف عند 5 دقائق لا أبدياً',
    api.recoveryLockoutRemainingMs(far, NOW) === 300000);
  const badCount = seedLocal(); badCount.setItem(api.PIN_RECOVERY_ATTEMPTS_KEY, 'garbage');
  const r2 = await attempt({ localStore: badCount, fetchImpl: fakeFetch(200, []) });
  check('عدّاد استعادة فاسد: مقفل بلا نجاح', r2.code === 'locked'
    && badCount.getItem('rouks_pin_hash') === OLD_HASH);
}

// لا طلب مزدوج أثناء الانتظار
{
  const local = seedLocal(); const calls = [];
  let release;
  const slow = (url, opts) => {
    calls.push({ url, opts });
    const nonce = new URL(url).searchParams.get('nonce');
    return new Promise((res) => {
      release = () => res({
        status: 200,
        text: async () => JSON.stringify({ ok: true, role: 'master', nonce }),
        body: { cancel: async () => {} },
      });
    });
  };
  const first = attempt({ localStore: local, fetchImpl: slow });
  const second = await attempt({ localStore: local, fetchImpl: slow });
  check('طلب ثانٍ أثناء الانتظار: مشغول وبلا طلب جديد',
    second.code === 'busy' && calls.length === 1);
  release();
  const r1 = await first;
  check('الطلب الأول يكمل بنجاح بعدها', r1.ok === true && calls.length === 1);
}

// بوابة دخول صارمة: قيم فاسدة تحظر مؤقتاً، وعدّ فشل دقيق
{
  const corruptLock = seedLocal({ lockout_until: 'garbage', login_attempts: '0' });
  const g = api.readLoginGate(corruptLock, NOW);
  check('lockout_until فاسدة: حظر مؤقت ورسالة وإعادة تثبيت سليمة',
    g.blocked === true && g.corrupt === true && g.remainingMs === 300000
    && corruptLock.getItem('lockout_until') === String(NOW + 300000));
  const corruptAttempts = seedLocal({ lockout_until: '', login_attempts: 'NaN' });
  check('login_attempts فاسدة: حظر مؤقت لا NaN صامت',
    api.readLoginGate(corruptAttempts, NOW).blocked === true);
  const far = seedLocal({ lockout_until: String(NOW + 999999999), login_attempts: '0' });
  const gf = api.readLoginGate(far, NOW);
  check('قفل دخول بعيد جداً: حظر 5 دقائق فقط لا أبدي',
    gf.blocked === true && gf.remainingMs === 300000);
  const active = seedLocal({ lockout_until: String(NOW + 120000), login_attempts: '0' });
  check('قفل نشط شرعي: متبقٍ دقيق',
    api.readLoginGate(active, NOW).remainingMs === 120000);
  const open = seedLocal({ lockout_until: '', login_attempts: '2' });
  check('لا قفل: البوابة مفتوحة', api.readLoginGate(open, NOW).blocked === false);
  const broken = seedLocal();
  broken.getItem = () => { throw new Error('denied'); };
  const gb = api.readLoginGate(broken, NOW);
  check('عطل قراءة تخزين في الدخول: رسالة تخزين منفصلة',
    gb.blocked === true && gb.storageError === true && gb.message.includes('التخزين المحلي'));
  const counter = seedLocal({ lockout_until: '', login_attempts: '4' });
  const rec = api.recordLoginFailure(counter, NOW);
  check('فشل دخول خامس يقفل 5 دقائق',
    rec.locked === true && counter.getItem('lockout_until') === String(NOW + 300000));
}

// توصيل الواجهة في العميل المشحون
const loginUi = main.slice(main.indexOf('function renderLogin()'), main.indexOf('function renderPinRecovery()'));
const recoveryUi = main.slice(main.indexOf('function renderPinRecovery()'), main.indexOf('function renderSetup('));
const setupUi = main.slice(main.indexOf('function renderSetup('), main.indexOf('async function handleLogin()'));
const loginFn = main.slice(main.indexOf('async function handleLogin()'), main.indexOf('async function saveMessage('));
check('زر «نسيت PIN؟» في شاشة PIN ويفتح الاستعادة',
  loginUi.includes('id="forgot-pin-btn"') && loginUi.includes('نسيت PIN؟')
  && loginUi.includes("getElementById('forgot-pin-btn').addEventListener('click', renderPinRecovery)"));
check('شاشة الاستعادة: نص صادق (لا استبدال مخزّن، حفظ عند الإتمام فقط)',
  recoveryUi.includes('رمز الجهاز لا يصلح هنا')
  && recoveryUi.includes('لن يُستبدل أبداً')
  && recoveryUi.includes('عند إتمام إنشاء PIN فقط')
  && recoveryUi.includes('لا يتغير PIN القديم'));
check('حقل رمز آمن السمات مع maxlength وlabel وaria',
  recoveryUi.includes('id="recovery-token-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"')
  && recoveryUi.includes('maxlength="1024"')
  && recoveryUi.includes('<label for="recovery-token-input"')
  && recoveryUi.includes('aria-label="رمز الوكيل الرئيسي"')
  && recoveryUi.includes('aria-describedby="recovery-error"')
  && recoveryUi.includes('direction:ltr'));
check('نجاح التحقق ينقل لوضع استعادة بالرمز في الذاكرة فقط مع verifiedAt',
  recoveryUi.includes('renderSetup({ recoveryToken: result.token, verifiedAt: Date.now() })')
  && !recoveryUi.includes('localStorage.setItem'));
check('انتهاء حالة التحقق بعد 5 دقائق وإفصاح حفظ الرئيسي في شاشة الإنشاء',
  main.includes('Date.now() - verifiedAt > 5 * 60000')
  && main.includes('يُحفظ رمز الوكيل على هذا الجهاز إن لم يوجد رمز مخزّن'));
check('إعادة التركيز بعد المحاولات الثلاث مع isConnected',
  main.includes('function refocusAuthField')
  && (main.match(/refocusAuthField\(/g) || []).length >= 4);
check('إنشاء PIN: حقل تأكيد وlabel وautocomplete وaria',
  setupUi.includes('id="pin-confirm-input"')
  && setupUi.includes('<label for="pin-input"')
  && setupUi.includes('<label for="pin-confirm-input"')
  && setupUi.includes('autocomplete="new-password"')
  && setupUi.includes('aria-describedby="setup-error"')
  && setupUi.includes('validateNewPin(pinInput.value, confirmInput.value)'));
check('إنشاء PIN: commit وحده يكتب وإلغاء الاستعادة يعود بلا تغيير',
  setupUi.includes('commitPinSetup({')
  && setupUi.includes('verifiedToken: recoveryToken')
  && setupUi.includes('id="setup-cancel-btn"')
  && setupUi.includes('renderLogin()'));
check('دخول: label وautocomplete current-password وaria وتطبيع أرقام',
  loginUi.includes('<label for="pin-input"')
  && loginUi.includes('autocomplete="current-password"')
  && loginUi.includes('aria-describedby="error-msg"')
  && loginFn.includes('normalizePinDigits(pinInput.value)'));
check('حراس in-flight داخل الدخول والإنشاء مع تعطيل الحقول',
  loginFn.includes('if (loginInFlight) return')
  && loginFn.includes('loginInFlight = true')
  && loginFn.includes('pinInput.disabled = true')
  && setupUi.includes('if (setupInFlight) return')
  && setupUi.includes('setupInFlight = true')
  && setupUi.includes('confirmInput.disabled = true'));
check('إعادة فحص تجزئة بعد verifyPin وقبل renderChat',
  loginFn.indexOf('await verifyPin(pin, storedHash)') >= 0
  && loginFn.indexOf('currentHash !== storedHash') > loginFn.indexOf('await verifyPin(pin, storedHash)')
  && loginFn.indexOf('currentHash !== storedHash') < loginFn.indexOf('await renderChat()'));
check('إشارة إبطال بين التبويبات على rouks_pin_hash',
  main.includes("window.addEventListener('storage'")
  && main.includes("e.key === 'rouks_pin_hash'")
  && main.includes('isAppUnlocked'));
check('حالة جارٍ التحقق role=status وaria-busy وتركيز أول حقل',
  recoveryUi.includes('id="recovery-status" role="status"')
  && recoveryUi.includes("card.setAttribute('aria-busy', 'true')")
  && recoveryUi.includes('focusAuthField(tokenInput)')
  && loginUi.includes('role="status"') && setupUi.includes('role="status"')
  && loginUi.includes('focusAuthField(pinInput)')
  && setupUi.includes('focusAuthField(pinInput)'));
check('خطأ تحت الحقل قبل الأزرار في الشاشات الثلاث',
  loginUi.indexOf('id="error-msg"') < loginUi.indexOf('id="login-btn"')
  && recoveryUi.indexOf('id="recovery-error"') < recoveryUi.indexOf('id="recovery-btn"')
  && setupUi.indexOf('id="setup-error"') < setupUi.indexOf('id="setup-btn"'));
check('تخطيط بطاقات: box-sizing و100dvh وoverflow',
  main.includes('min-height:100vh;min-height:100dvh')
  && main.includes('overflow-y:auto')
  && main.includes('max-width:400px;width:100%;box-sizing:border-box'));
check('لا رمز في URL ولا console ولا نسخ/مشاركة في مسار الاستعادة',
  !block.includes('?token=') && !recoveryUi.includes('?token=')
  && !block.includes('console.') && !recoveryUi.includes('console.')
  && !recoveryUi.includes('clipboard') && !recoveryUi.includes('navigator.share'));
check('التحقق إلى أصل العامل نفسه عبر httpBase و/bridge/auth-check',
  main.includes("const httpBase = 'https://rouks-agent.am1558272.workers.dev'")
  && block.includes('`${httpBaseUrl}/bridge/auth-check?nonce=')
  && recoveryUi.includes('httpBaseUrl: httpBase')
  && !block.includes('/bridge/summary'));
check('وجه المقنّع ما زال موجوداً',
  main.includes('rk-face-img') && main.includes('/face.svg') && main.includes('rk-face-btn') && !main.includes('rk-pupil'));


// إعادة تدقيق ChatGPT (2026-12-14): ثلاثة عيوب مثبتة أُصلحت
{
  const withPrev = fakeStore({ __rouks_storage_probe__: 'keep-this-value', other: 'x' });
  check('فحص تخزين: قيمة سابقة تحت مفتاح الفحص تُعاد كما هي',
    api.probeLocalStorage(withPrev) === true
    && withPrev.getItem('__rouks_storage_probe__') === 'keep-this-value'
    && withPrev.getItem('other') === 'x');
  const emptyPrev = fakeStore({ __rouks_storage_probe__: '' });
  check('فحص تخزين: قيمة سابقة فارغة تبقى فارغة لا محذوفة',
    api.probeLocalStorage(emptyPrev) === true
    && emptyPrev.getItem('__rouks_storage_probe__') === '');
  const noPrev = fakeStore({});
  check('فحص تخزين: بلا قيمة سابقة لا يبقى أثر للمفتاح',
    api.probeLocalStorage(noPrev) === true
    && noPrev.getItem('__rouks_storage_probe__') === null);
  const brokenWrite = fakeStore({ __rouks_storage_probe__: 'keep-this-value' });
  brokenWrite.setItem = () => { throw new Error('quota'); };
  check('فحص تخزين: فشل كتابة قبل أي تعديل يبقي القيمة السابقة',
    api.probeLocalStorage(brokenWrite) === false
    && brokenWrite.getItem('__rouks_storage_probe__') === 'keep-this-value');
  const brokenRead = fakeStore({ __rouks_storage_probe__: 'keep-this-value' });
  brokenRead.getItem = () => { throw new Error('denied'); };
  check('فحص تخزين: فشل قراءة أولى لا يمسح القيمة السابقة',
    api.probeLocalStorage(brokenRead) === false
    && brokenRead._map.get('__rouks_storage_probe__') === 'keep-this-value');
}
check('مؤشر تركيز مرئي لحقول وأزرار auth يغلب outline:none المضمّن',
  main.includes('#auth-card input:focus-visible, #auth-card button:focus-visible')
  && main.includes('outline: 3px solid #38bdf8 !important'));
check('فشل renderChat بعد commit ناجح: رسالة صادقة لا «لم يؤكد تغيير»',
  setupUi.includes('حُفظ PIN الجديد فعلاً، لكن تعذر فتح الدردشة الآن')
  && setupUi.indexOf('لم يُؤكَّد أي تغيير') >= 0
  && setupUi.indexOf('لم يُؤكَّد أي تغيير') < setupUi.indexOf('await renderChat()')
  && setupUi.indexOf('if (!committed.ok)') < setupUi.indexOf('await renderChat()'));
{
  const handler = main.slice(main.indexOf("window.addEventListener('storage'"),
    main.indexOf('// PIN-SESSION-START'));
  check('معالج storage يقفل تبويباً مفتوحاً عند تغيّر/مسح تجزئة PIN',
    handler.includes("e.key === 'rouks_pin_hash' || e.key === null")
    && handler.includes('isAppUnlocked')
    && handler.includes('clearPinSession(sessionStorage)')
    && handler.includes('renderLogin()'));
}

console.log(`${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
