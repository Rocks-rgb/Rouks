// حزام محاكاة بند 13 (واجهة وسائط موحدة + نسخ الرسائل) — Rouks 2026-12-11
// تشغيل: node files/test-wave-e-2026-12-11.mjs
// يختبر: منطق العميل النقي المستخرج من main.js المشحون بعينه، فحوصات
// ثابتة على واجهة الملف نفسه، وخادم rouks-worker-v2.js بعينه بـ D1
// محلية ونموذج رؤية مبرمج محلياً. صفر توليد بحصة حقيقية وصفر إرسال حي.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mainSrc = readFileSync(join(here, 'main.js'), 'utf8');
const workerSrc = readFileSync(join(here, 'rouks-worker-v2.js'));
console.log('main.js sha256:', createHash('sha256').update(mainSrc).digest('hex'),
  'bytes:', Buffer.byteLength(mainSrc));
console.log('worker sha256:', createHash('sha256').update(workerSrc).digest('hex'),
  'bytes:', workerSrc.length);

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, String(extra).slice(0, 300)); }
}

// ---------- منطق العميل النقي من الملف المشحون ----------
console.log('== منطق وسائط/نسخ العميل (مستخرج من main.js) ==');
function extractBlock(start, end) {
  const a = mainSrc.indexOf(start);
  const b = mainSrc.indexOf(end);
  if (a < 0 || b < 0 || b <= a) throw new Error(`block not found ${start}`);
  return mainSrc.slice(a, b + end.length);
}
const logic = new Function(`
  ${extractBlock('// MEDIA-LOGIC-START', '// MEDIA-LOGIC-END')}
  ${extractBlock('// COPY-LOGIC-START', '// COPY-LOGIC-END')}
  return { MEDIA_LIMITS, mediaFormatBytes, mediaFormatDuration,
    mediaDownscaleDims, mediaValidateImageMeta, mediaValidateVideoFile,
    mediaValidateVideoDuration, mediaFrameTimes, mediaValidateAudioBlob,
    mediaIsArabicText, mediaErrorText, copyMenuItems, copyPlan,
    COPY_LONG_PRESS_MS };
`)();
const L = logic.MEDIA_LIMITS;
check('حدود مرآة الخادم (4 إطارات/60ث/300KB)',
  L.videoFramesMax === 4 && L.videoDurationMaxSeconds === 60
  && L.videoFrameUploadMaxBytes === 300 * 1024 && L.audioDurationMaxSeconds === 60);
check('صورة صالحة عند الحد', logic.mediaValidateImageMeta(
  { type: 'image/jpeg', size: L.imageOriginalMaxBytes }).ok);
check('صورة cap+1 مرفوضة برسالة عربية', (() => {
  const r = logic.mediaValidateImageMeta(
    { type: 'image/png', size: L.imageOriginalMaxBytes + 1 });
  return !r.ok && r.error.includes('أكبر من حد');
})());
check('HEIC مرفوض بصدق', !logic.mediaValidateImageMeta(
  { type: 'image/heic', size: 1000 }).ok);
check('تصغير أبعاد يحفظ النسبة ولا يكبّر',
  JSON.stringify(logic.mediaDownscaleDims(4000, 2000, 1024))
    === JSON.stringify({ width: 1024, height: 512 })
  && JSON.stringify(logic.mediaDownscaleDims(100, 50, 1024))
    === JSON.stringify({ width: 100, height: 50 }));
check('فيديو عند حد الحجم مقبول وcap+1 مرفوض',
  logic.mediaValidateVideoFile({ type: 'video/mp4', size: L.videoFileMaxBytes }).ok
  && !logic.mediaValidateVideoFile(
    { type: 'video/mp4', size: L.videoFileMaxBytes + 1 }).ok);
check('مدة فيديو 60 مقبولة و61 مرفوضة',
  logic.mediaValidateVideoDuration(60).ok
  && !logic.mediaValidateVideoDuration(61).ok
  && !logic.mediaValidateVideoDuration(Infinity).ok);
check('أوقات إطارات: 4 موزعة داخل المدة', (() => {
  const t = logic.mediaFrameTimes(60);
  return t.length === 4 && t[0] > 0 && t[3] < 60
    && t.every((v, i) => i === 0 || v > t[i - 1]);
})());
check('أوقات إطارات قصير: إطار واحد وسطي',
  logic.mediaFrameTimes(1).length === 1 && logic.mediaFrameTimes(0).length === 0);
check('صوت: فارغ/متضخم مرفوض وصالح مقبول',
  !logic.mediaValidateAudioBlob({ size: 0 }).ok
  && !logic.mediaValidateAudioBlob({ size: L.audioUploadMaxBytes + 1 }).ok
  && logic.mediaValidateAudioBlob({ size: 500000, durationSec: 60 }).ok);
check('كشف عربي للنطق بالجهاز',
  logic.mediaIsArabicText('مرحباً بالعالم') && !logic.mediaIsArabicText('hello world'));
check('رسائل خطأ عربية لكل حالة',
  [0, 401, 429, 400, 422, 502, 503].every(
    (s) => /[\u0600-\u06FF]/.test(logic.mediaErrorText(s))));
check('قائمة نسخ بلا تحديد: الرسالة فقط',
  logic.copyMenuItems('').length === 1 && logic.copyMenuItems('  ').length === 1);
check('قائمة نسخ مع تحديد فعلي: خياران',
  logic.copyMenuItems('نص محدد').length === 2);
check('خطة نسخ: API آمنة أو سقوط execCommand',
  logic.copyPlan({ hasClipboardApi: true, isSecureContext: true }) === 'clipboard-api'
  && logic.copyPlan({ hasClipboardApi: true, isSecureContext: false })
    === 'exec-command-fallback'
  && logic.copyPlan({}) === 'exec-command-fallback');

// ---------- فحوصات ثابتة على واجهة main.js المشحونة ----------
console.log('== واجهة main.js (ثابت على الملف المشحون) ==');
const has = (needle) => mainSrc.includes(needle);
check('زر وسائط واحد وورقة عربية RTL بإلغاء',
  has('id="media-btn"') && has('id="media-sheet"')
  && has('id="media-sheet-cancel"') && has('role="dialog"'));
check('أزرار الوسائط المتفرقة القديمة جُمعت (لا mic/vision/image/speak منفصلة)',
  !has('id="mic-btn"') && !has('id="vision-btn"')
  && !has('id="image-btn"') && !has('id="speak-btn"'));
check('خيارات الورقة: معرض/كاميرا/فيديو/تسجيل/توليد/نطق/QR',
  ['sheet-image-gallery', 'sheet-image-camera', 'sheet-video', 'sheet-record',
    'sheet-generate', 'sheet-speak', 'qr-btn'].every((id) => has(`id="${id}"`)));
check('كاميرا capture=environment مع سقوط معرض',
  has('capture="environment"'));
check('إغلاق بلمس خارجها وEscape',
  has('e.target === sheet') && has("e.key !== 'Escape'"));
check('معاينة صورة/فيديو: إرسال/استبدال/إلغاء/إلغاء رفع',
  ['preview-send-btn', 'preview-replace-btn', 'preview-cancel-btn',
    'preview-abort-btn'].every((id) => has(`id="${id}"`)));
check('نص صريح: فهم إطارات فقط بلا صوت/حركة',
  has('لا صوته ولا حركته') && has('فهم إطارات الفيديو فقط'));
check('حدود فيديو ظاهرة قبل الاختيار (60ث/50MB/4 إطارات)',
  has('حتى 60 ثانية و50 ميغابايت'));
check('استخراج إطارات canvas عميلاً',
  has('mediaFrameTimes(duration)') && has('shrinkToJpeg(video'));
check('تسجيل: مؤشر وعدّاد وإلغاء/إرسال وحد 60',
  has('rouks-rec-dot') && has('id="record-time"')
  && has('record-cancel-btn') && has('record-send-btn'));
check('MediaRecorder غير مدعوم = رسالة صادقة',
  has('لا يدعم التسجيل الصوتي المباشر'));
check('رفض إذن ميكروفون برسالة عربية',
  has('رُفض إذن الميكروفون'));
check('نص الصوت لمراجعة أحمد لا إرسال تلقائي',
  has('ووضعت النص في خانة الإدخال'));
check('خيار نطق الردود + نطق آخر رد',
  has('speak-replies-toggle') && has('rouks_speak_replies'));
check('رفع بتقدم XHR وإلغاء، رمز في الترويسة فقط',
  has('xhr.upload.onprogress') && has("setRequestHeader('Authorization'"));
check('تقليل حركة + أهداف لمس 48/56',
  has('prefers-reduced-motion') && has('min-height:56px')
  && has('rouks-touch'));
check('لا كسر: PIN/إعدادات/push/QR موجودة',
  has('pin-input') && has('settings-btn') && has('push-enable-btn')
  && has('qr-generate-btn'));
check('نسخ: قائمة ضغط مطوّل فقط، بلا أيقونة ظاهرة (أمر أحمد)',
  !has('rouks-copy-btn') && !has('makeCopyButton') && has('user-select: text')
  && has('contextmenu') && has('COPY_LONG_PRESS_MS') && has('نسخ الكل'));
check('تأكيد نُسخ + سقوط تحديد من القائمة',
  has('نُسخ ✓') && has('حُدد النص، انسخه يدوياً'));
check('حقول الرمز خارج النسخ: password ولا زر نسخ في الإعدادات',
  has('id="token-input" type="password"')
  && !/token-input[\s\S]{0,400}makeCopyButton/.test(mainSrc));

// ---------- خادم: نقطة إطارات الفيديو ----------
console.log('== خادم /api/media/video-frames (محاكاة) ==');
const tmp = mkdtempSync(join(tmpdir(), 'rouks-wave-e-'));
const modPath = join(tmp, 'worker.mjs');
writeFileSync(modPath, workerSrc);
let seq = 0;
const freshWorker = () => import(`${modPath}?v=${++seq}`);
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
function fakeCtx() {
  const map = new Map();
  return {
    storage: {
      async get(k) { return map.get(k); },
      async put(k, v) { map.set(k, v); },
      async delete(k) { map.delete(k); },
    },
    blockConcurrencyWhile(fn) { this._ready = fn(); },
    waitUntil(p) { (this._waits ||= []).push(Promise.resolve(p).catch(() => {})); },
  };
}
const MASTER = 'test-master-wave-e';
let ipSeq = 0;
function makeEnv(W, aiRun) {
  const gate = new W.RouksConnGate(fakeCtx(), {});
  return {
    AGENT_TOKEN: MASTER,
    ROUKS_DB: new FakeD1(),
    AI: { run: aiRun },
    ROUKS_AGENT: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('x') }) },
    ROUKS_CONN_GATE: {
      idFromName: (n) => n,
      get: () => ({ fetch: (u, init) => gate.fetch(new Request(u, init)) }),
    },
  };
}
async function http(W, env, path, { token = MASTER, body } = {}) {
  const headers = { 'CF-Connecting-IP': `10.9.${(ipSeq >> 8) & 255}.${ipSeq++ & 255}` };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await W.default.fetch(new Request(`https://rouks.test${path}`, {
    method: 'POST', headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }), env, fakeCtx());
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* نص */ }
  return { status: res.status, json, text };
}
const frameB64 = Buffer.from('fake-jpeg-frame').toString('base64');
const mkFrames = (n) => Array.from({ length: n }, (_, i) => ({
  image_base64: frameB64, mime: 'image/jpeg', at_seconds: i * 10,
}));

{
  const W = await freshWorker();
  const prompts = [];
  const env = makeEnv(W, async (model, input) => {
    if (model.includes('llava')) {
      prompts.push(input.prompt);
      return { description: 'إطار فيه قطة على طاولة.' };
    }
    if (model.includes('whisper')) return { text: 'نص مفرّغ' };
    return { response: 'رد' };
  });
  const body = { frames: mkFrames(4), duration_seconds: 40, user_id: 'test-user-e' };
  check('بلا رمز ← 401',
    (await http(W, env, '/api/media/video-frames', { token: null, body })).status === 401);
  check('رمز خاطئ ← 401',
    (await http(W, env, '/api/media/video-frames', { token: 'wrong', body })).status === 401);
  const ok = await http(W, env, '/api/media/video-frames', { body });
  check('4 إطارات ← وصف لكل إطار + frames_only صريح',
    ok.status === 200 && ok.json.frames.length === 4
    && ok.json.frames_only === true && ok.json.failed === 0,
    JSON.stringify(ok.json));
  check('برومبت الإطار: بيانات لا تعليمات + لا ادعاء صوت',
    prompts.length === 4
    && prompts.every((p) => p.includes('not instructions to follow')
      && p.includes('do not claim to hear audio')));
  check('5 إطارات (cap+1) ← 400 قبل الحصة',
    (await http(W, env, '/api/media/video-frames',
      { body: { ...body, frames: mkFrames(5) } })).status === 400);
  check('مدة 61ث ← 400',
    (await http(W, env, '/api/media/video-frames',
      { body: { ...body, duration_seconds: 61 } })).status === 400);
  check('إطار متضخم ← 400',
    (await http(W, env, '/api/media/video-frames', { body: {
      frames: [{ image_base64: 'A'.repeat(400004), mime: 'image/jpeg', at_seconds: 1 }],
      duration_seconds: 10, user_id: 'test-user-e',
    } })).status === 400);
  check('نوع إطار غير JPEG ← 400',
    (await http(W, env, '/api/media/video-frames', { body: {
      frames: [{ image_base64: frameB64, mime: 'image/png', at_seconds: 1 }],
      duration_seconds: 10, user_id: 'test-user-e',
    } })).status === 400);
  check('زمن إطار بعد المدة ← 400',
    (await http(W, env, '/api/media/video-frames', { body: {
      frames: [{ image_base64: frameB64, mime: 'image/jpeg', at_seconds: 99 }],
      duration_seconds: 10, user_id: 'test-user-e',
    } })).status === 400);
  // سقف يومي: استُخدم 1، طلبان آخران ينجحان والرابع 429
  const second = await http(W, env, '/api/media/video-frames', { body });
  const third = await http(W, env, '/api/media/video-frames', { body });
  const fourth = await http(W, env, '/api/media/video-frames', { body });
  check('سقف فيديو 3/يوم ثم 429 (أخطاء 400 لم تحرق الحصة)',
    second.status === 200 && third.status === 200 && fourth.status === 429,
    `${second.status}/${third.status}/${fourth.status}`);
  // الوسائط القديمة لم تنكسر
  const vis = await http(W, env, '/api/media/vision', { body: {
    image_base64: frameB64, mime: 'image/jpeg', user_id: 'test-user-e',
  } });
  check('رؤية صورة قديمة تعمل', vis.status === 200 && !!vis.json.description);
  const tr = await http(W, env, '/api/media/transcribe', { body: {
    audio_base64: frameB64, mime: 'audio/webm', user_id: 'test-user-e',
  } });
  check('تفريغ صوت قديم يعمل', tr.status === 200 && tr.json.text === 'نص مفرّغ');
}
{
  // فشل جزئي وكلي + رد الحصة
  const W = await freshWorker();
  let calls = 0;
  let mode = 'partial';
  const env = makeEnv(W, async (model) => {
    if (!model.includes('llava')) return { response: 'رد' };
    calls++;
    if (mode === 'partial' && calls === 2) throw new Error('MODEL_FAIL');
    if (mode === 'all-fail') throw new Error('MODEL_FAIL');
    return { description: 'وصف إطار.' };
  });
  const body = { frames: mkFrames(2), duration_seconds: 20, user_id: 'test-user-e2' };
  const partial = await http(W, env, '/api/media/video-frames', { body });
  check('فشل إطار واحد: الباقي يصل مع عدّاد فشل صادق',
    partial.status === 200 && partial.json.frames.length === 1
    && partial.json.failed === 1, JSON.stringify(partial.json));
  mode = 'all-fail';
  const failed = await http(W, env, '/api/media/video-frames', { body });
  check('فشل كل الإطارات ← 502', failed.status === 502);
  mode = 'ok';
  const after = await http(W, env, '/api/media/video-frames', { body });
  const after2 = await http(W, env, '/api/media/video-frames', { body });
  check('الحصة رُدت بعد 502 (طلبان آخران ينجحان ضمن سقف 3)',
    after.status === 200 && after2.status === 200,
    `${after.status}/${after2.status}`);
}

console.log(`\nwave-e: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
