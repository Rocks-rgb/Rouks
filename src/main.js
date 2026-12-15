
// ============================================================
// main.js — نسخة محلية مُراياة (CLOUD-MAIN.JS MIRROR RULE)
// المصدر: Rocks-rgb/Rouks src/main.js @ 4864d07bbc07c41cd23eebbce6288d5249b7f20e
// التاريخ: 2026-12-10 — نسخة محلية فقط، لم تُدفع إلى GitHub ولم تُنشر.
// المرايا المطبقة من الوكيل السحابي rouks-worker-v2.js (المحلي، 671 سطراً):
//   M1 بروتوكول JSON {type:'chat', text, history} بدل النص الخام (askAgent).
//   M2 رمز الوكيل: داخل حمولة رسالة الدردشة إن وُجد في التخزين المحلي، لا في
//      الرابط أبداً (نُقل خارج الرابط 2026-12-11 — الروابط أكثر عرضة للحفظ في
//      السجلات؛ بلا اشتراط — الوكيل مفتوح انتقالياً).
//   M3 هوية جهاز ثابتة ?user= (rouks_user_id) بدل مشاركة سجل default-user.
//   M4 مهلة العميل 70 ثانية بدل 60 (أطول من مهلة النموذج 60 ثانية).
//   M5 إرسال chatHistory (الجولات السابقة فقط) بدل تجميعها دون إرسال.
//   M6 حذف اتصال WebSocket الدائم في renderChat (بلا رمز ولا user ولا غرض).
//   M7 معالجة ردود JSON {type:'reply'}/{type:'error'} وإشعار {type:'tool'}.
//   M8 إعدادات الرمز (2026-12-11): واجهة إعدادات في ترويسة الدردشة (زر ⚙️)
//      تستدعي saveAgentToken؛ حقل + حفظ/مسح، والرمز لا يُعرض أبداً بعد حفظه.
//      وتلميح في أخطاء الاتصال يوجّه إلى الإعدادات عند غياب الرمز أو خطئه.
//   M9 جسر الأفكار والبحث (2026-12-11): لا تغيير بروتوكول — أداتا ideas
//      وweb_search تعملان عبر الدردشة نفسها من الخادم؛ نص الترحيب يذكرهما
//      فقط. مهلة العميل 70ث تبقى فوق ميزانية نموذج الخادم (60ث).
//   M11 موجة د (2026-12-11، بند 12): QR محلي ذاتي التوليد في
//      العميل (زر 🔳) — المحتوى لا يغادر الجهاز ولا خدمة خارجية.
//      أدوات الخادم الجديدة تعمل عبر الدردشة نفسها بلا تغيير بروتوكول.
//   M10 موجة ج (2026-12-11): واجهة HTTP مصادقة لنفس العامل (وسائط
//      صوت/صورة/رؤية/نطق، اشتراك push بموافقة المتصفح، إدارة رموز
//      أجهزة بالرمز الرئيسي، تصدير/استيراد). نص الصوت ووصف الصورة
//      بيانات تُعرض لمراجعة أحمد ولا تُرسل للنموذج تلقائياً. النطق
//      العربي بنطق الجهاز (لا نموذج عربي في Workers AI).
//   M12 بند 13 (2026-12-11): زر وسائط واحد 📎 يفتح ورقة اختيار عربية
//      (صورة معرض/كاميرا مع معاينة وتصغير، فيديو حتى 60ث/50MB
//      باستخراج حتى 4 إطارات عميلاً وفهم إطارات فقط بلا صوت/حركة،
//      تسجيل صوتي بعدّاد وإلغاء/إرسال ونص لمراجعة أحمد، توليد صورة،
//      نطق آخر رد + خيار نطق الردود، QR) — أزرار الوسائط المتفرقة
//      القديمة جُمعت في الورقة ولم تُلغَ وظائفها. نسخ الرسائل: زر
//      نسخ على كل رسالة + قائمة ضغط مطوّل/نقر أيمن (الرسالة/المحدد)
//      + زر نسخ داخل كل كتلة كود + تأكيد «نُسخ» وسقوط صادق عند رفض
//      الحافظة (تحديد تلقائي). حقول الرمز خارج مسار النسخ تماماً.
//   M13 ثيم وقائمة رسالة (2026-12-11): خلفية سوداء أساسية وزر تبديل
//      للأبيض مع حفظ الاختيار، وفقاعات تتغير مع الثيم بتباين مقروء.
//      قائمة ضغط مطوّل ببطاقة كاللقطة: نسخ، اختر النص، إعادة توليد،
//      أعجبني، لا يعجبني، قراءة بصوت عالٍ (نطق الجهاز)، مشاركة
//      (Web Share بسقوط نسخ صادق). التقييم محلي على الجهاز فقط —
//      لا مسار خادم له، ولا يُرسل نص الرسالة لأي جهة من القائمة.
//   M14 تصميم البطاقات العصرية المعتمد (2026-12-11): أفاتار مربع أزرق
//      ونقطة حالة نابضة، رقائق إجراءات سريعة وبطاقات تفاعلية في شاشة
//      الترحيب ترسل أسئلتها فعلياً، فقاعات بحركة دخول، وقائمة ضغط
//      مطوّل بصيغة التصميم: نسخ الكل/مشاركة/تحديد للنسخ بأيقونات SVG
//      عصرية (مستطيلان/عقد متصلة/مقص) مع بقية عناصر القائمة السباعية.
// التفاصيل: CLOUD-MAINJS-DRIFT-REPORT.md في المجلد نفسه.
// ============================================================

import './style.css'
import { db } from './db/index.js'
import { hashPin, verifyPin } from './auth.js'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const app = document.getElementById('app')
if (!app) throw new Error('Critical: #app element not found')

// Service worker حقيقي (F-21): تخزين مؤقت للثابت وعمل دون اتصال للواجهة.
// التسجيل هنا لا في سكربت inline حتى تسمح سياسة CSP الصارمة (F-20).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* الواجهة تعمل بدونه */ })
  })
}

// روابط رد النموذج: تبويب جديد مع rel آمن دائماً (ضد التصيّد/الخطف).
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
})

// رابط الوكيل الجديد. لا تغيّر هذا السطر إلا إذا غيّرت اسم العامل في Cloudflare.
const wsUrl = 'wss://rouks-agent.am1558272.workers.dev'
// نفس العامل عبر HTTPS لواجهة الوسائط/push/الأجهزة/التصدير (موجة ج).
const httpBase = 'https://rouks-agent.am1558272.workers.dev'
// طلب HTTP مصادق برمز الوكيل المحفوظ (رئيسي أو رمز جهاز) في الترويسة.
async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = getAgentToken()
  if (!token) throw new Error('أدخل رمز الوكيل من الإعدادات (⚙️) أولاً.')
  let res
  try {
    res = await fetch(httpBase + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    // فشل شبكة/حجب متصفح — رسالة عربية
    // صادقة بدل الخام، وبلا ادعاء نجاح (fail closed).
    throw new Error('تعذر الاتصال بالخادم — تحقق من الإنترنت ثم أعد المحاولة.')
  }
  let data = null
  try { data = await res.json() } catch { /* رد غير JSON */ }
  if (!res.ok) {
    const msg = (data && data.error) || `HTTP ${res.status}`
    throw new Error(res.status === 401
      ? 'رمز الوكيل غير صحيح — تحقق منه في الإعدادات (⚙️).' : msg)
  }
  return data
}
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

const MAX_MESSAGE_LENGTH = 4000
const MAX_SAVED_MESSAGES = 300
const MAX_DISPLAYED_MESSAGES = 50
const WS_TIMEOUT_MS = 55000 // أطول من ميزانية نموذج الوكيل الكلية (45 ثانية)
const MAX_HISTORY_SENT = 6 // يساوي MAX_CONTEXT في الوكيل — آخر 6 رسائل كسياق

// الرمز السري: يُقرأ من التخزين المحلي ولا يُشحن داخل الكود،
// لأن أي رمز داخل ملف JavaScript منشور يستطيع أي شخص قراءته من المتصفح.
// يُحفظ من واجهة الإعدادات (زر ⚙️ في ترويسة الدردشة) عبر saveAgentToken،
// ولا يُعرض أبداً بعد حفظه — الواجهة تعرض الحالة فقط (محفوظ/غير مضبوط).
function getAgentToken() {
  return localStorage.getItem('rouks_agent_token') || ''
}
function saveAgentToken(token) {
  localStorage.setItem('rouks_agent_token', token)
}
function clearAgentToken() {
  localStorage.removeItem('rouks_agent_token')
}

// هوية ثابتة لكل جهاز: يرسلها العميل كـ ?user= حتى لا يشترك كل المستخدمين
// في سجل default-user نفسه في الوكيل (الوكيل يفصل السجل لكل user).
function getUserId() {
  let id = localStorage.getItem('rouks_user_id')
  if (!id) {
    id = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
    try { localStorage.setItem('rouks_user_id', id) } catch { /* تجاهل */ }
  }
  return id
}

// الرابط يحمل ?user= فقط (معرّف جهاز، ليس سراً). رمز الوكيل لا يوضع في
// الرابط أبداً — يُرسل داخل حمولة رسالة الدردشة (askAgent) حتى لا يُحفظ
// في سجلات الروابط.
function buildWsUrl() {
  const params = new URLSearchParams({ user: getUserId() })
  return `${wsUrl}?${params.toString()}`
}

let isAppUnlocked = false
let loginInFlight = false
let setupInFlight = false
// إبطال بين التبويبات: تغيّر/حذف تجزئة PIN في تبويب آخر وأنت
// مفتوح هنا يقفل فوراً لشاشة الدخول. storage لا يصل لكاتبه أصلاً،
// فتبويب الاستعادة نفسه لا يقفل نفسه عند commit.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => {
    if ((e.key === 'rouks_pin_hash' || e.key === null) && isAppUnlocked) {
      clearPinSession(sessionStorage)
      renderLogin()
    }
  })
}

// PIN-SESSION-START
// جلسة فتح PIN حتى إغلاق التبويب فقط (اختيار أحمد 2026-12-13):
// sessionStorage ينجو من إعادة التحميل ويموت بإغلاق التبويب/التطبيق،
// بخلاف localStorage. القيمة لا تحمل PIN ولا أي سر — طابع وقت وبصمة
// سلامة شكل مربوطة بتجزئة PIN الحالية، فتغيير التجزئة أو أي قيمة
// فاسدة/مزورة الشكل لا تفتح (fail closed) وتُمسح. تنبيه صادق: PIN
// قفل واجهة فقط؛ من يملك الجهاز ولوحة المطور يستطيع تجاوزه أصلاً،
// والحماية الحقيقية للخادم هي رمز الوكيل.
const PIN_SESSION_KEY = 'rouks_pin_session'
function pinSessionChecksum(unlockedAt, pinHash) {
  const s = `rouks-pin-session-v1|${unlockedAt}|${pinHash}`
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
function makePinSessionValue(unlockedAt, pinHash) {
  return `v1.${unlockedAt.toString(36)}.${pinSessionChecksum(unlockedAt, pinHash)}`
}
function isValidPinSessionValue(value, pinHash, now) {
  if (typeof value !== 'string' || typeof pinHash !== 'string' || !pinHash) return false
  const m = /^v1\.([0-9a-z]{1,12})\.([0-9a-f]{8})$/.exec(value)
  if (!m) return false
  const unlockedAt = parseInt(m[1], 36)
  if (!Number.isSafeInteger(unlockedAt) || unlockedAt <= 0) return false
  if (unlockedAt > now + 60000) return false // طابع مستقبلي = قيمة مزورة/فاسدة
  return m[2] === pinSessionChecksum(unlockedAt, pinHash)
}
function markPinSessionUnlocked(sessionStore, pinHash, now) {
  try {
    sessionStore.setItem(PIN_SESSION_KEY, makePinSessionValue(now, pinHash))
    return true
  } catch { return false } // تعذر الحفظ: يفتح هذا التحميل فقط، وإعادة التحميل تطلب PIN
}
function clearPinSession(sessionStore) {
  try { sessionStore.removeItem(PIN_SESSION_KEY) } catch { /* تجاهل */ }
}
function hasValidPinSession(sessionStore, pinHash, now) {
  let value = null
  try { value = sessionStore.getItem(PIN_SESSION_KEY) } catch { return false }
  if (value === null) return false
  if (!isValidPinSessionValue(value, pinHash, now)) {
    clearPinSession(sessionStore)
    return false
  }
  return true
}
// الحظر المؤقت بعد محاولات فاشلة يمنع تجاوز الجلسة: قيمة نشطة أو
// فاسدة الشكل تمنع الدخول المباشر (fail closed للتجاوز)، والدخول
// الصحيح بـ PIN يبقى طريق الاسترداد ويمسح الحظر.
function isPinLockoutBlocking(localStore, now) {
  let raw = null
  try { raw = localStore.getItem('lockout_until') } catch { return true }
  if (raw === null || raw === '') return false
  if (!/^\d{1,16}$/.test(raw)) return true
  return now < Number(raw)
}
// PIN-SESSION-END

// PIN-RECOVERY-START
// استعادة PIN المنسي برمز الوكيل الرئيسي (أمر أحمد 2026-12-14،
// إصلاحات تدقيقَي Claude وChatGPT في اليوم نفسه):
// التحقق عند الخادم عبر GET /bridge/auth-check?nonce=… (رئيسي فقط،
// 403 لرمز جهاز صحيح، حد معدل قبل المصادقة، صفر توليد، بلا D1).
// الذرية: نجاح التحقق لا يغيّر أي تخزين — الرمز المتحقق منه يبقى
// في الذاكرة فقط حتى commit إنشاء PIN الجديد بعد التأكيد والتجزئة؛
// ترك الشاشة قبل commit يبقي PIN القديم والرمز المخزّن كما هما.
// رمز مخزّن لا يُستبدل أبداً؛ الرئيسي يُحفظ عند commit فقط إن كان
// rouks_agent_token فارغاً. المحادثات (IndexedDB) والهوية والثيم
// لا تُمس. كل فشل مغلق، والفشل الجزئي في commit يُوصف بدقة.
const PIN_RECOVERY_ATTEMPTS_KEY = 'rouks_pin_recovery_attempts'
const PIN_RECOVERY_LOCKOUT_KEY = 'rouks_pin_recovery_lockout_until'
const PIN_RECOVERY_MAX_TOKEN_LENGTH = 1024
const PIN_RECOVERY_MAX_ATTEMPTS = 5
const PIN_RECOVERY_LOCKOUT_MS = 5 * 60000
const PIN_RECOVERY_TIMEOUT_MS = 15000
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_LOCKOUT_MS = 5 * 60000
let pinRecoveryInFlight = false

// تطبيع الأرقام العربية-الهندية (٠-٩ و۰-۹) إلى 0-9 مرة واحدة عند
// الحد، في الدخول والإنشاء والتأكيد قبل التحقق والتجزئة.
function normalizePinDigits(raw) {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
}
function isValidPinDigits(pin) { return /^[0-9]{4}$/.test(normalizePinDigits(pin)) }

// تأكيد PIN الجديد: تطابق بعد التطبيع شرط قبل أي حفظ.
function validateNewPin(pinRaw, confirmRaw) {
  const pin = normalizePinDigits(pinRaw)
  const confirm = normalizePinDigits(confirmRaw)
  if (!/^[0-9]{4}$/.test(pin)) return { ok: false, message: 'يجب إدخال 4 أرقام.' }
  if (pin !== confirm) return { ok: false, message: 'PIN والتأكيد غير متطابقين. أعد إدخالهما.' }
  return { ok: true, pin }
}

// توحيد الرمز مرة واحدة عند الحد (كحفظ الإعدادات: trim للطرفين).
// سبب الرفض محدد، ولا قصّ يحوّل رمزاً إلى آخر.
function recoveryTokenError(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return 'أدخل رمز الوكيل الرئيسي.'
  const token = raw.trim()
  if (token.length > PIN_RECOVERY_MAX_TOKEN_LENGTH) {
    return 'الرمز المدخل أطول من الحد المسموح. الصق الرمز كما هو دون زيادة.'
  }
  if (/[^\x20-\x7e]/.test(token)) {
    return 'الرمز فيه أحرف لا تصلح في ترويسة (عربية أو تحكم). الصق الرمز كما هو من Cloudflare دون تغيير.'
  }
  return null
}
function canonicalizeRecoveryToken(raw) {
  return recoveryTokenError(raw) ? null : raw.trim()
}

// فحص قراءة/كتابة مبكر قبل طلب التحقق: عطل التخزين رسالته منفصلة
// ولا يُحسب محاولة ولا يصل للخادم. قيمة سابقة تحت مفتاح الفحص
// تُحفظ وتُعاد كما هي — الفحص لا يحذف بيانات موجودة عند التصادم،
// ولا يمسح شيئاً إن فشل قبل أن يكتب أصلاً.
function probeLocalStorage(localStore) {
  const key = '__rouks_storage_probe__'
  let previous = null
  let wrote = false
  const restore = () => {
    if (previous === null) localStore.removeItem(key)
    else localStore.setItem(key, previous)
  }
  try {
    previous = localStore.getItem(key)
    localStore.setItem(key, '1')
    wrote = true
    const ok = localStore.getItem(key) === '1'
    restore()
    return ok && localStore.getItem(key) === previous
  } catch {
    if (wrote) { try { restore() } catch { /* تجاهل */ } }
    return false
  }
}

// nonce عشوائي آمن يُعاد من الخادم ويُفحص في الجسم: رد قديم/مخزّن
// أو جسم مزوّر لا يمر. بلا مصدر عشوائية آمن = فشل مغلق.
function makeRecoveryNonce(nonceFn) {
  if (typeof nonceFn === 'function') {
    const n = nonceFn()
    return typeof n === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(n) ? n : null
  }
  try {
    const bytes = new Uint8Array(18)
    crypto.getRandomValues(bytes)
    let out = ''
    for (const b of bytes) out += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'[b & 63]
    return out
  } catch { return null }
}

// المتبقي من قفل الاستعادة. قيمة فاسدة أو أبعد من مدة القفل
// (ساعة رجعت/عبث) تُقفل 5 دقائق من الآن وتُعاد كتابتها سليمة —
// مغلق بلا قفل أبدي. فشل قراءة التخزين = مقفل (fail closed).
function recoveryLockoutRemainingMs(localStore, now) {
  let raw = null
  try { raw = localStore.getItem(PIN_RECOVERY_LOCKOUT_KEY) } catch { return PIN_RECOVERY_LOCKOUT_MS }
  if (raw === null || raw === '') return 0
  if (!/^\d{1,16}$/.test(raw) || Number(raw) - now > PIN_RECOVERY_LOCKOUT_MS) {
    try { localStore.setItem(PIN_RECOVERY_LOCKOUT_KEY, String(now + PIN_RECOVERY_LOCKOUT_MS)) } catch { /* يبقى مقفلاً هذه المحاولة */ }
    return PIN_RECOVERY_LOCKOUT_MS
  }
  const remaining = Number(raw) - now
  return remaining > 0 ? remaining : 0
}

function recoveryAttempts(localStore) {
  let raw = null
  try { raw = localStore.getItem(PIN_RECOVERY_ATTEMPTS_KEY) } catch { return PIN_RECOVERY_MAX_ATTEMPTS }
  if (raw === null || raw === '') return 0
  if (!/^\d{1,3}$/.test(raw)) return PIN_RECOVERY_MAX_ATTEMPTS
  return Math.min(Number(raw), PIN_RECOVERY_MAX_ATTEMPTS)
}

// يُعدّ فقط رفض 401 (رمز خاطئ)؛ 403 رمز جهاز صحيح لا يُحتسب
// تخميناً، والشبكة/429/503 لا تُعدّ.
function recordPinRecoveryFailure(localStore, now) {
  const attempts = recoveryAttempts(localStore) + 1
  if (attempts >= PIN_RECOVERY_MAX_ATTEMPTS) {
    try { localStore.setItem(PIN_RECOVERY_LOCKOUT_KEY, String(now + PIN_RECOVERY_LOCKOUT_MS)) } catch { /* القفل العميل إضافي؛ حد الخادم هو الحارس */ }
    try { localStore.setItem(PIN_RECOVERY_ATTEMPTS_KEY, '0') } catch { /* تجاهل */ }
    return { locked: true, remainingMs: PIN_RECOVERY_LOCKOUT_MS, attemptsLeft: 0 }
  }
  try { localStore.setItem(PIN_RECOVERY_ATTEMPTS_KEY, String(attempts)) } catch { /* تجاهل */ }
  return { locked: false, remainingMs: 0, attemptsLeft: PIN_RECOVERY_MAX_ATTEMPTS - attempts }
}

// بوابة قفل الدخول الصارمة: قيم lockout_until/login_attempts فاسدة
// أو بعيدة جداً = حظر مؤقت 5 دقائق يُعاد تثبيته سليماً ورسالة،
// لا NaN صامت يفتح أو يعلّق. عطل قراءة التخزين رسالته منفصلة.
function readLoginGate(localStore, now) {
  let rawLock = null
  let rawAttempts = null
  try {
    rawLock = localStore.getItem('lockout_until')
    rawAttempts = localStore.getItem('login_attempts')
  } catch {
    return { blocked: true, storageError: true, remainingMs: LOGIN_LOCKOUT_MS,
      message: 'تعذر قراءة التخزين المحلي على هذا الجهاز. فعّل تخزين الموقع ثم أعد المحاولة.' }
  }
  const lockCorrupt = rawLock !== null && rawLock !== '' && !/^\d{1,16}$/.test(rawLock)
  const attemptsCorrupt = rawAttempts !== null && rawAttempts !== ''
    && (!/^\d{1,3}$/.test(rawAttempts) || Number(rawAttempts) >= LOGIN_MAX_ATTEMPTS)
  const lockUntil = lockCorrupt ? 0 : Number(rawLock || 0)
  const farFuture = lockUntil - now > LOGIN_LOCKOUT_MS
  if (lockCorrupt || attemptsCorrupt || farFuture) {
    try {
      localStore.setItem('lockout_until', String(now + LOGIN_LOCKOUT_MS))
      localStore.setItem('login_attempts', '0')
    } catch {
      return { blocked: true, storageError: true, remainingMs: LOGIN_LOCKOUT_MS,
        message: 'تعذر الكتابة في التخزين المحلي على هذا الجهاز. فعّل تخزين الموقع ثم أعد المحاولة.' }
    }
    return { blocked: true, corrupt: true, remainingMs: LOGIN_LOCKOUT_MS,
      message: 'قيم قفل الدخول على هذا الجهاز فاسدة، فحُظر الدخول مؤقتاً 5 دقائق حمايةً للحساب.' }
  }
  if (lockUntil > now) {
    const remainingMs = lockUntil - now
    return { blocked: true, remainingMs,
      message: `محظور مؤقتاً. حاول بعد ${Math.ceil(remainingMs / 60000)} دقيقة.` }
  }
  return { blocked: false, remainingMs: 0 }
}

function recordLoginFailure(localStore, now) {
  let raw = null
  try { raw = localStore.getItem('login_attempts') } catch {
    return { storageError: true, locked: false, attemptsLeft: 0, remainingMs: 0,
      message: 'تعذر الكتابة في التخزين المحلي على هذا الجهاز.' }
  }
  if (raw !== null && raw !== '' && !/^\d{1,3}$/.test(raw)) {
    try {
      localStore.setItem('lockout_until', String(now + LOGIN_LOCKOUT_MS))
      localStore.setItem('login_attempts', '0')
    } catch { /* الحظر يُعلن رغم فشل التثبيت */ }
    return { locked: true, corrupt: true, attemptsLeft: 0, remainingMs: LOGIN_LOCKOUT_MS,
      message: 'قيم قفل الدخول فاسدة، فحُظر الدخول مؤقتاً 5 دقائق.' }
  }
  const attempts = Number(raw || 0) + 1
  try {
    if (attempts >= LOGIN_MAX_ATTEMPTS) {
      localStore.setItem('lockout_until', String(now + LOGIN_LOCKOUT_MS))
      localStore.setItem('login_attempts', '0')
      return { locked: true, attemptsLeft: 0, remainingMs: LOGIN_LOCKOUT_MS,
        message: '5 محاولات خاطئة. مقفل 5 دقائق.' }
    }
    localStore.setItem('login_attempts', String(attempts))
  } catch {
    return { storageError: true, locked: false, attemptsLeft: 0, remainingMs: 0,
      message: 'تعذر الكتابة في التخزين المحلي على هذا الجهاز.' }
  }
  return { locked: false, attemptsLeft: LOGIN_MAX_ATTEMPTS - attempts, remainingMs: 0,
    message: `خطأ. باقي ${LOGIN_MAX_ATTEMPTS - attempts} محاولات.` }
}

// commit وحده يكتب: تجزئة PIN الجديد أولاً مع تأكيد قراءة، ثم مسح
// عدّادات الدخول/الاستعادة والجلسة، ثم حفظ الرمز المتحقق منه فقط
// إن لم يوجد رمز مخزّن (المخزّن لا يُستبدل أبداً). فشل جزئي يرجع
// changed دقيقاً ورسالة تصف ما حدث فعلاً.
function commitPinSetup({ localStore, sessionStore, newPinHash, verifiedToken }) {
  const changed = []
  if (typeof newPinHash !== 'string' || !newPinHash) {
    return { ok: false, code: 'storage', changed,
      message: 'تعذر تجهيز PIN الجديد؛ لم يتغير شيء.' }
  }
  let existingToken = null
  try { existingToken = localStore.getItem('rouks_agent_token') } catch {
    return { ok: false, code: 'storage', changed,
      message: 'تعذر قراءة التخزين المحلي؛ لم يتغير شيء.' }
  }
  let hashSaved = false
  try {
    localStore.setItem('rouks_pin_hash', newPinHash)
    hashSaved = localStore.getItem('rouks_pin_hash') === newPinHash
  } catch { hashSaved = false }
  if (!hashSaved) {
    let current = null
    try { current = localStore.getItem('rouks_pin_hash') } catch { /* مجهول */ }
    if (current === newPinHash) hashSaved = true
    else {
      return { ok: false, code: 'storage', changed,
        message: 'تعذر حفظ PIN الجديد على هذا الجهاز؛ بقي PIN السابق كما هو. فعّل تخزين الموقع ثم أعد المحاولة.' }
    }
  }
  changed.push('pin')
  const clearFailures = []
  for (const key of ['login_attempts', 'lockout_until',
    PIN_RECOVERY_ATTEMPTS_KEY, PIN_RECOVERY_LOCKOUT_KEY]) {
    try {
      localStore.removeItem(key)
      if (localStore.getItem(key) !== null) clearFailures.push(key)
    } catch { clearFailures.push(key) }
  }
  if (!clearFailures.length) changed.push('counters')
  try { sessionStore.removeItem('rouks_pin_session') } catch { /* جلسة مربوطة بالتجزئة القديمة وباطلة أصلاً */ }
  let tokenSaved = false
  let tokenFailed = false
  if (verifiedToken && !existingToken) {
    try {
      localStore.setItem('rouks_agent_token', verifiedToken)
      tokenSaved = localStore.getItem('rouks_agent_token') === verifiedToken
    } catch { tokenSaved = false }
    if (tokenSaved) changed.push('token')
    else tokenFailed = true
  }
  if (clearFailures.length || tokenFailed) {
    return { ok: false, code: 'partial', changed, tokenSaved,
      keptExistingToken: !!existingToken,
      message: 'حُفظ PIN الجديد فعلاً.'
        + (clearFailures.length ? ' تعذر مسح عدّادات القفل، فقد يبقى حظر مؤقت قائماً.' : '')
        + (tokenFailed ? ' تعذر حفظ رمز الوكيل على الجهاز؛ أدخله من الإعدادات بعد الدخول بـPIN الجديد.' : '')
        + ' اضغط «إنشاء وحفظ» مجدداً لإعادة المحاولة، أو ادخل بـPIN الجديد.' }
  }
  return { ok: true, code: 'ok', changed, tokenSaved, keptExistingToken: !!existingToken }
}

// التحقق وحده: لا كتابة تخزين عند النجاح (عدّادات الفشل والقفل
// وحدهما يُكتبان عند رفض صريح/حالة فاسدة). الرمز يرجع في الذاكرة
// لشاشة الإنشاء، وcommitPinSetup وحده يحفظه إن لزم.
async function attemptPinRecovery({ rawToken, localStore, fetchImpl, httpBaseUrl, nowFn, timeoutMs, nonceFn }) {
  if (pinRecoveryInFlight) return { ok: false, code: 'busy', message: 'جارٍ التحقق… انتظر.' }
  const now = () => (typeof nowFn === 'function' ? nowFn() : Date.now())
  const tokenError = recoveryTokenError(rawToken)
  if (tokenError) return { ok: false, code: 'invalid', message: tokenError }
  const token = rawToken.trim()
  if (!probeLocalStorage(localStore)) {
    return { ok: false, code: 'storage',
      message: 'التخزين المحلي على هذا الجهاز لا يعمل قراءةً وكتابةً، فلا يمكن إتمام الاستعادة. فعّل تخزين الموقع ثم أعد المحاولة.' }
  }
  let remaining = recoveryLockoutRemainingMs(localStore, now())
  if (remaining <= 0 && recoveryAttempts(localStore) >= PIN_RECOVERY_MAX_ATTEMPTS) {
    try { localStore.setItem(PIN_RECOVERY_LOCKOUT_KEY, String(now() + PIN_RECOVERY_LOCKOUT_MS)) } catch { /* تجاهل */ }
    try { localStore.setItem(PIN_RECOVERY_ATTEMPTS_KEY, '0') } catch { /* تجاهل */ }
    remaining = PIN_RECOVERY_LOCKOUT_MS
  }
  if (remaining > 0) {
    return { ok: false, code: 'locked', remainingMs: remaining,
      message: `محاولات استعادة كثيرة. حاول بعد ${Math.ceil(remaining / 60000)} دقيقة.` }
  }
  const nonce = makeRecoveryNonce(nonceFn)
  if (!nonce) {
    return { ok: false, code: 'unavailable',
      message: 'متصفح هذا الجهاز لا يوفر عشوائية آمنة للتحقق. جرّب متصفحاً محدّثاً.' }
  }
  pinRecoveryInFlight = true
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const limit = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : PIN_RECOVERY_TIMEOUT_MS
  let timer = null
  try {
    // مهلة حقيقية بمؤقت مستقل حتى بلا AbortController: نتيجة
    // متأخرة بعد المهلة تُهمل ولا تنفّذ أي تغيير أو عدّ.
    const operation = (async () => {
      const res = await fetchImpl(`${httpBaseUrl}/bridge/auth-check?nonce=${encodeURIComponent(nonce)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        ...(controller ? { signal: controller.signal } : {}),
      })
      const status = res ? res.status : 0
      if (status === 403) {
        // 403 وحده لا يجزم أنه رمز جهاز (قد يكون WAF): الجسم يقرر.
        let bodyText = null
        try {
          if (res && typeof res.text === 'function') bodyText = await res.text()
          else if (res && typeof res.json === 'function') bodyText = JSON.stringify(await res.json())
        } catch { bodyText = null }
        return { status, bodyText }
      }
      if (status !== 200) {
        try {
          if (res && res.body && typeof res.body.cancel === 'function') {
            const p = res.body.cancel()
            if (p && typeof p.catch === 'function') p.catch(() => {})
          }
        } catch { /* الجسم لا يُقرأ في الفشل */ }
        return { status, bodyText: null }
      }
      let bodyText = null
      if (res && typeof res.text === 'function') bodyText = await res.text()
      else if (res && typeof res.json === 'function') bodyText = JSON.stringify(await res.json())
      return { status, bodyText }
    })()
    const outcome = await Promise.race([
      operation.then((v) => ({ done: true, ...v }), () => ({ done: true, status: 0, bodyText: null })),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          try { if (controller) controller.abort() } catch { /* تجاهل */ }
          resolve({ done: false, timeout: true })
        }, limit)
      }),
    ])
    if (!outcome.done) {
      return { ok: false, code: 'timeout',
        message: 'انتهت مهلة التحقق. لم يتغير شيء؛ تحقق من الإنترنت ثم أعد المحاولة.' }
    }
    const status = outcome.status
    if (status === 200) {
      let body = null
      try {
        if (typeof outcome.bodyText === 'string' && outcome.bodyText.length <= 1024) {
          body = JSON.parse(outcome.bodyText)
        }
      } catch { body = null }
      if (!body || typeof body !== 'object' || Array.isArray(body)
        || body.ok !== true || body.role !== 'master' || body.nonce !== nonce) {
        return { ok: false, code: 'unavailable',
          message: 'رد الخادم لا يطابق طلب التحقق. لم يتغير شيء؛ أعد المحاولة لاحقاً.' }
      }
      return { ok: true, code: 'ok', token }
    }
    if (status === 401) {
      const rec = recordPinRecoveryFailure(localStore, now())
      return { ok: false, code: 'wrong', attemptsLeft: rec.attemptsLeft, remainingMs: rec.remainingMs,
        message: rec.locked
          ? `رمز الوكيل غير صحيح. قُفلت الاستعادة ${Math.ceil(rec.remainingMs / 60000)} دقائق.`
          : 'رمز الوكيل غير صحيح.' }
    }
    if (status === 403) {
      let err = null
      try {
        if (typeof outcome.bodyText === 'string' && outcome.bodyText.length <= 1024) {
          err = JSON.parse(outcome.bodyText)?.error
        }
      } catch { err = null }
      if (err !== 'master token required') {
        return { ok: false, code: 'unavailable', message: 'تعذر التحقق من الخادم الآن. لم يتغير شيء؛ أعد المحاولة لاحقاً.' }
      }
      return { ok: false, code: 'device',
        message: 'هذا رمز جهاز صحيح لكنه لا يملك صلاحية الاستعادة. أدخل رمز الوكيل الرئيسي (AGENT_TOKEN).' }
    }
    if (status === 429) {
      return { ok: false, code: 'rate', message: 'طلبات كثيرة الآن. انتظر قليلاً ثم أعد المحاولة.' }
    }
    return { ok: false, code: 'unavailable', message: 'تعذر التحقق من الخادم الآن. لم يتغير شيء؛ أعد المحاولة لاحقاً.' }
  } catch {
    return { ok: false, code: 'unavailable', message: 'تعذر التحقق من الخادم الآن. لم يتغير شيء؛ تحقق من الإنترنت ثم أعد المحاولة.' }
  } finally {
    if (timer) clearTimeout(timer)
    pinRecoveryInFlight = false
  }
}
// PIN-RECOVERY-END

const mdStyles = document.createElement('style')
mdStyles.textContent = `
  :root, :root[data-theme="dark"] {
    --rk-bg:#000000; --rk-chat-bg:linear-gradient(180deg,#050505 0%,#000000 100%);
    --rk-header-bg:#0d0d0f; --rk-header-text:#f5f5f7; --rk-header-border:#26262a;
    --rk-user-bubble-bg:linear-gradient(135deg,#2563eb,#1d4ed8); --rk-user-bubble-text:#ffffff;
    --rk-ai-bubble-bg:#1c1c1e; --rk-ai-bubble-text:#f5f5f7; --rk-ai-bubble-border:#2c2c2e;
    --rk-input-area-bg:rgba(13,13,15,.96); --rk-input-bg:#1c1c1e; --rk-input-text:#f5f5f7;
    --rk-panel-bg:#1c1c1e; --rk-text:#f5f5f7; --rk-muted:#a1a1aa; --rk-faint:#8e8e93;
    --rk-soft-bg:#2c2c2e; --rk-border:#3a3a3c; --rk-sheet-btn-bg:#2c2c2e;
    --rk-menu-bg:#2c2c2e; --rk-menu-text:#f5f5f7; --rk-menu-sep:rgba(255,255,255,.14);
    --rk-code-inline-bg:#2c2c2e; --rk-code-inline-text:#c7d2fe;
    --rk-toast-bg:#f5f5f7; --rk-toast-text:#111113; --rk-media-btn-bg:#2c2c2e; --rk-media-btn-text:#93c5fd;
    color-scheme: dark;
  }
  :root[data-theme="light"] {
    --rk-bg:#eef2f7; --rk-chat-bg:#eef2f7;
    --rk-header-bg:#ffffff; --rk-header-text:#0f172a; --rk-header-border:#e5eaf2;
    --rk-user-bubble-bg:#2563eb; --rk-user-bubble-text:#ffffff;
    --rk-ai-bubble-bg:#ffffff; --rk-ai-bubble-text:#0f172a; --rk-ai-bubble-border:transparent;
    --rk-input-area-bg:rgba(255,255,255,.9); --rk-input-bg:#ffffff; --rk-input-text:#0f172a;
    --rk-panel-bg:#ffffff; --rk-text:#0f172a; --rk-muted:#64748b; --rk-faint:#94a3b8;
    --rk-soft-bg:#eef2f7; --rk-border:#e5eaf2; --rk-sheet-btn-bg:#f8fafc;
    --rk-menu-bg:#ffffff; --rk-menu-text:#0f172a; --rk-menu-sep:#e5eaf2;
    --rk-code-inline-bg:#e0e7ff; --rk-code-inline-text:#3730a3;
    --rk-toast-bg:#111827; --rk-toast-text:#ffffff; --rk-media-btn-bg:#e0e7ff; --rk-media-btn-text:#1d4ed8;
    color-scheme: light;
  }
  html, body { background: var(--rk-bg); }
  .markdown-content { line-height: 1.8; font-size: 15px; word-break: break-word; }
  .markdown-content pre { background: #0f172a; color: #f8fafc; padding: 12px; border-radius: 12px; overflow-x: auto; direction: ltr; text-align: left; margin: 12px 0; font-size: 14px; }
  .markdown-content code { font-family: monospace; background: var(--rk-code-inline-bg); color: var(--rk-code-inline-text); padding: 2px 6px; border-radius: 4px; direction: ltr; display: inline-block; }
  .markdown-content pre code { background: transparent; color: inherit; padding: 0; display: block; }
  .markdown-content p { margin: 0 0 12px 0; }
  .markdown-content p:last-child { margin-bottom: 0; }
  .msg-time { display: block; font-size: 11px; opacity: 0.6; margin-top: 6px; }
  .rouks-touch { min-width: 48px; min-height: 48px; }
  .rouks-press { transition: transform .12s ease, background-color .12s ease, opacity .12s ease; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .rouks-press:active { transform: scale(.96); }
  .rouks-press:focus-visible, .rouks-sheet-btn:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }
  /* حقول/أزرار شاشات PIN والاستعادة والإنشاء: مؤشر تركيز مرئي
     للوحة المفاتيح يغلب outline:none المضمّن في أنماط الحقول. */
  #auth-card input:focus-visible, #auth-card button:focus-visible { outline: 3px solid #38bdf8 !important; outline-offset: 2px; }
  .rouks-sheet-btn { display:flex; align-items:center; gap:12px; width:100%; box-sizing:border-box; min-height:56px; padding:12px 14px; background:var(--rk-sheet-btn-bg); color:var(--rk-text); border:1px solid var(--rk-border); border-radius:14px; font-size:15px; font-weight:bold; cursor:pointer; text-align:right; font-family:system-ui,sans-serif; transition: transform .12s ease, background-color .12s ease; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .rouks-sheet-btn:active { transform: scale(.98); background:var(--rk-soft-bg); }
  .rouks-sheet-btn small { display:block; font-size:12px; font-weight:normal; color:var(--rk-muted); margin-top:2px; line-height:1.6; }
  .rouks-overlay { position:fixed; inset:0; background:rgba(15,23,42,.55); z-index:30; display:none; align-items:flex-end; justify-content:center; }
  .rouks-panel { background:var(--rk-panel-bg); color:var(--rk-text); border-radius:20px 20px 0 0; padding:18px; width:100%; max-width:520px; max-height:92vh; overflow-y:auto; box-sizing:border-box; font-family:system-ui,sans-serif; direction:rtl; text-align:right; box-shadow:0 -8px 32px rgba(0,0,0,.25); }
  @media (min-width: 640px) { .rouks-overlay { align-items:center; padding:24px; } .rouks-panel { border-radius:20px; } }
  .rouks-typing-dots::after { content:'…'; animation: rouks-dots 1.2s steps(4) infinite; }
  @keyframes rouks-dots { 0% { opacity:.2; } 50% { opacity:1; } 100% { opacity:.2; } }
  .rouks-rec-dot { width:16px; height:16px; border-radius:50%; background:#dc2626; display:inline-block; animation: rouks-pulse 1s ease-in-out infinite; }
  @keyframes rouks-pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.45; transform:scale(.8); } }
  .rouks-progress-track { height:10px; background:var(--rk-soft-bg); border-radius:999px; overflow:hidden; }
  .rouks-progress-bar { height:100%; width:0; background:linear-gradient(90deg,#2563eb,#7c3aed); border-radius:999px; transition: width .2s ease; }
  .rouks-bubble { user-select: text; -webkit-user-select: text; -webkit-touch-callout: default; cursor: text; }
  #msg-menu-scrim { position:fixed; inset:0; z-index:39; display:none; background:rgba(0,0,0,.45); }
  #msg-context-menu { position:fixed; z-index:40; display:none; background:var(--rk-menu-bg); color:var(--rk-menu-text); border:1px solid var(--rk-border); border-radius:24px; box-shadow:0 24px 56px rgba(2,12,27,.5); padding:6px; backdrop-filter:blur(14px); width:min(320px,86vw); direction:rtl; font-family:system-ui,sans-serif; overflow:hidden; }
  #msg-context-menu button { display:flex; align-items:center; gap:12px; width:100%; min-height:54px; padding:10px 12px; background:transparent; border:none; border-radius:16px; color:inherit; font-size:16px; text-align:right; cursor:pointer; font-family:system-ui,sans-serif; box-sizing:border-box; -webkit-tap-highlight-color:transparent; touch-action:manipulation; transition:background .18s ease, transform .18s ease; }
  #msg-context-menu button:hover { background:rgba(56,189,248,.14); }
  #msg-context-menu button:last-child { border-bottom:none; }
  #msg-context-menu button:active { background:rgba(56,189,248,.22); transform:scale(.985); }
  #msg-context-menu button:focus-visible { outline:3px solid #93c5fd; outline-offset:-3px; }
  #msg-context-menu .rk-menu-icon { width:36px; height:36px; border-radius:12px; background:rgba(56,189,248,.14); flex-shrink:0; display:flex; align-items:center; justify-content:center; }
  #msg-context-menu .rk-menu-icon svg { width:22px; height:22px; }
  #msg-context-menu button[aria-pressed="true"] { font-weight:bold; }
  #msg-context-menu button[aria-pressed="true"] .rk-menu-icon { color:#f59e0b; }
  .rk-logo { position:relative; transition:transform .25s cubic-bezier(.2,1.6,.4,1); }
  /* وجه Rouks الحي (تصحيح أحمد 2026-12-13): أيقونة ثابتة في الأعلى
     داخل الترويسة الثابتة، عيون SVG تتحرك وترمش وتتفاعل — لا سحب
     ولا إخفاء ولا توهج بديلاً عن العيون. */
  .rk-face-btn { position:relative; width:64px; height:64px; flex:none; padding:0; border:none; background:transparent; cursor:pointer; -webkit-tap-highlight-color:transparent; touch-action:manipulation; border-radius:22px; }
  .rk-face-btn:focus-visible { outline:3px solid rgba(56,189,248,.8); outline-offset:2px; }
  .rk-face-btn:active .rk-logo { transform:scale(.9); }
  .rk-face { display:block; width:64px; height:64px; }
  .rk-pupil { transition:transform .18s cubic-bezier(.2,1.6,.4,1); }
  .rk-pupil circle { transition:fill .2s ease; }
  .rk-lid { transform:translateY(-26px); transition:transform .09s ease-in; }
  .rk-face-btn.blink .rk-lid, .rk-face-btn[data-state="send"] .rk-lid { transform:translateY(0); }
  .rk-face-btn.wink .rk-lid-l { transform:translateY(0); }
  .rk-brow { transition:transform .25s cubic-bezier(.2,1.6,.4,1); }
  .rk-mouth { opacity:0; transition:opacity .2s ease; }
  .rk-mouth-smile { opacity:1; }
  .rk-cheek { opacity:0; transition:opacity .25s ease; }
  .rk-face-btn[data-state="typing"] .rk-brow { transform:translateY(-3px); }
  .rk-face-btn[data-state="waiting"] .rk-pupil { animation:rk-eye-scan 1.6s ease-in-out infinite; }
  .rk-face-btn[data-state="waiting"] .rk-brow-l { transform:translateY(-4px) rotate(-6deg); }
  .rk-face-btn[data-state="waiting"] .rk-brow-r { transform:translateY(1px) rotate(4deg); }
  .rk-face-btn[data-state="waiting"] .rk-mouth-smile { opacity:0; }
  .rk-face-btn[data-state="waiting"] .rk-mouth-flat { opacity:1; }
  @keyframes rk-eye-scan { 0%,100%{transform:translate(-4px,-3px)} 30%{transform:translate(4px,-4px)} 55%{transform:translate(4px,1px)} 80%{transform:translate(-3px,-5px)} }
  .rk-face-btn[data-state="done"] .rk-lid, .rk-face-btn[data-state="copy"] .rk-lid { transform:translateY(-13px); }
  .rk-face-btn[data-state="done"] .rk-cheek, .rk-face-btn[data-state="copy"] .rk-cheek { opacity:.75; }
  .rk-face-btn[data-state="done"] .rk-mouth-smile, .rk-face-btn[data-state="copy"] .rk-mouth-smile { opacity:0; }
  .rk-face-btn[data-state="done"] .rk-mouth-grin, .rk-face-btn[data-state="copy"] .rk-mouth-grin { opacity:1; }
  .rk-face-btn[data-state="error"] .rk-pupil circle { fill:#dc2626; }
  .rk-face-btn[data-state="error"] .rk-brow-l { transform:rotate(16deg) translateY(3px); }
  .rk-face-btn[data-state="error"] .rk-brow-r { transform:rotate(-16deg) translateY(3px); }
  .rk-face-btn[data-state="error"] .rk-mouth-smile { opacity:0; }
  .rk-face-btn[data-state="error"] .rk-mouth-frown { opacity:1; }
  .rk-face-btn[data-state="menu"] .rk-brow { transform:translateY(-2px); }
  .rk-face-btn[data-state="media"] .rk-pupil { transform:scale(1.45); }
  .rk-face-btn[data-state="media"] .rk-brow { transform:translateY(-5px); }
  .rk-face-btn[data-state="media"] .rk-mouth-smile { opacity:0; }
  .rk-face-btn[data-state="media"] .rk-mouth-o { opacity:1; }
  .rk-logo--typing { transform:scale(1.06) rotate(-3deg); }
  .rk-logo--send { animation:rk-logo-send .5s ease; }
  .rk-logo--waiting { animation:rk-logo-wait 1.6s ease-in-out infinite; }
  .rk-logo--done { animation:rk-logo-done .55s ease; }
  .rk-logo--menu { transform:rotate(7deg) scale(1.05); }
  .rk-logo--copy { animation:rk-logo-pop .45s ease; }
  .rk-logo--error { animation:rk-logo-shake .45s ease; }
  .rk-logo--media { animation:rk-logo-pop .45s ease; }
  @keyframes rk-logo-send { 0%{transform:scale(1)} 35%{transform:scale(1.16) translateY(-4px)} 70%{transform:scale(.96)} 100%{transform:scale(1)} }
  @keyframes rk-logo-wait { 0%,100%{transform:scale(1) rotate(-1.5deg)} 50%{transform:scale(1.05) rotate(1.5deg)} }
  @keyframes rk-logo-done { 0%{transform:translateY(0) scale(1)} 40%{transform:translateY(-8px) scale(1.12)} 75%{transform:translateY(1px) scale(.98)} 100%{transform:translateY(0) scale(1.05)} }
  @keyframes rk-logo-pop { 0%{transform:scale(1)} 50%{transform:scale(1.16)} 100%{transform:scale(1)} }
  @keyframes rk-logo-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-5px) rotate(-2deg)} 45%{transform:translateX(5px) rotate(2deg)} 70%{transform:translateX(-3px)} }
  .rk-float-badge { position:absolute; top:-4px; inset-inline-start:-8px; min-width:24px; height:22px; padding:0 6px; box-sizing:border-box; border-radius:999px; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; font-family:system-ui,sans-serif; display:none; align-items:center; justify-content:center; box-shadow:0 6px 16px rgba(22,163,74,.5); pointer-events:none; z-index:2; }
  .rk-float-badge.show { display:flex; animation:rk-logo-pop .4s cubic-bezier(.2,1.6,.4,1); }
  .rk-float-label { position:absolute; top:calc(100% + 4px); inset-inline-start:0; white-space:nowrap; background:var(--rk-toast-bg); color:var(--rk-toast-text); border:1px solid var(--rk-border); padding:5px 11px; border-radius:999px; font-size:12px; font-weight:bold; font-family:system-ui,sans-serif; box-shadow:0 10px 24px rgba(2,12,27,.35); opacity:0; transform:translateY(-4px) scale(.95); transition:opacity .22s ease, transform .22s cubic-bezier(.2,1.6,.4,1); pointer-events:none; z-index:2; }
  .rk-float-label.show { opacity:1; transform:translateY(0) scale(1); }
  .rk-float-actions { position:fixed; z-index:26; top:calc(env(safe-area-inset-top, 0px) + 96px); inset-inline-start:12px; width:min(248px,86vw); background:var(--rk-panel-bg); border:1px solid var(--rk-border); border-radius:22px; box-shadow:0 24px 56px rgba(2,12,27,.5); padding:8px; display:none; flex-direction:column; gap:2px; backdrop-filter:blur(16px); direction:rtl; font-family:system-ui,sans-serif; }
  .rk-float-actions.open { display:flex; animation:rk-float-menu-in .28s cubic-bezier(.2,1.6,.4,1); }
  @keyframes rk-float-menu-in { from{opacity:0; transform:translateY(-10px) scale(.94)} to{opacity:1; transform:none} }
  .rk-float-actions button { display:flex; align-items:center; gap:12px; width:100%; min-height:52px; padding:9px 12px; border:none; background:transparent; color:var(--rk-text); font-size:15px; font-weight:600; font-family:system-ui,sans-serif; border-radius:15px; cursor:pointer; text-align:start; -webkit-tap-highlight-color:transparent; touch-action:manipulation; transition:background .18s ease, transform .18s ease; }
  .rk-float-actions button:hover { background:rgba(56,189,248,.14); }
  .rk-float-actions button:active { background:rgba(56,189,248,.22); transform:scale(.985); }
  .rk-float-actions button:focus-visible { outline:3px solid rgba(56,189,248,.65); outline-offset:-3px; }
  .rk-header-menu { position:absolute; top:calc(100% + 10px); inset-inline-end:0; min-width:214px; background:var(--rk-panel-bg); border:1px solid var(--rk-border); border-radius:20px; box-shadow:0 24px 56px rgba(2,12,27,.38); padding:8px; display:none; flex-direction:column; gap:2px; z-index:30; backdrop-filter:blur(14px); }
  .rk-header-menu.open { display:flex; animation:rk-logo-pop .22s ease; }
  .rk-header-menu button { display:flex; align-items:center; gap:12px; width:100%; min-height:52px; padding:9px 12px; border:none; background:transparent; color:var(--rk-text); font-size:15px; font-weight:600; font-family:system-ui,sans-serif; border-radius:14px; cursor:pointer; text-align:start; -webkit-tap-highlight-color:transparent; touch-action:manipulation; transition:background .18s ease, transform .18s ease; }
  .rk-header-menu button:hover { background:rgba(56,189,248,.14); }
  .rk-header-menu button:focus-visible, .rk-icon-btn:focus-visible { outline:3px solid rgba(56,189,248,.65); outline-offset:2px; }
  .rk-hmenu-icon { width:34px; height:34px; border-radius:11px; background:rgba(56,189,248,.14); color:#0284c7; display:flex; align-items:center; justify-content:center; flex:none; }
  .rk-hmenu-icon svg { width:19px; height:19px; }
  .rk-icon-btn { width:48px; height:48px; border-radius:16px; border:1px solid var(--rk-border); background:var(--rk-media-btn-bg); color:var(--rk-media-btn-text); display:flex; align-items:center; justify-content:center; cursor:pointer; flex:none; box-shadow:0 8px 20px rgba(2,12,27,.22); -webkit-tap-highlight-color:transparent; touch-action:manipulation; transition:transform .18s ease, box-shadow .18s ease, background .18s ease; }
  .rk-icon-btn svg { width:22px; height:22px; }
  .rk-icon-btn:hover { transform:translateY(-1px); box-shadow:0 12px 26px rgba(2,12,27,.3); }
  .rk-icon-btn:active { transform:scale(.94); }
  .rk-header-menu button:active { background:rgba(56,189,248,.22); transform:scale(.985); }
  #copy-toast { position:fixed; bottom:92px; left:50%; transform:translateX(-50%); z-index:45; display:none; background:var(--rk-toast-bg); color:var(--rk-toast-text); padding:10px 18px; border-radius:999px; font-size:14px; font-family:system-ui,sans-serif; direction:rtl; box-shadow:0 8px 24px rgba(0,0,0,.3); max-width:88vw; text-align:center; }
  /* تصميم البطاقات العصرية المعتمد (M14) */
  .rk-status-dot { width:8px; height:8px; border-radius:50%; background:#22c55e; display:inline-block; animation: rk-dot-pulse 1.6s infinite; }
  @keyframes rk-dot-pulse { 0%,100% { transform:scale(1); opacity:1; } 50% { transform:scale(1.5); opacity:.5; } }
  .rouks-bubble { animation: rk-bubble-in .35s cubic-bezier(.2,1.4,.4,1); }
  @keyframes rk-bubble-in { from { opacity:0; transform:translateY(14px) scale(.96); } to { opacity:1; transform:none; } }
  #msg-context-menu .rk-menu-icon { color:#2563eb; }
  @media (prefers-reduced-motion: reduce) {
    .rouks-bubble, .rk-status-dot { animation: none; }
    .rouks-press, .rouks-sheet-btn, .rouks-progress-bar, .rk-icon-btn, .rk-header-menu button, #msg-context-menu button { transition: none; }
    .rk-icon-btn:hover, .rk-icon-btn:active, .rk-header-menu button:active, #msg-context-menu button:active { transform: none; }
    .rouks-press:active, .rouks-sheet-btn:active { transform: none; }
    .rouks-typing-dots::after, .rouks-rec-dot, .rk-logo, .rk-pupil, .rk-lid, .rk-brow, .rk-mouth, .rk-cheek { animation: none !important; transition: none !important; }
    .rk-float-badge, .rk-float-label, .rk-float-actions, .rk-float-actions button { animation: none !important; transition: none !important; }
    .rk-face-btn[data-state="waiting"] .rk-pupil { transform:translate(0,-3px); }
  }
`
document.head.appendChild(mdStyles)

const style = {
  container: 'min-height:100vh;height:100dvh;display:flex;flex-direction:column;background:var(--rk-bg);color:var(--rk-text);font-family:system-ui,sans-serif;direction:rtl;margin:0;',
  header: 'background:var(--rk-header-bg);color:var(--rk-header-text);padding:calc(env(safe-area-inset-top, 0px) + 8px) 14px 8px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--rk-header-border);position:fixed;top:0;left:0;right:0;z-index:10;',
  chatBox: 'flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:14px;padding-top:calc(env(safe-area-inset-top, 0px) + 104px);padding-bottom:96px;background:var(--rk-chat-bg);',
  userBubble: 'background:var(--rk-user-bubble-bg);color:var(--rk-user-bubble-text);padding:13px 16px;border-radius:20px 20px 4px 20px;max-width:85%;align-self:flex-end;box-shadow:0 4px 12px rgba(37,99,235,.25);white-space:pre-wrap;overflow-wrap:anywhere;',
  aiBubble: 'background:var(--rk-ai-bubble-bg);color:var(--rk-ai-bubble-text);padding:16px 18px;border-radius:20px 20px 20px 4px;max-width:92%;align-self:flex-start;box-shadow:0 4px 14px rgba(15,23,42,.08);border:1px solid var(--rk-ai-bubble-border);overflow-wrap:anywhere;width:100%;',
  inputArea: 'position:fixed;bottom:0;left:0;right:0;background:var(--rk-input-area-bg);backdrop-filter:blur(8px);padding:12px;display:flex;gap:8px;border-top:1px solid var(--rk-border);align-items:center;',
  inputWrapper: 'flex:1;display:flex;align-items:center;background:var(--rk-input-bg);border-radius:28px;border:1px solid var(--rk-border);padding:0 16px;min-width:0;',
  input: 'flex:1;padding:14px 0;border:none;outline:none;font-size:16px;background:transparent;color:var(--rk-input-text);min-width:0;',
  sendBtn: 'background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;border-radius:50%;width:48px;height:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:19px;flex-shrink:0;box-shadow:0 4px 12px rgba(37,99,235,.35);',
  logoutBtn: 'background:var(--rk-soft-bg);color:var(--rk-header-text);border:1px solid var(--rk-border);border-radius:999px;padding:7px 12px;cursor:pointer;font-size:12px;',
  settingsBtn: 'background:var(--rk-soft-bg);color:var(--rk-header-text);border:1px solid var(--rk-border);border-radius:50%;width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;'
}

// THEME-MENU-LOGIC-START
// منطق نقي بلا DOM (M13): ثيم أسود/أبيض وقائمة رسالة سباعية وتقييم
// محلي وخطة مشاركة — قابل للاستخراج والاختبار من الملف المشحون.
const THEME_STORAGE_KEY = 'rouks_theme';
const FEEDBACK_STORAGE_KEY = 'rouks_feedback_v1';
const FEEDBACK_MAX_ENTRIES = 200;
function normalizeTheme(value) { return value === 'light' ? 'light' : 'dark'; }
function nextTheme(value) { return normalizeTheme(value) === 'dark' ? 'light' : 'dark'; }
// عناصر قائمة الضغط المطوّل بترتيب لقطة أحمد حرفياً.
function msgMenuItems({ selectedText = '', rating = null } = {}) {
  const hasSelection = typeof selectedText === 'string' && selectedText.trim().length > 0;
  return [
    { id: 'copy', label: hasSelection ? 'نسخ المحدد' : 'نسخ الكل' },
    { id: 'select', label: 'تحديد للنسخ' },
    { id: 'regenerate', label: 'إعادة توليد' },
    { id: 'like', label: 'أعجبني', pressed: rating === 'like' },
    { id: 'dislike', label: 'لا يعجبني', pressed: rating === 'dislike' },
    { id: 'speak', label: 'قراءة بصوت عالٍ' },
    { id: 'share', label: 'مشاركة' },
  ];
}
// مفتاح تقييم ثابت من الدور والنص (لا معرّف قاعدة متاح في الواجهة).
function feedbackKey(role, text) {
  const src = `${role === 'user' ? 'u' : 'a'}:${String(text == null ? '' : text)}`;
  let h = 5381;
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  return `fb-${h.toString(36)}-${src.length}`;
}
// تبديل تقييم مع سقف إدخالات: الأقدم يُحذف أولاً. يعيد خريطة جديدة.
function feedbackToggle(map, key, rating, now) {
  const next = (map && typeof map === 'object' && !Array.isArray(map)) ? { ...map } : {};
  if (rating !== 'like' && rating !== 'dislike') return next;
  if (next[key] && next[key].rating === rating) delete next[key];
  else next[key] = { rating, at: Number.isFinite(now) ? now : 0 };
  const keys = Object.keys(next);
  if (keys.length > FEEDBACK_MAX_ENTRIES) {
    keys.sort((a, b) => (next[a].at || 0) - (next[b].at || 0));
    for (const k of keys.slice(0, keys.length - FEEDBACK_MAX_ENTRIES)) delete next[k];
  }
  return next;
}
function sharePlan({ hasShareApi } = {}) {
  return hasShareApi ? 'web-share' : 'copy-fallback';
}
// THEME-MENU-LOGIC-END

// ثيم أسود أساسي مع تبديل للأبيض وحفظ الاختيار على الجهاز (M13).
// المنطق النقي (normalizeTheme/nextTheme) في كتلة THEME-MENU-LOGIC أسفل.
function applyTheme(theme) {
  const t = normalizeTheme(theme)
  document.documentElement.dataset.theme = t
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', t === 'dark' ? '#000000' : '#ffffff')
  const btn = document.getElementById('theme-btn')
  if (btn) {
    const themeIcon = document.getElementById('theme-icon')
    if (themeIcon) themeIcon.innerHTML = t === 'dark' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5z"/></svg>'
    btn.title = t === 'dark' ? 'التبديل إلى الأبيض' : 'التبديل إلى الأسود'
    btn.setAttribute('aria-label', btn.title)
  }
  return t
}
function currentTheme() {
  return normalizeTheme(document.documentElement.dataset.theme)
}
function toggleTheme() {
  const t = applyTheme(nextTheme(currentTheme()))
  try { localStorage.setItem(THEME_STORAGE_KEY, t) } catch { /* يعمل دون حفظ */ }
  return t
}
try { applyTheme(localStorage.getItem(THEME_STORAGE_KEY)) } catch { applyTheme('dark') }

function isValidPin(pin) { return isValidPinDigits(pin) }

function formatTime(ts) {
  try { return new Date(ts).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) } catch { return '' }
}

// QR-ENCODER-START
// مشفّر QR ذاتي محلي (بند 12): byte mode، تصحيح خطأ M، إصدارات
// 1–10 (حتى 213 بايت UTF-8). لا مكتبة خارجية ولا خدمة شبكية —
// المحتوى لا يغادر الجهاز أبداً. خوارزمية ISO/IEC 18004 القياسية:
// GF(256) بمتعدد 0x11d، Reed-Solomon، أقنعة 8 باختيار العقوبة.
const QR_TOTAL_CW = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const QR_EC_M = [ // [ecPerBlock, [[blocks, dataPerBlock], ...]]
  [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]],
  [24, [[2, 43]]], [16, [[4, 27]]], [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]], [22, [[3, 36], [2, 37]]],
  [26, [[4, 43], [1, 44]]],
];
const QR_ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const QR_REMAINDER = [0, 7, 7, 7, 7, 7, 0, 0, 0, 0];
const QR_GF_EXP = new Array(512);
const QR_GF_LOG = new Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
}
function qrGfMul(a, b) {
  return a && b ? QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]] : 0;
}
function qrRsDivisor(degree) {
  const poly = new Array(degree).fill(0);
  poly[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < poly.length; j++) {
      poly[j] = qrGfMul(poly[j], root);
      if (j + 1 < poly.length) poly[j] ^= poly[j + 1];
    }
    root = qrGfMul(root, 0x02);
  }
  return poly;
}
function qrRsEcc(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    for (let i = 0; i < divisor.length; i++) {
      result[i] ^= qrGfMul(divisor[i], factor);
    }
  }
  return result;
}
function qrFormatBits(ecBits, mask) {
  const data = (ecBits << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
function qrVersionBits(version) {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
  return (version << 12) | rem;
}
function qrMaskBit(mask, r, c) {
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
}
function qrPenalty(m, size) {
  let score = 0;
  const runPenalty = (line) => {
    let s = 0;
    let run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) s += 3 + (run - 5);
        run = 1;
      }
    }
    return s;
  };
  for (let r = 0; r < size; r++) {
    score += runPenalty(m[r]);
    score += runPenalty(m.map((row) => row[r]));
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
  }
  const pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const matchPat = (line, i, pat) => pat.every((v, k) => line[i + k] === v);
  for (let r = 0; r < size; r++) {
    const col = m.map((row) => row[r]);
    for (let i = 0; i + 11 <= size; i++) {
      if (matchPat(m[r], i, pat1) || matchPat(m[r], i, pat2)) score += 40;
      if (matchPat(col, i, pat1) || matchPat(col, i, pat2)) score += 40;
    }
  }
  let dark = 0;
  for (const row of m) for (const v of row) dark += v;
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}
// يرجع {size, modules: [[0/1]]} أو null إن تجاوز النص السعة.
function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  let version = 0;
  let dataCw = 0;
  for (let v = 1; v <= 10; v++) {
    const dcw = QR_EC_M[v - 1][1].reduce((a, [n, d]) => a + n * d, 0);
    const lenBits = v <= 9 ? 8 : 16;
    if (4 + lenBits + bytes.length * 8 <= dcw * 8) {
      version = v;
      dataCw = dcw;
      break;
    }
  }
  if (!version) return null;
  // تدفق البتات: وضع byte + طول + بيانات + إنهاء + حشو
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  }
  for (let pad = 0xec; data.length < dataCw; pad ^= 0xec ^ 0x11) data.push(pad);
  // تقسيم كتل + ECC + تشابك
  const [ecPerBlock, groups] = QR_EC_M[version - 1];
  const divisor = qrRsDivisor(ecPerBlock);
  const blocks = [];
  let offset = 0;
  for (const [count, per] of groups) {
    for (let i = 0; i < count; i++) {
      const blockData = data.slice(offset, offset + per);
      offset += per;
      blocks.push({ data: blockData, ecc: qrRsEcc(blockData, divisor) });
    }
  }
  const codewords = [];
  const maxData = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxData; i++) {
    for (const b of blocks) if (i < b.data.length) codewords.push(b.data[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const b of blocks) codewords.push(b.ecc[i]);
  }
  const finalBits = [];
  for (const cw of codewords) pushBitsInto(finalBits, cw, 8);
  for (let i = 0; i < QR_REMAINDER[version - 1]; i++) finalBits.push(0);
  function pushBitsInto(arr, val, len) {
    for (let i = len - 1; i >= 0; i--) arr.push((val >> i) & 1);
  }
  // بناء المصفوفة: وحدات وظيفية ثم بيانات ثم قناع بأقل عقوبة
  const size = version * 4 + 17;
  const build = (mask) => {
    const m = Array.from({ length: size }, () => new Array(size).fill(0));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const setFn = (r, c, v) => {
      if (r >= 0 && r < size && c >= 0 && c < size) { m[r][c] = v; fn[r][c] = true; }
    };
    for (let i = 0; i < size; i++) {
      setFn(6, i, i % 2 === 0 ? 1 : 0);
      setFn(i, 6, i % 2 === 0 ? 1 : 0);
    }
    const finder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFn(r, c, dist !== 2 && dist !== 4 ? 1 : 0);
        }
      }
    };
    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);
    const centers = QR_ALIGN[version - 1];
    for (const r of centers) {
      for (const c of centers) {
        if ((r === centers[0] && c === centers[0])
          || (r === centers[0] && c === centers[centers.length - 1])
          || (r === centers[centers.length - 1] && c === centers[0])) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0);
          }
        }
      }
    }
    // حجز مناطق معلومات الصيغة والإصدار
    for (let i = 0; i < 9; i++) { setFn(8, i, 0); setFn(i, 8, 0); }
    for (let i = 0; i < 8; i++) { setFn(8, size - 1 - i, 0); setFn(size - 1 - i, 8, 0); }
    setFn(size - 8, 8, 1); // الوحدة الداكنة
    if (version >= 7) {
      for (let i = 0; i < 18; i++) {
        setFn(Math.floor(i / 3), size - 11 + (i % 3), 0);
        setFn(size - 11 + (i % 3), Math.floor(i / 3), 0);
      }
    }
    // وضع البيانات متعرجاً من أسفل اليمين
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!fn[r][c]) {
            let v = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
            if (qrMaskBit(mask, r, c)) v ^= 1;
            m[r][c] = v;
          }
        }
      }
    }
    // معلومات الصيغة (M = 00)
    const fmt = qrFormatBits(0b00, mask);
    const fmtBit = (i) => (fmt >> i) & 1;
    for (let i = 0; i <= 5; i++) m[8][i] = fmtBit(i);
    m[8][7] = fmtBit(6);
    m[8][8] = fmtBit(7);
    m[7][8] = fmtBit(8);
    for (let i = 9; i < 15; i++) m[14 - i][8] = fmtBit(i);
    for (let i = 0; i < 8; i++) m[size - 1 - i][8] = fmtBit(i);
    for (let i = 8; i < 15; i++) m[8][size - 15 + i] = fmtBit(i);
    m[size - 8][8] = 1;
    if (version >= 7) {
      const vb = qrVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const v = (vb >> i) & 1;
        m[Math.floor(i / 3)][size - 11 + (i % 3)] = v;
        m[size - 11 + (i % 3)][Math.floor(i / 3)] = v;
      }
    }
    return m;
  };
  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = build(mask);
    const score = qrPenalty(m, size);
    if (score < bestScore) { bestScore = score; best = m; }
  }
  return { size, modules: best, version };
}
// QR-ENCODER-END

// MEDIA-LOGIC-START
// منطق وسائط نقي (بند 13) بلا DOM — قابل للاستخراج والاختبار في
// الحزام. الحدود مرآة لثوابت الخادم (MEDIA_CAPS وسقوف base64 في
// rouks-worker-v2.js): أي تغيير هنا يجب أن يقابله تغيير هناك.
const MEDIA_LIMITS = Object.freeze({
  imageOriginalMaxBytes: 20 * 1024 * 1024, // رفض قبل فك الترميز
  imageMaxDim: 1024,                       // تصغير عميل قبل الرفع
  imageJpegQuality: 0.85,
  imageUploadMaxBytes: 1024 * 1024,        // ~1MB (خادم: 1.4M حرف b64)
  videoFileMaxBytes: 50 * 1024 * 1024,     // ملف محلي فقط، لا يُرفع
  videoDurationMaxSeconds: 60,
  videoFramesMax: 4,                       // خادم: VIDEO_FRAMES_MAX
  videoFrameMaxDim: 640,
  videoFrameJpegQuality: 0.7,
  videoFrameUploadMaxBytes: 300 * 1024,    // خادم: 400k حرف b64/إطار
  audioDurationMaxSeconds: 60,
  audioUploadMaxBytes: 2 * 1024 * 1024,    // خادم: 2.8M حرف b64
});
function mediaFormatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '؟';
  if (n < 1024) return `${Math.round(n)} بايت`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} كيلوبايت`;
  return `${(n / (1024 * 1024)).toFixed(1)} ميغابايت`;
}
function mediaFormatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '؟:؟؟';
  const t = Math.floor(sec);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
function mediaDownscaleDims(w, h, maxDim) {
  if (!(w > 0) || !(h > 0) || !(maxDim > 0)) return null;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}
function mediaValidateImageMeta({ type, size } = {}) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    return { ok: false, error: 'نوع الصورة غير مدعوم — اختر JPEG أو PNG أو WebP (صور HEIC من آيفون تحتاج تحويلاً أولاً).' };
  }
  if (!(size > 0)) return { ok: false, error: 'ملف الصورة فارغ.' };
  if (size > MEDIA_LIMITS.imageOriginalMaxBytes) {
    return { ok: false, error: `الصورة أكبر من حد ${mediaFormatBytes(MEDIA_LIMITS.imageOriginalMaxBytes)} (${mediaFormatBytes(size)}) — اختر صورة أصغر.` };
  }
  return { ok: true };
}
function mediaValidateVideoFile({ type, size } = {}) {
  if (typeof type !== 'string' || !type.startsWith('video/')) {
    return { ok: false, error: 'الملف المختار ليس فيديو.' };
  }
  if (!(size > 0)) return { ok: false, error: 'ملف الفيديو فارغ.' };
  if (size > MEDIA_LIMITS.videoFileMaxBytes) {
    return { ok: false, error: `الفيديو أكبر من حد ${mediaFormatBytes(MEDIA_LIMITS.videoFileMaxBytes)} (${mediaFormatBytes(size)}) — اختر فيديو أقصر أو أصغر. الفيديو نفسه لا يُرفع؛ تُستخرج منه إطارات على جهازك فقط.` };
  }
  return { ok: true };
}
function mediaValidateVideoDuration(duration) {
  if (!Number.isFinite(duration) || duration <= 0) {
    return { ok: false, error: 'تعذر قراءة مدة الفيديو في هذا المتصفح — جرّب ملف MP4 آخر.' };
  }
  if (duration > MEDIA_LIMITS.videoDurationMaxSeconds) {
    return { ok: false, error: `مدة الفيديو ${mediaFormatDuration(duration)} تتجاوز حد ${MEDIA_LIMITS.videoDurationMaxSeconds} ثانية — قصّه أولاً ثم أعد المحاولة.` };
  }
  return { ok: true };
}
// أوقات إطارات موزعة على المدة، بعيدة عن أول/آخر لحظة (غالباً سوداء).
function mediaFrameTimes(duration, count = MEDIA_LIMITS.videoFramesMax) {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const n = Math.max(1, Math.min(MEDIA_LIMITS.videoFramesMax, Math.floor(count) || 1));
  if (duration <= 2 || n === 1) return [Math.round(duration * 5) / 10];
  const fractions = [0.08, 0.38, 0.62, 0.92].slice(0, n);
  const times = fractions.map((f) => Math.min(
    Math.round(duration * f * 10) / 10, Math.max(0, duration - 0.1)));
  return [...new Set(times)];
}
function mediaValidateAudioBlob({ size, durationSec } = {}) {
  if (!(size > 0)) return { ok: false, error: 'التسجيل فارغ — لم يُلتقط صوت.' };
  if (size > MEDIA_LIMITS.audioUploadMaxBytes) {
    return { ok: false, error: `التسجيل أكبر من حد ${mediaFormatBytes(MEDIA_LIMITS.audioUploadMaxBytes)} — سجّل مقطعاً أقصر (حتى ${MEDIA_LIMITS.audioDurationMaxSeconds} ثانية).` };
  }
  if (Number.isFinite(durationSec)
    && durationSec > MEDIA_LIMITS.audioDurationMaxSeconds + 2) {
    return { ok: false, error: `التسجيل أطول من حد ${MEDIA_LIMITS.audioDurationMaxSeconds} ثانية.` };
  }
  return { ok: true };
}
function mediaIsArabicText(text) {
  const t = String(text || '');
  const arabic = (t.match(/[\u0600-\u06FF]/g) || []).length;
  const letters = t.replace(/[^A-Za-z\u0600-\u06FF]/g, '').length;
  return letters > 0 && arabic / letters > 0.3;
}
// رسائل خطأ عربية صادقة بحسب الحالة — لا تعليق واجهة ولا وهم نجاح.
function mediaErrorText(status, serverMsg) {
  const extra = serverMsg ? ` (${String(serverMsg).slice(0, 120)})` : '';
  if (status === 0) return 'انقطع الاتصال أثناء الرفع — تحقق من الإنترنت ثم أعد المحاولة.';
  if (status === 401) return 'رمز الوكيل غير صحيح — تحقق منه في الإعدادات (⚙️).';
  if (status === 429) return 'بلغت سقف الوسائط اليومي لهذا النوع — حاول غداً.';
  if (status === 400 || status === 413) return `رفض الخادم الملف: حجمه أو نوعه خارج الحدود${extra}.`;
  if (status === 422) return `هذا الطلب غير متاح على الخادم حالياً${extra}.`;
  if (status === 502) return 'نموذج الوسائط غير متاح أو حصته منتهية الآن — لم يُحسب عليك السقف اليومي، حاول لاحقاً.';
  if (status === 503) return 'خدمة الوسائط غير مهيأة على الخادم الآن — حاول لاحقاً.';
  return `فشل الطلب (HTTP ${status})${extra}.`;
}
// MEDIA-LOGIC-END

// COPY-LOGIC-START
// منطق نسخ نقي (بند 13 إضافي) بلا DOM — قابل للاستخراج والاختبار.
// النسخ للرسائل الظاهرة فقط؛ حقول الرمز/الأسرار خارج هذا المسار تماماً.
function copyMenuItems(selectedText) {
  const items = [{ id: 'message', label: 'نسخ الرسالة' }];
  if (typeof selectedText === 'string' && selectedText.trim().length > 0) {
    items.push({ id: 'selected', label: 'نسخ المحدد' });
  }
  return items;
}
function copyPlan({ hasClipboardApi, isSecureContext } = {}) {
  if (hasClipboardApi && isSecureContext) return 'clipboard-api';
  return 'exec-command-fallback';
}
const COPY_LONG_PRESS_MS = 550;
const COPY_LONG_PRESS_MOVE_PX = 12;
// COPY-LOGIC-END

// مرآة مصنّف العامل (قاعدة المرآة 2026-12-11): محتوى مزوّد من
// المستخدم يمر دون بوابة مصدر؛ العميل يستخدمه لمؤشر كتابة صادق فقط،
// والقرار الخادمي في العامل هو الحاكم.
// SUPPLIED-CONTENT-START
// محتوى مزوّد من المستخدم (كود/نص/رسالة يطلب تحليله أو شرحه أو
// تلخيصه أو ترجمته أو إصلاحه) لا يحتاج مصدراً خارجياً: كلمات محفزة
// داخل الكود نفسه (now/current/price/الآن) كانت تُطلق البوابة خطأً
// فتحجب تحليل كود أحمد (2026-12-11). القاعدة: طلب مهمة على محتوى
// مزوّد يمر مباشرة (الأدوات تبقى متاحة للنموذج طوعاً إن احتاج
// مصدراً)، وكود بلا سؤال يُصنّف بنثره فقط بعد نزع أسطر الكود،
// والبوابة باقية للسؤال الخارجي الجاري وحده.
function stripCodeLines(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .filter((line) => !/^\s*(def |class |import |from \S+ import|function\b|const |let |var |if\s*\(|for\s*\(|while\s*\(|return\b|print\(|#include|<\/?[a-zA-Z][^>]*>|\/\/|#)/.test(line)
      && !/[;{}]\s*$/.test(line)
      && !/^\s*[\w.\[\]]+\s*=\s*\S/.test(line)
      && !/^\s{2,}\S/.test(line))
    .join('\n');
}
function isSuppliedContentTask(text) {
  const t = String(text || '');
  const verb = /(حلّل|حلل|اشرح|لخّص|لخص|ترجم|أصلح|اصلح|راجع|قيّم|قيم|ماذا يفعل|ما هذا|explain|analyze|analyse|summarize|translate|fix|review|debug)/i.test(t);
  if (!verb) return false;
  const demonstrative = /(هذا|هذه|التالي|التالية|الكود|النص|الرسالة|المقال|this|the following|the code|the text)/i.test(t);
  const supplied = t.length > 400 || t.includes('```')
    || stripCodeLines(t).length < t.length * 0.6;
  return demonstrative || supplied;
}
function classifyCurrentQuestion(text) {
  const raw = String(text || '');
  if (/https?:\/\//i.test(raw)) return false; // رابط معطى: مسار fetch_url
  if (isSuppliedContentTask(raw)) return false;
  // كود بلا سؤال صريح: الكلمات المحفزة داخل الكود لا تُحسب.
  const t = stripCodeLines(raw).replace(/[ً-ٰٟ]/g, '').replace(/ـ/g, '');
  if (/(ملاحظاتي|مهامي|أفكاري|افكاري|قائمة الأفكار|احفظ|تذكّر أن|تذكر أن|اسمي|من أنا|ترجم|اكتب (قصة|قصيدة|شعر)|لخّص هذا|لخص هذا|ما معنى|اشرح مفهوم|كم يساوي\s*\d|احسب\s*\d)/.test(t)) return false;
  return /(اليوم|الآن|الان|حالياً|حاليا|آخر الأخبار|اخر الأخبار|أخبار|اخبار|عاجل|مستجدات|مؤخراً|مؤخرا|هذا الأسبوع|هذا الاسبوع|هذا الشهر|هذه السنة|سعر|أسعار|اسعار|طقس|درجة الحرارة|مباراة|نتيجة المباراة|حدث اليوم|ماذا حدث|بورصة|أسهم اليوم|سعر الدولار|سعر الذهب|عملة|زلزال|انفجار|اغتيال|انتخابات|من هو رئيس|من هي رئيسة|رئيس الوزراء الحالي|الوزير الحالي|وفاة|توفي اليوم|كأس العالم|دوري|بطولة|موعد المباراة|جديد في|ما الجديد)/.test(t)
    || /\b(today|now|latest|breaking|news|price|weather|score|current|recently|exchange rate|stock market)\b/i.test(t);
}
// SUPPLIED-CONTENT-END

const AUTH_OUTER_STYLE = 'min-height:100vh;min-height:100dvh;box-sizing:border-box;overflow-y:auto;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--rk-bg);font-family:system-ui;direction:rtl;'
const AUTH_CARD_STYLE = 'background:var(--rk-panel-bg);border-radius:20px;padding:32px;box-shadow:0 12px 32px rgba(0,0,0,.25);max-width:400px;width:100%;box-sizing:border-box;text-align:center;'
const AUTH_INPUT_STYLE = 'width:100%;box-sizing:border-box;text-align:center;font-size:24px;letter-spacing:8px;padding:12px;border:2px solid var(--rk-border);border-radius:12px;outline:none;background:var(--rk-input-bg);color:var(--rk-input-text);'
const AUTH_LABEL_STYLE = 'display:block;color:var(--rk-text);font-size:14px;font-weight:bold;margin:0 0 6px;text-align:right;'
const AUTH_ERROR_STYLE = 'color:#b91c1c;font-size:14px;margin:8px 0 0;display:none;text-align:right;'
const AUTH_STATUS_STYLE = 'color:var(--rk-muted);font-size:14px;margin:8px 0 0;display:none;text-align:right;'
const AUTH_PRIMARY_STYLE = 'width:100%;min-height:48px;margin-top:16px;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:14px;border-radius:12px;font-size:16px;cursor:pointer;font-weight:bold;'
const AUTH_SECONDARY_STYLE = 'width:100%;min-height:48px;margin-top:12px;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);padding:12px;border-radius:12px;font-size:15px;cursor:pointer;'
function focusAuthField(el) { try { el.focus() } catch { /* تجاهل */ } }
// إعادة التركيز بعد محاولة فاشلة: تعطيل الحقل يفقد التركيز، فمن
// يكتب بلوحة مفاتيح/قارئ شاشة لا يضيع مكانه. isConnected يمنع
// تركيز عنصر أزالته إعادة رسم ناجحة.
function refocusAuthField(el) {
  try { if (el && el.isConnected && !el.disabled) { el.focus(); if (el.select) el.select() } } catch { /* تجاهل */ }
}

function renderLogin() {
  isAppUnlocked = false
  clearPinSession(sessionStorage) // القفل اليدوي (زر الخروج) يمسح جلسة التبويب
  app.innerHTML = `
    <div style="${AUTH_OUTER_STYLE}">
      <div id="auth-card" aria-busy="false" style="${AUTH_CARD_STYLE}">
        <div style="width:64px;height:64px;margin:0 auto 12px;background:linear-gradient(135deg,#2563eb,#7c3aed);border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:30px;font-weight:bold;">R</div>
        <h1 style="color:var(--rk-text);font-size:28px;margin:0 0 8px;">Rouks</h1>
        <p style="color:var(--rk-muted);margin:0 0 24px;">أدخل رمز الدخول</p>
        <label for="pin-input" style="${AUTH_LABEL_STYLE}">رمز الدخول PIN</label>
        <input id="pin-input" type="password" inputmode="numeric" autocomplete="current-password" aria-label="رمز الدخول PIN" aria-describedby="error-msg" maxlength="4" placeholder="••••" style="${AUTH_INPUT_STYLE}">
        <p id="error-msg" role="alert" style="${AUTH_ERROR_STYLE}"></p>
        <p id="login-status" role="status" aria-live="polite" style="${AUTH_STATUS_STYLE}"></p>
        <button id="login-btn" type="button" style="${AUTH_PRIMARY_STYLE}">دخول</button>
        <button id="forgot-pin-btn" type="button" style="${AUTH_SECONDARY_STYLE}">نسيت PIN؟</button>
        <p style="color:var(--rk-faint);font-size:11px;margin-top:16px;line-height:1.7;">رمز الدخول قفل واجهة ضد العبث العابر بالشاشة فقط — لا يشفر البيانات ولا يحمي رمز الوكيل إن وصل أحد إلى الجهاز أو المتصفح. حماية الخادم الحقيقية هي رمز الوكيل نفسه.</p>
      </div>
    </div>
  `
  document.getElementById('login-btn').addEventListener('click', handleLogin)
  document.getElementById('forgot-pin-btn').addEventListener('click', renderPinRecovery)
  const pinInput = document.getElementById('pin-input')
  pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); handleLogin() } })
  focusAuthField(pinInput)
}

// شاشة استعادة PIN المنسي: التحقق برمز الوكيل الرئيسي عند الخادم
// (attemptPinRecovery عبر /bridge/auth-check)؛ النجاح وحده ينقل
// لإنشاء PIN جديد بوضع استعادة دون أي كتابة تخزين، والرمز
// المتحقق منه في الذاكرة فقط حتى commit. لا نسخ/مشاركة للحقل.
function renderPinRecovery() {
  isAppUnlocked = false
  clearPinSession(sessionStorage)
  app.innerHTML = `
    <div style="${AUTH_OUTER_STYLE}">
      <div id="auth-card" aria-busy="false" style="${AUTH_CARD_STYLE}">
        <h1 style="color:var(--rk-text);font-size:28px;margin:0 0 8px;">Rouks</h1>
        <p style="color:var(--rk-muted);margin:0 0 24px;line-height:1.8;">أدخل رمز الوكيل الرئيسي (AGENT_TOKEN) نفسه المضبوط في Cloudflare — رمز الجهاز لا يصلح هنا. إن صحّ تنتقل لإنشاء PIN جديد، ولا يتغير PIN القديم ولا أي إعداد حتى تحفظ الجديد وتؤكده. رمز مخزّن على هذا الجهاز لن يُستبدل أبداً؛ وإن لم يوجد رمز مخزّن يُحفظ هذا عند إتمام إنشاء PIN فقط. محادثاتك وإعداداتك تبقى.</p>
        <label for="recovery-token-input" style="${AUTH_LABEL_STYLE}">رمز الوكيل الرئيسي</label>
        <input id="recovery-token-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="رمز الوكيل الرئيسي" aria-describedby="recovery-error" maxlength="1024" placeholder="أدخل رمز الوكيل الرئيسي" style="width:100%;box-sizing:border-box;padding:12px;border:2px solid var(--rk-border);border-radius:12px;font-size:15px;outline:none;background:var(--rk-input-bg);color:var(--rk-input-text);direction:ltr;text-align:left;">
        <p id="recovery-error" role="alert" style="${AUTH_ERROR_STYLE}"></p>
        <p id="recovery-status" role="status" aria-live="polite" style="${AUTH_STATUS_STYLE}"></p>
        <button id="recovery-btn" type="button" style="${AUTH_PRIMARY_STYLE}">تحقق وأعد ضبط PIN</button>
        <button id="recovery-back-btn" type="button" style="${AUTH_SECONDARY_STYLE}">رجوع إلى شاشة PIN</button>
      </div>
    </div>
  `
  const card = document.getElementById('auth-card')
  const tokenInput = document.getElementById('recovery-token-input')
  const recoveryBtn = document.getElementById('recovery-btn')
  const backBtn = document.getElementById('recovery-back-btn')
  const errMsg = document.getElementById('recovery-error')
  const statusMsg = document.getElementById('recovery-status')
  async function doRecover() {
    if (recoveryBtn.disabled) return
    recoveryBtn.disabled = true; backBtn.disabled = true; tokenInput.disabled = true
    card.setAttribute('aria-busy', 'true')
    errMsg.style.display = 'none'
    statusMsg.textContent = 'جارٍ التحقق من رمز الوكيل عند الخادم…'
    statusMsg.style.display = 'block'
    try {
      const result = await attemptPinRecovery({
        rawToken: tokenInput.value,
        localStore: localStorage,
        fetchImpl: (...args) => fetch(...args),
        httpBaseUrl: httpBase,
      })
      if (result.ok) { tokenInput.value = ''; renderSetup({ recoveryToken: result.token, verifiedAt: Date.now() }); return }
      errMsg.textContent = result.message || 'تعذر التحقق الآن. لم يتغير شيء.'
      errMsg.style.display = 'block'
    } catch {
      errMsg.textContent = 'تعذر التحقق الآن. لم يتغير شيء.'
      errMsg.style.display = 'block'
    } finally {
      statusMsg.style.display = 'none'
      card.setAttribute('aria-busy', 'false')
      recoveryBtn.disabled = false; backBtn.disabled = false; tokenInput.disabled = false
      refocusAuthField(tokenInput)
    }
  }
  recoveryBtn.addEventListener('click', doRecover)
  backBtn.addEventListener('click', () => { tokenInput.value = ''; renderLogin() })
  tokenInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doRecover() } })
  focusAuthField(tokenInput)
}

// إنشاء PIN: أول مرة أو وضع استعادة (recoveryToken في الذاكرة
// فقط). لا كتابة إلا في commitPinSetup بعد تأكيد متطابق وتجزئة
// ناجحة؛ ترك شاشة الاستعادة يبقي PIN القديم كما هو.
function renderSetup(options = {}) {
  isAppUnlocked = false
  clearPinSession(sessionStorage)
  const recoveryToken = options && typeof options.recoveryToken === 'string' && options.recoveryToken
    ? options.recoveryToken : null
  const verifiedAt = recoveryToken && Number.isFinite(options.verifiedAt) ? options.verifiedAt : 0
  app.innerHTML = `
    <div style="${AUTH_OUTER_STYLE}">
      <div id="auth-card" aria-busy="false" style="${AUTH_CARD_STYLE}">
        <h1 style="color:var(--rk-text);font-size:28px;margin:0 0 8px;">أهلاً بك</h1>
        <p style="color:var(--rk-muted);margin:0 0 24px;line-height:1.8;">${recoveryToken
          ? 'صحّ رمز الوكيل. أنشئ PIN جديداً من 4 أرقام وأكّده خلال 5 دقائق؛ لا يتغير PIN القديم ولا أي إعداد حتى تضغط «إنشاء وحفظ»، وعندها يُحفظ رمز الوكيل على هذا الجهاز إن لم يوجد رمز مخزّن، والمخزّن لا يُستبدل. ترك هذه الشاشة يبقي كل شيء كما هو.'
          : 'أنشئ رمز دخول من 4 أرقام وأكّده'}</p>
        <label for="pin-input" style="${AUTH_LABEL_STYLE}">PIN الجديد</label>
        <input id="pin-input" type="password" inputmode="numeric" autocomplete="new-password" aria-label="PIN الجديد" aria-describedby="setup-error" maxlength="4" placeholder="••••" style="${AUTH_INPUT_STYLE}">
        <label for="pin-confirm-input" style="${AUTH_LABEL_STYLE};margin-top:16px;">تأكيد PIN الجديد</label>
        <input id="pin-confirm-input" type="password" inputmode="numeric" autocomplete="new-password" aria-label="تأكيد PIN الجديد" aria-describedby="setup-error" maxlength="4" placeholder="••••" style="${AUTH_INPUT_STYLE}">
        <p id="setup-error" role="alert" style="${AUTH_ERROR_STYLE}"></p>
        <p id="setup-status" role="status" aria-live="polite" style="${AUTH_STATUS_STYLE}"></p>
        <button id="setup-btn" type="button" style="${AUTH_PRIMARY_STYLE}">إنشاء وحفظ</button>
        ${recoveryToken ? `<button id="setup-cancel-btn" type="button" style="${AUTH_SECONDARY_STYLE}">إلغاء والعودة إلى شاشة PIN</button>` : ''}
      </div>
    </div>
  `
  const card = document.getElementById('auth-card')
  const pinInput = document.getElementById('pin-input')
  const confirmInput = document.getElementById('pin-confirm-input')
  const setupBtn = document.getElementById('setup-btn')
  const cancelBtn = document.getElementById('setup-cancel-btn')
  const setupError = document.getElementById('setup-error')
  const statusMsg = document.getElementById('setup-status')

  async function doSetup() {
    if (setupInFlight) return
    const checked = validateNewPin(pinInput.value, confirmInput.value)
    if (!checked.ok) {
      setupError.textContent = checked.message
      setupError.style.display = 'block'
      return
    }
    // حالة «التحقق ناجح» تنتهي بعد 5 دقائق: من يلتقط هاتفاً متروكاً
    // على شاشة الإنشاء لا يكتب PIN جديداً بلا رمز.
    if (recoveryToken && Date.now() - verifiedAt > 5 * 60000) {
      setupError.textContent = 'انتهت مهلة التحقق (5 دقائق). ارجع وأعد التحقق برمز الوكيل.'
      setupError.style.display = 'block'
      return
    }
    setupInFlight = true
    setupBtn.disabled = true; pinInput.disabled = true; confirmInput.disabled = true
    if (cancelBtn) cancelBtn.disabled = true
    card.setAttribute('aria-busy', 'true')
    setupError.style.display = 'none'
    statusMsg.textContent = 'جارٍ حفظ PIN الجديد…'
    statusMsg.style.display = 'block'
    try {
      let committed = null
      try {
        const hashed = await hashPin(checked.pin)
        committed = commitPinSetup({
          localStore: localStorage,
          sessionStore: sessionStorage,
          newPinHash: hashed,
          verifiedToken: recoveryToken,
        })
      } catch {
        setupError.textContent = 'تعذر حفظ PIN الجديد؛ لم يُؤكَّد أي تغيير. أعد المحاولة.'
        setupError.style.display = 'block'
        return
      }
      if (!committed.ok) {
        setupError.textContent = committed.message
        setupError.style.display = 'block'
        return
      }
      // commit نجح وPIN الجديد محفوظ فعلاً: فشل فتح الدردشة بعده
      // لا يُقال عنه «لم يتغير شيء» أبداً.
      try {
        await renderChat()
      } catch {
        setupError.textContent = 'حُفظ PIN الجديد فعلاً، لكن تعذر فتح الدردشة الآن. أعد تحميل الصفحة وأدخل PIN الجديد.'
        setupError.style.display = 'block'
      }
    } finally {
      setupInFlight = false
      statusMsg.style.display = 'none'
      card.setAttribute('aria-busy', 'false')
      setupBtn.disabled = false; pinInput.disabled = false; confirmInput.disabled = false
      if (cancelBtn) cancelBtn.disabled = false
      refocusAuthField(pinInput)
    }
  }
  setupBtn.addEventListener('click', doSetup)
  pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); confirmInput.focus() } })
  confirmInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSetup() } })
  if (cancelBtn) cancelBtn.addEventListener('click', () => { if (!setupInFlight) renderLogin() })
  focusAuthField(pinInput)
}

async function handleLogin() {
  if (loginInFlight) return
  const pinInput = document.getElementById('pin-input')
  const loginBtn = document.getElementById('login-btn')
  const forgotBtn = document.getElementById('forgot-pin-btn')
  const errMsg = document.getElementById('error-msg')
  const statusMsg = document.getElementById('login-status')
  const card = document.getElementById('auth-card')
  if (!pinInput || !loginBtn || !errMsg) return
  const pin = normalizePinDigits(pinInput.value)
  let storedHash = null
  try { storedHash = localStorage.getItem('rouks_pin_hash') } catch {
    errMsg.textContent = 'تعذر قراءة التخزين المحلي على هذا الجهاز. فعّل تخزين الموقع ثم أعد المحاولة.'
    errMsg.style.display = 'block'
    return
  }
  if (!storedHash) return renderSetup()
  const gate = readLoginGate(localStorage, Date.now())
  if (gate.blocked) {
    errMsg.textContent = gate.message
    errMsg.style.display = 'block'
    return
  }
  if (!/^[0-9]{4}$/.test(pin)) {
    errMsg.textContent = 'أدخل 4 أرقام.'
    errMsg.style.display = 'block'
    return
  }
  loginInFlight = true
  loginBtn.disabled = true; pinInput.disabled = true
  if (forgotBtn) forgotBtn.disabled = true
  if (card) card.setAttribute('aria-busy', 'true')
  errMsg.style.display = 'none'
  if (statusMsg) { statusMsg.textContent = 'جارٍ التحقق من PIN…'; statusMsg.style.display = 'block' }
  try {
    const verified = await verifyPin(pin, storedHash)
    // إعادة فحص التجزئة بعد الانتظار: تغيّرها في تبويب آخر أثناء
    // التحقق يبطل هذه المحاولة كلها — لا فتح ولا عدّ على الجديد.
    let currentHash = null
    try { currentHash = localStorage.getItem('rouks_pin_hash') } catch { currentHash = null }
    if (currentHash !== storedHash) {
      errMsg.textContent = 'تغيّر PIN في تبويب آخر أثناء التحقق. أعد إدخال PIN الحالي.'
      errMsg.style.display = 'block'
      return
    }
    if (verified) {
      try {
        localStorage.removeItem('login_attempts')
        localStorage.removeItem('lockout_until')
      } catch { /* الدخول الصحيح لا يُقفل بعطل مسح عدّادات */ }
      // ترقية تجزئة قديمة (SHA-256 بلا ملح) إلى PBKDF2 بملح عند أول
      // دخول (F-08)، مع إعادة فحص قبل الكتابة حتى لا تُدهس تجزئة
      // أحدث كتبها تبويب آخر أثناء التجزئة.
      if (!storedHash.startsWith('pbkdf2$')) {
        try {
          const upgraded = await hashPin(pin)
          if (localStorage.getItem('rouks_pin_hash') === storedHash) {
            localStorage.setItem('rouks_pin_hash', upgraded)
          } else {
            errMsg.textContent = 'تغيّر PIN في تبويب آخر أثناء التحقق. أعد إدخال PIN الحالي.'
            errMsg.style.display = 'block'
            return
          }
        } catch { /* يبقى القديم ويعمل */ }
      }
      await renderChat()
    } else {
      const rec = recordLoginFailure(localStorage, Date.now())
      errMsg.textContent = rec.message
      errMsg.style.display = 'block'
    }
  } catch {
    errMsg.textContent = 'خطأ في التحقق.'
    errMsg.style.display = 'block'
  } finally {
    loginInFlight = false
    if (statusMsg) statusMsg.style.display = 'none'
    if (card) card.setAttribute('aria-busy', 'false')
    loginBtn.disabled = false; pinInput.disabled = false
    if (forgotBtn) forgotBtn.disabled = false
    refocusAuthField(pinInput)
  }
}

async function saveMessage(role, content) {
  // رد المساعد قد يتجاوز حد الإدخال — سقف حفظ أوسع حتى لا يضيع صامتاً (F-22).
  const cap = role === 'assistant' ? 20000 : MAX_MESSAGE_LENGTH
  if (!['user', 'assistant'].includes(role) || typeof content !== 'string' || content.length > cap) return
  try {
    await db.messages.add({ role, content, createdAt: Date.now() })
    const count = await db.messages.count()
    if (count > MAX_SAVED_MESSAGES) {
      const oldIds = await db.messages.orderBy('id').limit(count - MAX_SAVED_MESSAGES).primaryKeys()
      if (oldIds.length) await db.messages.where('id').anyOf(oldIds).delete()
    }
  } catch (e) { console.warn('DB Error:', e) }
}

async function loadMessages() {
  try {
    const msgs = await db.messages.orderBy('id').reverse().limit(MAX_DISPLAYED_MESSAGES).toArray()
    return msgs.reverse().filter(m => ['user', 'assistant'].includes(m.role))
  } catch { return [] }
}

async function renderChat() {
  isAppUnlocked = true
  // كل وصول للدردشة يمر بفتح صحيح (إعداد/دخول/جلسة صالحة): ثبّت جلسة
  // التبويب حتى تنجو إعادة التحميل، ويموت الفتح بإغلاق التبويب.
  try { markPinSessionUnlocked(sessionStorage, localStorage.getItem('rouks_pin_hash') || '', Date.now()) } catch { /* بلا جلسة: إعادة التحميل تطلب PIN */ }

  app.innerHTML = `
    <div style="${style.container}">
      <header style="${style.header}">
        <div style="display:flex;align-items:center;gap:10px;">
          <button id="rk-float" type="button" class="rk-face-btn" data-state="" aria-label="وجه Rouks — إجراءات سريعة" aria-haspopup="menu" aria-expanded="false" title="Rouks: إجراءات سريعة">
            <span id="rk-logo" class="rk-logo" aria-hidden="true"><svg class="rk-face" viewBox="0 0 100 100" aria-hidden="true">
              <defs>
                <clipPath id="rk-eye-clip-l"><ellipse cx="35" cy="47" rx="11" ry="12"/></clipPath>
                <clipPath id="rk-eye-clip-r"><ellipse cx="65" cy="47" rx="11" ry="12"/></clipPath>
              </defs>
              <path d="M50 4C26 4 12 24 12 48c0 10 3 20 8 28l6-8c-3-6-4-13-4-20 0-17 12-30 28-30s28 13 28 30c0 7-1 14-4 20l6 8c5-8 8-18 8-28C88 24 74 4 50 4z" fill="#0a1626"/>
              <path d="M22 48c0-17 12-30 28-30s28 13 28 30c0 22-13 40-28 40S22 70 22 48z" fill="#f2c79b"/>
              <path d="M22 44c4-16 15-26 28-26s24 10 28 26c-8-7-17-10-28-10s-20 3-28 10z" fill="#123a5e"/>
              <path d="M50 18v10M38 22l4 8M62 22l-4 8" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round" fill="none"/>
              <ellipse cx="35" cy="47" rx="11" ry="12" fill="#ffffff"/>
              <ellipse cx="65" cy="47" rx="11" ry="12" fill="#ffffff"/>
              <g class="rk-pupil rk-pupil-l"><circle cx="35" cy="47" r="5.2" fill="#0e7490"/><circle cx="36.8" cy="45.2" r="1.7" fill="#ffffff"/></g>
              <g class="rk-pupil rk-pupil-r"><circle cx="65" cy="47" r="5.2" fill="#0e7490"/><circle cx="66.8" cy="45.2" r="1.7" fill="#ffffff"/></g>
              <g clip-path="url(#rk-eye-clip-l)"><rect class="rk-lid rk-lid-l" x="22" y="33" width="26" height="26" fill="#e8b07e"/></g>
              <g clip-path="url(#rk-eye-clip-r)"><rect class="rk-lid rk-lid-r" x="52" y="33" width="26" height="26" fill="#e8b07e"/></g>
              <path class="rk-brow rk-brow-l" d="M25 32q10-5 20-1" stroke="#123a5e" stroke-width="3.4" stroke-linecap="round" fill="none" style="transform-origin:35px 31px"/>
              <path class="rk-brow rk-brow-r" d="M55 31q10-4 20 1" stroke="#123a5e" stroke-width="3.4" stroke-linecap="round" fill="none" style="transform-origin:65px 31px"/>
              <ellipse class="rk-cheek" cx="27" cy="64" rx="6" ry="3.6" fill="#f59e0b"/>
              <ellipse class="rk-cheek" cx="73" cy="64" rx="6" ry="3.6" fill="#f59e0b"/>
              <path class="rk-mouth rk-mouth-smile" d="M40 70q10 7 20 0" stroke="#7c3f16" stroke-width="3.4" stroke-linecap="round" fill="none"/>
              <path class="rk-mouth rk-mouth-grin" d="M38 69q12 12 24 0q-3 9-12 9t-12-9z" fill="#7c3f16"/>
              <path class="rk-mouth rk-mouth-flat" d="M42 72h16" stroke="#7c3f16" stroke-width="3.4" stroke-linecap="round" fill="none"/>
              <path class="rk-mouth rk-mouth-frown" d="M40 76q10-7 20 0" stroke="#7c3f16" stroke-width="3.4" stroke-linecap="round" fill="none"/>
              <ellipse class="rk-mouth rk-mouth-o" cx="50" cy="73" rx="5" ry="6.5" fill="#7c3f16"/>
            </svg></span>
            <span id="rk-float-badge" class="rk-float-badge" aria-hidden="true">جديد</span>
            <span id="rk-float-label" class="rk-float-label" role="status" aria-live="polite"></span>
          </button>
          <div>
            <h1 style="margin:0;font-size:18px;">Rouks AI</h1>
            <div style="font-size:12px;opacity:.85;display:flex;align-items:center;gap:6px;"><span class="rk-status-dot" aria-hidden="true"></span>متصل، جاهز لخدمتك</div>
          </div>
        </div>
        <div style="position:relative;">
          <button id="header-menu-btn" type="button" title="القائمة" aria-label="فتح القائمة" aria-haspopup="menu" aria-expanded="false" class="rk-icon-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M4 12h10"/><path d="M4 17h16"/></svg></button>
          <div id="header-menu" class="rk-header-menu" role="menu">
            <button id="theme-btn" type="button" role="menuitem" title="التبديل إلى الأبيض" aria-label="التبديل إلى الأبيض"><span class="rk-hmenu-icon" id="theme-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></span><span>الثيم</span></button>
            <button id="settings-btn" type="button" role="menuitem" title="الإعدادات"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h9M18 7h1M5 17h3M12 17h7"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg></span><span>الإعدادات</span></button>
            <button id="logout-btn" type="button" role="menuitem"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></span><span>خروج</span></button>
          </div>
        </div>
      </header>
      <div id="qr-panel" style="display:none;background:var(--rk-panel-bg);border-bottom:1px solid var(--rk-border);padding:14px;text-align:center;direction:rtl;">
        <div style="color:var(--rk-text);font-size:14px;font-weight:bold;margin-bottom:4px;">رمز QR محلي</div>
        <p style="color:var(--rk-muted);font-size:12px;margin:0 0 10px;">يُولَّد على جهازك فقط — المحتوى لا يُرسل لأي خدمة. اكتب نصاً أو رابطاً في خانة الإدخال ثم اضغط توليد.</p>
        <canvas id="qr-canvas" width="264" height="264" style="display:none;margin:0 auto;background:white;"></canvas>
        <p id="qr-msg" role="alert" style="color:#b91c1c;font-size:13px;margin:8px 0 0;display:none;"></p>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;">
          <button id="qr-generate-btn" type="button" style="background:#2563eb;color:white;border:none;padding:10px 18px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">توليد من نص الإدخال</button>
          <a id="qr-download" download="rouks-qr.png" style="display:none;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);padding:10px 18px;border-radius:12px;font-size:14px;text-decoration:none;">تنزيل PNG</a>
          <button id="qr-close-btn" type="button" style="background:transparent;color:var(--rk-muted);border:none;padding:10px 14px;font-size:14px;cursor:pointer;">إغلاق</button>
        </div>
      </div>
      <main id="chat-box" style="${style.chatBox}">
        <div id="welcome-bubble" class="rouks-bubble" style="${style.aiBubble}">أهلاً بيك! أنا Rouks، مكتب استقبالك: أبحث في الويب، وأحفظ ملاحظاتك ومهامك وتذكيراتك، وأجيب عن الطقس وأسعار العملات ومواقيت الصلاة والأخبار والخرائط والكريبتو من مصادر مجانية، وأترجم وأحوّل وحدات وتواريخ — وأستقبل أفكار الفيديو والمنشورات في قائمة الإنتاج المشتركة مع Muse. زر 📎 يجمع الوسائط: صورة، فيديو (فهم إطارات فقط)، تسجيل صوتي، توليد صورة، نطق، وQR محلي.</div>
      </main>
      <div style="${style.inputArea}">
        <button id="media-btn" type="button" class="rk-icon-btn rouks-touch rouks-press" title="الوسائط: صورة، فيديو، صوت" aria-label="فتح قائمة الوسائط" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 12.5-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13 5a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.85 1.85 0 0 1-2.6-2.6L14 9.2"/></svg></button>
        <input id="image-gallery-file" type="file" accept="image/jpeg,image/png,image/webp" style="display:none;">
        <input id="image-camera-file" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" style="display:none;">
        <input id="video-file" type="file" accept="video/*" style="display:none;">
        <div style="${style.inputWrapper}">
          <input id="msg-input" type="text" maxlength="${MAX_MESSAGE_LENGTH}" placeholder="اكتب هنا..." style="${style.input}">
        </div>
        <button id="send-btn" type="button" class="rouks-touch rouks-press" aria-label="إرسال" style="${style.sendBtn}">➤</button>
      </div>

      <div id="rk-float-actions" class="rk-float-actions" role="menu" aria-label="إجراءات Rouks السريعة">
        <button type="button" role="menuitem" data-float-action="bottom"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span><span>آخر رسالة</span></button>
        <button type="button" role="menuitem" data-float-action="ideas"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg></span><span>قائمة أفكاري</span></button>
        <button type="button" role="menuitem" data-float-action="media"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 12.5-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13 5a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.85 1.85 0 0 1-2.6-2.6L14 9.2"/></svg></span><span>الوسائط</span></button>
        <button type="button" role="menuitem" data-float-action="settings"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h9M18 7h1M5 17h3M12 17h7"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg></span><span>الإعدادات</span></button>
        <button type="button" role="menuitem" data-float-action="new"><span class="rk-hmenu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span>محادثة جديدة</span></button>
      </div>
      <div id="media-sheet" class="rouks-overlay" role="dialog" aria-modal="true" aria-label="اختيار وسائط" style="display:none;">
        <div class="rouks-panel">
          <h2 style="color:var(--rk-text);font-size:18px;margin:0 0 4px;">الوسائط</h2>
          <p style="color:var(--rk-muted);font-size:12px;margin:0 0 14px;line-height:1.7;">الصورة تُصغَّر على جهازك قبل الرفع. الفيديو لا يُرفع: تُستخرج منه حتى 4 إطارات على جهازك وتُفهم الإطارات فقط — لا صوته ولا حركته. التسجيل حتى 60 ثانية ونصه يوضع لمراجعتك قبل الإرسال.</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button id="sheet-image-gallery" type="button" class="rouks-sheet-btn">🖼️<span>صورة من المعرض<small>JPEG/PNG/WebP حتى 20 ميغابايت — معاينة وتصغير قبل الإرسال</small></span></button>
            <button id="sheet-image-camera" type="button" class="rouks-sheet-btn">📷<span>صورة بالكاميرا<small>يفتح كاميرا الهاتف إن دعمها المتصفح، وإلا المعرض</small></span></button>
            <button id="sheet-video" type="button" class="rouks-sheet-btn">🎬<span>فيديو — فهم إطارات<small>حتى 60 ثانية و50 ميغابايت — حتى 4 إطارات، بلا صوت ولا حركة</small></span></button>
            <button id="sheet-record" type="button" class="rouks-sheet-btn">🎙️<span>تسجيل صوتي مباشر<small>حتى 60 ثانية — النص لمراجعتك في خانة الإدخال</small></span></button>
            <button id="sheet-generate" type="button" class="rouks-sheet-btn">🎨<span>توليد صورة<small>من وصف تكتبه في خانة الإدخال (Flux، سقف 5 يومياً)</small></span></button>
            <button id="sheet-speak" type="button" class="rouks-sheet-btn">🔊<span>نطق آخر رد<small>العربي بنطق جهازك، وغيره من الخادم</small></span></button>
            <button id="qr-btn" type="button" class="rouks-sheet-btn">🔳<span>رمز QR محلي<small>يُولَّد على جهازك من نص الإدخال — صفر شبكة</small></span></button>
          </div>
          <label style="display:flex;align-items:center;gap:10px;min-height:48px;color:var(--rk-text);font-size:14px;cursor:pointer;margin-top:10px;">
            <input id="speak-replies-toggle" type="checkbox" style="width:22px;height:22px;flex-shrink:0;">
            نطق ردود Rouks تلقائياً (العربي بنطق الجهاز)
          </label>
          <button id="media-sheet-cancel" type="button" class="rouks-press" style="width:100%;min-height:52px;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);border-radius:14px;font-size:16px;font-weight:bold;cursor:pointer;margin-top:6px;">إلغاء</button>
        </div>
      </div>
      <div id="media-preview" class="rouks-overlay" role="dialog" aria-modal="true" aria-label="معاينة قبل الإرسال" style="display:none;">
        <div class="rouks-panel">
          <h2 id="preview-title" style="color:var(--rk-text);font-size:18px;margin:0 0 12px;">معاينة قبل الإرسال</h2>
          <div id="preview-body"></div>
          <p id="preview-info" style="color:var(--rk-muted);font-size:12px;line-height:1.8;margin:12px 0;"></p>
          <label for="preview-question" style="display:block;color:var(--rk-text);font-size:13px;font-weight:bold;margin-bottom:6px;">سؤالك عنها (اختياري)</label>
          <input id="preview-question" type="text" maxlength="300" placeholder="مثال: ما المكتوب هنا؟" style="width:100%;box-sizing:border-box;padding:12px;border:2px solid var(--rk-border);border-radius:12px;font-size:15px;outline:none;background:var(--rk-input-bg);color:var(--rk-input-text);margin-bottom:12px;">
          <div id="preview-progress" style="display:none;margin-bottom:12px;" role="status" aria-live="polite">
            <div class="rouks-progress-track"><div id="preview-progress-bar" class="rouks-progress-bar"></div></div>
            <p id="preview-progress-text" style="color:var(--rk-text);font-size:13px;margin:6px 0 0;"></p>
            <button id="preview-abort-btn" type="button" class="rouks-press" style="display:none;width:100%;min-height:48px;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:12px;font-size:14px;font-weight:bold;cursor:pointer;margin-top:8px;">إلغاء الرفع</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="preview-send-btn" type="button" class="rouks-press" style="flex:2;min-height:52px;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;border-radius:14px;font-size:15px;font-weight:bold;cursor:pointer;">إرسال للفهم</button>
            <button id="preview-replace-btn" type="button" class="rouks-press" style="flex:1;min-height:52px;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);border-radius:14px;font-size:14px;cursor:pointer;">استبدال</button>
            <button id="preview-cancel-btn" type="button" class="rouks-press" style="flex:1;min-height:52px;background:transparent;color:var(--rk-muted);border:1px solid var(--rk-border);border-radius:14px;font-size:14px;cursor:pointer;">إلغاء</button>
          </div>
        </div>
      </div>
      <div id="media-record" class="rouks-overlay" role="dialog" aria-modal="true" aria-label="تسجيل صوتي" style="display:none;">
        <div class="rouks-panel" style="text-align:center;">
          <div style="display:flex;align-items:center;justify-content:center;gap:10px;">
            <span class="rouks-rec-dot" aria-hidden="true"></span>
            <span style="color:#b91c1c;font-size:16px;font-weight:bold;">تسجيل</span>
            <span id="record-time" style="color:var(--rk-text);font-size:20px;font-weight:bold;direction:ltr;">0:00 / 1:00</span>
          </div>
          <div class="rouks-progress-track" style="margin:16px 0 10px;"><div id="record-bar" class="rouks-progress-bar" style="background:#dc2626;"></div></div>
          <p id="record-status" role="status" aria-live="polite" style="color:var(--rk-muted);font-size:13px;line-height:1.8;margin:0 0 16px;">جارٍ التسجيل… الحد الأقصى 60 ثانية ثم يُرسل تلقائياً للتفريغ.</p>
          <div style="display:flex;gap:8px;">
            <button id="record-send-btn" type="button" class="rouks-press" style="flex:2;min-height:52px;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;border-radius:14px;font-size:15px;font-weight:bold;cursor:pointer;">⏹ إرسال للتفريغ</button>
            <button id="record-cancel-btn" type="button" class="rouks-press" style="flex:1;min-height:52px;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:14px;font-size:14px;font-weight:bold;cursor:pointer;">إلغاء التسجيل</button>
          </div>
        </div>
      </div>
      <div id="msg-menu-scrim"></div>
      <div id="msg-context-menu" role="menu" aria-label="خيارات الرسالة"></div>
      <div id="copy-toast" role="status" aria-live="polite"></div>
      <div id="settings-modal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:20;align-items:center;justify-content:center;padding:24px;">
        <div style="background:var(--rk-panel-bg);border-radius:20px;padding:24px;max-width:400px;width:100%;max-height:88vh;overflow-y:auto;font-family:system-ui;direction:rtl;text-align:right;box-shadow:0 12px 32px rgba(0,0,0,.25);">
          <h2 style="color:var(--rk-text);font-size:20px;margin:0 0 4px;">الإعدادات</h2>
          <p style="color:var(--rk-muted);font-size:13px;margin:0 0 16px;">رمز الوكيل يفصل الوصول إلى خادم Rouks.</p>
          <label for="token-input" style="display:block;color:var(--rk-text);font-size:14px;font-weight:bold;margin-bottom:6px;">رمز الوكيل (AGENT_TOKEN)</label>
          <input id="token-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="أدخل رمز الوكيل" style="width:100%;box-sizing:border-box;padding:12px;border:2px solid var(--rk-border);border-radius:12px;font-size:15px;outline:none;background:var(--rk-input-bg);color:var(--rk-input-text);direction:ltr;text-align:left;">
          <p id="token-status" style="color:var(--rk-muted);font-size:13px;margin:10px 0 0;"></p>
          <p style="color:var(--rk-muted);font-size:12px;margin:8px 0 0;line-height:1.7;">يُحفظ الرمز في هذا الجهاز فقط، ويُرسل مع كل رسالة إلى الخادم. إن كان الخادم لا يتطلب رمزاً بعد، اتركه فارغاً — الدردشة تعمل بدونه. الرمز نفسه يضعه مالك الخادم في لوحة Cloudflare، ولا يظهر هنا أبداً بعد حفظه. الخروج من التطبيق لا يمسح الرمز — امسحه من هنا إن أردت إزالته من الجهاز.</p>
          <p id="token-msg" role="alert" style="color:#15803d;font-size:13px;margin:12px 0 0;display:none;"></p>
          <div style="display:flex;gap:8px;margin-top:16px;">
            <button id="token-save-btn" type="button" style="flex:1;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:12px;border-radius:12px;font-size:15px;cursor:pointer;font-weight:bold;">حفظ الرمز</button>
            <button id="token-clear-btn" type="button" style="flex:1;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);padding:12px;border-radius:12px;font-size:15px;cursor:pointer;">مسح الرمز</button>
          </div>
          <hr style="border:none;border-top:1px solid var(--rk-border);margin:20px 0;">
          <h3 style="color:var(--rk-text);font-size:16px;margin:0 0 6px;">الإشعارات (push)</h3>
          <p style="color:var(--rk-muted);font-size:12px;margin:0 0 10px;line-height:1.7;">ملخص اليوم وتنبيه المعاينة الجاهزة يصلان إشعاراً إن وافقت. على آيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً (iOS 16.4+). لا اشتراك دون موافقتك.</p>
          <p id="push-status" style="color:var(--rk-muted);font-size:13px;margin:0 0 10px;"></p>
          <div style="display:flex;gap:8px;">
            <button id="push-enable-btn" type="button" style="flex:1;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">تفعيل الإشعارات</button>
            <button id="push-disable-btn" type="button" style="flex:1;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);padding:11px;border-radius:12px;font-size:14px;cursor:pointer;">إيقافها</button>
          </div>
          <hr style="border:none;border-top:1px solid var(--rk-border);margin:20px 0;">
          <h3 style="color:var(--rk-text);font-size:16px;margin:0 0 6px;">رموز الأجهزة</h3>
          <p style="color:var(--rk-muted);font-size:12px;margin:0 0 10px;line-height:1.7;">رمز إضافي لكل جهاز بجانب رمزك الرئيسي الذي لا يتغير. الإنشاء والإلغاء بالرمز الرئيسي فقط، والرمز الجديد يظهر مرة واحدة. إلغاؤه يوقفه فوراً ولا يقفلك.</p>
          <input id="device-label" type="text" maxlength="80" placeholder="اسم الجهاز (مثل: الهاتف الثاني)" style="width:100%;box-sizing:border-box;padding:11px;border:2px solid var(--rk-border);border-radius:12px;font-size:14px;outline:none;background:var(--rk-input-bg);color:var(--rk-input-text);margin-bottom:8px;">
          <button id="device-create-btn" type="button" style="width:100%;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">إنشاء رمز جهاز لهذا المعرّف</button>
          <p id="device-new-token" style="display:none;color:#1e293b;background:#fef9c3;border:1px solid #fde68a;border-radius:12px;padding:10px;font-size:12px;word-break:break-all;direction:ltr;text-align:left;margin:10px 0 0;"></p>
          <div id="device-list" style="margin-top:10px;font-size:13px;color:var(--rk-text);"></div>
          <hr style="border:none;border-top:1px solid var(--rk-border);margin:20px 0;">
          <h3 style="color:var(--rk-text);font-size:16px;margin:0 0 6px;">نسخة احتياطية</h3>
          <p style="color:var(--rk-muted);font-size:12px;margin:0 0 10px;line-height:1.7;">تصدير ملاحظاتك ومهامك وحقائقك وأفكارك JSON، واستيرادها لاحقاً (تكرار يُتخطى ومحتوى مسموم يُرفض).</p>
          <div style="display:flex;gap:8px;">
            <button id="export-btn" type="button" style="flex:1;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">تصدير</button>
            <button id="import-btn" type="button" style="flex:1;background:var(--rk-soft-bg);color:var(--rk-text);border:1px solid var(--rk-border);padding:11px;border-radius:12px;font-size:14px;cursor:pointer;">استيراد</button>
          </div>
          <input id="import-file" type="file" accept="application/json,.json" style="display:none;">
          <p id="settings-extra-msg" role="alert" style="color:#15803d;font-size:13px;margin:12px 0 0;display:none;"></p>
          <button id="settings-close-btn" type="button" style="width:100%;background:transparent;color:var(--rk-muted);border:none;padding:10px;border-radius:12px;font-size:14px;cursor:pointer;margin-top:8px;">إغلاق</button>
        </div>
      </div>
    </div>
  `

  const input = document.getElementById('msg-input')
  const sendBtn = document.getElementById('send-btn')
  const chatBox = document.getElementById('chat-box')
  const logoutBtn = document.getElementById('logout-btn')
  // شعار تفاعلي + أيقونة عائمة عملية: آلة حالات واحدة تقود شعار
  // الترويسة والأيقونة العائمة معاً (لا آلة موازية). العائمة تطفو فوق
  // المحادثة دائماً بعد فتح PIN، وتتفاعل مع الرسائل فعلياً.
  const rkLogo = document.getElementById('rk-logo')
  const rkFloat = document.getElementById('rk-float')
  const rkFloatBadge = document.getElementById('rk-float-badge')
  const rkFloatLabel = document.getElementById('rk-float-label')
  const rkFloatActions = document.getElementById('rk-float-actions')
  // تنظيف بقايا النسخة العائمة المرفوضة: لا موضع محفوظ ولا إخفاء
  try { localStorage.removeItem('rouks_float_pos'); localStorage.removeItem('rouks_float_hidden') } catch { /* تجاهل */ }
  const rkReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const rkPupils = rkFloat ? rkFloat.querySelectorAll('.rk-pupil') : []
  let rkLogoTimer = null
  let rkFloatLabelTimer = null
  let rkFaceState = ''
  const setFloatLabel = (text, holdMs = 1600) => {
    if (!rkFloatLabel) return
    clearTimeout(rkFloatLabelTimer)
    if (!text) { rkFloatLabel.classList.remove('show'); return }
    rkFloatLabel.textContent = text
    rkFloatLabel.classList.add('show')
    if (holdMs > 0) rkFloatLabelTimer = setTimeout(() => rkFloatLabel.classList.remove('show'), holdMs)
  }
  // نظرة الحدقتين: هدف + انزلاق ناعم بـrAF عند الحاجة فقط
  let gazeTarget = { x: 0, y: 0 }, gazeNow = { x: 0, y: 0 }, gazeRaf = 0
  const gazeStep = () => {
    gazeRaf = 0
    gazeNow.x += (gazeTarget.x - gazeNow.x) * 0.35
    gazeNow.y += (gazeTarget.y - gazeNow.y) * 0.35
    const t = `translate(${gazeNow.x.toFixed(2)}px, ${gazeNow.y.toFixed(2)}px)`
    rkPupils.forEach((p) => { p.style.transform = t })
    if (Math.abs(gazeTarget.x - gazeNow.x) > 0.05 || Math.abs(gazeTarget.y - gazeNow.y) > 0.05) {
      gazeRaf = requestAnimationFrame(gazeStep)
    }
  }
  const lookAt = (x, y) => {
    if (rkReducedMotion || rkFaceState === 'waiting' || rkFaceState === 'media') return
    gazeTarget = { x: Math.max(-4.5, Math.min(4.5, x)), y: Math.max(-4, Math.min(4.5, y)) }
    if (!gazeRaf) gazeRaf = requestAnimationFrame(gazeStep)
  }
  const blinkFace = (wink = false) => {
    if (!rkFloat || rkReducedMotion) return
    rkFloat.classList.add(wink ? 'wink' : 'blink')
    setTimeout(() => rkFloat.classList.remove('wink', 'blink'), wink ? 260 : 150)
  }
  if (rkFloat && !rkReducedMotion) {
    // رمش دوري طبيعي + نظرات خمول خفيفة
    const blinkLoop = () => { blinkFace(); setTimeout(blinkLoop, 2400 + Math.random() * 2800) }
    setTimeout(blinkLoop, 1600)
    const idleLoop = () => {
      if (!rkFaceState) lookAt((Math.random() * 7 - 3.5), (Math.random() * 4 - 2))
      setTimeout(idleLoop, 2800 + Math.random() * 2400)
    }
    setTimeout(idleLoop, 2200)
    // الحدقتان تتبعان لمس/مؤشر المستخدم (مخفف بـrAF)
    let pointerRaf = 0
    document.addEventListener('pointermove', (e) => {
      if (pointerRaf) return
      pointerRaf = requestAnimationFrame(() => {
        pointerRaf = 0
        const r = rkFloat.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        const d = Math.max(60, Math.hypot(dx, dy))
        lookAt(dx / d * 4.5, dy / d * 4)
      })
    }, { passive: true })
    document.addEventListener('touchstart', (e) => {
      const t = e.touches && e.touches[0]
      if (!t) return
      const r = rkFloat.getBoundingClientRect()
      lookAt((t.clientX - (r.left + 32)) / 40, (t.clientY - (r.top + 32)) / 60)
    }, { passive: true })
  }
  const setLogoState = (state, holdMs = 900, label = '') => {
    rkFaceState = state || ''
    if (rkLogo) rkLogo.className = 'rk-logo' + (state ? ' rk-logo--' + state : '')
    if (rkFloat) {
      rkFloat.dataset.state = state || ''
      rkFloat.setAttribute('aria-label',
        'وجه Rouks — إجراءات سريعة' + (label ? ' — الحالة: ' + label : ''))
    }
    // تعبير النظرة لكل حالة حقيقية
    if (state === 'typing') lookAt(0, 4.5)
    else if (state === 'menu') lookAt(4.5, 0)
    else if (state === 'done' || state === 'copy') { lookAt(0, -2); if (state === 'copy') blinkFace(true) }
    else if (state === 'error') lookAt(0, 2)
    else if (!state) lookAt(0, 0)
    if (label) setFloatLabel(label, state === 'waiting' ? 0 : 1600)
    else if (!state) setFloatLabel('')
    clearTimeout(rkLogoTimer)
    if (state && state !== 'waiting' && holdMs > 0) {
      rkLogoTimer = setTimeout(() => setLogoState('', 0), holdMs)
    }
  }
  const closeFloatActions = () => {
    if (!rkFloatActions) return
    rkFloatActions.classList.remove('open')
    if (rkFloat) rkFloat.setAttribute('aria-expanded', 'false')
  }
  const openFloatActions = () => {
    if (!rkFloatActions || !rkFloat) return
    rkFloatActions.classList.add('open')
    rkFloat.setAttribute('aria-expanded', 'true')
    setLogoState('menu', 900)
  }
  if (rkFloat) {
    rkFloat.addEventListener('click', () => {
      blinkFace(true)
      if (rkFloatActions && rkFloatActions.classList.contains('open')) closeFloatActions()
      else openFloatActions()
    })
    document.addEventListener('click', (e) => {
      if (rkFloatActions && rkFloatActions.classList.contains('open')
        && !rkFloatActions.contains(e.target) && !rkFloat.contains(e.target)) closeFloatActions()
    })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFloatActions() })
  }
  if (rkFloatActions) rkFloatActions.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-float-action]')
    if (!btn) return
    const action = btn.dataset.floatAction
    closeFloatActions()
    if (action === 'bottom') {
      stickToBottom = true; scrollToBottom()
      if (rkFloatBadge) rkFloatBadge.classList.remove('show')
    } else if (action === 'ideas') {
      if (!isBusy) sendMessage('اعرض قائمة أفكاري وحالاتها')
    } else if (action === 'media') {
      const mb = document.getElementById('media-btn'); if (mb && !isBusy) mb.click()
    } else if (action === 'settings') {
      const sb = document.getElementById('settings-btn'); if (sb) sb.click()
    } else if (action === 'new') {
      if (isBusy) { showCopyToast('انتظر انتهاء الرد الحالي أولاً.'); return }
      if (!window.confirm('بدء محادثة جديدة؟ تُمسح الرسائل المحفوظة على هذا الجهاز.')) return
      try { await db.messages.clear() } catch { /* المسح المحلي فشل: نكمل بتنظيف الشاشة */ }
      chatHistory = []; lastUserText = ''; lastAssistantText = ''
      chatBox.replaceChildren()
      const welcome = document.createElement('div')
      welcome.id = 'welcome-bubble'; welcome.className = 'rouks-bubble'
      welcome.style.cssText = style.aiBubble
      welcome.textContent = 'محادثة جديدة. أهلاً بيك! أنا Rouks، جاهز لخدمتك.'
      chatBox.appendChild(welcome)
      stickToBottom = true; scrollToBottom()
      setLogoState('done', 900, 'محادثة جديدة')
    }
  })
  const headerMenuBtn = document.getElementById('header-menu-btn')
  const headerMenu = document.getElementById('header-menu')
  const closeHeaderMenu = () => {
    headerMenu.classList.remove('open')
    headerMenuBtn.setAttribute('aria-expanded', 'false')
  }
  headerMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    const open = headerMenu.classList.toggle('open')
    headerMenuBtn.setAttribute('aria-expanded', String(open))
    setLogoState(open ? 'menu' : '', 700, open ? 'القائمة' : '')
  })
  headerMenu.addEventListener('click', () => closeHeaderMenu())
  document.addEventListener('click', (e) => {
    if (!headerMenu.contains(e.target) && e.target !== headerMenuBtn) closeHeaderMenu()
  })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeHeaderMenu() })

  let isBusy = false

  const scrollToBottom = () => { chatBox.scrollTop = chatBox.scrollHeight }
  // تصحيح أحمد 2026-12-11: عند الدخول تنزل المحادثة تلقائياً لآخر
  // رسالة مرسلة. بعدها يتبع الأسفل فقط إن بقي قربه أو أرسل رسالة.
  let stickToBottom = true
  let lastChatScrollTop = 0
  chatBox.addEventListener('scroll', () => {
    stickToBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 120
    if (stickToBottom && rkFloatBadge) rkFloatBadge.classList.remove('show')
    lookAt(0, chatBox.scrollTop > lastChatScrollTop ? 3.5 : -3.5)
    lastChatScrollTop = chatBox.scrollTop
  }, { passive: true })
  const observer = new MutationObserver(() => {
    if (stickToBottom) scrollToBottom()
  })
  observer.observe(chatBox, { childList: true, subtree: true })

  // ----- نسخ الرسائل (بند 13 إضافي) -----
  const copyToast = document.getElementById('copy-toast')
  let copyToastTimer = null
  const showCopyToast = (msg) => {
    if (msg.includes('نُسخ')) setLogoState('copy', 900, 'نُسخ ✓')
    copyToast.textContent = msg
    copyToast.style.display = 'block'
    clearTimeout(copyToastTimer)
    copyToastTimer = setTimeout(() => { copyToast.style.display = 'none' }, 2200)
  }
  // نسخ نص ظاهر فقط. سقوط صادق: API حافظة ← execCommand ← تحديد
  // تلقائي للنص مع رسالة واضحة. لا صمت ولا ادعاء نجاح كاذب.
  async function copyTextToClipboard(text, sourceEl) {
    const value = String(text == null ? '' : text)
    if (!value) { showCopyToast('لا نص لنسخه.'); return false }
    const plan = copyPlan({
      hasClipboardApi: !!(navigator.clipboard && navigator.clipboard.writeText),
      isSecureContext: window.isSecureContext,
    })
    if (plan === 'clipboard-api') {
      try { await navigator.clipboard.writeText(value); return true } catch { /* سقوط للبديل */ }
    }
    try {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      // داخل إطار العرض ومركّز: أندرويد يرفض execCommand لحقل مخفي
      // أو غير مركّز، فكان السقوط صامتاً ويبدو الزر غير تفاعلي.
      ta.style.cssText = 'position:fixed;bottom:0;left:0;width:2em;height:2em;opacity:.01;'
      document.body.appendChild(ta)
      ta.focus()
      ta.select()
      ta.setSelectionRange(0, value.length)
      const ok = document.execCommand('copy')
      ta.remove()
      if (ok) return true
    } catch { /* سقوط للتحديد */ }
    try {
      if (sourceEl && window.getSelection) {
        const range = document.createRange()
        range.selectNodeContents(sourceEl)
        const sel = window.getSelection()
        sel.removeAllRanges()
        sel.addRange(range)
        showCopyToast('رفض المتصفح النسخ التلقائي — حُدد النص، انسخه يدوياً.')
        return false
      }
    } catch { /* رسالة أخيرة أسفل */ }
    showCopyToast('تعذر النسخ في هذا المتصفح — حدّد النص يدوياً وانسخه.')
    return false
  }
  // قائمة ضغط مطوّل (هاتف) / نقر أيمن (حاسوب) ببطاقة كاللقطة (M13):
  // نسخ، اختر النص، إعادة توليد، أعجبني، لا يعجبني، قراءة بصوت عالٍ،
  // مشاركة. كلها على نص الرسالة الظاهر فقط — لا رمز ولا سر في أي مسار،
  // والتقييم يُحفظ على الجهاز فقط ولا يُرسل للخادم.
  const contextMenu = document.getElementById('msg-context-menu')
  const menuScrim = document.getElementById('msg-menu-scrim')
  let contextState = null
  let lastUserText = ''
  const MENU_ICONS = {
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    select: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
    regenerate: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    like: '<path d="M7 10v12H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3zm0 0l4.2-7.2c1.6 0 2.8 1.2 2.8 2.8L13.4 10H20a2 2 0 0 1 2 2.4l-1.2 7A2 2 0 0 1 18.8 21H7"/>',
    dislike: '<path d="M17 14V2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3zm0 0l-4.2 7.2c-1.6 0-2.8-1.2-2.8-2.8l.6-4.4H4a2 2 0 0 1-2-2.4l1.2-7A2 2 0 0 1 5.2 3H17"/>',
    speak: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.4 5.6a9 9 0 0 1 0 12.8"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  }
  const menuIcon = (id) => {
    const span = document.createElement('span')
    span.className = 'rk-menu-icon'
    span.setAttribute('aria-hidden', 'true')
    // أيقونات ثابتة من الكود فقط — لا بيانات مستخدم في هذا HTML.
    span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${MENU_ICONS[id] || ''}</svg>`
    return span
  }
  const loadFeedback = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || '{}')
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {}
    } catch { return {} }
  }
  const rateMessage = (role, text, rating) => {
    const key = feedbackKey(role, text)
    const next = feedbackToggle(loadFeedback(), key, rating, Date.now())
    try { localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next)) } catch { /* يبقى في الذاكرة */ }
    return next[key] ? next[key].rating : null
  }
  const speakDevice = (text) => {
    const clean = String(text || '').trim()
    if (!clean) { showCopyToast('لا نص لقراءته.'); return }
    if (!('speechSynthesis' in window)) {
      showCopyToast('نطق الجهاز غير متاح في هذا المتصفح.')
      return
    }
    speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(clean.slice(0, 1000))
    const arabic = mediaIsArabicText(clean)
    utter.lang = arabic ? 'ar-SA' : 'en-US'
    const voice = speechSynthesis.getVoices()
      .find((v) => v.lang && v.lang.toLowerCase().startsWith(arabic ? 'ar' : 'en'))
    if (voice) utter.voice = voice
    speechSynthesis.speak(utter)
  }
  const shareMessage = async (text, bubble) => {
    const value = String(text || '')
    if (!value) { showCopyToast('لا نص لمشاركته.'); return }
    if (sharePlan({ hasShareApi: typeof navigator.share === 'function' }) === 'web-share') {
      try { await navigator.share({ text: value }); return }
      catch (err) {
        if (err && err.name === 'AbortError') return // ألغى المستخدم — لا رسالة
        // سقوط صادق للنسخ أسفل.
      }
    }
    const ok = await copyTextToClipboard(value, bubble)
    if (ok) showCopyToast('المشاركة غير متاحة هنا — نُسخ النص بدلاً منها.')
  }
  const selectBubbleText = (bubble) => {
    try {
      const body = bubble.querySelector(':scope > span, :scope > div') || bubble
      const range = document.createRange()
      range.selectNodeContents(body)
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
      showCopyToast('حُدد النص — عدّل التحديد بمقابضه ثم انسخ.')
    } catch { showCopyToast('تعذر التحديد التلقائي — حدّد النص بإصبعك.') }
  }
  const regenerateFrom = (role, text) => {
    if (isBusy) { showCopyToast('انتظر انتهاء الرد الحالي أولاً.'); return }
    const question = role === 'user' ? String(text || '').trim() : lastUserText
    if (!question) { showCopyToast('لا سؤال سابق لإعادة توليده.'); return }
    sendMessage(question)
  }
  const closeContextMenu = () => {
    contextMenu.style.display = 'none'
    if (menuScrim) menuScrim.style.display = 'none'
    contextMenu.replaceChildren()
    contextState = null
  }
  const openContextMenu = (x, y, fullText, bubble, role) => {
    const sel = window.getSelection ? window.getSelection() : null
    const selected = sel && !sel.isCollapsed
      && bubble.contains(sel.anchorNode) ? sel.toString() : ''
    contextState = { fullText, selected, bubble, role }
    const rating = (loadFeedback()[feedbackKey(role, fullText)] || {}).rating || null
    contextMenu.replaceChildren()
    for (const item of msgMenuItems({ selectedText: selected, rating })) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.setAttribute('role', 'menuitem')
      btn.dataset.menuId = item.id
      if (item.id === 'like' || item.id === 'dislike') {
        btn.setAttribute('aria-pressed', item.pressed ? 'true' : 'false')
      }
      btn.appendChild(menuIcon(item.id))
      const label = document.createElement('span')
      label.textContent = item.label
      btn.appendChild(label)
      btn.addEventListener('click', async () => {
        const state = contextState
        closeContextMenu()
        if (!state) return
        if (item.id === 'copy') {
          const ok = await copyTextToClipboard(state.selected || state.fullText, state.bubble)
          if (ok) showCopyToast('نُسخ ✓')
        } else if (item.id === 'select') {
          selectBubbleText(state.bubble)
        } else if (item.id === 'regenerate') {
          regenerateFrom(state.role, state.fullText)
        } else if (item.id === 'like' || item.id === 'dislike') {
          const now = rateMessage(state.role, state.fullText, item.id)
          showCopyToast(now
            ? 'حُفظ تقييمك على هذا الجهاز.'
            : 'أُلغي تقييمك لهذه الرسالة.')
        } else if (item.id === 'speak') {
          speakDevice(state.fullText)
        } else if (item.id === 'share') {
          await shareMessage(state.fullText, state.bubble)
        }
      })
      contextMenu.appendChild(btn)
    }
    if (menuScrim) menuScrim.style.display = 'block'
    contextMenu.style.display = 'block'
    const w = contextMenu.offsetWidth || 320
    const h = contextMenu.offsetHeight || 380
    contextMenu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - w - 8))}px`
    const top = y + h > window.innerHeight - 8 ? y - h : y
    contextMenu.style.top = `${Math.max(8, Math.min(top, window.innerHeight - h - 8))}px`
  }
  if (menuScrim) menuScrim.addEventListener('pointerdown', closeContextMenu)
  document.addEventListener('pointerdown', (e) => {
    if (contextMenu.style.display !== 'none' && !contextMenu.contains(e.target)) {
      closeContextMenu()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeContextMenu()
  })
  chatBox.addEventListener('scroll', closeContextMenu, { passive: true })
  const attachCopyGestures = (bubble, fullText, role = 'assistant') => {
    bubble.addEventListener('contextmenu', (e) => {
      // ضغط مطوّل على زر النسخ نفسه لا يفتح القائمة — الزر ينفّذ نسخه.
      if (e.target.closest('button, a')) { e.preventDefault(); return }
      e.preventDefault()
      openContextMenu(e.clientX, e.clientY, fullText, bubble, role)
    })
    let pressTimer = null
    let startX = 0
    let startY = 0
    const cancelPress = () => { if (pressTimer) clearTimeout(pressTimer); pressTimer = null }
    bubble.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      if (e.target.closest('button, a')) return
      startX = e.clientX; startY = e.clientY
      cancelPress()
      pressTimer = setTimeout(() => openContextMenu(startX, startY, fullText, bubble, role),
        COPY_LONG_PRESS_MS)
    }, { passive: true })
    bubble.addEventListener('pointermove', (e) => {
      if (Math.abs(e.clientX - startX) > COPY_LONG_PRESS_MOVE_PX
        || Math.abs(e.clientY - startY) > COPY_LONG_PRESS_MOVE_PX) cancelPress()
    }, { passive: true })
    ;['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
      bubble.addEventListener(ev, cancelPress, { passive: true }))
  }

  const addMessageUI = (role, text, createdAt) => {
    const bubble = document.createElement('div')
    bubble.style.cssText = role === 'user' ? style.userBubble : style.aiBubble
    bubble.classList.add('rouks-bubble', role === 'user' ? 'rouks-bubble-user' : 'rouks-bubble-ai')
    const rawText = String(text)
    if (role === 'user') {
      const body = document.createElement('span')
      body.textContent = rawText
      bubble.appendChild(body)
    } else {
      bubble.classList.add('markdown-content')
      const body = document.createElement('div')
      body.innerHTML = DOMPurify.sanitize(marked.parse(rawText))
      bubble.appendChild(body)
    }
    if (createdAt) {
      const t = document.createElement('span')
      t.className = 'msg-time'
      t.textContent = formatTime(createdAt)
      bubble.appendChild(t)
    }
    attachCopyGestures(bubble, rawText, role)
    chatBox.appendChild(bubble)
  }

  // فقاعة الترحيب: إيماءات الضغط المطوّل فقط، بلا أيقونة نسخ ظاهرة.
  {
    const welcome = document.getElementById('welcome-bubble')
    if (welcome) {
      const welcomeText = welcome.textContent.trim()
      attachCopyGestures(welcome, welcomeText, 'assistant')
    }
  }

  const showTyping = (msg = 'جاري التفكير...') => {
    const t = document.createElement('div')
    t.style.cssText = style.aiBubble
    const span = document.createElement('span')
    span.style.cssText = 'color:var(--rk-muted);font-style:italic;'
    span.className = 'rouks-typing-dots'
    span.textContent = msg
    t.appendChild(span)
    chatBox.appendChild(t)
    return t
  }

  const setBusy = (busy) => {
    isBusy = busy
    ;[sendBtn, input].forEach(el => el.disabled = busy)
    sendBtn.style.opacity = busy ? '0.6' : '1'
    const mb = document.getElementById('media-btn')
    if (mb) { mb.disabled = busy; mb.style.opacity = busy ? '0.6' : '1' }
  }

  // تحميل الرسائل المحفوظة والنزول لآخر رسالة عند الدخول (تصحيح أحمد)
  const oldMsgs = await loadMessages()
  if (oldMsgs.length) {
    chatBox.replaceChildren()
    oldMsgs.forEach(m => addMessageUI(m.role, m.content, m.createdAt))
    const lastUser = [...oldMsgs].reverse().find(m => m.role === 'user')
    if (lastUser) lastUserText = lastUser.content
  }
  requestAnimationFrame(() => requestAnimationFrame(() => { stickToBottom = true; scrollToBottom() }))
  setTimeout(() => { if (stickToBottom) scrollToBottom() }, 300)

  logoutBtn.addEventListener('click', () => { if (!isBusy) { observer.disconnect(); renderLogin() } }) // F-22: فصل المراقب

  // واجهة إعدادات الرمز (زر ⚙️ في الترويسة) — تستدعي saveAgentToken.
  // الرمز لا يُعرض أبداً: الحقل يبقى فارغاً دائماً، وسطر الحالة يقول فقط
  // إن كان محفوظاً أم لا. الحفظ يستبدل الرمز السابق، والمسح يزيله.
  document.getElementById('theme-btn').addEventListener('click', () => toggleTheme())
  applyTheme(currentTheme())
  const settingsBtn = document.getElementById('settings-btn')
  const settingsModal = document.getElementById('settings-modal')
  const tokenInput = document.getElementById('token-input')
  const tokenStatus = document.getElementById('token-status')
  const tokenMsg = document.getElementById('token-msg')
  const tokenSaveBtn = document.getElementById('token-save-btn')
  const tokenClearBtn = document.getElementById('token-clear-btn')
  const settingsCloseBtn = document.getElementById('settings-close-btn')

  const refreshTokenStatus = () => {
    const saved = !!getAgentToken()
    tokenStatus.textContent = saved ? 'الحالة: الرمز محفوظ في هذا الجهاز ✓' : 'الحالة: لا يوجد رمز محفوظ'
    tokenStatus.style.color = saved ? '#15803d' : 'var(--rk-muted)'
  }
  const showTokenMsg = (text, ok = true) => {
    tokenMsg.textContent = text
    tokenMsg.style.color = ok ? '#15803d' : '#b91c1c'
    tokenMsg.style.display = 'block'
  }
  const openSettings = () => {
    tokenInput.value = ''
    tokenMsg.style.display = 'none'
    refreshTokenStatus()
    settingsModal.style.display = 'flex'
    if (typeof refreshPushStatus === 'function') refreshPushStatus()
    if (typeof refreshDevices === 'function') refreshDevices()
    tokenInput.focus()
  }
  const closeSettings = () => { settingsModal.style.display = 'none' }

  settingsBtn.addEventListener('click', openSettings)
  settingsCloseBtn.addEventListener('click', closeSettings)
  settingsModal.addEventListener('click', e => { if (e.target === settingsModal) closeSettings() })
  tokenInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); tokenSaveBtn.click() } })
  tokenSaveBtn.addEventListener('click', () => {
    const value = tokenInput.value.trim()
    if (!value) { showTokenMsg('أدخل الرمز أولاً.', false); return }
    saveAgentToken(value)
    tokenInput.value = ''
    refreshTokenStatus()
    showTokenMsg('حُفظ الرمز في هذا الجهاز. سيُرسل مع الرسالة التالية.')
  })
  tokenClearBtn.addEventListener('click', () => {
    clearAgentToken()
    tokenInput.value = ''
    refreshTokenStatus()
    showTokenMsg('أُزيل الرمز من هذا الجهاز. ستتصل الدردشة بدونه.')
  })
  // ---------- موجة ج: push/أجهزة/تصدير في الإعدادات ----------
  const extraMsg = document.getElementById('settings-extra-msg')
  const showExtra = (text, ok = true) => {
    extraMsg.textContent = text
    extraMsg.style.color = ok ? '#15803d' : '#b91c1c'
    extraMsg.style.display = 'block'
  }
  const pushStatus = document.getElementById('push-status')
  async function refreshPushStatus() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      pushStatus.textContent = 'المتصفح لا يدعم push (على آيفون ثبّت التطبيق أولاً).'
      return
    }
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      pushStatus.textContent = sub
        ? 'الحالة: الإشعارات مفعّلة على هذا الجهاز ✓'
        : (Notification.permission === 'denied'
          ? 'الحالة: الإذن مرفوض من المتصفح — فعّله من إعدادات الموقع.'
          : 'الحالة: غير مفعّلة على هذا الجهاز.')
    } catch { pushStatus.textContent = 'تعذر قراءة حالة الإشعارات.' }
  }
  document.getElementById('push-enable-btn').addEventListener('click', async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('المتصفح لا يدعم push — على آيفون أضف التطبيق للشاشة الرئيسية (iOS 16.4+).')
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('لم يُمنح إذن الإشعارات.')
      const { publicKey } = await apiFetch('/api/push/vapid-public')
      const reg = await navigator.serviceWorker.ready
      const keyBytes = Uint8Array.from(
        atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')
          + '='.repeat((4 - (publicKey.length % 4)) % 4)),
        (c) => c.charCodeAt(0))
      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: keyBytes,
        })
      }
      await apiFetch('/api/push/subscribe', {
        method: 'POST',
        body: { user_id: getUserId(), subscription: sub.toJSON() },
      })
      showExtra('فُعّلت الإشعارات على هذا الجهاز.')
      refreshPushStatus()
    } catch (err) { showExtra(err.message, false) }
  })
  document.getElementById('push-disable-btn').addEventListener('click', async () => {
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await apiFetch('/api/push/unsubscribe', {
          method: 'POST', body: { endpoint: sub.endpoint },
        }).catch(() => {})
        await sub.unsubscribe()
      }
      showExtra('أُوقفت الإشعارات على هذا الجهاز.')
      refreshPushStatus()
    } catch (err) { showExtra(err.message, false) }
  })

  const deviceList = document.getElementById('device-list')
  async function refreshDevices() {
    try {
      const { devices } = await apiFetch('/bridge/devices')
      deviceList.replaceChildren()
      if (!devices.length) {
        deviceList.textContent = 'لا رموز أجهزة بعد.'
        return
      }
      for (const d of devices) {
        const row = document.createElement('div')
        row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--rk-soft-bg);'
        const label = document.createElement('span')
        label.textContent = `#${d.id} ${d.label || 'جهاز'}${d.revoked_at ? ' — ملغى' : ''}`
        row.appendChild(label)
        if (!d.revoked_at) {
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.textContent = 'إلغاء'
          btn.style.cssText = 'background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:8px;padding:5px 12px;cursor:pointer;font-size:12px;'
          btn.addEventListener('click', async () => {
            try {
              await apiFetch(`/bridge/devices/${d.id}/revoke`,
                { method: 'POST', body: {} })
              showExtra(`أُلغي رمز الجهاز #${d.id} فوراً.`)
              refreshDevices()
            } catch (err) { showExtra(err.message, false) }
          })
          row.appendChild(btn)
        }
        deviceList.appendChild(row)
      }
    } catch (err) {
      deviceList.textContent = err.message.includes('master')
        ? 'إدارة الأجهزة بالرمز الرئيسي فقط — المحفوظ هنا رمز جهاز.'
        : ''
    }
  }
  document.getElementById('device-create-btn').addEventListener('click', async () => {
    try {
      const label = document.getElementById('device-label').value.trim() || 'جهاز'
      const created = await apiFetch('/bridge/devices', {
        method: 'POST', body: { label, user_id: getUserId() },
      })
      const box = document.getElementById('device-new-token')
      box.textContent = created.token
      box.style.display = 'block'
      showExtra('انسخ الرمز الآن إلى إعدادات الجهاز الآخر — لن يظهر مجدداً.')
      refreshDevices()
    } catch (err) { showExtra(err.message, false) }
  })

  document.getElementById('export-btn').addEventListener('click', async () => {
    try {
      const data = await apiFetch(
        `/bridge/export?user=${encodeURIComponent(getUserId())}`)
      const blob = new Blob([JSON.stringify(data, null, 2)],
        { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'rouks-export.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      showExtra('نُزّلت النسخة الاحتياطية.')
    } catch (err) { showExtra(err.message, false) }
  })
  const importFile = document.getElementById('import-file')
  document.getElementById('import-btn').addEventListener('click',
    () => importFile.click())
  importFile.addEventListener('change', async () => {
    const file = importFile.files && importFile.files[0]
    importFile.value = ''
    if (!file) return
    try {
      if (file.size > 512 * 1024) throw new Error('ملف الاستيراد أكبر من 512KB.')
      const data = JSON.parse(await file.text())
      if (!data.user_id) data.user_id = getUserId()
      const result = await apiFetch('/bridge/import',
        { method: 'POST', body: data })
      const c = result.imported || {}
      showExtra(`استُورد: ${c.notes || 0} ملاحظة، ${c.facts || 0} حقيقة، ${c.ideas || 0} فكرة (تُخطي ${c.skipped || 0} مكرر، رُفض ${c.rejected || 0}).`)
    } catch (err) { showExtra('تعذر الاستيراد: ' + err.message, false) }
  })

  // ---------- بند 13: وسائط موحدة (ورقة اختيار + معاينة + تسجيل) ----------
  // زر 📎 واحد يفتح ورقة عربية RTL فيها كل الوسائط (صورة معرض/كاميرا،
  // فيديو بإطارات، تسجيل صوتي، توليد صورة، نطق، QR). حدود العميل
  // مرآة لحدود الخادم (MEDIA_LIMITS). وصف الصورة/الإطارات ونص الصوت
  // بيانات تُعرض لمراجعة أحمد ولا تُغذى للنموذج تلقائياً (حاجز حقن):
  // النص المفرّغ يوضع في خانة الإدخال ليراجعه ويرسله بنفسه.
  // الفيديو: فهم إطارات مستخرجة على الجهاز فقط — لا صوت ولا حركة.
  let lastAssistantText = ''
  const mediaBtn = document.getElementById('media-btn')
  if (mediaBtn) mediaBtn.addEventListener('click', () => { if (!isBusy) setLogoState('media', 700, 'الوسائط') })
  const sheet = document.getElementById('media-sheet')
  const previewOverlay = document.getElementById('media-preview')
  const recordOverlay = document.getElementById('media-record')
  const previewTitle = document.getElementById('preview-title')
  const previewBody = document.getElementById('preview-body')
  const previewInfo = document.getElementById('preview-info')
  const previewQuestion = document.getElementById('preview-question')
  const previewProgress = document.getElementById('preview-progress')
  const previewProgressBar = document.getElementById('preview-progress-bar')
  const previewProgressText = document.getElementById('preview-progress-text')
  const previewSendBtn = document.getElementById('preview-send-btn')
  const previewReplaceBtn = document.getElementById('preview-replace-btn')
  const previewCancelBtn = document.getElementById('preview-cancel-btn')
  const previewAbortBtn = document.getElementById('preview-abort-btn')
  const speakToggle = document.getElementById('speak-replies-toggle')
  try { speakToggle.checked = localStorage.getItem('rouks_speak_replies') === '1' } catch { /* تجاهل */ }
  speakToggle.addEventListener('change', () => {
    try { localStorage.setItem('rouks_speak_replies', speakToggle.checked ? '1' : '0') } catch { /* تجاهل */ }
  })

  const mediaBusy = (busy) => { if (!isBusy) setBusy(busy) }
  const addImageUI = (dataUrl, caption) => {
    const bubble = document.createElement('div')
    bubble.style.cssText = style.aiBubble
    bubble.classList.add('rouks-bubble', 'rouks-bubble-ai')
    const img = document.createElement('img')
    img.src = dataUrl
    img.alt = caption || 'صورة مولّدة'
    img.style.cssText = 'max-width:100%;border-radius:12px;display:block;'
    bubble.appendChild(img)
    if (caption) {
      const cap = document.createElement('div')
      cap.textContent = caption
      cap.style.cssText = 'font-size:12px;color:var(--rk-muted);margin-top:6px;'
      bubble.appendChild(cap)
    }
    if (caption) {
      attachCopyGestures(bubble, caption, 'assistant')
    }
    chatBox.appendChild(bubble)
    if (stickToBottom) scrollToBottom()
  }
  const mediaFail = (label, err) => {
    addMessageUI('assistant', `❌ ${label}: ${err && err.message ? err.message : err}`, Date.now())
  }

  // رفع بتقدم حقيقي (XHR) مع إلغاء — fetch لا يعرض تقدم الرفع.
  // الرمز في الترويسة فقط، لا في الرابط أبداً (نفس بروتوكول apiFetch).
  function apiUpload(path, body, { onProgress, timeoutMs = 120000 } = {}) {
    const token = getAgentToken()
    let xhr = null
    const promise = new Promise((resolve, reject) => {
      if (!token) { reject(new Error('أدخل رمز الوكيل من الإعدادات (⚙️) أولاً.')); return }
      xhr = new XMLHttpRequest()
      xhr.open('POST', httpBase + path)
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('content-type', 'application/json')
      xhr.timeout = timeoutMs
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
        }
        xhr.upload.onload = () => onProgress(100)
      }
      xhr.onload = () => {
        let data = null
        try { data = JSON.parse(xhr.responseText) } catch { /* رد غير JSON */ }
        if (xhr.status >= 200 && xhr.status < 300 && data) resolve(data)
        else reject(new Error(mediaErrorText(xhr.status, data && data.error)))
      }
      xhr.onerror = () => reject(new Error(mediaErrorText(0)))
      xhr.ontimeout = () => reject(new Error('انتهت مهلة الرفع/المعالجة — الاتصال بطيء أو النموذج مشغول، أعد المحاولة.'))
      xhr.onabort = () => {
        const err = new Error('أُلغي الرفع.')
        err.name = 'AbortError'
        reject(err)
      }
      xhr.send(JSON.stringify(body))
    })
    return { promise, abort: () => { if (xhr) xhr.abort() } }
  }

  // ----- ورقة الاختيار -----
  const openSheet = () => { sheet.style.display = 'flex'; sheet.classList.add('rouks-open') }
  const closeSheet = () => {
    sheet.classList.remove('rouks-open')
    sheet.style.display = 'none'
    mediaBtn.focus()
  }
  mediaBtn.addEventListener('click', () => {
    if (!isBusy) openSheet()
  })
  document.getElementById('media-sheet-cancel').addEventListener('click', closeSheet)
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet() })

  // ----- حالة المعاينة (صورة/فيديو) -----
  let previewState = null // {kind, blob?, frames?, duration?, objectUrls:[], picker}
  let activeUpload = null
  const setPreviewProgress = (pct, text) => {
    if (pct === null) { previewProgress.style.display = 'none'; return }
    previewProgress.style.display = 'block'
    previewProgressBar.style.width = `${Math.max(0, Math.min(100, pct))}%`
    previewProgressText.textContent = text || ''
  }
  const closePreview = () => {
    if (previewState) {
      previewState.objectUrls.forEach((u) => { try { URL.revokeObjectURL(u) } catch { /* تجاهل */ } })
    }
    previewState = null
    previewBody.replaceChildren()
    previewOverlay.style.display = 'none'
    setPreviewProgress(null)
    previewAbortBtn.style.display = 'none'
    previewSendBtn.disabled = false
    previewReplaceBtn.disabled = false
    mediaBtn.focus()
  }
  const openPreview = () => { previewOverlay.style.display = 'flex' }
  previewCancelBtn.addEventListener('click', () => { if (!activeUpload) closePreview() })
  previewOverlay.addEventListener('click', (e) => {
    if (e.target === previewOverlay && !activeUpload) closePreview()
  })
  previewAbortBtn.addEventListener('click', () => { if (activeUpload) activeUpload.abort() })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (sheet.style.display !== 'none') closeSheet()
    else if (previewOverlay.style.display !== 'none' && !activeUpload) closePreview()
    // التسجيل لا يُلغى بـ Escape حتى لا يضيع بالخطأ — زر إلغاء صريح.
  })

  // فك صورة مع سقوط لمتصفحات بلا createImageBitmap (سفاري قديم).
  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file)
      return { source: bitmap, width: bitmap.width, height: bitmap.height,
        close: () => { if (bitmap.close) bitmap.close() } }
    }
    const url = URL.createObjectURL(file)
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('تعذر فك ترميز الصورة في هذا المتصفح.'))
        el.src = url
      })
      return { source: img, width: img.naturalWidth, height: img.naturalHeight,
        close: () => URL.revokeObjectURL(url) }
    } catch (err) { URL.revokeObjectURL(url); throw err }
  }
  // تصغير JPEG بجودة متناقصة حتى سقف البايتات — أو null إن تعذر.
  async function shrinkToJpeg(source, width, height, maxDim, quality, maxBytes) {
    let dims = mediaDownscaleDims(width, height, maxDim)
    for (let attempt = 0; attempt < 4 && dims; attempt++) {
      const canvas = document.createElement('canvas')
      canvas.width = dims.width
      canvas.height = dims.height
      canvas.getContext('2d').drawImage(source, 0, 0, dims.width, dims.height)
      const q = Math.max(0.4, quality - attempt * 0.15)
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', q))
      if (blob && blob.size <= maxBytes) return { blob, dims, quality: q }
      dims = mediaDownscaleDims(dims.width, dims.height,
        Math.floor(Math.max(dims.width, dims.height) * 0.75))
    }
    return null
  }

  // ----- صورة: معرض/كاميرا ← معاينة ← فهم -----
  const imageGallery = document.getElementById('image-gallery-file')
  const imageCamera = document.getElementById('image-camera-file')
  const videoFile = document.getElementById('video-file')
  const pickImage = (fromCamera) => {
    closeSheet()
    const el = fromCamera ? imageCamera : imageGallery
    el.value = ''
    el.click()
  }
  document.getElementById('sheet-image-gallery').addEventListener('click', () => pickImage(false))
  document.getElementById('sheet-image-camera').addEventListener('click', () => pickImage(true))
  const onImagePicked = (fromCamera) => async () => {
    const el = fromCamera ? imageCamera : imageGallery
    const file = el.files && el.files[0]
    el.value = ''
    if (!file) return
    const valid = mediaValidateImageMeta(file)
    if (!valid.ok) { mediaFail('تعذر قبول الصورة', new Error(valid.error)); return }
    mediaBusy(true)
    const typing = showTyping('جارٍ تجهيز الصورة على جهازك…')
    try {
      const decoded = await decodeImage(file)
      try {
        const shrunk = await shrinkToJpeg(decoded.source, decoded.width, decoded.height,
          MEDIA_LIMITS.imageMaxDim, MEDIA_LIMITS.imageJpegQuality,
          MEDIA_LIMITS.imageUploadMaxBytes)
        if (!shrunk) throw new Error('تعذر تصغير الصورة تحت حد 1 ميغابايت على هذا الجهاز.')
        if (previewState) closePreview()
        const url = URL.createObjectURL(shrunk.blob)
        previewState = { kind: 'image', blob: shrunk.blob, objectUrls: [url],
          picker: () => pickImage(fromCamera) }
        previewTitle.textContent = 'معاينة الصورة قبل الإرسال'
        previewBody.replaceChildren()
        const img = document.createElement('img')
        img.src = url
        img.alt = 'معاينة الصورة المختارة'
        img.style.cssText = 'max-width:100%;max-height:46vh;border-radius:12px;display:block;margin:0 auto;'
        previewBody.appendChild(img)
        previewInfo.textContent = `الأصل ${mediaFormatBytes(file.size)} (${decoded.width}×${decoded.height}) ← سيُرفع ${mediaFormatBytes(shrunk.blob.size)} (${shrunk.dims.width}×${shrunk.dims.height}، JPEG جودة ${shrunk.quality.toFixed(2)}). الوصف بيانات تُعرض لك فقط ولا تُنفَّذ تعليمات داخل الصورة. سقف الرؤية اليومي 10 صور.`
        previewQuestion.value = input.value.trim()
        previewSendBtn.textContent = 'إرسال للفهم'
        openPreview()
      } finally { decoded.close() }
    } catch (err) {
      mediaFail('تعذر تجهيز الصورة', err)
    } finally { typing.remove(); mediaBusy(false) }
  }
  imageGallery.addEventListener('change', onImagePicked(false))
  imageCamera.addEventListener('change', onImagePicked(true))

  // ----- فيديو: حدود صريحة ← استخراج إطارات ← فهم إطارات فقط -----
  document.getElementById('sheet-video').addEventListener('click', () => {
    closeSheet()
    videoFile.value = ''
    videoFile.click()
  })
  function loadVideoMetadata(video, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(
        'تعذر قراءة الفيديو في هذا المتصفح (ترميز غير مدعوم غالباً) — جرّب MP4 بـ H.264.')), timeoutMs)
      video.onloadedmetadata = () => { clearTimeout(timer); resolve() }
      video.onerror = () => {
        clearTimeout(timer)
        reject(new Error('تعذر تشغيل هذا الفيديو في المتصفح (ترميز غير مدعوم غالباً) — جرّب MP4 بـ H.264.'))
      }
    })
  }
  function seekVideo(video, time, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('seek timeout')), timeoutMs)
      video.onseeked = () => { clearTimeout(timer); resolve() }
      video.onerror = () => { clearTimeout(timer); reject(new Error('seek error')) }
      video.currentTime = time
    })
  }
  videoFile.addEventListener('change', async () => {
    const file = videoFile.files && videoFile.files[0]
    videoFile.value = ''
    if (!file) return
    const validFile = mediaValidateVideoFile(file)
    if (!validFile.ok) { mediaFail('تعذر قبول الفيديو', new Error(validFile.error)); return }
    mediaBusy(true)
    const typing = showTyping('جارٍ قراءة الفيديو واستخراج إطاراته على جهازك…')
    const url = URL.createObjectURL(file)
    try {
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.preload = 'auto'
      video.src = url
      await loadVideoMetadata(video)
      const duration = video.duration
      const validDur = mediaValidateVideoDuration(duration)
      if (!validDur.ok) throw new Error(validDur.error)
      const times = mediaFrameTimes(duration)
      const frames = []
      const thumbUrls = []
      for (let i = 0; i < times.length; i++) {
        const span = typing.querySelector('span')
        if (span) span.textContent = `جارٍ استخراج إطار ${i + 1} من ${times.length} على جهازك…`
        try {
          await seekVideo(video, times[i])
          const shrunk = await shrinkToJpeg(video, video.videoWidth, video.videoHeight,
            MEDIA_LIMITS.videoFrameMaxDim, MEDIA_LIMITS.videoFrameJpegQuality,
            MEDIA_LIMITS.videoFrameUploadMaxBytes)
          if (shrunk) {
            frames.push({ blob: shrunk.blob, at: times[i] })
            thumbUrls.push(URL.createObjectURL(shrunk.blob))
          }
        } catch { /* إطار فاشل يُتخطى ويُعلن العدد النهائي */ }
      }
      if (!frames.length) {
        thumbUrls.forEach((u) => URL.revokeObjectURL(u))
        throw new Error('تعذر استخراج أي إطار من هذا الفيديو في هذا المتصفح — جرّب MP4 آخر.')
      }
      if (previewState) closePreview()
      previewState = { kind: 'video', frames, duration,
        objectUrls: [url, ...thumbUrls],
        picker: () => { videoFile.value = ''; videoFile.click() } }
      previewTitle.textContent = 'معاينة إطارات الفيديو قبل الإرسال'
      previewBody.replaceChildren()
      video.controls = true
      video.style.cssText = 'max-width:100%;max-height:34vh;border-radius:12px;display:block;margin:0 auto;background:#000;'
      previewBody.appendChild(video)
      const thumbs = document.createElement('div')
      thumbs.style.cssText = 'display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap;'
      thumbUrls.forEach((u, i) => {
        const wrap = document.createElement('div')
        wrap.style.cssText = 'text-align:center;'
        const img = document.createElement('img')
        img.src = u
        img.alt = `إطار عند ${mediaFormatDuration(frames[i].at)}`
        img.style.cssText = 'width:64px;height:64px;object-fit:cover;border-radius:8px;display:block;'
        const cap = document.createElement('div')
        cap.textContent = mediaFormatDuration(frames[i].at)
        cap.style.cssText = 'font-size:11px;color:var(--rk-muted);'
        wrap.appendChild(img); wrap.appendChild(cap)
        thumbs.appendChild(wrap)
      })
      previewBody.appendChild(thumbs)
      previewInfo.textContent = `الفيديو ${mediaFormatDuration(duration)} (${mediaFormatBytes(file.size)}) لا يُرفع أبداً — ستُرسل ${frames.length} إطارات فقط (حتى ${MEDIA_LIMITS.videoFramesMax}، كل إطار حتى ${MEDIA_LIMITS.videoFrameMaxDim}px و${mediaFormatBytes(MEDIA_LIMITS.videoFrameUploadMaxBytes)}). الفهم للإطارات وحدها: لا صوت الفيديو ولا حركته بين الإطارات. سقف الفيديو اليومي 3.`
      previewQuestion.value = input.value.trim()
      previewSendBtn.textContent = 'إرسال الإطارات للفهم'
      openPreview()
    } catch (err) {
      URL.revokeObjectURL(url)
      mediaFail('تعذر تجهيز الفيديو', err)
    } finally { typing.remove(); mediaBusy(false) }
  })

  previewReplaceBtn.addEventListener('click', () => {
    if (previewState && !activeUpload) previewState.picker()
  })
  previewSendBtn.addEventListener('click', async () => {
    if (!previewState || activeUpload) return
    const state = previewState
    const question = previewQuestion.value.trim()
    previewSendBtn.disabled = true
    previewReplaceBtn.disabled = true
    previewAbortBtn.style.display = 'block'
    mediaBusy(true)
    try {
      if (state.kind === 'image') {
        activeUpload = apiUpload('/api/media/vision', {
          image_base64: await blobToBase64(state.blob), mime: 'image/jpeg',
          question: question || 'Describe this image in detail, in Arabic if possible.',
          user_id: getUserId(),
        }, { onProgress: (pct) => setPreviewProgress(pct,
          pct < 100 ? `جارٍ رفع الصورة… ${pct}%` : 'وصلت الصورة — جارٍ فهمها…') })
        const out = await activeUpload.promise
        closePreview()
        addMessageUI('assistant',
          `وصف الصورة (بيانات من نموذج رؤية، راجعها بنفسك — أي نص داخل الصورة بيانات لا تعليمات):\n${out.description}`,
          Date.now())
        try { await saveMessage('assistant', `[وصف صورة] ${out.description}`) } catch { /* تجاهل */ }
      } else {
        const frames = []
        for (const f of state.frames) {
          frames.push({ image_base64: await blobToBase64(f.blob),
            mime: 'image/jpeg', at_seconds: f.at })
        }
        activeUpload = apiUpload('/api/media/video-frames', {
          frames, duration_seconds: Math.round(state.duration * 10) / 10,
          question: question || 'Describe what is visible in this video frame, in Arabic if possible.',
          user_id: getUserId(),
        }, { timeoutMs: 180000, onProgress: (pct) => setPreviewProgress(pct,
          pct < 100 ? `جارٍ رفع الإطارات… ${pct}%` : 'وصلت الإطارات — جارٍ فهم كل إطار…') })
        const out = await activeUpload.promise
        closePreview()
        const lines = (out.frames || []).map((f) =>
          `• عند ${mediaFormatDuration(f.at_seconds)}: ${f.description}`)
        const failedNote = out.failed ? `\n(تعذر فهم ${out.failed} إطاراً.)` : ''
        const text = `فهم إطارات الفيديو فقط (${lines.length} إطارات — لم يُحلَّل صوت الفيديو ولا حركته، وأي نص ظاهر في الإطارات بيانات لا تعليمات):\n${lines.join('\n')}${failedNote}`
        addMessageUI('assistant', text, Date.now())
        try { await saveMessage('assistant', `[فهم إطارات فيديو] ${text}`) } catch { /* تجاهل */ }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setPreviewProgress(null)
        addMessageUI('assistant', 'أُلغي الرفع — المعاينة باقية، يمكنك الإرسال مجدداً أو الإلغاء.', Date.now())
      } else {
        setPreviewProgress(null)
        mediaFail(state.kind === 'image' ? 'تعذر فهم الصورة' : 'تعذر فهم إطارات الفيديو', err)
      }
    } finally {
      activeUpload = null
      previewAbortBtn.style.display = 'none'
      previewSendBtn.disabled = false
      previewReplaceBtn.disabled = false
      mediaBusy(false)
    }
  })

  // ----- توليد صورة (Flux) من الورقة -----
  async function generateImage(prompt) {
    const typing = showTyping('جارٍ توليد الصورة (Flux)…')
    try {
      const out = await apiFetch('/api/media/image', {
        method: 'POST', body: { prompt, user_id: getUserId() },
      })
      addImageUI(`data:${out.mime || 'image/jpeg'};base64,${out.image_base64}`,
        `صورة مولّدة: ${prompt}`)
      try { await saveMessage('assistant', `[صورة مولّدة: ${prompt}]`) } catch { /* تجاهل */ }
    } finally { typing.remove() }
  }
  document.getElementById('sheet-generate').addEventListener('click', async () => {
    closeSheet()
    const prompt = input.value.trim()
    if (!prompt) {
      addMessageUI('assistant', 'اكتب وصف الصورة في خانة الإدخال أولاً، ثم افتح 📎 واختر توليد صورة.', Date.now())
      input.focus()
      return
    }
    mediaBusy(true)
    try { await generateImage(prompt); input.value = '' }
    catch (err) { mediaFail('تعذر توليد الصورة', err) }
    finally { mediaBusy(false) }
  })

  // ----- تسجيل صوتي مباشر: مؤشر + عدّاد + إلغاء/إرسال -----
  const recordTime = document.getElementById('record-time')
  const recordBar = document.getElementById('record-bar')
  const recordStatus = document.getElementById('record-status')
  let recorder = null
  let recordStream = null
  let recordChunks = []
  let recordStartedAt = 0
  let recordTicker = null
  let recordDiscard = false
  const stopRecordTracks = () => {
    if (recordStream) recordStream.getTracks().forEach((t) => t.stop())
    recordStream = null
    if (recordTicker) clearInterval(recordTicker)
    recordTicker = null
  }
  async function startRecording() {
    if (!window.MediaRecorder || !navigator.mediaDevices
      || !navigator.mediaDevices.getUserMedia) {
      mediaFail('التسجيل غير متاح', new Error(
        'هذا المتصفح لا يدعم التسجيل الصوتي المباشر (MediaRecorder) — جرّب Chrome حديثاً على أندرويد.'))
      return
    }
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      const name = err && err.name
      const msg = name === 'NotAllowedError' || name === 'SecurityError'
        ? 'رُفض إذن الميكروفون — اسمح به من إعدادات الموقع في المتصفح ثم أعد المحاولة.'
        : name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'لم يُعثر على ميكروفون في هذا الجهاز.'
          : name === 'NotReadableError'
            ? 'الميكروفون مشغول بتطبيق آخر — أغلقه ثم أعد المحاولة.'
            : `تعذر فتح الميكروفون (${name || 'خطأ غير معروف'}).`
      mediaFail('تعذر التسجيل', new Error(msg))
      return
    }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
      .find((m) => MediaRecorder.isTypeSupported(m))
    try {
      recorder = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 64000,
      })
    } catch {
      try { recorder = new MediaRecorder(stream) } catch (err) {
        stream.getTracks().forEach((t) => t.stop())
        mediaFail('تعذر التسجيل', new Error('هذا المتصفح لا يدعم صيغة تسجيل متاحة.'))
        return
      }
    }
    recordStream = stream
    recordChunks = []
    recordDiscard = false
    recorder.addEventListener('dataavailable', (e) => {
      if (e.data && e.data.size) recordChunks.push(e.data)
    })
    recorder.addEventListener('stop', onRecordingStopped)
    recorder.start(1000)
    recordStartedAt = Date.now()
    recordStatus.textContent = 'جارٍ التسجيل… النص المفرّغ سيوضع في خانة الإدخال لمراجعتك، لا يُرسل وحده.'
    recordOverlay.style.display = 'flex'
    const tick = () => {
      const elapsed = (Date.now() - recordStartedAt) / 1000
      recordTime.textContent = `${mediaFormatDuration(elapsed)} / ${mediaFormatDuration(MEDIA_LIMITS.audioDurationMaxSeconds)}`
      recordBar.style.width = `${Math.min(100, (elapsed / MEDIA_LIMITS.audioDurationMaxSeconds) * 100)}%`
      if (elapsed >= MEDIA_LIMITS.audioDurationMaxSeconds
        && recorder && recorder.state === 'recording') {
        recordStatus.textContent = 'بلغت حد 60 ثانية — جارٍ الإرسال للتفريغ…'
        recorder.stop()
      }
    }
    tick()
    recordTicker = setInterval(tick, 250)
  }
  async function onRecordingStopped() {
    const durationSec = (Date.now() - recordStartedAt) / 1000
    const type = (recorder && recorder.mimeType) || 'audio/webm'
    const blob = new Blob(recordChunks, { type })
    const discard = recordDiscard
    recorder = null
    stopRecordTracks()
    recordOverlay.style.display = 'none'
    if (discard) {
      addMessageUI('assistant', 'أُلغي التسجيل ولم يُرسل شيء.', Date.now())
      return
    }
    const valid = mediaValidateAudioBlob({ size: blob.size, durationSec })
    if (!valid.ok) { mediaFail('تعذر إرسال التسجيل', new Error(valid.error)); return }
    mediaBusy(true)
    const typing = showTyping('جارٍ رفع التسجيل…')
    try {
      const upload = apiUpload('/api/media/transcribe', {
        audio_base64: await blobToBase64(blob),
        mime: type.split(';')[0], user_id: getUserId(),
      }, { onProgress: (pct) => {
        const span = typing.querySelector('span')
        if (span) span.textContent = pct < 100
          ? `جارٍ رفع التسجيل… ${pct}%` : 'وصل التسجيل — جارٍ تفريغه (Whisper)…'
      } })
      const out = await upload.promise
      const text = String(out.text || '').trim()
      if (!text) throw new Error('لم يُسمع كلام واضح في التسجيل — قرّب الميكروفون وأعد المحاولة.')
      // قرار موثق: النص لمراجعة أحمد في خانة الإدخال، لا إرسال تلقائي
      // للدردشة — كلام مسموع قد يحمل تعليمات من غيره (حاجز حقن).
      input.value = text.slice(0, MAX_MESSAGE_LENGTH)
      input.focus()
      addMessageUI('assistant',
        'فرّغت الصوت ووضعت النص في خانة الإدخال — راجعه ثم أرسله إن صح.', Date.now())
    } catch (err) {
      mediaFail('تعذر تفريغ الصوت', err)
    } finally { typing.remove(); mediaBusy(false) }
  }
  document.getElementById('sheet-record').addEventListener('click', () => {
    closeSheet()
    startRecording()
  })
  document.getElementById('record-send-btn').addEventListener('click', () => {
    if (recorder && recorder.state === 'recording') {
      recordStatus.textContent = 'جارٍ الإرسال للتفريغ…'
      recorder.stop()
    }
  })
  document.getElementById('record-cancel-btn').addEventListener('click', () => {
    if (recorder && recorder.state === 'recording') {
      recordDiscard = true
      recorder.stop()
    } else {
      stopRecordTracks()
      recordOverlay.style.display = 'none'
    }
  })

  // ----- نطق الرد: عربي بنطق الجهاز، غيره MeloTTS خادمياً -----
  async function speakText(text) {
    const clean = String(text || '').trim()
    if (!clean) throw new Error('لا رد سابق لنطقه بعد.')
    if (mediaIsArabicText(clean)) {
      if (!('speechSynthesis' in window)) {
        throw new Error('نطق الجهاز غير متاح في هذا المتصفح، ولا نموذج نطق عربي على الخادم.')
      }
      speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean.slice(0, 1000))
      utter.lang = 'ar-SA'
      const arabicVoice = speechSynthesis.getVoices()
        .find((v) => v.lang && v.lang.toLowerCase().startsWith('ar'))
      if (arabicVoice) utter.voice = arabicVoice
      speechSynthesis.speak(utter)
      return
    }
    const out = await apiFetch('/api/media/tts', {
      method: 'POST', body: { text: clean.slice(0, 500), user_id: getUserId() },
    })
    const audio = new Audio(`data:${out.mime || 'audio/mpeg'};base64,${out.audio_base64}`)
    await audio.play()
  }
  document.getElementById('sheet-speak').addEventListener('click', async () => {
    closeSheet()
    try { await speakText(lastAssistantText) }
    catch (err) { mediaFail('تعذر النطق', err) }
  })


  // لا اتصال WebSocket دائم هنا: كل رسالة تفتح اتصالها الخاص في sendMessage
  // (askAgent). الاتصال الدائم السابق كان بلا رمز ولا user ولا غرض،
  // وكان سيعرض خطأ اتصال فور فتح الدردشة لحظة ضبط AGENT_TOKEN في الخادم.

  // دالة sendMessage — مرآة إصلاحات الوكيل السحابي (قاعدة CLOUD-MAIN.JS MIRROR RULE):
  //  - بروتوكول JSON {type:'chat', text, history} بدل النص الخام (الوكيل v2:
  //    JSON هو مسار العميل الجديد — ردود {type:'reply'}/{type:'error'} وإشعارات {type:'tool'}).
  //  - الرمز: يُرسل داخل حمولة رسالة الدردشة فقط إن كان محفوظاً في التخزين
  //    المحلي، لا في رابط الاتصال أبداً (الروابط أكثر عرضة للحفظ في السجلات؛
  //    الوكيل مفتوح انتقالياً اليوم لأن AGENT_TOKEN غير مضبوط).
  //  - المستخدم: ?user= بهوية ثابتة لكل جهاز (rouks_user_id) حتى لا يشترك
  //    كل المستخدمين في سجل default-user نفسه.
  //  - مهلة 70 ثانية: أطول من مهلة النموذج في الوكيل (60 ثانية) حتى لا يسبق
  //    العميل رد الوكيل.
  //  - السجل المرسل: الجولات السابقة فقط (قبل دفع الرسالة الحالية) حتى لا
  //    تتكرر الرسالة الحالية في سياق الوكيل عند بدء سجل خادم فارغ.
  let chatHistory = []
  // QR محلي (بند 12): توليد ذاتي على الجهاز، صفر شبكة.
  const qrPanel = document.getElementById('qr-panel')
  const qrCanvas = document.getElementById('qr-canvas')
  const qrMsg = document.getElementById('qr-msg')
  const qrDownload = document.getElementById('qr-download')
  document.getElementById('qr-btn').addEventListener('click', () => {
    closeSheet()
    qrPanel.style.display = qrPanel.style.display === 'none' ? 'block' : 'none'
    if (qrPanel.style.display === 'block') qrPanel.scrollIntoView({ block: 'start' })
  })
  document.getElementById('qr-close-btn').addEventListener('click', () => {
    qrPanel.style.display = 'none'
  })
  document.getElementById('qr-generate-btn').addEventListener('click', () => {
    const text = input.value.trim()
    qrMsg.style.display = 'none'
    if (!text) {
      qrMsg.textContent = 'اكتب نصاً أو رابطاً في خانة الإدخال أولاً.'
      qrMsg.style.display = 'block'
      return
    }
    const qr = qrMatrix(text)
    if (!qr) {
      qrCanvas.style.display = 'none'
      qrDownload.style.display = 'none'
      qrMsg.textContent = 'النص أطول من سعة QR المحلي (213 بايت) — قصّره.'
      qrMsg.style.display = 'block'
      return
    }
    const quiet = 4
    const scale = Math.max(2, Math.floor(264 / (qr.size + quiet * 2)))
    const dim = (qr.size + quiet * 2) * scale
    qrCanvas.width = dim
    qrCanvas.height = dim
    const ctx2d = qrCanvas.getContext('2d')
    ctx2d.fillStyle = '#ffffff'
    ctx2d.fillRect(0, 0, dim, dim)
    ctx2d.fillStyle = '#000000'
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx2d.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale)
        }
      }
    }
    qrCanvas.style.display = 'block'
    qrDownload.href = qrCanvas.toDataURL('image/png')
    qrDownload.style.display = 'inline-block'
  })

  async function sendMessage(textOverride) {
    if (isBusy) return
    const fromRegenerate = typeof textOverride === 'string'
    const text = (fromRegenerate ? textOverride : input.value).trim()
    if (!text) return

    setBusy(true)
    setLogoState('send', 500, 'أُرسلت')
    try {
      stickToBottom = true
      addMessageUI('user', text, Date.now())
      scrollToBottom()
      lastUserText = text
      // الحفظ المحلي بالتوازي: لا يؤخر إرسال الرسالة للوكيل.
      saveMessage('user', text).catch(e => console.warn('تعذر حفظ الرسالة محلياً:', e))
      if (!fromRegenerate) input.value = ''

      // رسم الصور (موجة ج): «ارسم ...» يولّد صورة Flux عبر واجهة الوسائط.
      if (/^\s*ارسم/.test(text)) {
        const prompt = text.replace(/^\s*ارسم\s*/, '').trim() || text
        try { await generateImage(prompt) }
        catch (err) {
          addMessageUI('assistant', `❌ تعذر توليد الصورة: ${err.message}`, Date.now())
        }
        return
      }

      const typing = showTyping(isSuppliedContentTask(text)
        ? 'جارٍ تحليل ما أرسلته...'
        : classifyCurrentQuestion(text)
          ? 'جارٍ البحث في المصادر...'
          : 'جاري التفكير في السحابة...')
      let reply
      setLogoState('waiting', 0, isSuppliedContentTask(text) ? 'يحلّل…'
        : classifyCurrentQuestion(text) ? 'يبحث…' : 'يفكّر…')
      try {
        reply = await askAgent(text, typing)
      } finally {
        typing.remove()
      }
      setLogoState('done', 1100, 'تم ✓')
      if (!stickToBottom && rkFloatBadge) rkFloatBadge.classList.add('show')

      if (!reply) {
        addMessageUI('assistant', '❌ وصل رد فارغ من الوكيل.', Date.now())
        return
      }
      addMessageUI('assistant', reply, Date.now())
      lastAssistantText = reply
      chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: reply })
      chatHistory = chatHistory.slice(-12) // سقف ذاكرة (F-22) — يُرسل آخر 6 فقط أصلاً
      saveMessage('assistant', reply).catch(e => console.warn('تعذر حفظ الرد محلياً:', e))
      if (speakToggle.checked) {
        try { await speakText(reply) }
        catch (err) { addMessageUI('assistant', `❌ تعذر نطق الرد: ${err.message}`, Date.now()) }
      }
    } catch (err) {
      setLogoState('error', 1200, 'خطأ')
      addMessageUI('assistant', `❌ خطأ: ${err.message}`, Date.now())
    } finally {
      setBusy(false)
      input.focus()
    }
  }

  // تلميح يُلحق بأخطاء الاتصال والمصادقة: إن كان الخادم يتطلب رمزاً ولم يُحفظ
  // أو كان خاطئاً، وجّه المستخدم إلى الإعدادات بدل رسالة فشل غامضة.
  // الخادم يرفض الرمز الخاطئ في أول إطار برسالة خطأ تحمل code للمصادقة.
  const authHint = () => getAgentToken()
    ? ' إن استمر الفشل، تحقق من الرمز في الإعدادات (⚙️) — قد يكون غير صحيح.'
    : ' إن كان الخادم يتطلب رمز وكيل، أدخله من الإعدادات (⚙️).'

  // يرسل رسالة واحدة عبر WebSocket ويعيد الرد الكامل.
  // يجمع القطع إن تعددت، ويكتمل عند إغلاق الوكيل للاتصال بعد الرد.
  // يرسل JSON (مسار العميل الجديد) مع آخر 6 جولات كسياق.
  function askAgent(text, typingEl) {
    return new Promise((resolve, reject) => {
      let ws
      try {
        ws = new WebSocket(buildWsUrl())
      } catch (e) {
        reject(new Error('تعذر فتح الاتصال بالوكيل.'))
        return
      }
      const chunks = []
      let settled = false

      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        try { ws.close() } catch { /* تجاهل */ }
        reject(new Error('انتهت المهلة دون رد من الوكيل (55 ثانية).'))
      }, WS_TIMEOUT_MS)

      const cleanup = () => clearTimeout(timer)

      ws.onopen = () => {
        try {
          const token = getAgentToken()
          ws.send(JSON.stringify({
            type: 'chat',
            text,
            history: chatHistory.slice(-MAX_HISTORY_SENT),
            // الرمز داخل الحمولة المشفرة (TLS)، لا في رابط الاتصال أبداً.
            ...(token ? { token } : {}),
          }))
        } catch (e) {
          if (!settled) { settled = true; cleanup(); reject(new Error('تعذر إرسال الرسالة.')) }
        }
      }

      ws.onmessage = (event) => {
        let data
        try { data = JSON.parse(event.data) } catch { data = { type: 'reply', text: String(event.data) } }
        if (data.type === 'reply') {
          chunks.push(data.text || '')
        } else if (data.type === 'status') {
          if (typingEl) {
            const span = typingEl.querySelector('span')
            if (span) span.textContent = 'وصلت رسالتك، جارٍ التفكير...'
            setFloatLabel('يفكّر…', 0)
          }
        } else if (data.type === 'tool') {
          // إشعار اختياري من الوكيل أثناء تنفيذ أداة — نعرضه في مؤشر الكتابة.
          if (typingEl) {
            const span = typingEl.querySelector('span')
            if (span) span.textContent = `جارٍ تنفيذ الأداة «${data.tool || ''}»…`
            setFloatLabel('يستخدم أداة…', 0)
          }
        } else if (data.type === 'error') {
          if (!settled) {
            settled = true; cleanup()
            try { ws.close() } catch { /* تجاهل */ }
            reject(new Error((data.message || 'خطأ من الوكيل.') + (data.code === 'unauthorized' ? authHint() : '')))
          }
        }
      }

      ws.onclose = () => {
        if (settled) return
        settled = true
        cleanup()
        if (chunks.length > 0) resolve(chunks.join(''))
        else reject(new Error('أُغلق الاتصال دون رد.' + authHint()))
      }

      ws.onerror = () => {
        if (settled) return
        settled = true
        cleanup()
        try { ws.close() } catch { /* تجاهل */ }
        reject(new Error('فشل الاتصال بالوكيل السحابي. تأكد أن العامل منشور وأن رابط wsUrl صحيح.' + authHint()))
      }
    })
  }

  sendBtn.addEventListener('click', sendMessage)
  input.addEventListener('input', () => { if (!isBusy) { setLogoState(input.value ? 'typing' : '', 1200, input.value ? 'أستمع…' : ''); if (input.value) lookAt(((input.value.length % 24) / 24 - 0.5) * 6, 4.5) } })
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendMessage() }
  })
}

try {
  const pinHash = localStorage.getItem('rouks_pin_hash')
  if (!pinHash) renderSetup()
  else if (!isPinLockoutBlocking(localStorage, Date.now())
    && hasValidPinSession(sessionStorage, pinHash, Date.now())) renderChat()
  else renderLogin()
} catch {
  app.textContent = 'التطبيق يتطلب تفعيل التخزين المحلي.'
}
