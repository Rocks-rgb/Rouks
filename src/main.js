
import './style.css'
import { db } from './db/index.js'
import { hashPin, verifyPin } from './auth.js'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const app = document.getElementById('app')
if (!app) throw new Error('Critical: #app element not found')

// رابط الوكيل الجديد. لا تغيّر هذا السطر إلا إذا غيّرت اسم العامل في Cloudflare.
const wsUrl = 'wss://rouks-agent.am1558272.workers.dev'

const MAX_MESSAGE_LENGTH = 4000
const MAX_SAVED_MESSAGES = 300
const MAX_DISPLAYED_MESSAGES = 50

let isAppUnlocked = false
let socket = null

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
  logoutBtn: 'background:rgba(255,255,255,.2);color:white;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:7px 12px;cursor:pointer;font-size:12px;'
}

function isValidPin(pin) { return /^[0-9]{4}$/.test(pin) }

function formatTime(ts) {
  try { return new Date(ts).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) } catch { return '' }
}

function renderLogin() {
  isAppUnlocked = false
  if (socket) { try { socket.close() } catch {} socket = null }
  app.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(135deg,#2563eb,#7c3aed);font-family:system-ui;direction:rtl;">
      <div style="background:white;border-radius:20px;padding:32px;box-shadow:0 12px 32px rgba(0,0,0,.25);max-width:400px;width:100%;text-align:center;">
        <div style="width:64px;height:64px;margin:0 auto 12px;background:linear-gradient(135deg,#2563eb,#7c3aed);border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:30px;font-weight:bold;">R</div>
        <h1 style="color:#1e293b;font-size:28px;margin:0 0 8px;">Rouks</h1>
        <p style="color:#64748b;margin:0 0 24px;">أدخل رمز الدخول</p>
        <input id="pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="••••" style="width:100%;box-sizing:border-box;text-align:center;font-size:24px;letter-spacing:8px;padding:12px;border:2px solid #e2e8f0;border-radius:12px;margin-bottom:16px;outline:none;">
        <button id="login-btn" type="button" style="width:100%;background:linear-gradient(135deg,#2563eb,#7c3aed);color:white;border:none;padding:14px;border-radius:12px;font-size:16px;cursor:pointer;font-weight:bold;">دخول</button>
        <p id="error-msg" role="alert" style="color:#b91c1c;font-size:14px;margin-top:12px;display:none;"></p>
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
  if (!['user', 'assistant'].includes(role) || typeof content !== 'string' || content.length > MAX_MESSAGE_LENGTH) return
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
          <button id="logout-btn" style="${style.logoutBtn}">خروج</button>
        </div>
      </header>
      <main id="chat-box" style="${style.chatBox}">
        <div style="${style.aiBubble}">أهلاً بيك! أنا Rouks. أساعدك في الأكواد واختبار الاختراق الأخلاقي في بيئة آمنة وبإذن مالك النظام.</div>
      </main>
      <div style="${style.inputArea}">
        <div style="${style.inputWrapper}">
          <input id="msg-input" type="text" maxlength="${MAX_MESSAGE_LENGTH}" placeholder="اكتب هنا..." style="${style.input}">
        </div>
        <button id="send-btn" style="${style.sendBtn}">➤</button>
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

  logoutBtn.addEventListener('click', () => { if (!isBusy) renderLogin() })

  // فتح اتصال WebSocket بالوكيل
  let typingEl = null
  socket = new WebSocket(wsUrl)

  socket.addEventListener('open', () => {
    console.log('Connected to Rouks Agent')
  })

  socket.addEventListener('message', async (event) => {
    const reply = String(event.data)
    if (typingEl) { typingEl.remove(); typingEl = null }
    addMessageUI('assistant', reply, Date.now())
    await saveMessage('assistant', reply)
    setBusy(false)
    input.focus()
  })

  socket.addEventListener('error', () => {
    if (typingEl) { typingEl.remove(); typingEl = null }
    addMessageUI('assistant', '❌ خطأ: تعذر الاتصال بالوكيل. تأكد أن العامل منشور وأن رابط wsUrl صحيح.')
    setBusy(false)
  })

  socket.addEventListener('close', () => {
    if (typingEl) { typingEl.remove(); typingEl = null }
    if (isAppUnlocked && isBusy) {
      addMessageUI('assistant', '❌ انقطع الاتصال بالوكيل.')
      setBusy(false)
    }
  })

  // دالة sendMessage المصحّحة — اتصال WebSocket جديد لكل رسالة، كما في كود المستودع.
  // الإصلاحات: الرابط الصحيح بدل YOUR-SUBDOMAIN، ومهلة 60 ثانية، وحارس finish مرة واحدة،
  // ومعالجة onclose، وإصلاح كشف "ارسم" حتى لا يكسر الكلمات، وحفظ chatHistory.
  let chatHistory = []
  async function sendMessage() {
    if (isBusy) return
    const text = input.value.trim()
    if (!text) return

    setBusy(true)
    addMessageUI('user', text, Date.now())
    await saveMessage('user', text)
    input.value = ''

    // رسم الصور: وكيل WebSocket هذا لا يرسم صوراً. أخبر المستخدم بذلك بدلاً من كود ناقص "...".
    if (/^\s*ارسم/.test(text)) {
      addMessageUI('assistant', 'رسم الصور غير متاح في وكيل WebSocket هذا. الوكيل يجيب نصاً وكوداً فقط. لرسم صورة، استخدم مسار /api/image في عامل HTTP منفصل.', Date.now())
      await saveMessage('assistant', 'رسم الصور غير متاح في وكيل WebSocket هذا.')
      setBusy(false)
      input.focus()
      return
    }

    const typing = showTyping('جاري التفكير في السحابة...')
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      if (typing) typing.remove()
      setBusy(false)
      input.focus()
    }

    // مهلة 60 ثانية: إذا لم يرد الوكيل، أغلق الاتصال وأخبر المستخدم.
    const timeoutId = setTimeout(() => {
      try { ws.close() } catch {}
      addMessageUI('assistant', '❌ انتهت مهلة الاتصال بالوكيل السحابي (60 ثانية). حاول مجدداً.', Date.now())
      finish()
    }, 60000)

    let ws
    try {
      // تم تصحيحه: الرابط الحقيقي، وليس YOUR-SUBDOMAIN.
      ws = new WebSocket(wsUrl)
    } catch (err) {
      clearTimeout(timeoutId)
      addMessageUI('assistant', `❌ خطأ: ${err.message}`, Date.now())
      finish()
      return
    }

    ws.onopen = () => { ws.send(text) }

    ws.onmessage = async (event) => {
      clearTimeout(timeoutId)
      const reply = String(event.data)
      addMessageUI('assistant', reply, Date.now())
      chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: reply })
      await saveMessage('assistant', reply)
      try { ws.close() } catch {}
      finish()
    }

    ws.onerror = () => {
      clearTimeout(timeoutId)
      addMessageUI('assistant', '❌ فشل الاتصال بالوكيل السحابي. تأكد أن العامل منشور وأن رابط wsUrl صحيح.', Date.now())
      finish()
    }

    ws.onclose = () => {
      // إذا أُغلق الاتصال قبل وصول رد، أخبر المستخدم مرة واحدة فقط.
      if (!finished) {
        clearTimeout(timeoutId)
        addMessageUI('assistant', '❌ انقطع الاتصال بالوكيل قبل وصول الرد.', Date.now())
        finish()
      }
    }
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
