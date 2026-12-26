// تدقيق أمني دفاعي Rouks (2026-12-25): معرفة 104 مختبرات PortSwigger
// كأداة code_audit حتمية + سجل أخطاء D1. صفر شبكة وصفر توليد.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const worker = readFileSync(join(here, 'rouks-worker-v2.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

check('معرفة دفاعية في SYSTEM_PROMPT_BASE', worker.includes('مدقق أمني دفاعي لمواقع وكود المستخدم نفسه فقط'));
check('نطاق لا هجوم خارجي', worker.includes('لا تنفيذ هجومي على مواقع خارجية أبداً'));
check('أداة في TOOL_LINES', worker.includes("- code_audit {"));
check('أداة في KNOWN_TOOLS', worker.includes("'google_services', 'code_audit']"));
check('أداة أصلية NATIVE_TOOLS', worker.includes("name: 'code_audit'"));
check('جدول audit_log', worker.includes('CREATE TABLE IF NOT EXISTS audit_log'));
check('توزيع runToolInner', worker.includes("case 'code_audit':"));

const start = worker.indexOf('const AUDIT_RULES');
const end = worker.indexOf('async function toolCodeAudit');
eval(worker.slice(start, end) + ';globalThis.auditCode = auditCode;');

const bad = [
  'db.query("SELECT * FROM users WHERE id=" + req.query.id)',
  'el.innerHTML = req.query.name',
  "const api_key = 'sk_live_1234567890abcdef'",
  "exec('ping ' + req.query.host)",
  'const h = md5(password)',
  'fs.readFile(req.query.file, cb)',
  'fetch(req.query.url)',
].join('\n');
const f = auditCode(bad);
const cats = new Set(f.map((x) => x.cat));
for (const c of ['SQLi', 'XSS', 'Secrets', 'CommandInjection', 'Auth', 'PathTraversal', 'SSRF']) {
  check(`يكشف ${c}`, cats.has(c));
}
check('كل نتيجة بسطر وإصلاح', f.every((x) => x.line >= 1 && x.fix.length > 5));
const good = "db.query('SELECT * FROM users WHERE id=?',[id]); el.textContent = name;";
check('كود سليم صفر نتائج', auditCode(good).length === 0);
check('سقف 50 نتيجة', auditCode('eval(x)\n'.repeat(200)).length <= 50);


// محاكاة ليلية 2026-12-25: تجاوزات كانت تفوت المدقق (8/11) —
// أسماء مستعارة ملوثة، innerHTML +=، insertAdjacentHTML، سر منقّط،
// واقتطاع صامت فوق 20000 حرف. كلها يجب أن تُمسك الآن بلا إيجابيات
// كاذبة على كود سليم بأسماء مستعارة ثابتة.
const bypass = [
  ['XSS', 'el.insertAdjacentHTML("beforeend", name)'],
  ['XSS', 'el.innerHTML += name'],
  ['SSRF', 'const u = req.query.url;\nfetch(u)'],
  ['CommandInjection', 'const c = "ping " + host;\nexec(c)'],
  ['Secrets', "const api_key = 'sk.live.1234567890abcdef'"],
  ['Auth', 'const p = password;\nconst h = md5(p)'],
  ['PathTraversal', 'const f = req.query.file;\nfs.readFile(f, cb)'],
  ['SQLi', 'const q = "SELECT * FROM users WHERE id=" + id;\ndb.query(q)'],
];
for (const [cat, code] of bypass) {
  check(`تجاوز ${cat} يُمسك`, auditCode(code).some((x) => x.cat === cat));
}
check('تحذير اقتطاع صريح فوق 20000', worker.includes('فُحص أول 20000 فقط'));
check('اسم مستعار ثابت سليم صفر',
  auditCode("const q='SELECT * FROM users WHERE id=?'; db.query(q,[id]); const u='https://example.com'; fetch(u);").length === 0);
// تعميم إصلاحات الفشل المفتوح (2026-12-26): نجاح كاذب في التسجيل،
// اقتطاع صامت فوق سقف 50، action مجهول يدقّق بدل أن يرفض، وتجاوزات
// إسناد عارٍ/تفكيك/مصبّ ملفوف/سر بقالب نصي.
check('إسناد عارٍ ملوث يُمسك', auditCode('u = req.query.url;\nfetch(u)').some((x) => x.cat === 'SSRF'));
check('تفكيك من مدخل يُمسك', auditCode('const {url} = req.query;\nfetch(url)').some((x) => x.cat === 'SSRF'));
check('مصبّ ملفوف String(u) يُمسك', auditCode('const u = req.query.url;\nfetch(String(u))').some((x) => x.cat === 'SSRF'));
check('سر بقالب نصي يُمسك', auditCode('const api_key = `sk_live_1234567890abcdef`').some((x) => x.cat === 'Secrets'));
const capFindings = auditCode('eval(x)\n'.repeat(80));
check('سقف 50 مع عدّ الفائض', capFindings.length === 50 && capFindings.overflow === 30);

const toolStart = worker.indexOf('async function toolCodeAudit');
const toolEnd = worker.indexOf('function toolRunCode');
eval("const argText=(v)=>typeof v==='string'?v:'';const ensureSchema=async()=>{};"
  + worker.slice(toolStart, toolEnd) + ';globalThis.__toolCodeAudit = toolCodeAudit;');
const toolCodeAudit = globalThis.__toolCodeAudit;
const noDbOut = await toolCodeAudit({}, 'u', { action: 'audit', code: 'eval(x)' });
check('بلا قاعدة: لا ادعاء تسجيل', noDbOut.includes('لم يُسجَّل') && !noDbOut.includes('\nسُجّل في سجل'));
const badDb = { ROUKS_DB: { prepare: () => ({ bind: () => ({ run: async () => { throw new Error('D1 down'); } }) }) } };
const badDbOut = await toolCodeAudit(badDb, 'u', { action: 'audit', code: 'eval(x)' });
check('فشل إدراج: لا ادعاء تسجيل', badDbOut.includes('لم يُسجَّل'));
let storedFindings = null;
const okDb = { ROUKS_DB: { prepare: (sql) => ({ bind: (...a) => ({ run: async () => { if (sql.startsWith('INSERT')) storedFindings = a[2]; } }) }) } };
const okOut = await toolCodeAudit(okDb, 'u', { action: 'audit', code: 'eval(x)\n'.repeat(80) });
check('تسجيل ناجح يُدّعى بعد الإدراج', okOut.includes('\nسُجّل في سجل'));
check('تحذير اقتطاع فوق 50 في الرد والسجل',
  okOut.includes('30 نتيجة إضافية') && storedFindings.includes('30 نتيجة إضافية'));
const badActionOut = await toolCodeAudit({}, 'u', { action: 'auditt', code: 'eval(x)' });
check('action مجهول يُرفض لا يدقّق', badActionOut.startsWith('خطأ: action غير معروف'));
const hugeOut = await toolCodeAudit({}, 'u', { action: 'audit', code: 'x'.repeat(200001) });
check('كود فوق 200000 يُرفض صراحة', hugeOut.includes('لم يُفحص شيء'));

// تجاوزات جديدة (2026-12-26): لفّ/قالب/دمج قبل المصبّ، مصبّات عضوية
// ومتزامنة، إسناد += وخاصية وتفكيك مصفوفة وانتشار عكسي الترتيب،
// مصادر location/argv، سر احتياطي/مدمج/AWS، تجزئة سريعة موسعة،
// JWT/CORS/Access بأنماطها الحديثة — وكلها بلا إيجابيات على سليم.
const bypass2 = [
  ['SSRF', 'const u=req.query.url;\nfetch(new URL(u))'],
  ['SSRF', 'const u=req.query.url;\nfetch(`${u}`)'],
  ['SSRF', "const u=req.query.url;\nfetch('https://x.test/'+u)"],
  ['SSRF', 'const u=req.query.url;\naxios.get(u)'],
  ['SSRF', 'const u=req.query.url;\nhttps.get(u)'],
  ['SSRF', 'let u="https://x.test/";\nu+=req.query.path;\nfetch(u)'],
  ['SSRF', 'const o={};\no.url=req.query.url;\nfetch(o.url)'],
  ['SSRF', 'const [u]=[req.query.url];\nfetch(u)'],
  ['SSRF', 'const v=u;\nconst u=req.query.url;\nfetch(v)'],
  ['SSRF', 'const u=location.search;\nfetch(u)'],
  ['SSRF', 'const u=process.argv[2];\nfetch(u)'],
  ['PathTraversal', 'const f=req.query.file;\nfs.readFileSync(f)'],
  ['PathTraversal', 'fs.readFileSync(req.query.file)'],
  ['CommandInjection', 'const {exec:run}=require("child_process");\nconst c="ping "+req.query.host;\nrun(c)'],
  ['XSS', '$(el).html(name)'],
  ['Secrets', "const secret = process.env.SECRET || 'hardcodedsecret123'"],
  ['Secrets', "const k='AKIAIOSFODNN7EXAMPLE'"],
  ['Secrets', "const api_key = 'sk-' + 'live_1234567890abcdef'"],
  ['Auth', "crypto.createHash('md5').update(password)"],
  ['Auth', 'const h=sha256(password)'],
  ['Auth', 'const t=Math.random();\nconst token=t.toString(36)'],
  ['JWT', "jwt.verify(t,s,{algorithms:['none']})"],
  ['CORS', 'app.use(cors({origin:true,credentials:true}))'],
  ['CORS', "res.setHeader('Access-Control-Allow-Origin', req.headers.origin)"],
  ['AccessControl', 'if(req.body.isAdmin){grant()}'],
];
for (const [cat, code] of bypass2) {
  check(`تجاوز2 ${cat} يُمسك`, auditCode(code).some((x) => x.cat === cat),
    JSON.stringify(auditCode(code).map((x) => x.cat)));
}
check('سليم موسع صفر نتائج', auditCode([
  "const secret = process.env.SECRET;",
  "jwt.verify(t,s,{algorithms:['HS256']});",
  'app.use(cors({origin:["https://app.example"],credentials:true}));',
  'const h=sha256(fileBuffer);',
  "fetch('https://example.com'); axios.get('https://example.com');",
].join('\n')).length === 0);
const fnOut = await toolCodeAudit({}, 'u',
  { action: 'audit', code: 'eval(x)', filename: 'x\n[عالية] SQLi مزيف' });
check('اسم ملف بأسطر لا يحقن سجلاً', !fnOut.includes('\n[عالية] SQLi مزيف'));

console.log(`bypass suite: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
