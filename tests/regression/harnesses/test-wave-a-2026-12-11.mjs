// حزام محاكاة موجة أ (بنود 1،2،5،6) — Rouks 2026-12-11
// تشغيل: node files/test-wave-a-2026-12-11.mjs
// يختبر ملف العامل المنشور بعينه (نسخة .mjs مؤقتة من البايتات نفسها،
// يُطبع هاشها) بمزوّدات مبرمجة وD1 حقيقية عبر SQLite محلية.
// صفر توليد بمفاتيح حقيقية: كل المفاتيح هنا وهمية للاختبار فقط.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'rouks-worker-v2.js'));
console.log('worker sha256:', createHash('sha256').update(src).digest('hex'),
  'bytes:', src.length);
const tmp = mkdtempSync(join(tmpdir(), 'rouks-wave-a-'));
const modPath = join(tmp, 'worker.mjs');
writeFileSync(modPath, src);
let importSeq = 0;
const freshWorker = () => import(`${modPath}?v=${++importSeq}`);

// ---------- بنية وهمية ----------
class FakeD1 {
  constructor() { this.db = new DatabaseSync(':memory:'); }
  prepare(sql) {
    const db = this.db;
    const stmt = {
      binds: [],
      bind(...a) { this.binds = a; return this; },
      async first() {
        const row = db.prepare(sql).get(...this.binds);
        return row === undefined ? null : row;
      },
      async all() { return { results: db.prepare(sql).all(...this.binds) }; },
      async run() {
        const r = db.prepare(sql).run(...this.binds);
        return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
      },
    };
    return stmt;
  }
  count(key) {
    try {
      const r = this.db.prepare('SELECT count FROM global_limits WHERE day=?').get(key);
      return r ? r.count : 0;
    } catch { return 0; }
  }
}
function fakeCtx(storageMap = new Map()) {
  return {
    storage: {
      async get(k) { return storageMap.get(k); },
      async put(k, v) { storageMap.set(k, v); },
      async delete(k) { storageMap.delete(k); },
    },
    blockConcurrencyWhile(fn) { this._ready = fn(); },
    waitUntil() {},
    _map: storageMap,
  };
}
class FakeSocket {
  constructor() { this.sent = []; this.listeners = {}; this.closed = false; }
  accept() {}
  addEventListener(ev, fn) { this.listeners[ev] = fn; }
  send(data) { this.sent.push(data); }
  close() { this.closed = true; }
  async message(data) { await this.listeners.message({ data }); }
}
let ipSeq = 0;
// Node يرفض Response بحالة 101 (خاصة بـ Workers) — shim للأداة فقط.
const RealResponse = globalThis.Response;
globalThis.Response = class extends RealResponse {
  constructor(body, init = {}) {
    if (init.status === 101) { super(null, { status: 200 }); this._ws101 = true; }
    else super(body, init);
  }
};
function makeEnv(W, opts = {}) {
  const agents = new Map();
  const gateStorage = new Map();
  const gate = new W.RouksConnGate(fakeCtx(gateStorage), {});
  const env = {
    AGENT_TOKEN: 'test-token-wave-a',
    ROUKS_DB: opts.noDb ? undefined : new FakeD1(),
    AI: { run: opts.aiRun || (async () => ({ response: 'رد Workers AI' })) },
    ROUKS_AGENT: {
      idFromName: (n) => n,
      get: (id) => {
        if (!agents.has(id)) agents.set(id, new W.RouksAgent(fakeCtx(), env));
        const agent = agents.get(id);
        return { fetch: (req) => agent.fetch(req), _agent: agent };
      },
    },
    ROUKS_CONN_GATE: opts.noGate ? undefined : {
      idFromName: (n) => n,
      get: () => opts.gateThrows
        ? { fetch: async () => { throw new Error('GATE_DOWN'); } }
        : { fetch: (u, init) => gate.fetch(new Request(u, init)) },
    },
    _agents: agents, _gate: gate, _gateStorage: gateStorage,
  };
  if (opts.groq) env.GROQ_API_KEY = 'test-groq-key';
  if (opts.gemini) env.GEMINI_API_KEY = 'test-gemini-key';
  if (opts.owner) env.OWNER_USER_ID = opts.owner;
  if (opts.noAuth) delete env.AGENT_TOKEN;
  return env;
}
// اتصال دردشة كامل عبر العامل (بوابة اتصالات + DO + رسالة واحدة)
async function chat(W, env, userId, text, token = 'test-token-wave-a') {
  globalThis.WebSocketPair = function () {
    return { client: new FakeSocket(), server: new FakeSocket() };
  };
  const req = new Request(`https://rouks.test/?user=${encodeURIComponent(userId)}`, {
    headers: { Upgrade: 'websocket', 'CF-Connecting-IP': `10.0.${(ipSeq >> 8) & 255}.${ipSeq++ & 255}` },
  });
  const res = await W.default.fetch(req, env);
  if (!res._ws101) return { status: res.status, text: await res.text() };
  const agent = env._agents.get(userId);
  if (agent) agent.lastMessageAt = 0; // تجاوز حد ثانيتين داخل المحاكاة فقط
  const server = [...agent.sessions].find((x) => !x._used);
  server._used = true;
  await server.message(JSON.stringify({ type: 'chat', text, token }));
  const frames = server.sent.map((f) => { try { return JSON.parse(f); } catch { return { raw: f }; } });
  const reply = frames.find((f) => f.type === 'reply');
  const error = frames.find((f) => f.type === 'error');
  return { status: 101, text: reply ? reply.text : (error ? `ERROR:${error.message}` : ''), frames };
}

// ---------- شبكة مبرمجة ----------
let net = null;
function installNet(handlers) {
  net = { calls: [], handlers };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    const body = init.body ? JSON.parse(init.body) : null;
    net.calls.push({ url: u, body });
    for (const [match, fn] of handlers) {
      if (u.includes(match)) return fn(u, body, init);
    }
    throw new Error('UNMOCKED_FETCH ' + u);
  };
}
const jsonRes = (obj, status = 200) => new Response(JSON.stringify(obj),
  { status, headers: { 'content-type': 'application/json' } });
const dohOk = ['cloudflare-dns.com', (u) => jsonRes({
  Answer: [{ type: 1, data: u.includes('rebind') ? '127.0.0.1' : '93.184.216.34' }],
})];
const groqText = (text) => ['api.groq.com', () => jsonRes({
  choices: [{ message: { content: text } }],
})];
const groqTool = (name, args) => ['api.groq.com', () => jsonRes({
  choices: [{ message: { content: '', tool_calls: [{ function: { name, arguments: JSON.stringify(args) } }] } }],
})];
const ddgOk = ['lite.duckduckgo.com', () => new Response(
  `<a class="result-link" href="//duckduckgo.com/l/?uddg=${encodeURIComponent('https://news.example/today')}">خبر اليوم</a>`
  + '<table><tr><td class="result-snippet">سعر الذهب اليوم 100 وحدة بحسب المصدر.</td></tr></table>',
  { status: 200 })];
const ddgEmpty = ['lite.duckduckgo.com', () => new Response('<html>لا نتائج</html>', { status: 200 })];
const geminiFail = ['generativelanguage.googleapis.com', () => jsonRes({ error: 'quota' }, 429)];

// ---------- عدّاد فحوصات ----------
let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, extra); }
}

// ================= بند 5: بوابة اتصالات وحيدة =================
console.log('== بند 5: عدّاد اتصالات DO وحيد ==');
{
  const W = await freshWorker();
  const env = makeEnv(W);
  const results = await Promise.all(Array.from({ length: 200 }, () =>
    env._gate.fetch(new Request('https://conn-gate/claim', { method: 'POST' }))
      .then((r) => r.json())));
  check('200 محاولة متزامنة ← 90 مقبولة بالضبط',
    results.filter((r) => r.allowed).length === 90,
    `got ${results.filter((r) => r.allowed).length}`);
  check('110 مرفوضة', results.filter((r) => !r.allowed).length === 110);
  // إخلاء وإعادة إنشاء بنفس التخزين: العدّ يستمر لا يتصفر
  const gate2 = new W.RouksConnGate(fakeCtx(env._gateStorage), {});
  await gate2.ctx._ready;
  const after = await (await gate2.fetch(
    new Request('https://conn-gate/claim', { method: 'POST' }))).json();
  check('بعد إعادة الإنشاء العدّ مستمر ومرفوض (محفوظ عند السقف+1)',
    after.count > 90 && after.allowed === false, JSON.stringify(after));
  const bad = await env._gate.fetch(new Request('https://conn-gate/other'));
  check('مسار غير claim مرفوض 404', bad.status === 404);
}
{
  // عطل البوابة: سقوط لعدّاد عزل بنفس السقف، أحمد لا يُقفل والفيضان محدود
  const W = await freshWorker();
  installNet([groqText('مرحباً')]);
  const env = makeEnv(W, { groq: true, gateThrows: true });
  let admitted = 0;
  for (let i = 0; i < 200; i++) {
    const r = await chat(W, env, 'flood-' + i, 'سلام');
    if (r.status === 101) admitted++;
  }
  check('بوابة معطلة: فيضان 200 ← 90 اتصالاً بالضبط (عزل)', admitted === 90, `got ${admitted}`);
}
{
  const W = await freshWorker();
  installNet([groqText('مرحباً')]);
  const env = makeEnv(W, { groq: true });
  const r1 = await chat(W, env, 'default-user', 'سلام');
  check('default-user مرفوض قبل DO (F-03)', r1.status === 400);
  const r2 = await chat(W, env, 'ahmed-device', 'سلام', 'wrong-token');
  check('رمز خاطئ ← unauthorized', r2.text.includes('غير مصرّح'));
  const bridge = await W.default.fetch(new Request('https://rouks.test/bridge/summary'), env);
  check('جسر بلا رمز ← 401', bridge.status === 401);
}

// ================= بند 6: سقوف عادلة =================
console.log('== بند 6: سقوف عادلة ==');
{
  const W = await freshWorker();
  installNet([groqText('جواب')]);
  const env = makeEnv(W, { groq: true });
  // المالك يطالب أولاً بمعرّفه الموثّق
  const own1 = await chat(W, env, 'ahmed-device-uuid', 'سلام');
  check('أول موثّق يطالب بالملكية ويُجاب', own1.text === 'جواب');
  const claim = env.ROUKS_DB.db.prepare('SELECT user_id FROM owner_claim WHERE id=1').get();
  check('الملكية مسجلة لمعرّف أحمد', claim && claim.user_id === 'ahmed-device-uuid');
  const resetGate = () => { env._gate.count = 0; env._gate.bucket = ''; };
  // مهاجم واحد: 60 رسالة ← 50 فقط (تصفير البوابة = مرور دقيقة)
  let attackerOk = 0;
  for (let i = 0; i < 60; i++) {
    const r = await chat(W, env, 'attacker-1', 'سلام');
    if (r.text === 'جواب') attackerOk++;
  }
  check('مهاجم واحد 60 ← 50 بسقف المستخدم', attackerOk === 50, `got ${attackerOk}`);
  resetGate();
  // تدوير معرّفات: تجمع غير المالكين 150 كحد كلي
  let poolOk = attackerOk;
  for (let u = 0; u < 10; u++) {
    resetGate();
    for (let i = 0; i < 30; i++) {
      const r = await chat(W, env, 'rot-' + u, 'سلام');
      if (r.text === 'جواب') poolOk++;
    }
  }
  check('تدوير 10 معرّفات: تجمع غير المالكين = 150 بالضبط', poolOk === 150, `got ${poolOk}`);
  resetGate();
  // أحمد بعد استنزاف التجمع: حصته المحفوظة تعمل
  let ownerOk = 0;
  for (let i = 0; i < 20; i++) {
    const r = await chat(W, env, 'ahmed-device-uuid', 'سلام');
    if (r.text === 'جواب') ownerOk++;
  }
  check('المالك بعد تجويع التجمع: 20/20 تُجاب', ownerOk === 20, `got ${ownerOk}`);
  const day = new Date().toISOString().slice(0, 10);
  check('العدّاد العالمي = المقبول فقط (171) لا يتضخم بالرفض',
    env.ROUKS_DB.count(day) === 171, `got ${env.ROUKS_DB.count(day)}`);
  // تكيف: إشارات حصة ≥10 تصفّر التجمع ولا تمس المالك
  env.ROUKS_DB.db.prepare(
    'INSERT INTO global_limits(day,count) VALUES(?,10) ON CONFLICT(day) DO UPDATE SET count=10')
    .run('quota:' + day);
  resetGate();
  const newUser = await chat(W, env, 'late-user', 'سلام');
  check('إشارات حصة 10: غير مالك جديد مرفوض (تجمع 0)',
    newUser.text.includes('حد الرسائل'));
  const ownerLate = await chat(W, env, 'ahmed-device-uuid', 'سلام');
  check('إشارات حصة 10: المالك ما زال يُجاب', ownerLate.text === 'جواب');
}
{
  // سباق تجمع بالتوازي: 200 مستخدم متزامن ← 150 بالضبط
  const W = await freshWorker();
  installNet([groqText('جواب')]);
  const env = makeEnv(W, { groq: true, owner: 'the-owner' });
  await chat(W, env, 'the-owner', 'سلام'); // تثبيت مالك
  env._gate.count = -10000; // عزل سقف الاتصالات/دقيقة عن اختبار التجمع اليومي
  const rs = await Promise.all(Array.from({ length: 200 }, (_, i) =>
    chat(W, env, 'conc-' + i, 'سلام')));
  const ok = rs.filter((r) => r.text === 'جواب').length;
  check('200 غير مالك متزامن ← 150 بالضبط (ذرّية مشروطة)', ok === 150, `got ${ok}`);
}
{
  // بلا مصادقة: سلوك انتقالي عالمي فقط، لا مطالبة ملكية
  const W = await freshWorker();
  installNet([groqText('جواب')]);
  const env = makeEnv(W, { groq: true, noAuth: true });
  const r = await chat(W, env, 'anyone', 'سلام', '');
  check('وضع مفتوح انتقالي يعمل بلا مطالبة', r.text === 'جواب');
  let rows = 0;
  try { rows = env.ROUKS_DB.db.prepare('SELECT COUNT(*) c FROM owner_claim').get().c; } catch {}
  check('لا مطالبة ملكية بلا مصادقة', rows === 0);
}

// ================= بند 1: جلب عبر Gemini =================
console.log('== بند 1: fetch_url عبر Gemini ==');
const geminiUrlOk = ['generativelanguage.googleapis.com', (u, body) => {
  if (body.tools && body.tools[0].url_context !== undefined) {
    return jsonRes({ candidates: [{
      content: { parts: [{ text: 'نص الصفحة المستخرج: العنوان والمحتوى.' }] },
      urlContextMetadata: { urlMetadata: [{
        retrievedUrl: 'https://example.com/page',
        urlRetrievalStatus: 'URL_RETRIEVAL_STATUS_SUCCESS',
      }] },
    }] });
  }
  return jsonRes({ error: 'unexpected' }, 400);
}];
{
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([dohOk, geminiUrlOk,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [{ function: { name: 'fetch_url', arguments: '{"url":"https://example.com/page"}' } }] } }] })
        : jsonRes({ choices: [{ message: { content: 'ملخص الصفحة' } }] });
    }],
    ['example.com', () => new Response('<html>مباشر</html>', { status: 200 })],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'اقرأ https://example.com/page ولخّصه');
  check('جلب Gemini أساسياً وجواب نهائي', r.text === 'ملخص الصفحة', r.text);
  check('الجلب المباشر لم يُستخدم عند نجاح Gemini',
    !net.calls.some((c) => c.url === 'https://example.com/page'));
  check('طلب Gemini حمل url_context',
    net.calls.some((c) => c.body && c.body.tools && c.body.tools[0].url_context !== undefined));
}
{
  // فشل Gemini ← احتياطي مباشر محروس يعمل
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([dohOk, geminiFail,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [{ function: { name: 'fetch_url', arguments: '{"url":"https://example.com/page"}' } }] } }] })
        : jsonRes({ choices: [{ message: { content: 'من المباشر' } }] });
    }],
    ['example.com', () => new Response('<html><body>محتوى مباشر</body></html>', { status: 200 })],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'اقرأ https://example.com/page');
  check('فشل Gemini ← جلب مباشر احتياطي', r.text === 'من المباشر', r.text);
  check('المباشر جلب فعلاً بعد الفشل',
    net.calls.some((c) => c.url === 'https://example.com/page'));
}
{
  // مضيف خاص: لا Gemini ولا مباشر
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([dohOk, geminiUrlOk,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [{ function: { name: 'fetch_url', arguments: '{"url":"http://127.0.0.1/admin"}' } }] } }] })
        : jsonRes({ choices: [{ message: { content: 'حُظر' } }] });
    }],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'اقرأ الرابط');
  check('مضيف خاص محظور قبل Gemini والمباشر',
    !net.calls.some((c) => c.url.includes('generativelanguage'))
    && !net.calls.some((c) => c.url.includes('127.0.0.1')), r.text);
}
{
  // rebinding: اسم عام يحل لخاص ← حظر قبل أي جلب
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([dohOk, geminiUrlOk,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [{ function: { name: 'fetch_url', arguments: '{"url":"https://rebind.example/x"}' } }] } }] })
        : jsonRes({ choices: [{ message: { content: 'حُظر' } }] });
    }],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  await chat(W, env, 'o1', 'اقرأ الرابط');
  check('rebinding محظور بـ DoH قبل Gemini',
    !net.calls.some((c) => c.url.includes('generativelanguage')));
}
{
  // بيانات استرجاع غير مؤكدة من Gemini ← سقوط للمباشر لا ادعاء
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([dohOk,
    ['generativelanguage.googleapis.com', () => jsonRes({ candidates: [{
      content: { parts: [{ text: 'ادعاء بلا جلب' }] },
    }] })],
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [{ function: { name: 'fetch_url', arguments: '{"url":"https://example.com/page"}' } }] } }] })
        : jsonRes({ choices: [{ message: { content: 'تحقق مباشر' } }] });
    }],
    ['example.com', () => new Response('<html>حقيقي</html>', { status: 200 })],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'اقرأ https://example.com/page');
  check('Gemini بلا تأكيد استرجاع ← مباشر', r.text === 'تحقق مباشر'
    && net.calls.some((c) => c.url === 'https://example.com/page'));
}

// ================= بند 2: استرجاع أولاً =================
console.log('== بند 2: إجابة من الاسترجاع أولاً ==');
{
  // نموذج يتجاهل الإجبار ويجيب من رأسه ← بوابة خادمية تبحث ثم تركيب
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([ddgOk,
    ['api.groq.com', (u, body) => {
      groqCalls++;
      if (groqCalls === 1) {
        check('tool_choice قسري web_search عند Groq',
          body.tool_choice && body.tool_choice.function
          && body.tool_choice.function.name === 'web_search',
          JSON.stringify(body.tool_choice));
        return jsonRes({ choices: [{ message: { content: 'سعر مخترع 999' } }] });
      }
      return jsonRes({ choices: [{ message: { content: 'سعر الذهب اليوم 100 وحدة [1].' } }] });
    }],
  ]);
  const env = makeEnv(W, { groq: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما سعر الذهب اليوم؟');
  check('بحث خادمي قبل الجواب رغم تجاهل النموذج',
    net.calls.some((c) => c.url.includes('duckduckgo')));
  check('الجواب المخترع الأول لم يصل المستخدم', !r.text.includes('999'), r.text);
  check('استشهاد ظاهر خادمي بالمصدر', r.text.includes('المصادر:')
    && r.text.includes('https://news.example/today'), r.text);
  check('ادعاء حساس بلا مفتاح Gemini: تعذر الفحص معلن',
    r.text.includes('لم يُجرَ فحص متقاطع'), r.text);
}
{
  // بلا مصدر صالح ← لا أعرف، لا اختراع
  const W = await freshWorker();
  installNet([ddgEmpty, geminiFail, groqText('إجابة مخترعة من النموذج')]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما آخر أخبار السودان اليوم؟');
  check('بلا مصدر صالح ← لا أعرف خادمية', r.text.startsWith('لا أعرف'), r.text);
  check('نص النموذج المخترع محجوب', !r.text.includes('مخترعة'));
}
{
  // حقيقة ثابتة: لا بحث قسري
  const W = await freshWorker();
  installNet([ddgOk, groqText('عاصمة السودان الخرطوم.')]);
  const env = makeEnv(W, { groq: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما عاصمة السودان؟');
  check('حقيقة ثابتة بلا بحث', r.text.includes('الخرطوم')
    && !net.calls.some((c) => c.url.includes('duckduckgo')));
}
{
  // فحص متقاطع متفق: مسودة Groq ومدقق Gemini
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([ddgOk, geminiFail,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: 'سعر الذهب 100 [1].' } }] })
        : jsonRes({ choices: [{ message: { content: 'سعر الذهب اليوم 100 وحدة [1].' } }] });
    }],
  ]);
  // Gemini للبحث يفشل (429) فيسقط DDG؛ للفحص نحتاج نجاحاً: معالج مخصص
  installNet([ddgOk,
    ['generativelanguage.googleapis.com', (u, body) => {
      const txt = JSON.stringify(body);
      if (txt.includes('مدقق حقائق')) {
        return jsonRes({ candidates: [{ content: { parts: [{ text: '{"agree":true,"note":"مدعوم"}' }] } }] });
      }
      return jsonRes({ error: 'quota' }, 429); // تأريض بحث غير متاح
    }],
    ['api.groq.com', () => {
      groqCalls++;
      return jsonRes({ choices: [{ message: { content: 'سعر الذهب اليوم 100 وحدة [1].' } }] });
    }],
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما سعر الذهب اليوم؟');
  check('فحص متقاطع متفق معلن', r.text.includes('فحص متقاطع (Gemini): متفق'), r.text);
}
{
  // فحص متقاطع مختلف
  const W = await freshWorker();
  installNet([ddgOk,
    ['generativelanguage.googleapis.com', (u, body) => {
      if (JSON.stringify(body).includes('مدقق حقائق')) {
        return jsonRes({ candidates: [{ content: { parts: [{ text: '{"agree":false,"note":"الرقم غير مدعوم"}' }] } }] });
      }
      return jsonRes({ error: 'quota' }, 429);
    }],
    groqText('سعر الذهب اليوم 100 وحدة [1].'),
  ]);
  const env = makeEnv(W, { groq: true, gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما سعر الذهب اليوم؟');
  check('فحص متقاطع مختلف ← تنبيه ظاهر', r.text.includes('غير متفق تماماً'), r.text);
}
{
  // إجبار Gemini: toolConfig ANY
  const W = await freshWorker();
  let gemCalls = 0;
  installNet([ddgOk,
    ['generativelanguage.googleapis.com', (u, body) => {
      gemCalls++;
      const txt = JSON.stringify(body);
      if (txt.includes('google_search')) return jsonRes({ error: 'quota' }, 429);
      if (gemCalls === 1) {
        check('Gemini toolConfig mode=ANY web_search',
          body.toolConfig && body.toolConfig.functionCallingConfig.mode === 'ANY'
          && body.toolConfig.functionCallingConfig.allowedFunctionNames[0] === 'web_search',
          JSON.stringify(body.toolConfig));
        return jsonRes({ candidates: [{ content: { parts: [{ text: 'جواب بلا بحث' }] } }] });
      }
      return jsonRes({ candidates: [{ content: { parts: [{ text: 'طقس اليوم مشمس [1].' }] } }] });
    }],
  ]);
  const env = makeEnv(W, { gemini: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما طقس اليوم؟');
  check('Gemini تجاهل الإجبار ← بوابة خادمية بحثت وركّبت',
    r.text.includes('مشمس') && r.text.includes('المصادر:'), r.text);
}
{
  // DLP: سؤال جارٍ يحمل رقماً خاصاً من التاريخ ← بحث محظور ولا تسريب
  const W = await freshWorker();
  installNet([ddgOk, groqText('جواب')]);
  const env = makeEnv(W, { groq: true, owner: 'o1' });
  await chat(W, env, 'o1', 'رقمي الخاص 123456789 احفظه في ذهنك');
  const r = await chat(W, env, 'o1', 'ما سعر الذهب اليوم لرقم 123456789؟');
  check('DLP يحظر بحثاً يحمل بيانات خاصة ← لا أعرف',
    r.text.startsWith('لا أعرف'), r.text);
  check('الرقم الخاص لم يخرج لأي بحث',
    !net.calls.some((c) => decodeURIComponent(c.url).includes('123456789')));
}
{
  // دفعة خاصة+خارجية (W-02) تبقى محظورة في غير الاسترجاع
  const W = await freshWorker();
  let groqCalls = 0;
  installNet([ddgOk,
    ['api.groq.com', () => {
      groqCalls++;
      return groqCalls === 1
        ? jsonRes({ choices: [{ message: { content: '', tool_calls: [
          { function: { name: 'notes', arguments: '{"action":"list"}' } },
          { function: { name: 'web_search', arguments: '{"query":"شيء"}' } },
        ] } }] })
        : jsonRes({ choices: [{ message: { content: 'أجبت من المتاح' } }] });
    }],
  ]);
  const env = makeEnv(W, { groq: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'اعرض ملاحظاتي وابحث');
  check('W-02: خاصة+خارجية في دفعة ← لا بحث خارجي',
    !net.calls.some((c) => c.url.includes('duckduckgo')), r.text);
}

{
  // حساس بلا استرجاع (علاج) ← فحص متقاطع أيضاً، وتعذره معلن
  const W = await freshWorker();
  installNet([groqText('خذ هذا الدواء مرتين يومياً.')]);
  const env = makeEnv(W, { groq: true, owner: 'o1' });
  const r = await chat(W, env, 'o1', 'ما علاج الصداع؟');
  check('حساس غير استرجاعي: تعذر الفحص معلن لا مخفي',
    r.text.includes('لم يُجرَ فحص متقاطع'), r.text);
}

console.log(`\nالنتيجة: ${pass} ناجح، ${fail} فاشل`);
process.exit(fail ? 1 : 0);
