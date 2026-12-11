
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
  const res = await fetch(httpBase + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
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
const WS_TIMEOUT_MS = 70000 // أطول من ميزانية نموذج الوكيل الكلية (60 ثانية)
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

const mdStyles = document.createElement('style')
mdStyles.textContent = `
  .markdown-content { line-height: 1.8; font-size: 15px; word-break: break-word; }
  .markdown-content pre { background: #0f172a; color: #f8fafc; padding: 12px; border-radius: 12px; overflow-x: auto; direction: ltr; text-align: left; margin: 12px 0; font-size: 14px; }
  .markdown-content code { font-family: monospace; background: #e0e7ff; color: #3730a3; padding: 2px 6px; border-radius: 4px; direction: ltr; display: inline-block; }
  .markdown-content pre code { background: transparent; color: inherit; padding: 0; display: block; }
  .markdown-content p { margin: 0 0 12px 0; }
  .markdown-content p:last-child { margin-bottom: 0; }
  .msg-time { display: block; font-size: 11px; opacity: 0.6; margin-top: 6px; }
`
document.head.appendChild(mdStyles)

const style = {
  container: 'min-height:100vh;display:flex;flex-direction:column;background:#f1f5f9;font-family:system-ui,sans-serif;direction:rtl;margin:0;',
  header: 'background:linear-gradient(135deg,#2563eb,#1d4ed8 55%,#7c3aed);color:white;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;box-shadow:0 4px 16px rgba(37,99,235,.35);position:fixed;top:0;left:0;right:0;z-index:10;',
  chatBox: 'flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:14px;padding-top:84px;padding-bottom:96px;background:linear-gradient(180deg,#eef2ff 0%,#f8fafc 100%);',
  userBubble: 'background:linear-gradient(135deg,#2563eb,#1d4ed8);color:white;padding:13px 16px;border-radius:20px 20px 4px 20px;max-width:85%;align-self:flex-end;box-shadow:0 4px 12px rgba(37,99,235,.25);white-space:pre-wrap;overflow-wrap:anywhere;',
  aiBubble: 'background:white;color:#1f2937;padding:16px 18px;border-radius:20px 20px 20px 4px;max-width:92%;align-self:flex-start;box-shadow:0 4px 14px rgba(15,23,42,.08);border:1px solid #e2e8f0;overflow-wrap:anywhere;width:100%;',
  inputArea: 'position:fixed;bottom:0;left:0;right:0;background:rgba(255,255,255,.95);backdrop-filter:blur(8px);padding:12px;display:flex;gap:8px;border-top:1px solid #e2e8f0;align-items:center;',
  inputWrapper: 'flex:1;display:flex;align-items:center;background:#f1f5f9;border-radius:28px;border:1px solid #cbd5e1;padding:0 16px;min-width:0;',
  input: 'flex:1;padding:14px 0;border:none;outline:none;font-size:16px;background:transparent;min-width:0;',
  sendBtn: 'background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;border-radius:50%;width:48px;height:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:19px;flex-shrink:0;box-shadow:0 4px 12px rgba(37,99,235,.35);',
  logoutBtn: 'background:rgba(255,255,255,.2);color:white;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:7px 12px;cursor:pointer;font-size:12px;',
  settingsBtn: 'background:rgba(255,255,255,.2);color:white;border:1px solid rgba(255,255,255,.4);border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;'
}

function isValidPin(pin) { return /^[0-9]{4}$/.test(pin) }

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

function renderLogin() {
  isAppUnlocked = false
  app.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(135deg,#2563eb,#7c3aed);font-family:system-ui;direction:rtl;">
      <div style="background:white;border-radius:20px;padding:32px;box-shadow:0 12px 32px rgba(0,0,0,.25);max-width:400px;width:100%;text-align:center;">
        <div style="width:64px;height:64px;margin:0 auto 12px;background:linear-gradient(135deg,#2563eb,#7c3aed);border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:30px;font-weight:bold;">R</div>
        <h1 style="color:#1e293b;font-size:28px;margin:0 0 8px;">Rouks</h1>
        <p style="color:#64748b;margin:0 0 24px;">أدخل رمز الدخول</p>
        <input id="pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="••••" style="width:100%;box-sizing:border-box;text-align:center;font-size:24px;letter-spacing:8px;padding:12px;border:2px solid #e2e8f0;border-radius:12px;margin-bottom:16px;outline:none;">
        <button id="login-btn" type="button" style="width:100%;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:14px;border-radius:12px;font-size:16px;cursor:pointer;font-weight:bold;">دخول</button>
        <p id="error-msg" role="alert" style="color:#b91c1c;font-size:14px;margin-top:12px;display:none;"></p>
        <p style="color:#94a3b8;font-size:11px;margin-top:16px;line-height:1.7;">رمز الدخول قفل واجهة ضد العبث العابر بالشاشة فقط — لا يشفر البيانات ولا يحمي رمز الوكيل إن وصل أحد إلى الجهاز أو المتصفح. حماية الخادم الحقيقية هي رمز الوكيل نفسه.</p>
      </div>
    </div>
  `
  document.getElementById('login-btn').addEventListener('click', handleLogin)
  document.getElementById('pin-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); handleLogin() } })
}

function renderSetup() {
  isAppUnlocked = false
  app.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(135deg,#2563eb,#7c3aed);font-family:system-ui;direction:rtl;">
      <div style="background:white;border-radius:20px;padding:32px;box-shadow:0 12px 32px rgba(0,0,0,.25);max-width:400px;width:100%;text-align:center;">
        <h1 style="color:#1e293b;font-size:28px;margin:0 0 8px;">أهلاً بك</h1>
        <p style="color:#64748b;margin:0 0 24px;">أنشئ رمز دخول من 4 أرقام</p>
        <input id="pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="••••" style="width:100%;box-sizing:border-box;text-align:center;font-size:24px;letter-spacing:8px;padding:12px;border:2px solid #e2e8f0;border-radius:12px;margin-bottom:16px;outline:none;">
        <button id="setup-btn" type="button" style="width:100%;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:14px;border-radius:12px;font-size:16px;cursor:pointer;font-weight:bold;">إنشاء وحفظ</button>
        <p id="setup-error" role="alert" style="color:#b91c1c;font-size:14px;margin-top:12px;display:none;"></p>
      </div>
    </div>
  `
  const pinInput = document.getElementById('pin-input')
  const setupBtn = document.getElementById('setup-btn')
  const setupError = document.getElementById('setup-error')

  async function doSetup() {
    const pin = pinInput.value
    if (!isValidPin(pin)) { setupError.textContent = 'يجب إدخال 4 أرقام'; setupError.style.display = 'block'; return }
    setupBtn.disabled = true; setupError.style.display = 'none'
    try {
      const hashed = await hashPin(pin)
      localStorage.setItem('rouks_pin_hash', hashed)
      localStorage.removeItem('login_attempts'); localStorage.removeItem('lockout_until')
      await renderChat()
    } catch (err) { setupError.textContent = 'تعذر حفظ الرمز.'; setupError.style.display = 'block'; } finally { setupBtn.disabled = false }
  }
  setupBtn.addEventListener('click', doSetup)
  pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSetup() } })
}

async function handleLogin() {
  const pinInput = document.getElementById('pin-input')
  const loginBtn = document.getElementById('login-btn')
  const errMsg = document.getElementById('error-msg')
  const pin = pinInput.value
  const storedHash = localStorage.getItem('rouks_pin_hash')
  if (!storedHash) return renderSetup()

  const lockoutUntil = parseInt(localStorage.getItem('lockout_until') || '0', 10)
  if (Date.now() < lockoutUntil) {
    const mins = Math.ceil((lockoutUntil - Date.now()) / 60000)
    errMsg.textContent = `محظور مؤقتاً. حاول بعد ${mins} دقيقة.`; errMsg.style.display = 'block'; return
  }
  if (!isValidPin(pin)) { errMsg.textContent = 'أدخل 4 أرقام.'; errMsg.style.display = 'block'; return }

  loginBtn.disabled = true; errMsg.style.display = 'none'
  try {
    if (await verifyPin(pin, storedHash)) {
      localStorage.removeItem('login_attempts'); localStorage.removeItem('lockout_until')
      // ترقية تجزئة قديمة (SHA-256 بلا ملح) إلى PBKDF2 بملح عند أول دخول (F-08).
      if (!storedHash.startsWith('pbkdf2$')) {
        try { localStorage.setItem('rouks_pin_hash', await hashPin(pin)) } catch { /* يبقى القديم */ }
      }
      await renderChat()
    } else {
      let attempts = parseInt(localStorage.getItem('login_attempts') || '0', 10) + 1
      if (attempts >= 5) {
        localStorage.setItem('lockout_until', String(Date.now() + 5 * 60000)); localStorage.setItem('login_attempts', '0')
        errMsg.textContent = '5 محاولات خاطئة. مقفل 5 دقائق.'
      } else {
        localStorage.setItem('login_attempts', String(attempts))
        errMsg.textContent = `خطأ. باقي ${5 - attempts} محاولات.`
      }
      errMsg.style.display = 'block'
    }
  } catch { errMsg.textContent = 'خطأ في التحقق.'; errMsg.style.display = 'block'; } finally { loginBtn.disabled = false }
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

  app.innerHTML = `
    <div style="${style.container}">
      <header style="${style.header}">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:40px;height:40px;background:white;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#2563eb;font-weight:bold;font-size:19px;">R</div>
          <div>
            <h1 style="margin:0;font-size:18px;">Rouks AI</h1>
            <div style="font-size:11px;opacity:.85;">مساعدك الشخصي</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button id="settings-btn" type="button" title="الإعدادات" style="${style.settingsBtn}">⚙️</button>
          <button id="logout-btn" style="${style.logoutBtn}">خروج</button>
        </div>
      </header>
      <div id="qr-panel" style="display:none;background:white;border-bottom:1px solid #e2e8f0;padding:14px;text-align:center;direction:rtl;">
        <div style="color:#1e293b;font-size:14px;font-weight:bold;margin-bottom:4px;">رمز QR محلي</div>
        <p style="color:#64748b;font-size:12px;margin:0 0 10px;">يُولَّد على جهازك فقط — المحتوى لا يُرسل لأي خدمة. اكتب نصاً أو رابطاً في خانة الإدخال ثم اضغط توليد.</p>
        <canvas id="qr-canvas" width="264" height="264" style="display:none;margin:0 auto;background:white;"></canvas>
        <p id="qr-msg" role="alert" style="color:#b91c1c;font-size:13px;margin:8px 0 0;display:none;"></p>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;">
          <button id="qr-generate-btn" type="button" style="background:#2563eb;color:white;border:none;padding:10px 18px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">توليد من نص الإدخال</button>
          <a id="qr-download" download="rouks-qr.png" style="display:none;background:#f1f5f9;color:#1e293b;border:1px solid #cbd5e1;padding:10px 18px;border-radius:12px;font-size:14px;text-decoration:none;">تنزيل PNG</a>
          <button id="qr-close-btn" type="button" style="background:transparent;color:#64748b;border:none;padding:10px 14px;font-size:14px;cursor:pointer;">إغلاق</button>
        </div>
      </div>
      <main id="chat-box" style="${style.chatBox}">
        <div style="${style.aiBubble}">أهلاً بيك! أنا Rouks، مكتب استقبالك: أبحث في الويب، وأحفظ ملاحظاتك ومهامك وتذكيراتك، وأجيب عن الطقس وأسعار العملات ومواقيت الصلاة والأخبار والخرائط والكريبتو من مصادر مجانية، وأترجم وأحوّل وحدات وتواريخ — وأستقبل أفكار الفيديو والمنشورات في قائمة الإنتاج المشتركة مع Muse. زر 🔳 يولّد رمز QR على جهازك محلياً.</div>
      </main>
      <div style="${style.inputArea}">
        <button id="mic-btn" type="button" title="تسجيل صوتي (حتى 60 ثانية)" style="${style.settingsBtn};background:#e0e7ff;color:#1d4ed8;">🎙️</button>
        <button id="image-btn" type="button" title="توليد صورة من نص الإدخال" style="${style.settingsBtn};background:#e0e7ff;color:#1d4ed8;">🖼️</button>
        <button id="vision-btn" type="button" title="فهم صورة من الجهاز" style="${style.settingsBtn};background:#e0e7ff;color:#1d4ed8;">📷</button>
        <button id="speak-btn" type="button" title="نطق آخر رد" style="${style.settingsBtn};background:#e0e7ff;color:#1d4ed8;">🔊</button>
        <button id="qr-btn" type="button" title="توليد رمز QR محلياً من نص الإدخال" style="${style.settingsBtn};background:#e0e7ff;color:#1d4ed8;">🔳</button>
        <input id="vision-file" type="file" accept="image/jpeg,image/png,image/webp" style="display:none;">
        <div style="${style.inputWrapper}">
          <input id="msg-input" type="text" maxlength="${MAX_MESSAGE_LENGTH}" placeholder="اكتب هنا..." style="${style.input}">
        </div>
        <button id="send-btn" style="${style.sendBtn}">➤</button>
      </div>
      <div id="settings-modal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:20;align-items:center;justify-content:center;padding:24px;">
        <div style="background:white;border-radius:20px;padding:24px;max-width:400px;width:100%;max-height:88vh;overflow-y:auto;font-family:system-ui;direction:rtl;text-align:right;box-shadow:0 12px 32px rgba(0,0,0,.25);">
          <h2 style="color:#1e293b;font-size:20px;margin:0 0 4px;">الإعدادات</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 16px;">رمز الوكيل يفصل الوصول إلى خادم Rouks.</p>
          <label for="token-input" style="display:block;color:#1e293b;font-size:14px;font-weight:bold;margin-bottom:6px;">رمز الوكيل (AGENT_TOKEN)</label>
          <input id="token-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="أدخل رمز الوكيل" style="width:100%;box-sizing:border-box;padding:12px;border:2px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;direction:ltr;text-align:left;">
          <p id="token-status" style="color:#64748b;font-size:13px;margin:10px 0 0;"></p>
          <p style="color:#64748b;font-size:12px;margin:8px 0 0;line-height:1.7;">يُحفظ الرمز في هذا الجهاز فقط، ويُرسل مع كل رسالة إلى الخادم. إن كان الخادم لا يتطلب رمزاً بعد، اتركه فارغاً — الدردشة تعمل بدونه. الرمز نفسه يضعه مالك الخادم في لوحة Cloudflare، ولا يظهر هنا أبداً بعد حفظه. الخروج من التطبيق لا يمسح الرمز — امسحه من هنا إن أردت إزالته من الجهاز.</p>
          <p id="token-msg" role="alert" style="color:#15803d;font-size:13px;margin:12px 0 0;display:none;"></p>
          <div style="display:flex;gap:8px;margin-top:16px;">
            <button id="token-save-btn" type="button" style="flex:1;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:12px;border-radius:12px;font-size:15px;cursor:pointer;font-weight:bold;">حفظ الرمز</button>
            <button id="token-clear-btn" type="button" style="flex:1;background:#f1f5f9;color:#1e293b;border:1px solid #cbd5e1;padding:12px;border-radius:12px;font-size:15px;cursor:pointer;">مسح الرمز</button>
          </div>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
          <h3 style="color:#1e293b;font-size:16px;margin:0 0 6px;">الإشعارات (push)</h3>
          <p style="color:#64748b;font-size:12px;margin:0 0 10px;line-height:1.7;">ملخص اليوم وتنبيه المعاينة الجاهزة يصلان إشعاراً إن وافقت. على آيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً (iOS 16.4+). لا اشتراك دون موافقتك.</p>
          <p id="push-status" style="color:#64748b;font-size:13px;margin:0 0 10px;"></p>
          <div style="display:flex;gap:8px;">
            <button id="push-enable-btn" type="button" style="flex:1;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">تفعيل الإشعارات</button>
            <button id="push-disable-btn" type="button" style="flex:1;background:#f1f5f9;color:#1e293b;border:1px solid #cbd5e1;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;">إيقافها</button>
          </div>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
          <h3 style="color:#1e293b;font-size:16px;margin:0 0 6px;">رموز الأجهزة</h3>
          <p style="color:#64748b;font-size:12px;margin:0 0 10px;line-height:1.7;">رمز إضافي لكل جهاز بجانب رمزك الرئيسي الذي لا يتغير. الإنشاء والإلغاء بالرمز الرئيسي فقط، والرمز الجديد يظهر مرة واحدة. إلغاؤه يوقفه فوراً ولا يقفلك.</p>
          <input id="device-label" type="text" maxlength="80" placeholder="اسم الجهاز (مثل: الهاتف الثاني)" style="width:100%;box-sizing:border-box;padding:11px;border:2px solid #e2e8f0;border-radius:12px;font-size:14px;outline:none;margin-bottom:8px;">
          <button id="device-create-btn" type="button" style="width:100%;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">إنشاء رمز جهاز لهذا المعرّف</button>
          <p id="device-new-token" style="display:none;color:#1e293b;background:#fef9c3;border:1px solid #fde68a;border-radius:12px;padding:10px;font-size:12px;word-break:break-all;direction:ltr;text-align:left;margin:10px 0 0;"></p>
          <div id="device-list" style="margin-top:10px;font-size:13px;color:#334155;"></div>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
          <h3 style="color:#1e293b;font-size:16px;margin:0 0 6px;">نسخة احتياطية</h3>
          <p style="color:#64748b;font-size:12px;margin:0 0 10px;line-height:1.7;">تصدير ملاحظاتك ومهامك وحقائقك وأفكارك JSON، واستيرادها لاحقاً (تكرار يُتخطى ومحتوى مسموم يُرفض).</p>
          <div style="display:flex;gap:8px;">
            <button id="export-btn" type="button" style="flex:1;background:#2563eb;color:white;border:none;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;font-weight:bold;">تصدير</button>
            <button id="import-btn" type="button" style="flex:1;background:#f1f5f9;color:#1e293b;border:1px solid #cbd5e1;padding:11px;border-radius:12px;font-size:14px;cursor:pointer;">استيراد</button>
          </div>
          <input id="import-file" type="file" accept="application/json,.json" style="display:none;">
          <p id="settings-extra-msg" role="alert" style="color:#15803d;font-size:13px;margin:12px 0 0;display:none;"></p>
          <button id="settings-close-btn" type="button" style="width:100%;background:transparent;color:#64748b;border:none;padding:10px;border-radius:12px;font-size:14px;cursor:pointer;margin-top:8px;">إغلاق</button>
        </div>
      </div>
    </div>
  `

  const input = document.getElementById('msg-input')
  const sendBtn = document.getElementById('send-btn')
  const chatBox = document.getElementById('chat-box')
  const logoutBtn = document.getElementById('logout-btn')

  let isBusy = false

  const scrollToBottom = () => { chatBox.scrollTop = chatBox.scrollHeight }

  const observer = new MutationObserver(() => {
    const nearBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 120
    if (nearBottom) scrollToBottom()
  })
  observer.observe(chatBox, { childList: true, subtree: true })

  const addMessageUI = (role, text, createdAt) => {
    const bubble = document.createElement('div')
    bubble.style.cssText = role === 'user' ? style.userBubble : style.aiBubble
    if (role === 'user') {
      bubble.textContent = String(text)
    } else {
      bubble.classList.add('markdown-content')
      bubble.innerHTML = DOMPurify.sanitize(marked.parse(String(text)))
    }
    if (createdAt) {
      const t = document.createElement('span')
      t.className = 'msg-time'
      t.textContent = formatTime(createdAt)
      bubble.appendChild(t)
    }
    chatBox.appendChild(bubble)
  }

  const showTyping = (msg = 'جاري التفكير...') => {
    const t = document.createElement('div')
    t.style.cssText = style.aiBubble
    const span = document.createElement('span')
    span.style.cssText = 'color:#6b7280;font-style:italic;'
    span.textContent = msg
    t.appendChild(span)
    chatBox.appendChild(t)
    return t
  }

  const setBusy = (busy) => {
    isBusy = busy
    ;[sendBtn, input].forEach(el => el.disabled = busy)
    sendBtn.style.opacity = busy ? '0.6' : '1'
  }

  // تحميل الرسائل المحفوظة، ثم النزول لآخر رسالة عند الدخول
  const oldMsgs = await loadMessages()
  if (oldMsgs.length) {
    chatBox.replaceChildren()
    oldMsgs.forEach(m => addMessageUI(m.role, m.content, m.createdAt))
  }
  requestAnimationFrame(() => { scrollToBottom(); setTimeout(scrollToBottom, 100) })

  logoutBtn.addEventListener('click', () => { if (!isBusy) { observer.disconnect(); renderLogin() } }) // F-22: فصل المراقب

  // واجهة إعدادات الرمز (زر ⚙️ في الترويسة) — تستدعي saveAgentToken.
  // الرمز لا يُعرض أبداً: الحقل يبقى فارغاً دائماً، وسطر الحالة يقول فقط
  // إن كان محفوظاً أم لا. الحفظ يستبدل الرمز السابق، والمسح يزيله.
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
    tokenStatus.style.color = saved ? '#15803d' : '#64748b'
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
        row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #f1f5f9;'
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

  // ---------- موجة ج: وسائط (صوت/صورة/رؤية/نطق) ----------
  let lastAssistantText = ''
  const mediaBusy = (busy) => { if (!isBusy) setBusy(busy) }
  const addImageUI = (dataUrl, caption) => {
    const bubble = document.createElement('div')
    bubble.style.cssText = style.aiBubble
    const img = document.createElement('img')
    img.src = dataUrl
    img.alt = caption || 'صورة مولّدة'
    img.style.cssText = 'max-width:100%;border-radius:12px;display:block;'
    bubble.appendChild(img)
    if (caption) {
      const cap = document.createElement('div')
      cap.textContent = caption
      cap.style.cssText = 'font-size:12px;color:#64748b;margin-top:6px;'
      bubble.appendChild(cap)
    }
    chatBox.appendChild(bubble)
    scrollToBottom()
  }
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
  document.getElementById('image-btn').addEventListener('click', async () => {
    const prompt = input.value.trim()
    if (!prompt) { addMessageUI('assistant', 'اكتب وصف الصورة في خانة الإدخال ثم اضغط 🖼️.', Date.now()); return }
    mediaBusy(true)
    try { await generateImage(prompt); input.value = '' }
    catch (err) { addMessageUI('assistant', `❌ تعذر توليد الصورة: ${err.message}`, Date.now()) }
    finally { mediaBusy(false) }
  })

  const visionFile = document.getElementById('vision-file')
  document.getElementById('vision-btn').addEventListener('click',
    () => visionFile.click())
  visionFile.addEventListener('change', async () => {
    const file = visionFile.files && visionFile.files[0]
    visionFile.value = ''
    if (!file) return
    mediaBusy(true)
    const typing = showTyping('جارٍ فهم الصورة…')
    try {
      // تصغير على الجهاز حتى لا تتجاوز حد الخادم (~1MB)
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
      const question = input.value.trim()
      const out = await apiFetch('/api/media/vision', {
        method: 'POST',
        body: {
          image_base64: await blobToBase64(blob), mime: 'image/jpeg',
          question: question || 'Describe this image in detail, in Arabic if possible.',
          user_id: getUserId(),
        },
      })
      // وصف الصورة بيانات تُعرض فقط — لا يُغذى للنموذج تلقائياً.
      addMessageUI('assistant',
        `وصف الصورة (بيانات من نموذج رؤية، راجعها بنفسك):\n${out.description}`,
        Date.now())
      try { await saveMessage('assistant', `[وصف صورة] ${out.description}`) } catch { /* تجاهل */ }
    } catch (err) {
      addMessageUI('assistant', `❌ تعذر فهم الصورة: ${err.message}`, Date.now())
    } finally { typing.remove(); mediaBusy(false) }
  })

  let recorder = null
  let recordChunks = []
  let recordTimer = null
  const micBtn = document.getElementById('mic-btn')
  micBtn.addEventListener('click', async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = ['audio/webm', 'audio/mp4', 'audio/ogg']
        .find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m))
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      recordChunks = []
      recorder.addEventListener('dataavailable', (e) => {
        if (e.data && e.data.size) recordChunks.push(e.data)
      })
      recorder.addEventListener('stop', async () => {
        clearTimeout(recordTimer)
        micBtn.textContent = '🎙️'
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(recordChunks,
          { type: (recorder && recorder.mimeType) || 'audio/webm' })
        recorder = null
        if (!blob.size) return
        mediaBusy(true)
        const typing = showTyping('جارٍ تفريغ الصوت (Whisper)…')
        try {
          const out = await apiFetch('/api/media/transcribe', {
            method: 'POST',
            body: {
              audio_base64: await blobToBase64(blob),
              mime: blob.type.split(';')[0], user_id: getUserId(),
            },
          })
          // النص المفرّغ بيانات لمراجعتك في خانة الإدخال — لا يُرسل وحده.
          input.value = out.text.slice(0, MAX_MESSAGE_LENGTH)
          input.focus()
          addMessageUI('assistant',
            'فرّغت الصوت ووضعت النص في خانة الإدخال — راجعه ثم أرسله إن صح.', Date.now())
        } catch (err) {
          addMessageUI('assistant', `❌ تعذر تفريغ الصوت: ${err.message}`, Date.now())
        } finally { typing.remove(); mediaBusy(false) }
      })
      recorder.start()
      micBtn.textContent = '⏹️'
      recordTimer = setTimeout(() => {
        if (recorder && recorder.state === 'recording') recorder.stop()
      }, 60000) // حد 60 ثانية
    } catch (err) {
      addMessageUI('assistant', `❌ تعذر فتح الميكروفون: ${err.message}`, Date.now())
    }
  })

  document.getElementById('speak-btn').addEventListener('click', async () => {
    const text = (lastAssistantText || '').trim()
    if (!text) {
      addMessageUI('assistant', 'لا رد سابق لنطقه بعد.', Date.now())
      return
    }
    const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length
    const letters = text.replace(/[^A-Za-z\u0600-\u06FF]/g, '').length
    // لا نموذج نطق عربي في Workers AI — العربي بنطق الجهاز، وغيره خادمياً.
    if (letters && arabic / letters > 0.3) {
      if ('speechSynthesis' in window) {
        speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(text.slice(0, 1000))
        utter.lang = 'ar-SA'
        speechSynthesis.speak(utter)
      } else {
        addMessageUI('assistant', 'نطق الجهاز غير متاح في هذا المتصفح.', Date.now())
      }
      return
    }
    try {
      const out = await apiFetch('/api/media/tts', {
        method: 'POST', body: { text: text.slice(0, 500), user_id: getUserId() },
      })
      const audio = new Audio(`data:${out.mime || 'audio/mpeg'};base64,${out.audio_base64}`)
      await audio.play()
    } catch (err) {
      addMessageUI('assistant', `❌ تعذر النطق: ${err.message}`, Date.now())
    }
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
    qrPanel.style.display = qrPanel.style.display === 'none' ? 'block' : 'none'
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

  async function sendMessage() {
    if (isBusy) return
    const text = input.value.trim()
    if (!text) return

    setBusy(true)
    try {
      addMessageUI('user', text, Date.now())
      try { await saveMessage('user', text) } catch (e) { console.warn('تعذر حفظ الرسالة محلياً:', e) }
      input.value = ''

      // رسم الصور (موجة ج): «ارسم ...» يولّد صورة Flux عبر واجهة الوسائط.
      if (/^\s*ارسم/.test(text)) {
        const prompt = text.replace(/^\s*ارسم\s*/, '').trim() || text
        try { await generateImage(prompt) }
        catch (err) {
          addMessageUI('assistant', `❌ تعذر توليد الصورة: ${err.message}`, Date.now())
        }
        return
      }

      const typing = showTyping('جاري التفكير في السحابة...')
      let reply
      try {
        reply = await askAgent(text, typing)
      } finally {
        typing.remove()
      }

      if (!reply) {
        addMessageUI('assistant', '❌ وصل رد فارغ من الوكيل.', Date.now())
        return
      }
      addMessageUI('assistant', reply, Date.now())
      lastAssistantText = reply
      chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: reply })
      chatHistory = chatHistory.slice(-12) // سقف ذاكرة (F-22) — يُرسل آخر 6 فقط أصلاً
      try { await saveMessage('assistant', reply) } catch (e) { console.warn('تعذر حفظ الرد محلياً:', e) }
    } catch (err) {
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
        reject(new Error('انتهت المهلة دون رد من الوكيل (70 ثانية).'))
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
        } else if (data.type === 'tool') {
          // إشعار اختياري من الوكيل أثناء تنفيذ أداة — نعرضه في مؤشر الكتابة.
          if (typingEl) {
            const span = typingEl.querySelector('span')
            if (span) span.textContent = `جارٍ تنفيذ الأداة «${data.tool || ''}»…`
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
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendMessage() }
  })
}

try {
  if (localStorage.getItem('rouks_pin_hash')) renderLogin()
  else renderSetup()
} catch {
  app.textContent = 'التطبيق يتطلب تفعيل التخزين المحلي.'
}
