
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
      <main id="chat-box" style="${style.chatBox}">
        <div style="${style.aiBubble}">أهلاً بيك! أنا Rouks، مكتب استقبالك: أبحث في الويب، وأحفظ ملاحظاتك ومهامك، وأستقبل أفكار الفيديو والمنشورات في قائمة الإنتاج المشتركة مع Muse — أملِ عليّ فكرة فأحفظها بمسودتها وهاشتاغاتها، واسألني عن القائمة فأعرض حالاتها والمعاينات بانتظار موافقتك.</div>
      </main>
      <div style="${style.inputArea}">
        <div style="${style.inputWrapper}">
          <input id="msg-input" type="text" maxlength="${MAX_MESSAGE_LENGTH}" placeholder="اكتب هنا..." style="${style.input}">
        </div>
        <button id="send-btn" style="${style.sendBtn}">➤</button>
      </div>
      <div id="settings-modal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:20;align-items:center;justify-content:center;padding:24px;">
        <div style="background:white;border-radius:20px;padding:24px;max-width:400px;width:100%;font-family:system-ui;direction:rtl;text-align:right;box-shadow:0 12px 32px rgba(0,0,0,.25);">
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
  async function sendMessage() {
    if (isBusy) return
    const text = input.value.trim()
    if (!text) return

    setBusy(true)
    try {
      addMessageUI('user', text, Date.now())
      try { await saveMessage('user', text) } catch (e) { console.warn('تعذر حفظ الرسالة محلياً:', e) }
      input.value = ''

      // رسم الصور: وكيل WebSocket هذا لا يرسم صوراً. أخبر المستخدم بذلك بدلاً من كود ناقص "...".
      if (/^\s*ارسم/.test(text)) {
        addMessageUI('assistant', 'رسم الصور غير متاح في وكيل WebSocket هذا. الوكيل يجيب نصاً وكوداً فقط. لرسم صورة، استخدم مسار /api/image في عامل HTTP منفصل.', Date.now())
        try { await saveMessage('assistant', 'رسم الصور غير متاح في وكيل WebSocket هذا.') } catch (e) { console.warn('تعذر حفظ الرد محلياً:', e) }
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
