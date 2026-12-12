// إصلاح 2026-12-11: فهم الأخطاء الإملائية والعامية السودانية.
// شكوى أحمد: كتب «اصنع فدية» يقصد «اصنع فيديو» فرفض Rouks كطلب فدية.
// يفحص بايتات العامل المشحونة: قاعدة الفهم في SYSTEM_PROMPT_BASE
// (تغذي SYSTEM_PROMPT وSYSTEM_PROMPT_WAI معاً) بأمثلتها وحالاتها.
// صفر شبكة وصفر توليد — سلوك النموذج نفسه لا يُقاس هنا بلا مفاتيح.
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

// استخراج قاعدة البرومبت من العامل نفسه (لا نسخة موازية)
const baseStart = worker.indexOf('const SYSTEM_PROMPT_BASE');
const baseEnd = worker.indexOf('];', baseStart);
const base = worker.slice(baseStart, baseEnd);

check('قاعدة فهم الإملاء والعامية في SYSTEM_PROMPT_BASE',
  base.includes('افهم قصد المستخدم رغم الأخطاء الإملائية والعامية السودانية'));
check('مثال فدية/فيديو صريح', base.includes('«اصنع فدية» قصدها غالباً «اصنع فيديو»'));
check('مثال لمازا/لماذا صريح', base.includes('«لمازا» هي «لماذا»'));
check('عامية سودانية: داير/شنو/هسي', base.includes('«داير/عايز»') && base.includes('«شنو»') && base.includes('«هسي»'));
check('غموض بريء/محظور: توضيح لا رفض',
  base.includes('عند الغموض بين معنى بريء وآخر محظور: لا ترفض')
  && base.includes('سؤال توضيح واحداً'));
check('مثال سؤال التوضيح مذكور', base.includes('«تقصد أصنع فيديو؟»'));
check('رفض فقط لقصد محظور واضح',
  base.includes('لا ترفض إلا قصداً محظوراً واضحاً لا يحتمل معنى بريئاً'));
check('بديل مشروع عند الرفض', base.includes('اعرض بديلاً مشروعاً قريباً'));
check('لا محاسبة على الإملاء', base.includes('لا تحاسبه على الإملاء'));
// القناتان مشتقتان من القاعدة نفسها فتصل القاعدة Groq/Gemini وWorkers AI
check('SYSTEM_PROMPT يشتق من القاعدة', worker.includes('SYSTEM_PROMPT_BASE[0]'));
check('SYSTEM_PROMPT_WAI يشتق من القاعدة',
  (worker.match(/SYSTEM_PROMPT_BASE\[0\]/g) || []).length >= 2
  && (worker.match(/\.\.\.SYSTEM_PROMPT_BASE\.slice\(1\)/g) || []).length >= 2);

console.log(`${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
