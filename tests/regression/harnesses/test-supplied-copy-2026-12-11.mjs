// إصلاح 2026-12-11: تحليل محتوى مزوّد من المستخدم + زر نسخ تفاعلي.
// يستخرج المصنّف من بايتات العامل المشحونة ويختبر قنواته، ويفحص
// ثوابت زر النسخ في main.js المشحون. صفر شبكة وصفر توليد.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const worker = readFileSync(join(here, 'rouks-worker-v2.js'), 'utf8');
const main = readFileSync(join(here, 'main.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

// استخراج المصنّف ومساعداته من العامل نفسه (لا نسخة موازية).
const start = worker.indexOf('// SUPPLIED-CONTENT-START');
const legacyStart = worker.indexOf('function classifyCurrentQuestion');
const end = worker.indexOf('function isSensitiveClaim');
const slice = worker.slice(start >= 0 ? start : legacyStart, end);
const classifyCurrentQuestion = new Function(`${slice}\nreturn classifyCurrentQuestion;`)();

const code = [
  'import requests',
  'def get_forms(url, session):',
  '    """استخراج نماذج HTML."""',
  '    r = session.get(url, timeout=10)  # current price check now',
  '    soup = BeautifulSoup(r.text, "html.parser")',
  '    return soup.find_all("form")',
].join('\n');
const longText = 'هذا مقال طويل عن أخبار اليوم وسعر الدولار الآن. '.repeat(30);

// محتوى مزوّد: لا بوابة مصدر
check('كود بلا سؤال صريح لا يُبوَّب', classifyCurrentQuestion(code) === false);
check('تحليل كود صريح لا يُبوَّب', classifyCurrentQuestion(`حلل هذا الكود:\n${code}`) === false);
check('شرح كود فيه كلمات محفزة لا يُبوَّب', classifyCurrentQuestion(`اشرح ماذا يفعل:\n\`\`\`python\n${code}\n\`\`\``) === false);
check('تلخيص نص طويل مزوّد لا يُبوَّب', classifyCurrentQuestion(`لخص هذا النص: ${longText}`) === false);
check('ترجمة نص مزوّد لا تُبوَّب', classifyCurrentQuestion('ترجم هذا: أخبار اليوم عاجلة الآن') === false);
check('إصلاح كود لا يُبوَّب', classifyCurrentQuestion(`أصلح هذا الكود:\n${code}`) === false);
check('خلط تحليل كود مع سؤال واقعي: التحليل يمر', classifyCurrentQuestion(`حلل الكود التالي، وما سعر الدولار اليوم؟\n${code}`) === false);

// أسئلة خارجية جارية: البوابة باقية
check('سعر الدولار اليوم يُبوَّب', classifyCurrentQuestion('ما سعر الدولار اليوم؟') === true);
check('أخبار الآن تُبوَّب', classifyCurrentQuestion('ما آخر الأخبار الآن؟') === true);
check('طقس اليوم يُبوَّب', classifyCurrentQuestion('ما طقس الخرطوم اليوم؟') === true);
check('سؤال إنجليزي جارٍ يُبوَّب', classifyCurrentQuestion('What is the latest news today?') === true);
check('شرح بلا محتوى مزوّد عن أخبار اليوم يُبوَّب', classifyCurrentQuestion('اشرح أخبار اليوم') === true);
check('رابط معطى لا يُبوَّب (مسار جلب)', classifyCurrentQuestion('لخص https://example.com/news-today') === false);
check('حقيقة ثابتة لا تُبوَّب', classifyCurrentQuestion('ما عاصمة السودان؟') === false);

// زر النسخ: تفاعل فعلي وتأكيد بصري وسقوط صادق
check('زر نسخ داخل الفقاعة', main.includes('rouks-msg-actions') && main.includes('makeCopyButton'));
check('أيقونة نسخ SVG لا حبة نصية', main.includes('COPY_ICON') && main.includes('CHECK_ICON') && !main.includes('⧉'));
check('حركة نبض عند النسخ', main.includes('rouks-copy-pop'));
check('هدف لمس 48px', /\.rouks-copy-btn \{[^}]*width:48px[^}]*height:48px/.test(main));
check('حالة نُسخ بصرية مميزة', main.includes('rouks-copied'));
check('ضغط مطوّل على زر النسخ لا يفتح القائمة', /contextmenu[\s\S]{0,200}closest\('button, a'\)/.test(main));
check('سقوط execCommand يركّز الحقل قبل التحديد', main.includes('ta.focus()'));
check('تأكيد فوري عند الضغط', main.includes("btn.classList.add('rouks-pressing')") || main.includes('rouks-copy-btn:active'));

console.log(`${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
