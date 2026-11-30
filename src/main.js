import './style.css'
import { db } from './db/index.js'
import { hashPin, verifyPin } from './auth.js'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const app = document.getElementById('app')
if (!app) throw new Error('Critical: #app element not found')

const WORKER_URL = 'https://rouk-proxy.am1558272.workers.dev'.replace(/\/+$/, '')

// معرف مستخدم فريد للمزامنة السحابية
let userId = localStorage.getItem('rouks_user_id')
if (!userId) {
  userId = 'user_' + Math.random().toString(36).substring(2, 15)
  localStorage.setItem('rouks_user_id', userId)
}

const MAX_MESSAGE_LENGTH = 4000
const MAX_CONTEXT_MESSAGES = 6
const MAX_SAVED_MESSAGES = 300
const MAX_DISPLAYED_MESSAGES = 50

const ALLOWED_MODELS = new Set(['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen'])

const SYSTEM_MESSAGE = {
  role: 'system',
  content: 'أنت مساعد شخصي اسمك Rouks. تتحدث بالعربية السودانية البسيطة. إجابتك واضحة ومباشرة ومفيدة. لديك القدرة على البحث في الأوراق العلمية وتحليل البيانات المرفوعة.'
}

// ... (باقي الستايلات كما هي، لم تتغير) ...
const mdStyles = document.createElement('style')
mdStyles.textContent = `
  .markdown-content pre { background: #1e293b; color: #f8fafc; padding: 12px; border-radius: 8px; overflow-x: auto; direction: ltr; text-align: left; margin: 8px 0; font-size: 14px; }
  .markdown-content code { font-family: monospace; background: #e2e8f0; color: #b91c1c; padding: 2px 4px; border-radius: 4px; direction: ltr; display: inline-block; font-size: 14px; }
  .markdown-content pre code { background: transparent; color: inherit; padding: 0; display: block; }
  .markdown-content p { margin: 0 0 8px 0; line-height: 1.6; }
  .markdown-content p:last-child { margin-bottom: 0; }
  .markdown-content ul, .markdown-content ol { padding-right: 20px; margin: 0 0 8px 0; }
  .markdown-content li { margin-bottom: 4px; }
  .markdown-content strong { font-weight: 700; }
`
document.head.appendChild(mdStyles)

const style = { /* ... نفس الستايلات السابقة ... */ }

// دوال المصادقة (renderLogin, renderSetup, handleLogin) تبقى كما هي

async function saveMessage(role, content) {
  if (!['user', 'assistant'].includes(role) || typeof content !== 'string' || content.length > MAX_MESSAGE_LENGTH) return
  try {
    await db.messages.add({ role, content, createdAt: Date.now() })
    const count = await db.messages.count()
    if (count > MAX_SAVED_MESSAGES) {
      const excess = count - MAX_SAVED_MESSAGES
      const oldIds = await db.messages.orderBy('id').limit(excess).primaryKeys()
      if (oldIds.length) await db.messages.where('id').anyOf(oldIds).delete()
    }
    // مزامنة سحابية تلقائية
    syncToCloud()
  } catch (e) { console.warn('DB Save Error:', e) }
}

async function syncToCloud() {
  try {
    const allMessages = await db.messages.orderBy('id').toArray()
    await fetch(`${WORKER_URL}/api/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, messages: allMessages })
    })
  } catch (e) { console.warn('Sync failed:', e) }
}

async function loadMessages() {
  try {
    // محاولة تحميل من السحابة أولاً
    const cloudRes = await fetch(`${WORKER_URL}/api/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    })
    const cloudData = await cloudRes.json()
    if (cloudData.messages && cloudData.messages.length > 0) {
      // دمج السحابي مع المحلي (اختياري)
      const localMsgs = await db.messages.orderBy('id').toArray()
      const merged = [...localMsgs, ...cloudData.messages].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      // حفظ المدمج محلياً
      await db.messages.clear()
      await db.messages.bulkAdd(merged)
    }
    const msgs = await db.messages.orderBy('id').reverse().limit(MAX_DISPLAYED_MESSAGES).toArray()
    return msgs.reverse().filter(m => ['user', 'assistant'].includes(m.role))
  } catch { 
    // في حالة فشل السحابة، استخدم المحلي
    const msgs = await db.messages.orderBy('id').reverse().limit(MAX_DISPLAYED_MESSAGES).toArray()
    return msgs.reverse().filter(m => ['user', 'assistant'].includes(m.role))
  }
}

async function renderChat() {
  app.innerHTML = `
    <div style="${style.container}">
      <header style="${style.header}">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:36px;height:36px;background:white;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#2563eb;font-weight:bold;font-size:18px;">R</div>
          <h1 style="margin:0;font-size:18px;">Rouks AI</h1>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <select id="model-select" style="background:#1e40af;color:white;border:1px solid #3b82f6;padding:6px 10px;border-radius:8px;font-size:12px;outline:none;">
            <option value="openai/gpt-oss-120b" selected>🧠 ذكي</option>
            <option value="openai/gpt-oss-20b">⚡ خفيف</option>
            <option value="qwen">💻 برمجة</option>
          </select>
          <button id="logout-btn" style="${style.logoutBtn}">خروج</button>
        </div>
      </header>
      <main id="chat-box" style="${style.chatBox}">
        <div style="${style.aiBubble}">أهلاً بيك! أنا Rouks. اطلب بحثاً علمياً أو ارفع ملف CSV/JSON لتحليله تلقائياً.</div>
      </main>
      <div style="${style.inputArea}">
        <!-- زر رفع الملفات فقط (لا يوجد زر بحث منفصل) -->
        <label for="file-upload" style="${style.toolBtn}" title="رفع ملف CSV/JSON">📎
          <input id="file-upload" type="file" accept=".csv,.json" style="display:none;">
        </label>
        <div style="${style.inputWrapper}">
          <input id="msg-input" type="text" maxlength="${MAX_MESSAGE_LENGTH}" placeholder="اسأل عن بحث علمي أو ارفع ملفاً..." style="${style.input}">
        </div>
        <button id="send-btn" style="${style.sendBtn}">➤</button>
      </div>
    </div>
  `

  // ... (باقي الكود: تعريف المتغيرات، دالة addMessageUI، إلخ) ...
  // (تم حذف أزرار الصوت والصورة والمسح من هنا لتقليل الأزرار، يمكنك إضافتها لاحقاً إذا أردت)

  const fileUpload = document.getElementById('file-upload')
  
  fileUpload.addEventListener('change', async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = async (event) => {
      const content = event.target.result
      if (content.length > 500000) return alert('الملف كبير جداً (الحد 500 كيلوبايت)')
      
      // إرسال محتوى الملف كرسالة للمساعد
      const text = `حلل البيانات التالية:\n\n${content.slice(0, 4000)}`
      input.value = text
      // يمكنك استدعاء sendMessage() هنا تلقائياً
    }
    reader.readAsText(file)
  })

  // دالة sendMessage تبقى كما هي تقريباً، لكنها تستخدم النموذج المختار
  // ... (باقي الكود كما هو) ...
}

// ... (باقي الكود: renderLogin, renderSetup, handleLogin، ونقطة البداية) ...
