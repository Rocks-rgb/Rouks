// ============================================================
// Rouks Agent — v2 (أدوات + ذاكرة طويلة المدى)
// ============================================================
// ما الجديد عن v1 (rouks-worker-fixed.js — كل ما فيه محفوظ):
//   - حلقة أدوات: النموذج يرجع {"tool": "...", "args": {...}} فينفذها
//     العامل ويعيد النتيجة للنموذج (3 جولات كحد أقصى لكل رسالة).
//     + استدعاء دالة أصلي (2026-12-08): تُمرَّر الأدوات نفسها عبر معامل
//     tools الأصلي في env.AI.run، ويُقرأ ردها من res.tool_calls (أو شكل
//     choices[0].message.tool_calls) — لأن Qwen يرجع response فارغاً حين
//     يريد استدعاء أداة بدل إرجاع JSON نصي (EMPTY_REPLY في CALL#1، مثبت 4/4).
//     النص-JSON يبقى احتياطياً إن أرجع النموذج JSON نصياً بدل استدعاء أصلي.
//     الرد الفارغ من النموذج (EMPTY_REPLY) بعد نتيجة أداة يرجع نتيجة الأداة
//     نفسها؛ وإلا يرى المستخدم الخطأ العام فقط — لا تشخيص خام
//     (تشخيص الرد الخام أُزيل 2026-12-11: كان يسرّب شكل الرد الخام للمستخدمين التجريبيين).
//   - أدوات: time (الخرطوم) / fetch_url / notes (D1) / remember_fact (D1)
//     / web_search — مقطع متعمد يرجع "غير موصّل بعد" (لا واجهة بحث مجانية مختارة).
//   - ذاكرة طويلة في D1: جدولان فقط — notes و memory (حقائق kind='fact'
//     وملخص متداول kind='summary' يُحدَّث كل 20 رسالة بعد الرد).
//   - احتياطي Gemini اختياري: يعمل فقط إن وُجد سر GEMINI_API_KEY، وإلا فهو معطّل.
//   - لا Vectorize في هذه النسخة — خطوة لاحقة للاسترجاع الدلالي.
//
// توافق انتقالي (2026-12-08 — لأن السر غير مضبوط بعد والعميل الحالي نص خام):
//   - المصادقة تُفرض فقط إن كان AGENT_TOKEN مضبوطاً؛ قبله الدخول مفتوح كما اليوم.
//   - البروتوكول مزدوج: JSON {text} للعميل الجديد، ونص خام للعميل الحالي (يرد نصاً خاماً).
//   - الرمز لا يُقرأ من رابط الاتصال أبداً (نُقل خارج الرابط 2026-12-11 —
//     الروابط أكثر عرضة للحفظ في السجلات): العميل يرسله داخل حمولة رسالة
//     الدردشة، فيُفحص في أول إطار قبل أي معالجة. طلبات HTTP العادية
//     تستخدم ترويسة Authorization.
//   - لحظة ضبط السر يُرفض كل إطار بلا رمز صحيح (والنص الخام لا يحمل رمزاً
//     فيُرفض أيضاً)؛ وحينها يُحذف الوضع الانتقالي.
//
// النشر (wrangler.toml) — أنشئ الملف بجانب هذا الملف:
//   name = "rouks-agent"
//   main = "rouks-worker-v2.js"
//   compatibility_date = "2026-12-08"
//   [[durable_objects.bindings]]
//   name = "ROUKS_AGENT"
//   class_name = "RouksAgent"
//   [[migrations]]
//   tag = "v2"
//   new_sqlite_classes = ["RouksAgent"]
//   [[d1_databases]]
//   binding = "ROUKS_DB"
//   database_name = "rouks-db"
//   database_id = "7277bf21-06e8-4b17-9e9f-afb3a08bb5dc"   # من أمر الإنشاء أدناه
//   [ai]
//   binding = "AI"
//
// إنشاء قاعدة D1 (يُشغَّل مرة واحدة — لا تشغله من هنا، شغّله أنت):
//   npx wrangler d1 create rouks-db
//   انسخ database_id من المخرجات إلى wrangler.toml أعلاه.
//   (الجداول تُنشأ تلقائياً عند أول استخدام — لا حاجة لتشغيل SQL يدوياً.)
//
// الأسرار (يضعها المستخدم بنفسه — لا تضع أي مفتاح في الكود أو الملفات):
//   npx wrangler secret put AGENT_TOKEN       # يفرض المصادقة لحظة ضبطه؛ قبله الدخول مفتوح كما اليوم (انتقالي)
//   npx wrangler secret put GEMINI_API_KEY    # اختياري — بدونه الاحتياطي معطّل
//
// النشر (بعد الخطوات أعلاه):
//   npx wrangler deploy
//   أو عبر API (PUT) — البيانات الدقيقة في rouks-worker-v2-DEPLOY-NOTE.md
//
// ما يحتاجه العميل:
//   - بروتوكول مزدوج: JSON للعميل الجديد، ونص خام للعميل الحالي — بلا تغيير مطلوب اليوم.
//   - حين يُضبط AGENT_TOKEN: ضع الرمز في حمولة رسالة الدردشة (لا في الرابط
//     أبداً) وإلا رُفض الإطار وأُغلق الاتصال. طلبات HTTP: ترويسة
//     Authorization: Bearer <token> وإلا 401.
//   - اختياري: عرض رسائل {type:'tool', tool} كـ"جارٍ تنفيذ الأداة…"، وواجهة
//     ملاحظات بسيطة تستدعي الأداة عبر الدردشة (لا حاجة لواجهة خاصة — الأدوات
//     تعمل عبر الدردشة نفسها).
//
// خطوات لاحقة (ليست في هذه النسخة):
//   - Vectorize للاسترجاع الدلالي من الذاكرة (بدل أحدث 10 حقائق فقط).
//   - ربط بحث ويب حين تُختار واجهة مجانية (web_search مقطع الآن عمداً).
//   - Cron Triggers للتذكير والمتابعة (تحتاج معالج scheduled + قناة إشعار).
//
// حدود الخطة المجانية (موثقة تشرين الثاني 2026): Workers 100k طلب/يوم، 10ms CPU،
// 128MB؛ Workers AI 10,000 neuron/يوم؛ D1 5M قراءة/100k كتابة يومياً؛
// Durable Objects 100k طلب/يوم؛ Vectorize 5M بُعد مخزّن/شهر؛ Cron 5/حساب.
// ============================================================

const MAX_STORED = 20;        // ما يُحفظ في التخزين الدائم (محادثة)
const MAX_CONTEXT = 6;        // ما يُرسل للنموذج في كل طلب
const AI_TIMEOUT_MS = 60000;  // مهلة استدعاء النموذج (أقل من مهلة العميل)
const RATE_LIMIT_MS = 2000;   // رسالة واحدة كل ثانيتين لكل مستخدم
const MAX_TOOL_ROUNDS = 3;    // جولات الأدوات كحد أقصى لكل رسالة مستخدم
const FETCH_MAX_CHARS = 8000; // حد نص الصفحة المجلوبة
const FETCH_TIMEOUT_MS = 10000;
const SUMMARY_EVERY = 20;     // لخّص كل 20 رسالة
const PRIMARY_MODEL = '@cf/qwen/qwen2.5-coder-32b-instruct';
const GEMINI_MODEL = 'gemini-flash-latest';
const TZ = 'Africa/Khartoum';

const SYSTEM_PROMPT = [
  'أنت مساعد ذكي وهاكر أخلاقي خبير، اسمك Rouks. تتحدث بالعربية السودانية. أجب بشكل مباشر ومختصر.',
  'يمكنك استخدام أدوات بإرجاع JSON وحده بهذا الشكل: {"tool":"الاسم","args":{...}}',
  'أو باستدعاء دالة أصلي إن كان متاحاً (الأدوات نفسها معرّفة في الطلب).',
  'الأدوات المتاحة:',
  '- time — الوقت والتاريخ الحالي (بلا وسائط).',
  '- fetch_url {"url":"..."} — جلب صفحة نصية وتلخيصها.',
  '- notes {"action":"save"|"list"|"complete","kind":"note"|"task","text":"...","id":0} — حفظ وعرض وإكمال الملاحظات والمهام.',
  '- remember_fact {"fact":"..."} — احفظ حقيقة عن المستخدم فقط حين يطلب ذلك صراحة.',
  '- web_search — غير متاح حالياً، لا تستدعِه.',
  'إن لم تحتج أداة، أجب نصاً عادياً مباشرة.',
].join('\n');

// ---------- أدوات مساعدة ----------

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), ms)),
  ]);
}

function safeUserId(value) {
  const s = String(value || 'default-user').trim().slice(0, 64);
  return /^[A-Za-z0-9_-]+$/.test(s) ? s : 'default-user';
}

// مقارنة رمز بزمن ثابت تقريباً (لا تسرّب موضع أول اختلاف).
function tokenMatches(given, configured) {
  if (typeof given !== 'string' || typeof configured !== 'string') return false;
  if (configured.length === 0 || given.length !== configured.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) {
    diff |= given.charCodeAt(i) ^ configured.charCodeAt(i);
  }
  return diff === 0;
}

// استخراج استدعاء أداة من رد النموذج (JSON وحده أو داخل أسوار markdown).
function tryParseToolCall(text) {
  if (!text || typeof text !== 'string') return null;
  let t = text.trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const tryJson = (s) => {
    try { return JSON.parse(s); } catch { return null; }
  };
  let obj = null;
  if (t.startsWith('{')) obj = tryJson(t);
  if (!obj) {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) obj = tryJson(m[0]);
  }
  if (!obj || typeof obj !== 'object') return null;
  // يقبل الشكلين: {"tool","args"} و {"name","arguments"} (شكل Qwen الأصلي).
  const name = typeof obj.tool === 'string' ? obj.tool : (typeof obj.name === 'string' ? obj.name : null);
  if (!name) return null;
  const args = (obj.args && typeof obj.args === 'object') ? obj.args
    : (obj.arguments && typeof obj.arguments === 'object' ? obj.arguments : {});
  return { tool: name, args };
}

// الأدوات نفسها بصيغة OpenAI الأصلية لمعامل tools في env.AI.run.
// (توثيق Cloudflare: النموذج يرجع الاستدعاء في res.tool_calls.)
const NATIVE_TOOLS = [
  { type: 'function', function: { name: 'time', description: 'الوقت والتاريخ الحالي في الخرطوم (Africa/Khartoum). بلا وسائط.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'fetch_url', description: 'جلب صفحة ويب وإرجاع نصها.', parameters: { type: 'object', properties: { url: { type: 'string', description: 'الرابط الكامل http أو https.' } }, required: ['url'] } } },
  { type: 'function', function: { name: 'notes', description: 'حفظ وعرض وإكمال الملاحظات والمهام.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['save', 'list', 'complete'] }, kind: { type: 'string', enum: ['note', 'task'] }, text: { type: 'string' }, id: { type: 'number' } }, required: ['action'] } } },
  { type: 'function', function: { name: 'remember_fact', description: 'حفظ حقيقة عن المستخدم حين يطلب ذلك صراحة.', parameters: { type: 'object', properties: { fact: { type: 'string' } }, required: ['fact'] } } },
];

// توحيد أشكال استدعاء الأداة الأصلي: res.tool_calls [{name, arguments}]
// أو choices[0].message.tool_calls [{function:{name, arguments}}]،
// والوسائط كائن أو سلسلة JSON.
function normalizeToolCalls(res) {
  if (!res || typeof res !== 'object') return [];
  const out = [];
  const pushCall = (c) => {
    if (!c || typeof c.name !== 'string') return;
    let args = {};
    if (c.arguments && typeof c.arguments === 'object') args = c.arguments;
    else if (typeof c.arguments === 'string') {
      try { args = JSON.parse(c.arguments); } catch { args = {}; }
    }
    out.push({ tool: c.name, args });
  };
  // شكل Qwen الأصلي (مثبت 2026-12-08): res.response كائن {name, arguments}.
  if (res.response && typeof res.response === 'object') pushCall(res.response);
  let list = null;
  if (Array.isArray(res.tool_calls)) list = res.tool_calls;
  else if (res.choices && Array.isArray(res.choices) && res.choices[0] && res.choices[0].message && Array.isArray(res.choices[0].message.tool_calls)) {
    list = res.choices[0].message.tool_calls.map((c) => (c && c.function ? c.function : c));
  }
  if (list) list.forEach(pushCall);
  return out;
}

function khartoumNow() {
  const now = new Date();
  let formatted = now.toISOString();
  try {
    formatted = new Intl.DateTimeFormat('ar', {
      timeZone: TZ,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
  } catch { /* يبقى ISO */ }
  return `الوقت الآن في الخرطوم: ${formatted} (Africa/Khartoum، ${now.toISOString()}).`;
}

function stripHtmlToText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- النموذج (أساسي + احتياطي) ----------

let TOOLS_UNSUPPORTED = false; // يُضبط بعد أول رفض لمعامل tools (نموذج لا يدعمه)

async function callModelOnce(env, messages, withTools) {
  const payload = { messages };
  if (withTools && !TOOLS_UNSUPPORTED) payload.tools = NATIVE_TOOLS;
  const res = await withTimeout(
    env.AI.run(PRIMARY_MODEL, payload),
    AI_TIMEOUT_MS
  );
  const toolCalls = normalizeToolCalls(res);
  // response نص عادة؛ لكنه كائن {name, arguments} حين يريد النموذج أداة.
  // ونص الاستدعاء يوجد أيضاً في choices[0].message.content.
  let text = '';
  if (typeof res.response === 'string') text = res.response.trim();
  else if (res.choices && Array.isArray(res.choices) && res.choices[0] && res.choices[0].message && typeof res.choices[0].message.content === 'string') {
    text = res.choices[0].message.content.trim();
  }
  if (text || toolCalls.length) return { text, toolCalls };
  throw new Error('EMPTY_REPLY');
}

async function callModel(env, messages) {
  try {
    return await callModelOnce(env, messages, true);
  } catch (err) {
    // رفض الطلب (لا مهلة ولا رد فارغ): غالباً النموذج لا يقبل معامل tools —
    // أعد المحاولة مرة واحدة بلا tools، وإن نجحت أوقف تمريرها لاحقاً.
    if (err && err.message !== 'EMPTY_REPLY' && err.message !== 'TIMEOUT') {
      try {
        const out = await callModelOnce(env, messages, false);
        TOOLS_UNSUPPORTED = true;
        return out;
      } catch { /* يسقط للاحتياطي أو الخطأ الأصلي أدناه */ }
    }
    // الاحتياطي يعمل فقط إن وُجد المفتاح — وإلا ينتشر الخطأ الأصلي.
    if (env.GEMINI_API_KEY) {
      try {
        return { text: await callGemini(env, messages), toolCalls: [] };
      } catch { /* ينتشر الخطأ الأصلي */ }
    }
    throw err;
  }
}

async function callGemini(env, messages) {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
  const body = {
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
  };
  if (system) body.system_instruction = { parts: [{ text: system }] };
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    }
  );
  if (!res.ok) throw new Error('GEMINI_HTTP');
  const data = await res.json();
  const c0 = data && data.candidates && data.candidates[0];
  const parts = c0 && c0.content && c0.content.parts;
  const text = Array.isArray(parts)
    ? parts.map((p) => p.text || '').join('').trim()
    : '';
  if (!text) throw new Error('GEMINI_EMPTY');
  return text;
}

// ---------- D1: مخطط الذاكرة (جدولان فقط) ----------

async function ensureSchema(env) {
  const db = env.ROUKS_DB;
  if (!db) throw new Error('NO_D1');
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'note',
      text TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )`
  ).run();
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`
  ).run();
}

async function dbGetFacts(env, userId) {
  const r = await env.ROUKS_DB.prepare(
    'SELECT text FROM memory WHERE user_id = ? AND kind = ? ORDER BY id DESC LIMIT 10'
  ).bind(userId, 'fact').all();
  return ((r && r.results) || []).map((row) => row.text).filter(Boolean);
}

async function dbGetSummary(env, userId) {
  const r = await env.ROUKS_DB.prepare(
    'SELECT text FROM memory WHERE user_id = ? AND kind = ? ORDER BY id DESC LIMIT 1'
  ).bind(userId, 'summary').all();
  const rows = (r && r.results) || [];
  return rows.length ? rows[0].text : '';
}

async function dbSaveSummary(env, userId, text) {
  const db = env.ROUKS_DB;
  await db.prepare(
    'DELETE FROM memory WHERE user_id = ? AND kind = ?'
  ).bind(userId, 'summary').run();
  await db.prepare(
    'INSERT INTO memory (user_id, kind, text, created_at) VALUES (?, ?, ?, ?)'
  ).bind(userId, 'summary', text, Date.now()).run();
}

// ---------- الأدوات ----------

async function toolFetchUrl(url) {
  if (!url || typeof url !== 'string') return 'خطأ: لم يُعطَ رابط.';
  let u;
  try {
    u = new URL(url);
  } catch {
    return 'خطأ: الرابط غير صالح.';
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return 'خطأ: الرابط يجب أن يبدأ بـ http أو https.';
  }
  try {
    const res = await fetch(u.toString(), {
      headers: { 'user-agent': 'Rouks/2.0' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return `تعذّر جلب الرابط: HTTP ${res.status}.`;
    const raw = await res.text();
    const text = stripHtmlToText(raw).slice(0, FETCH_MAX_CHARS);
    if (!text) return 'الرابط لا يحتوي نصاً قابلاً للقراءة.';
    return raw.length > FETCH_MAX_CHARS
      ? text + '\n…(مقتطف من أول 8000 حرف)'
      : text;
  } catch {
    return 'تعذّر جلب الرابط (مهلة أو خطأ شبكة).';
  }
}

async function toolNotes(env, userId, args) {
  if (!env.ROUKS_DB) return 'قاعدة الملاحظات غير مربوطة بعد (ROUKS_DB).';
  await ensureSchema(env);
  const db = env.ROUKS_DB;
  const action = args.action;
  if (action === 'save') {
    const text = String(args.text || '').trim().slice(0, 500);
    if (!text) return 'خطأ: نص الملاحظة فارغ.';
    const kind = args.kind === 'task' ? 'task' : 'note';
    const r = await db.prepare(
      'INSERT INTO notes (user_id, kind, text, done, created_at) VALUES (?, ?, ?, 0, ?)'
    ).bind(userId, kind, text, Date.now()).run();
    const id = r && r.meta ? r.meta.last_row_id : '?';
    return `حُفظت ${kind === 'task' ? 'المهمة' : 'الملاحظة'} (رقم ${id}).`;
  }
  if (action === 'list') {
    const r = await db.prepare(
      'SELECT id, kind, text, done FROM notes WHERE user_id = ? ORDER BY done ASC, id DESC LIMIT 20'
    ).bind(userId).all();
    const rows = (r && r.results) || [];
    if (!rows.length) return 'لا توجد ملاحظات أو مهام محفوظة.';
    return rows
      .map((row) => `${row.done ? '[x]' : '[ ]'} (${row.kind === 'task' ? 'مهمة' : 'ملاحظة'}) ${row.text} — رقم ${row.id}`)
      .join('\n');
  }
  if (action === 'complete') {
    const id = Number(args.id);
    if (!id) return 'خطأ: أعطِ رقم المهمة.';
    await db.prepare(
      'UPDATE notes SET done = 1 WHERE user_id = ? AND id = ?'
    ).bind(userId, id).run();
    return `اكتملت المهمة رقم ${id}.`;
  }
  return 'خطأ: action غير معروف — استخدم save أو list أو complete.';
}

async function toolRememberFact(env, userId, args) {
  if (!env.ROUKS_DB) return 'قاعدة الذاكرة غير مربوطة بعد (ROUKS_DB).';
  const fact = String(args.fact || '').trim().slice(0, 300);
  if (!fact) return 'خطأ: الحقيقة فارغة.';
  await ensureSchema(env);
  await env.ROUKS_DB.prepare(
    'INSERT INTO memory (user_id, kind, text, created_at) VALUES (?, ?, ?, ?)'
  ).bind(userId, 'fact', fact, Date.now()).run();
  return `حُفظت الحقيقة: ${fact}`;
}

async function runTool(env, userId, name, args) {
  switch (name) {
    case 'time':
      return khartoumNow();
    case 'fetch_url':
      return toolFetchUrl(args && args.url);
    case 'notes':
      return toolNotes(env, userId, args || {});
    case 'remember_fact':
      return toolRememberFact(env, userId, args || {});
    case 'web_search':
      // مقطع عمداً: لا واجهة بحث مجانية مختارة بعد — لا نخترع واحدة.
      return 'البحث على الويب غير موصّل بعد في Rouks — أجب من معرفتك فقط.';
    default:
      return `أداة غير معروفة: ${name}`;
  }
}

// ---------- Durable Object (واحد لكل مستخدم) ----------

export class RouksAgent {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sessions = new Set();
    this.lastMessageAt = 0;
    this.userId = 'default-user';
    this.schemaReady = false;
  }

  async fetch(request) {
    const url = new URL(request.url);
    // وضع انتقالي: المصادقة تُفرض فقط إن كان السر مضبوطاً؛ قبله الدخول مفتوح كما اليوم.
    // الرمز لا يُقرأ من الرابط أبداً: دردشة WebSocket تحمله في حمولة أول إطار،
    // وطلبات HTTP العادية تحمله في ترويسة Authorization.
    const configuredToken = this.env.AGENT_TOKEN;
    this.userId = safeUserId(url.searchParams.get('user'));
    if (request.headers.get('Upgrade') !== 'websocket') {
      if (configuredToken) {
        const auth = request.headers.get('Authorization') || '';
        const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        if (!tokenMatches(bearer, configuredToken)) {
          return new Response('Unauthorized', { status: 401 });
        }
      }
      return new Response('Rouks Agent is running.', { status: 200 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.sessions.add(server);

    // مهلة مصادقة: إن كان السر مضبوطاً ولم يصل أول إطار خلال 15 ثانية، أغلق.
    // (العميل الشرعي يرسل رسالته فور فتح الاتصال؛ الرد نفسه قد يأخذ 60 ثانية.)
    const authTimer = configuredToken
      ? setTimeout(() => { try { server.close(1008, 'unauthorized'); } catch { /* مغلق أصلاً */ } }, 15000)
      : null;
    server.addEventListener('message', async (event) => {
      if (authTimer) clearTimeout(authTimer);
      try {
        await this.handleMessage(server, event.data);
      } catch {
        // نص خام افتراضياً: العميل الحي اليوم نص خام، فيعرضها كما هي.
        this.sendError(server, 'خطأ داخلي، حاول مجدداً.', true);
      }
    });
    const close = () => this.sessions.delete(server);
    server.addEventListener('close', close);
    server.addEventListener('error', close);

    return new Response(null, { status: 101, webSocket: client });
  }

  // legacy=true: العميل القديم (نص خام) — نرد نصاً خاماً حتى يعرضه كما هو.
  sendError(server, message, legacy = false, code = null) {
    try {
      server.send(legacy ? message : JSON.stringify(
        code ? { type: 'error', message, code } : { type: 'error', message }
      ));
      server.close();
    } catch { /* المقبس مغلق أصلاً */ }
  }

  sendReply(server, text, legacy = false) {
    try {
      server.send(legacy ? text : JSON.stringify({ type: 'reply', text }));
      server.close();
    } catch { /* المقبس مغلق أصلاً */ }
  }

  // حلقة الأدوات: نموذج -> أداة -> نموذج (3 جولات كحد أقصى).
  async runToolLoop(baseMessages, server, legacy = false) {
    const msgs = [...baseMessages];
    let lastToolResult = null;
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      let out;
      try {
        out = await callModel(this.env, msgs);
      } catch (err) {
        // النموذج يرجع أحياناً رداً فارغاً بعد نتيجة أداة (EMPTY_REPLY) —
        // حينها نتيجة الأداة نفسها هي الجواب، لا خطأ.
        if (lastToolResult !== null) return lastToolResult;
        throw err;
      }
      // استدعاء أصلي أولاً (res.tool_calls)، ثم JSON نصي احتياطياً.
      let call = null;
      if (out.toolCalls && out.toolCalls.length) call = out.toolCalls[0];
      else call = tryParseToolCall(out.text);
      if (!call) return out.text; // رد نصي نهائي
      if (!legacy) {
        try {
          server.send(JSON.stringify({ type: 'tool', tool: call.tool }));
        } catch { /* تجاهل — إشعار عرض اختياري */ }
      }
      const result = await runTool(this.env, this.userId, call.tool, call.args);
      lastToolResult = result;
      if (round === MAX_TOOL_ROUNDS - 1) {
        return `نفذت الأداة «${call.tool}» وهذه نتيجتها:\n${result}`;
      }
      msgs.push({ role: 'assistant', content: out.text || `استدعاء الأداة «${call.tool}».` });
      msgs.push({
        role: 'user',
        content: `نتيجة الأداة «${call.tool}»: ${result}\nأجب الآن بنص مباشر للمستخدم، ولا تستدعِ أداة إلا إن كانت ضرورية فعلاً.`,
      });
    }
    return 'نفذت الأدوات المطلوبة.';
  }

  // تلخيص متداول: كل 20 رسالة، بعد الرد (لا يؤخر المستخدم).
  async maybeSummarize(total) {
    const at = (await this.ctx.storage.get('summaryAt')) || 0;
    if (total - at < SUMMARY_EVERY) return;
    if (!this.env.ROUKS_DB) return;
    const history = (await this.ctx.storage.get('history')) || [];
    if (!history.length) return;
    const prev = await dbGetSummary(this.env, this.userId).catch(() => '');
    const convo = history
      .map((m) => `${m.role === 'user' ? 'المستخدم' : 'Rouks'}: ${m.content}`)
      .join('\n');
    const out = await callModel(this.env, [
      {
        role: 'system',
        content: 'لخّص المحادثة التالية في 3-5 أسطر قصيرة بالعربية السودانية، واحتفظ فقط بالحقائق الثابتة عن المستخدم وتفضيلاته وما يهم مستقبلاً. لا تضف شيئاً غير موجود في المحادثة.',
      },
      {
        role: 'user',
        content: `${prev ? `الملخص السابق:\n${prev}\n\n` : ''}المحادثة:\n${convo}`,
      },
    ]);
    const summary = (out.text || '').trim();
    if (!summary) return;
    await dbSaveSummary(this.env, this.userId, summary.slice(0, 2000));
    await this.ctx.storage.put('summaryAt', total);
  }

  async handleMessage(server, raw) {
    // بروتوكول مزدوج: JSON {text} للعميل الجديد، ونص خام للعميل الحالي في المستودع.
    const rawStr = typeof raw === 'string' ? raw : '';
    let legacy = false;
    let text = '';
    let clientHistory = null;
    let givenToken = '';
    let data = null;
    try { data = JSON.parse(rawStr); } catch { data = null; }
    if (data && typeof data === 'object' && (data.type === 'chat' || typeof data.text === 'string')) {
      text = typeof data.text === 'string' ? data.text.trim() : '';
      if (Array.isArray(data.history)) clientHistory = data.history;
      if (typeof data.token === 'string') givenToken = data.token;
    } else {
      legacy = true;
      text = rawStr.trim();
    }
    // المصادقة قبل أي معالجة: لا حد معدل ولا سجل ولا نموذج قبل إثبات الرمز.
    // النص الخام لا يحمل رمزاً، فيُرفض لحظة ضبط السر (نهاية الوضع الانتقالي).
    // رسالة الرفض عامة ولا تعيد الرمز أبداً.
    const configuredToken = this.env.AGENT_TOKEN;
    if (configuredToken && !tokenMatches(givenToken, configuredToken)) {
      this.sendError(server, 'غير مصرّح بالوصول.', legacy, 'unauthorized');
      return;
    }
    if (!text) {
      this.sendError(server, 'نص فارغ.', legacy);
      return;
    }

    const now = Date.now();
    if (now - this.lastMessageAt < RATE_LIMIT_MS) {
      this.sendError(server, 'أرسل رسالة واحدة كل ثانيتين.', legacy);
      return;
    }
    this.lastMessageAt = now;

    // عداد الرسائل (للتلخيص الدوري)
    let total = 0;
    try {
      total = (await this.ctx.storage.get('msgTotal')) || 0;
    } catch { total = 0; }
    total += 1;
    try {
      await this.ctx.storage.put('msgTotal', total);
    } catch { /* تجاهل */ }

    // الذاكرة الدائمة (تخزين Durable Object — تبقى بعد إعادة التشغيل والنشر)
    let history = (await this.ctx.storage.get('history')) || [];
    // إن كانت ذاكرة الخادم فارغة والعميل أرسل سجله المحلي، نبدأ منه
    if (history.length === 0 && Array.isArray(clientHistory)) {
      history = clientHistory
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-MAX_STORED);
    }
    history.push({ role: 'user', content: text });
    history = history.slice(-MAX_STORED);
    await this.ctx.storage.put('history', history);

    // مخطط D1 مرة واحدة لكل عزل (فشله لا يوقف الدردشة)
    if (this.env.ROUKS_DB && !this.schemaReady) {
      try {
        await ensureSchema(this.env);
        this.schemaReady = true;
      } catch { /* تعمل الأدوات بلا D1 مع رسالة ودية */ }
    }

    // سياق الذاكرة الطويلة (حقائق + ملخص) — فشلها لا يوقف الدردشة
    let memoryBlock = '';
    if (this.env.ROUKS_DB) {
      try {
        const [facts, summary] = await Promise.all([
          dbGetFacts(this.env, this.userId),
          dbGetSummary(this.env, this.userId),
        ]);
        const parts = [];
        if (summary) parts.push(`ملخص المحادثات السابقة: ${summary}`);
        if (facts.length) parts.push(`حقائق محفوظة عن المستخدم:\n- ${facts.join('\n- ')}`);
        memoryBlock = parts.join('\n');
      } catch { memoryBlock = ''; }
    }

    const systemContent = SYSTEM_PROMPT + (memoryBlock ? `\n\n${memoryBlock}` : '');
    const baseMessages = [
      { role: 'system', content: systemContent },
      ...history.slice(-MAX_CONTEXT),
    ];

    try {
      const reply = await this.runToolLoop(baseMessages, server, legacy);
      history.push({ role: 'assistant', content: reply });
      history = history.slice(-MAX_STORED);
      await this.ctx.storage.put('history', history);
      this.sendReply(server, reply, legacy);
      // التلخيص بعد الرد — لا يؤخر المستخدم
      const summarize = this.maybeSummarize(total).catch(() => {});
      if (this.ctx.waitUntil) this.ctx.waitUntil(summarize);
    } catch {
      this.sendError(server, 'تعذر الحصول على رد، حاول مجدداً.', legacy);
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const userId = url.searchParams.get('user') || 'default-user';
    const id = env.ROUKS_AGENT.idFromName(userId);
    return env.ROUKS_AGENT.get(id).fetch(request);
  },
};
