// ============================================================
// Rouks Agent — v2 (أدوات + ذاكرة طويلة المدى)
// ============================================================
// ما الجديد عن v1 (rouks-worker-fixed.js — كل ما فيه محفوظ):
//   - حلقة أدوات: النموذج يرجع {"tool": "...", "args": {...}} فينفذها
//     العامل ويعيد النتيجة للنموذج (3 جولات كحد أقصى لكل رسالة).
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
//   - لحظة ضبط السر يحتاج العميل إرسال ?token=؛ وحينها يُحذف الوضع الانتقالي.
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
//   - حين يُضبط AGENT_TOKEN: أرسل ?token= مع الاتصال (وإلا 401).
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
  if (!obj || typeof obj.tool !== 'string') return null;
  const args = obj.args && typeof obj.args === 'object' ? obj.args : {};
  return { tool: obj.tool, args };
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

async function callModel(env, messages) {
  try {
    const res = await withTimeout(
      env.AI.run(PRIMARY_MODEL, { messages }),
      AI_TIMEOUT_MS
    );
    const text = res && typeof res.response === 'string' ? res.response.trim() : '';
    if (text) return text;
    throw new Error('EMPTY_REPLY');
  } catch (err) {
    // الاحتياطي يعمل فقط إن وُجد المفتاح — وإلا ينتشر الخطأ الأصلي.
    if (env.GEMINI_API_KEY) return callGemini(env, messages);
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
    const configuredToken = this.env.AGENT_TOKEN;
    if (configuredToken) {
      const token = url.searchParams.get('token');
      if (!token || token !== configuredToken) {
        return new Response('Unauthorized', { status: 401 });
      }
    }
    this.userId = safeUserId(url.searchParams.get('user'));
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Rouks Agent is running.', { status: 200 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.sessions.add(server);

    server.addEventListener('message', async (event) => {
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
  sendError(server, message, legacy = false) {
    try {
      server.send(legacy ? message : JSON.stringify({ type: 'error', message }));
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
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const out = await callModel(this.env, msgs);
      const call = tryParseToolCall(out);
      if (!call) return out; // رد نصي نهائي
      if (!legacy) {
        try {
          server.send(JSON.stringify({ type: 'tool', tool: call.tool }));
        } catch { /* تجاهل — إشعار عرض اختياري */ }
      }
      const result = await runTool(this.env, this.userId, call.tool, call.args);
      if (round === MAX_TOOL_ROUNDS - 1) {
        return `نفذت الأداة «${call.tool}» وهذه نتيجتها:\n${result}`;
      }
      msgs.push({ role: 'assistant', content: out });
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
    const summary = await callModel(this.env, [
      {
        role: 'system',
        content: 'لخّص المحادثة التالية في 3-5 أسطر قصيرة بالعربية السودانية، واحتفظ فقط بالحقائق الثابتة عن المستخدم وتفضيلاته وما يهم مستقبلاً. لا تضف شيئاً غير موجود في المحادثة.',
      },
      {
        role: 'user',
        content: `${prev ? `الملخص السابق:\n${prev}\n\n` : ''}المحادثة:\n${convo}`,
      },
    ]);
    await dbSaveSummary(this.env, this.userId, summary.trim().slice(0, 2000));
    await this.ctx.storage.put('summaryAt', total);
  }

  async handleMessage(server, raw) {
    // بروتوكول مزدوج: JSON {text} للعميل الجديد، ونص خام للعميل الحالي في المستودع.
    const rawStr = typeof raw === 'string' ? raw : '';
    let legacy = false;
    let text = '';
    let clientHistory = null;
    try {
      const data = JSON.parse(rawStr);
      if (data && typeof data.text === 'string' && data.text.trim()) {
        text = data.text.trim();
        if (Array.isArray(data.history)) clientHistory = data.history;
      } else {
        legacy = true;
        text = rawStr.trim();
      }
    } catch {
      legacy = true;
      text = rawStr.trim();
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
      // رسالة المستخدم محفوظة أصلاً؛ نرسل خطأ عاماً دون تسريب تفاصيل داخلية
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
