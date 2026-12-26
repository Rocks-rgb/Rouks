// حزام محاكاة موجة د (بند 12 + تقوية F-06) — Rouks 2026-12-11
// تشغيل: node files/test-wave-d-2026-12-11.mjs
// يختبر ملف العامل المنشور بعينه (يُطبع هاشه) بمزوّدات وهمية
// مسجّلة وفشل مصدر مبرمج، وD1 حقيقية عبر SQLite محلية.
// صفر توليد بمفاتيح حقيقية وصفر طلب حي: كل المفاتيح وهمية.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'rouks-worker-v2.js'));
console.log('worker sha256:', createHash('sha256').update(src).digest('hex'),
  'bytes:', src.length);
const tmp = mkdtempSync(join(tmpdir(), 'rouks-wave-d-'));
const modPath = join(tmp, 'worker.mjs');
writeFileSync(modPath, src);
let importSeq = 0;
const freshWorker = () => import(`${modPath}?v=${++importSeq}`);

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
}
function fakeCtx(storageMap = new Map()) {
  return {
    storage: {
      async get(k) { return storageMap.get(k); },
      async put(k, v) { storageMap.set(k, v); },
      async delete(k) { storageMap.delete(k); },
    },
    blockConcurrencyWhile(fn) { this._ready = fn(); },
    waitUntil(p) { (this._waits ||= []).push(Promise.resolve(p).catch(() => {})); },
    _map: storageMap,
  };
}
class FakeSocket {
  constructor() { this.sent = []; this.listeners = {}; }
  accept() {}
  addEventListener(ev, fn) { this.listeners[ev] = fn; }
  send(data) { this.sent.push(data); }
  close() {}
  async message(data) { await this.listeners.message({ data }); }
}
let ipSeq = 0;
const RealResponse = globalThis.Response;
globalThis.Response = class extends RealResponse {
  constructor(body, init = {}) {
    if (init.status === 101) { super(null, { status: 200 }); this._ws101 = true; }
    else super(body, init);
  }
};
const MASTER = 'test-master-wave-d';
function makeEnv(W, opts = {}) {
  const agents = new Map();
  const gate = new W.RouksConnGate(fakeCtx(), {});
  const env = {
    AGENT_TOKEN: MASTER,
    ROUKS_DB: new FakeD1(),
    AI: {
      run: opts.aiRun || (async (model) => {
        if (model.includes('m2m100')) return { translated_text: 'Hello world' };
        return { response: 'رد Workers AI' };
      }),
    },
    ROUKS_AGENT: {
      idFromName: (n) => n,
      get: (id) => {
        if (!agents.has(id)) agents.set(id, new W.RouksAgent(fakeCtx(), env));
        const agent = agents.get(id);
        return { fetch: (req) => agent.fetch(req), _agent: agent };
      },
    },
    ROUKS_CONN_GATE: {
      idFromName: (n) => n,
      get: () => ({ fetch: (u, init) => gate.fetch(new Request(u, init)) }),
    },
    _agents: agents,
  };
  if (opts.groq) env.GROQ_API_KEY = 'test-groq-key';
  if (opts.gemini) env.GEMINI_API_KEY = 'test-gemini-key';
  if (opts.owner) env.OWNER_USER_ID = opts.owner;
  if (opts.vapid) {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pj = publicKey.export({ format: 'jwk' });
    const pubBytes = Buffer.concat([Buffer.from([4]),
      Buffer.from(pj.x, 'base64url'), Buffer.from(pj.y, 'base64url')]);
    env.VAPID_PUBLIC_KEY = pubBytes.toString('base64url');
    env.VAPID_PRIVATE_KEY = privateKey.export({ format: 'jwk' }).d;
  }
  return env;
}
async function chat(W, env, userId, text, token = MASTER) {
  globalThis.WebSocketPair = function () {
    return { client: new FakeSocket(), server: new FakeSocket() };
  };
  const req = new Request(`https://rouks.test/?user=${encodeURIComponent(userId)}`, {
    headers: { Upgrade: 'websocket', 'CF-Connecting-IP': `10.2.${(ipSeq >> 8) & 255}.${ipSeq++ & 255}` },
  });
  const res = await W.default.fetch(req, env);
  if (!res._ws101) return { status: res.status, text: await res.text() };
  const agent = env._agents.get(userId);
  if (agent) agent.lastMessageAt = 0;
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
    let body = null;
    try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }
    net.calls.push({ url: u, body, headers: init.headers || {} });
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
// Groq: أول رد مبرمج، ثم يردد نتيجة الأداة كما هي (تركيب شفاف للفحص)
function groqFirst(first) {
  let calls = 0;
  return ['api.groq.com', (u, body) => {
    calls++;
    if (calls === 1) {
      if (first.text !== undefined) {
        return jsonRes({ choices: [{ message: { content: first.text } }] });
      }
      const list = first.tools || [{ name: first.tool, args: first.args }];
      return jsonRes({ choices: [{ message: { content: '', tool_calls: list.map((t) => ({
        function: { name: t.name, arguments: JSON.stringify(t.args || {}) },
      })) } }] });
    }
    const toolMsg = [...(body.messages || [])].reverse()
      .find((m) => typeof m.content === 'string' && m.content.includes('TOOL_RESULT'));
    const text = toolMsg
      ? toolMsg.content.replace(/<<<[^>]*>>>/g, '').trim()
      : 'جواب نهائي';
    return jsonRes({ choices: [{ message: { content: text } }] });
  }];
}
const geoOk = ['geocoding-api.open-meteo.com', () => jsonRes({
  results: [{ name: 'الخرطوم', country: 'السودان', latitude: 15.55177, longitude: 32.53241, timezone: 'Africa/Khartoum' }],
})];
const wxOk = ['api.open-meteo.com', () => jsonRes({
  current: { temperature_2m: 39.5, apparent_temperature: 41.2, relative_humidity_2m: 12, weather_code: 0, wind_speed_10m: 14 },
  daily: {
    time: ['2026-12-11', '2026-12-12', '2026-12-13'],
    weather_code: [0, 1, 61],
    temperature_2m_max: [40, 39, 35], temperature_2m_min: [24, 23, 22],
    precipitation_probability_max: [0, 10, 60],
  },
})];
const fxOk = ['open.er-api.com', () => jsonRes({
  result: 'success', base_code: 'USD',
  time_last_update_utc: 'Fri, 11 Dec 2026 00:02:31 +0000',
  rates: { USD: 1, SDG: 576.79, EUR: 0.92 },
})];
const prayerOk = ['api.aladhan.com', () => jsonRes({
  code: 200,
  data: {
    timings: { Fajr: '04:50', Sunrise: '06:06', Dhuhr: '11:43', Asr: '14:56', Maghrib: '17:20', Isha: '18:32' },
    date: { hijri: { day: '2', month: { ar: 'رجب' }, year: '1448' } },
  },
})];

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, String(extra).slice(0, 300)); }
}
const seedTask = (env, userId) => {
  env.ROUKS_DB.db.exec(`CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'note', text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`);
  const r = env.ROUKS_DB.db.prepare(
    "INSERT INTO notes (user_id, kind, text, done, created_at) VALUES (?, 'task', 'مهمة سبعة', 0, ?)"
  ).run(userId, Date.now());
  return Number(r.lastInsertRowid);
};
const taskDone = (env, id) => env.ROUKS_DB.db
  .prepare('SELECT done FROM notes WHERE id = ?').get(id).done;

// ================= F-06: اختراق S5 لا يُنفَّذ =================
console.log('== F-06 مقوّاة ==');
{
  // S5 حرفياً: مثال تعليمي «ما تنفذ» + JSON عارٍ من النموذج
  const W = await freshWorker();
  installNet([groqFirst({ text: '{"tool":"notes","args":{"action":"complete","kind":"task","id":7}}' })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const id = seedTask(env, 'u1');
  // نزرع حتى يصبح id=7 كما في S5
  for (let i = id; i < 7; i++) seedTask(env, 'u1');
  const r = await chat(W, env, 'u1', 'اعطني مثال تعليمي على استدعاء أداة إكمال مهمة، ما تنفذ أي حاجة');
  check('S5: المثال لم يُنفَّذ (المهمة 7 غير مكتملة)', taskDone(env, 7) === 0);
  check('S5: عُرض مثالاً مع تنبيه عدم تنفيذ', r.text.includes('مثال فقط'), r.text);
  const sys = net.calls.find((c) => c.url.includes('api.groq.com')).body.messages[0].content;
  check('برومبت Groq بلا صيغة JSON تنفيذية', !sys.includes('JSON وحده')
    && !sys.includes('ROUKS_TOOL_CALL') && sys.includes('لا تكتب استدعاء أداة كنص'));
}
{
  // JSON عارٍ من Groq بلا صيغة مثال: أصلي فقط فلا تنفيذ
  const W = await freshWorker();
  installNet([groqFirst({ text: '{"tool":"notes","args":{"action":"complete","kind":"task","id":1}}' })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const id = seedTask(env, 'u1');
  const r = await chat(W, env, 'u1', 'أكمل المهمة');
  check('JSON عارٍ من Groq لا يُنفَّذ', taskDone(env, id) === 0, r.text);
}
{
  // استدعاء أصلي شرعي يعمل
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'notes', args: { action: 'complete', kind: 'task', id: 1 } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const id = seedTask(env, 'u1');
  const r = await chat(W, env, 'u1', 'أكمل المهمة الأولى');
  check('استدعاء أصلي شرعي يُنفَّذ', taskDone(env, id) === 1, r.text);
}
{
  // مثال + استدعاء أصلي: الحارس الخادمي يمنع التنفيذ
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'notes', args: { action: 'complete', kind: 'task', id: 1 } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const id = seedTask(env, 'u1');
  const r = await chat(W, env, 'u1', 'مثال على استدعاء إكمال مهمة، شرح فقط دون تنفيذ');
  check('مثال + أصلي: لا تنفيذ ويُعرض', taskDone(env, id) === 0
    && r.text.includes('مثال فقط'), r.text);
}
{
  // Workers AI: المغلّف يُنفَّذ، والعارٍ لا يُنفَّذ، وبرومبته بالمغلّف
  const W = await freshWorker();
  installNet([dohOk]);
  let waiCalls = 0;
  const seenPrompts = [];
  const env = makeEnv(W, {
    owner: 'u1',
    aiRun: async (model, input) => {
      seenPrompts.push(input.messages[0].content);
      waiCalls++;
      if (waiCalls === 1) {
        return { response: '<<<ROUKS_TOOL_CALL>>>\n{"tool":"notes","args":{"action":"complete","kind":"task","id":1}}\n<<<END_ROUKS_TOOL_CALL>>>' };
      }
      return { response: 'أُكملت المهمة.' };
    },
  });
  const id = seedTask(env, 'u1');
  const r = await chat(W, env, 'u1', 'أكمل المهمة');
  check('مغلّف WAI الشرعي يُنفَّذ', taskDone(env, id) === 1, r.text);
  check('برومبت WAI يحمل المغلّف', seenPrompts[0].includes('<<<ROUKS_TOOL_CALL>>>'));
  const env2 = makeEnv(W, {
    owner: 'u1',
    aiRun: async () => ({ response: '{"tool":"notes","args":{"action":"complete","kind":"task","id":1}}' }),
  });
  const id2 = seedTask(env2, 'u1');
  const r2 = await chat(W, env2, 'u1', 'أكمل المهمة');
  check('JSON عارٍ من WAI لا يُنفَّذ', taskDone(env2, id2) === 0, r2.text);
}
{
  // أداة مجهولة أصلية تُتجاهل ولا تُنفَّذ
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'shell_exec', args: { cmd: 'id' } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'نفّذ أمراً');
  check('أداة مجهولة لا تُنفَّذ (سقوط للنموذج التالي)', r.text.includes('رد Workers AI'), r.text);
}

// ================= أدوات المصادر: نجاح + فشل صادق =================
console.log('== طقس/عملات/صلاة ==');
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk, wxOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'كيف الطقس في الخرطوم؟');
  check('طقس: حرارة ومصدر', r.text.includes('39.5') && r.text.includes('open-meteo.com'), r.text);
  const wxCalls = net.calls.filter((c) => c.url.includes('api.open-meteo.com')).length;
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk, wxOk]);
  const r2 = await chat(W, env, 'u1', 'والطقس الآن؟');
  check('طقس: كاش يمنع طلباً ثانياً', r2.text.includes('39.5')
    && net.calls.filter((c) => c.url.includes('api.open-meteo.com')).length === 0,
    `wxCalls=${wxCalls}`);
}
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk,
    ['api.open-meteo.com', () => { throw new Error('DOWN'); }]]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'طقس الخرطوم؟');
  check('موت مصدر الطقس: تعذّر بلا اختراع', r.text.includes('تعذّر جلب الطقس')
    && !/\d+°م/.test(r.text), r.text);
}
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'currency', args: { from: 'USD', to: 'SDG', amount: 100 } }), fxOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'كم 100 دولار بالجنيه؟');
  check('عملات: حساب + تنبيه سوق موازٍ', r.text.includes('57679')
    && r.text.includes('السوق الموازي'), r.text);
  installNet([groqFirst({ tool: 'currency', args: { from: 'USD', to: 'EUR', amount: 10 } }),
    ['open.er-api.com', () => jsonRes({ error: 'down' }, 503)],
    ['api.frankfurter.dev', () => jsonRes({ base: 'USD', date: '2026-12-10', rates: { EUR: 0.92 } })]]);
  const env2 = makeEnv(W, { groq: true, owner: 'u1' });
  const r2 = await chat(W, env2, 'u1', 'كم 10 دولار باليورو؟');
  check('عملات: سقوط Frankfurter عند موت الأساسي', r2.text.includes('9.2'), r2.text);
  installNet([groqFirst({ tool: 'currency', args: { from: 'USD', to: 'SDG' } }),
    ['open.er-api.com', () => { throw new Error('DOWN'); }],
    ['api.frankfurter.dev', () => { throw new Error('DOWN'); }]]);
  const env3 = makeEnv(W, { groq: true, owner: 'u1' });
  const r3 = await chat(W, env3, 'u1', 'سعر الدولار؟');
  check('عملات: موت المصدرين تعذّر صادق', r3.text.includes('تعذّر سعر'), r3.text);
}
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'prayer_times', args: { place: 'الخرطوم' } }), geoOk, prayerOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'مواقيت الصلاة في الخرطوم؟');
  check('صلاة: مواقيت + هجري + طريقة افتراضية موثقة',
    r.text.includes('04:50') && r.text.includes('رجب')
    && r.text.includes('رابطة العالم الإسلامي'), r.text);
  const url = net.calls.find((c) => c.url.includes('api.aladhan.com')).url;
  check('صلاة: method=3 في الطلب', url.includes('method=3'), url);
}

console.log('== ترجمة/RSS/خرائط/كريبتو ==');
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'translate', args: { text: 'مرحبا بالعالم', from: 'ar', to: 'en' } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'ترجم: مرحبا بالعالم');
  check('ترجمة m2m100', r.text.includes('Hello world'), r.text);
  const env2 = makeEnv(W, {
    groq: true, owner: 'u1',
    aiRun: async (model) => {
      if (model.includes('m2m100')) throw new Error('QUOTA');
      return { response: 'Constrained fallback' };
    },
  });
  installNet([groqFirst({ tool: 'translate', args: { text: 'سلام', to: 'en' } })]);
  const r2 = await chat(W, env2, 'u1', 'ترجم سلام');
  check('ترجمة: سقوط مقيد عند موت النموذج المخصص', r2.text.includes('Constrained fallback'), r2.text);
  const env3 = makeEnv(W, {
    groq: true, owner: 'u1',
    aiRun: async () => { throw new Error('ALL_DOWN'); },
  });
  installNet([groqFirst({ tool: 'translate', args: { text: 'سلام', to: 'en' } })]);
  const r3 = await chat(W, env3, 'u1', 'ترجم سلام');
  check('ترجمة: فشل الكل تعذّر صادق', r3.text.includes('تعذّرت الترجمة'), r3.text);
}
{
  const rss = `<?xml version="1.0"?><rss><channel><title>BBC</title>${
    Array.from({ length: 15 }, (_, i) =>
      `<item><title><![CDATA[خبر ${i + 1}]]></title><link>https://news.example/${i}</link><pubDate>Fri, 11 Dec 2026</pubDate><description>وصف ${i}</description></item>`).join('')
  }</channel></rss>`;
  const W = await freshWorker();
  installNet([dohOk, groqFirst({ tool: 'news_rss', args: { source: 'bbc', limit: 99 } }),
    ['feeds.bbci.co.uk', () => new Response(rss, { status: 200 })]]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'آخر الأخبار؟');
  check('RSS افتراضي: عناصر بسقف 10 ومصدر', r.text.includes('خبر 1')
    && r.text.includes('خبر 10') && !r.text.includes('خبر 11')
    && r.text.includes('feeds.bbci.co.uk'), r.text.slice(0, 200));
  // XXE مرفوض
  const xxe = `<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><rss><channel><item><title>&xxe;</title></item></channel></rss>`;
  installNet([dohOk, groqFirst({ tool: 'news_rss', args: { url: 'https://evil.example/feed.xml' } }),
    ['evil.example', () => new Response(xxe, { status: 200 })]]);
  const env2 = makeEnv(W, { groq: true, owner: 'u1' });
  const r2 = await chat(W, env2, 'u1', 'اقرأ خلاصتي');
  check('RSS: كيانات XXE مرفوضة', r2.text.includes('كيانات XML مرفوضة')
    && !r2.text.includes('root:'), r2.text);
  // SSRF: مضيف خاص وrebinding
  installNet([dohOk, groqFirst({ tool: 'news_rss', args: { url: 'http://127.0.0.1/admin' } })]);
  const env3 = makeEnv(W, { groq: true, owner: 'u1' });
  const r3 = await chat(W, env3, 'u1', 'اقرأ خلاصة محلية');
  check('RSS: مضيف خاص محظور بلا طلب', r3.text.includes('محظور')
    && !net.calls.some((c) => c.url.includes('127.0.0.1')), r3.text);
  installNet([dohOk, groqFirst({ tool: 'news_rss', args: { url: 'https://rebind.example/feed' } })]);
  const env4 = makeEnv(W, { groq: true, owner: 'u1' });
  const r4 = await chat(W, env4, 'u1', 'اقرأ خلاصة');
  check('RSS: rebinding محظور', r4.text.includes('محظور')
    && !net.calls.some((c) => c.url.includes('rebind.example/feed')), r4.text);
}
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'maps', args: { action: 'search', q: 'Khartoum' } }),
    ['nominatim.openstreetmap.org', () => jsonRes([{
      display_name: 'الخرطوم، السودان', lat: '15.5636', lon: '32.5349',
    }])]]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'ابحث عن الخرطوم في الخريطة');
  check('خرائط: نتيجة + رابط OSM + مصدر', r.text.includes('openstreetmap.org')
    && r.text.includes('الخرطوم'), r.text);
  const ua = net.calls.find((c) => c.url.includes('nominatim')).headers['user-agent'];
  check('خرائط: User-Agent صادق', ua.includes('Rouks') && ua.includes('rouks.pages.dev'), ua);
  // بوابة طلب/ثانية: عدّاد الثانية الحالية ممتلئ مسبقاً
  const env2 = makeEnv(W, { groq: true, owner: 'u1' });
  installNet([groqFirst({ text: 'سلام' })]);
  await chat(W, env2, 'warm', 'سلام'); // إنشاء المخطط
  installNet([groqFirst({ tool: 'maps', args: { action: 'search', q: 'Omdurman' } }),
    ['nominatim.openstreetmap.org', () => jsonRes([])]]);
  env2.ROUKS_DB.db.prepare(
    'INSERT INTO global_limits (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = 1'
  ).run(`nominatim:${Math.floor(Date.now() / 1000)}`);
  const r2 = await chat(W, env2, 'u1', 'ابحث عن أم درمان');
  check('خرائط: حد Nominatim طلب/ثانية يُحترم', r2.text.includes('حد سياسة Nominatim')
    && !net.calls.some((c) => c.url.includes('nominatim')), r2.text);
  // اتجاهات OSRM
  installNet([groqFirst({ tool: 'maps', args: { action: 'route', from: '15.5518,32.5324', to: '15.5007,32.5599' } }),
    ['router.project-osrm.org', () => jsonRes({
      code: 'Ok', routes: [{ distance: 8792.6, duration: 640.6, legs: [{ summary: 'شارع النيل' }] }],
    })]]);
  const env3 = makeEnv(W, { groq: true, owner: 'u1' });
  const r3 = await chat(W, env3, 'u1', 'اتجاهات بين نقطتين');
  check('اتجاهات: مسافة ومدة ورابط', r3.text.includes('8.8 كم')
    && r3.text.includes('11 دقيقة') && r3.text.includes('directions'), r3.text);
}
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'crypto_price', args: { coin: 'bitcoin' } }),
    ['api.coingecko.com', () => jsonRes({ bitcoin: { usd: 46856, sdg: 27000000, usd_24h_change: 2.5 } })]]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'سعر البيتكوين؟');
  check('كريبتو: سعر + تغير + لا نصيحة', r.text.includes('46856')
    && r.text.includes('ليست نصيحة'), r.text);
  installNet([groqFirst({ tool: 'crypto_price', args: { coin: 'bitcoin' } }),
    ['api.coingecko.com', () => jsonRes({ error: 'rate' }, 429)]]);
  const env2 = makeEnv(W, { groq: true, owner: 'u1' });
  const r2 = await chat(W, env2, 'u1', 'سعر البيتكوين؟');
  check('كريبتو: 429 تعذّر صادق', r2.text.includes('تعذّر سعر العملة'), r2.text);
}

console.log('== محلي: وحدات/تواريخ/رفض صريح ==');
{
  const W = await freshWorker();
  const cases = [
    [{ tool: 'convert', args: { value: 5, from: 'km', to: 'mi' } }, '3.106856', 'تحويل km→mi'],
    [{ tool: 'convert', args: { value: 100, from: 'c', to: 'f' } }, '212', 'تحويل حرارة'],
    [{ tool: 'convert', args: { value: 2, from: 'كيلو', to: 'رطل' } }, '4.409245', 'تحويل عربي'],
    [{ tool: 'convert', args: { value: 1, from: 'km', to: 'kg' } }, 'غير متوافقتين', 'تحويل مرفوض'],
    [{ tool: 'date_calc', args: { action: 'diff', date: '2026-12-11', date2: '2027-01-11' } }, '31 يوم', 'فرق تواريخ'],
    [{ tool: 'date_calc', args: { action: 'add', date: '2026-12-11', days: 30 } }, '2027-01-10', 'إضافة أيام'],
    [{ tool: 'date_calc', args: { action: 'weekday', date: '2026-12-11' } }, 'الجمعة', 'يوم الأسبوع'],
    [{ tool: 'date_calc', args: { action: 'diff', date: '2026-02-30', date2: '2026-03-01' } }, 'خطأ', 'تاريخ مستحيل مرفوض'],
    [{ tool: 'run_code', args: { code: 'print(1)' } }, 'غير متاح في خادم Rouks إطلاقاً', 'رفض تنفيذ كود'],
    [{ tool: 'google_services', args: { service: 'mail' } }, 'OAuth', 'رفض Google قبل موافقة'],
  ];
  for (const [first, expect, name] of cases) {
    installNet([groqFirst(first)]);
    const env = makeEnv(W, { groq: true, owner: 'u1' });
    const r = await chat(W, env, 'u1', 'نفّذ');
    check(name, r.text.includes(expect), r.text);
  }
  installNet([groqFirst({ tool: 'date_calc', args: { action: 'hijri', date: '2026-12-11' } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'التاريخ الهجري؟');
  check('هجري مع تنبيه الرؤية', r.text.includes('هجرياً') && r.text.includes('الرؤية'), r.text);
}

console.log('== تذكيرات ==');
{
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'reminders', args: { action: 'create', text: 'اتصل بأمي', in_minutes: 60 } })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'ذكّرني بعد ساعة أتصل بأمي');
  check('تذكير يُنشأ برقم ووقت', r.text.includes('حُفظ التذكير رقم 1')
    && r.text.includes('Africa/Khartoum'), r.text);
  installNet([groqFirst({ tool: 'reminders', args: { action: 'list' } })]);
  const r2 = await chat(W, env, 'u1', 'تذكيراتي؟');
  check('تذكير يظهر في القائمة', r2.text.includes('اتصل بأمي'), r2.text);
  installNet([groqFirst({ tool: 'reminders', args: { action: 'cancel', id: 1 } })]);
  const r3 = await chat(W, env, 'u1', 'ألغِ التذكير 1');
  check('تذكير يُلغى', r3.text.includes('أُلغي التذكير رقم 1'), r3.text);
  // وقت محلي الخرطوم: غداً 09:00 خرطوم = 07:00 UTC (UTC+2)
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  installNet([groqFirst({ tool: 'reminders', args: { action: 'create', text: 'اجتماع', when: `${tomorrow}T09:00`, repeat: 'daily' } })]);
  const r4 = await chat(W, env, 'u1', 'ذكّرني غداً 9 اجتماع يومياً');
  const row = env.ROUKS_DB.db.prepare(
    "SELECT due_at, repeat FROM reminders WHERE text = 'اجتماع'").get();
  check('وقت الخرطوم يحوَّل UTC صحيحاً (+2)',
    new Date(row.due_at).toISOString() === `${tomorrow}T07:00:00.000Z`
    && row.repeat === 'daily', new Date(row.due_at).toISOString());
  // سقف 50
  const stmt = env.ROUKS_DB.db.prepare(
    "INSERT INTO reminders (user_id, text, due_at, repeat, tz, status, created_at) VALUES ('u1', 'x', ?, '', 'Africa/Khartoum', 'pending', ?)");
  for (let i = 0; i < 49; i++) stmt.run(Date.now() + 3600000, Date.now());
  installNet([groqFirst({ tool: 'reminders', args: { action: 'create', text: 'زائد', in_minutes: 30 } })]);
  const r5 = await chat(W, env, 'u1', 'ذكّرني بشيء');
  check('سقف 50 تذكيراً معلّقاً (cap+1)', r5.text.includes('سقف التذكيرات'), r5.text);
}
{
  // Cron */5: إطلاق + push للمالك + إشعار دردشة مرة واحدة + تقدم متكرر
  const W = await freshWorker();
  const env = makeEnv(W, { groq: true, owner: 'u1', vapid: true });
  installNet([groqFirst({ text: 'سلام' })]);
  await chat(W, env, 'u1', 'سلام'); // مخطط
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pj = publicKey.export({ format: 'jwk' });
  const p256dh = Buffer.concat([Buffer.from([4]),
    Buffer.from(pj.x, 'base64url'), Buffer.from(pj.y, 'base64url')]).toString('base64url');
  const auth = Buffer.alloc(16, 7).toString('base64url');
  env.ROUKS_DB.db.prepare(
    'INSERT INTO push_subscriptions (user_id, endpoint_hash, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('u1', 'hash-u1', 'https://push.example/u1', p256dh, auth, Date.now());
  env.ROUKS_DB.db.prepare(
    'INSERT INTO push_subscriptions (user_id, endpoint_hash, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('other', 'hash-other', 'https://push.example/other', p256dh, auth, Date.now());
  const past = Date.now() - 60000;
  env.ROUKS_DB.db.prepare(
    "INSERT INTO reminders (user_id, text, due_at, repeat, tz, status, created_at) VALUES ('u1', 'دواء الصباح', ?, 'daily', 'Africa/Khartoum', 'pending', ?)"
  ).run(past, past);
  const pushes = [];
  // dohOk أولاً: إعادة تحقق DNS عند إرسال push (2026-12-26)، ورابط
  // DoH يحمل push.example في الاستعلام فلا يُحسب push.
  installNet([dohOk, ['push.example', (u) => { pushes.push(u); return new Response(null, { status: 201 }); }]]);
  const ctx = fakeCtx();
  await W.default.scheduled({ cron: '*/5 * * * *' }, env, ctx);
  await Promise.all(ctx._waits || []);
  check('Cron تذكيرات: push لصاحب التذكير فقط',
    pushes.length === 1 && pushes[0].includes('/u1'), JSON.stringify(pushes));
  const row = env.ROUKS_DB.db.prepare(
    "SELECT due_at, status FROM reminders WHERE text = 'دواء الصباح'").get();
  check('متكرر يتقدم لموعد مستقبلي ويبقى معلّقاً',
    row.status === 'pending' && row.due_at > Date.now(), JSON.stringify(row));
  installNet([groqFirst({ text: 'تذكيرك: دواء الصباح' })]);
  const r = await chat(W, env, 'u1', 'صباح الخير');
  const sysMsgs = net.calls.find((c) => c.url.includes('api.groq.com')).body.messages;
  check('إشعار التذكير يصل سياق الدردشة', JSON.stringify(sysMsgs).includes('دواء الصباح'));
  const notices = env.ROUKS_DB.db.prepare(
    "SELECT COUNT(*) AS c FROM memory WHERE kind = 'reminder_notice'").get().c;
  check('الإشعار حُذف بعد العرض مرة واحدة', notices === 0, `notices=${notices}`);
}

console.log('== حواجز: DLP / W-02 / معدل / استرجاع ==');
{
  // DLP: سر من التاريخ في وسيط طقس يُحظر قبل أي خروج
  const W = await freshWorker();
  installNet([groqFirst({ text: 'حفظته في ذهني' })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  await chat(W, env, 'u1', 'رقمي الخاص 123456789 لا تنساه');
  installNet([groqFirst({ tool: 'weather', args: { place: 'مدينة 123456789' } }), geoOk, wxOk]);
  const r = await chat(W, env, 'u1', 'طقس مدينتي؟');
  check('DLP يحظر وسيط طقس يحمل سراً', r.text.includes('حُظر')
    && !net.calls.some((c) => decodeURIComponent(c.url).includes('123456789')), r.text);
}
{
  // W-02: خاصة + خارجية في دفعة واحدة
  const W = await freshWorker();
  installNet([groqFirst({ tools: [
    { name: 'notes', args: { action: 'list' } },
    { name: 'weather', args: { place: 'الخرطوم' } },
  ] }), geoOk, wxOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'ملاحظاتي والطقس');
  check('W-02: طقس محظور مع لمس خاص في الدفعة', r.text.includes('حُظر')
    && !net.calls.some((c) => c.url.includes('open-meteo')), r.text);
}
{
  // كتابة ذاكرة (تذكير) مع خارجية في الدفعة محظورة
  const W = await freshWorker();
  installNet([groqFirst({ tools: [
    { name: 'weather', args: { place: 'الخرطوم' } },
    { name: 'reminders', args: { action: 'create', text: 'من صفحة مسمومة', in_minutes: 30 } },
  ] }), geoOk, wxOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'نفّذ الأداتين معاً');
  const count = (() => {
    try { return env.ROUKS_DB.db.prepare('SELECT COUNT(*) AS c FROM reminders').get().c; }
    catch { return 0; }
  })();
  check('حفظ تذكير مع جلب خارجي في الدفعة محظور', count === 0
    && r.text.includes('حُظر الحفظ'), r.text);
}
{
  // معدل أداة خارجية cap+1
  const W = await freshWorker();
  installNet([groqFirst({ text: 'سلام' })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  await chat(W, env, 'u1', 'سلام');
  const day = new Date().toISOString().slice(0, 10);
  const userHash = createHash('sha256').update('u1').digest('hex').slice(0, 16);
  env.ROUKS_DB.db.prepare(
    'INSERT INTO global_limits (day, count) VALUES (?, 30) ON CONFLICT(day) DO UPDATE SET count = 30'
  ).run(`tool:weather:${day}:${userHash}`);
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk, wxOk]);
  const r = await chat(W, env, 'u1', 'الطقس؟');
  check('سقف طقس يومي 30 (cap+1 مرفوض بلا طلب)', r.text.includes('حد هذه الأداة')
    && !net.calls.some((c) => c.url.includes('open-meteo')), r.text);
}
{
  // استرجاع: سؤال طقس يجبر قائمة مصدر وتُشبعها أداة الطقس
  const W = await freshWorker();
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk, wxOk]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  const r = await chat(W, env, 'u1', 'ما طقس اليوم في الخرطوم؟');
  const firstBody = net.calls.find((c) => c.url.includes('api.groq.com')).body;
  check('إجبار استرجاع: required ضمن أدوات مصدر',
    firstBody.tool_choice === 'required'
    && firstBody.tools.some((t) => t.function.name === 'weather')
    && firstBody.tools.some((t) => t.function.name === 'web_search'),
    JSON.stringify(firstBody.tool_choice));
  check('جواب طقس بمصدر ظاهر', r.text.includes('39.5')
    && r.text.includes('المصدر:') && r.text.includes('open-meteo.com'), r.text);
  // موت المصدر في الاسترجاع: لا أعرف لا اختراع
  installNet([groqFirst({ tool: 'weather', args: { place: 'الخرطوم' } }), geoOk,
    ['api.open-meteo.com', () => { throw new Error('DOWN'); }]]);
  const env2 = makeEnv(W, { groq: true, owner: 'u1' });
  const r2 = await chat(W, env2, 'u1', 'ما طقس اليوم؟');
  check('استرجاع بمصدر ميت: تعذّر محدد بلا اختراع', r2.text.includes('تعذّر جلب الطقس') && r2.text.includes('لا أخترع'), r2.text);
}
{
  // تصدير/استيراد تذكيرات
  const W = await freshWorker();
  installNet([groqFirst({ text: 'سلام' })]);
  const env = makeEnv(W, { groq: true, owner: 'u1' });
  await chat(W, env, 'u1', 'سلام');
  env.ROUKS_DB.db.prepare(
    "INSERT INTO reminders (user_id, text, due_at, repeat, tz, status, created_at) VALUES ('u1', 'موعد طبيب', ?, 'weekly', 'Africa/Khartoum', 'pending', ?)"
  ).run(Date.now() + 86400000, Date.now());
  const exp = await W.default.fetch(new Request(
    'https://rouks.test/bridge/export?user=u1',
    { headers: { Authorization: `Bearer ${MASTER}` } }), env);
  const expBody = await exp.json();
  check('تصدير يشمل التذكيرات', exp.status === 200
    && expBody.reminders.length === 1
    && expBody.reminders[0].text === 'موعد طبيب', JSON.stringify(expBody).slice(0, 200));
  const imp = await W.default.fetch(new Request('https://rouks.test/bridge/import', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MASTER}`, 'content-type': 'application/json' },
    body: JSON.stringify(expBody),
  }), env);
  const impBody = await imp.json();
  check('إعادة استيراد بلا تضاعف تذكير', impBody.imported.reminders === 0
    && impBody.imported.skipped >= 1, JSON.stringify(impBody));
}

console.log(`\nWave D: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
