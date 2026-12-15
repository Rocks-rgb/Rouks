// حزام ثيم أسود/أبيض + قائمة رسالة سباعية (M13) — Rouks 2026-12-11
// يختبر المنطق النقي المستخرج من main.js المشحون بعينه وفحوصات ثابتة
// على الواجهة نفسها. صفر شبكة وصفر توليد بحصة حقيقية.
// تشغيل: node test-theme-menu-2026-12-11.mjs
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mainPath = process.env.ROUKS_MAIN_PATH
  ? resolve(process.env.ROUKS_MAIN_PATH)
  : [join(here, 'main.js'), join(here, '../../src/main.js')].find(existsSync);
if (!mainPath) { console.error('main.js not found'); process.exit(2); }
const mainSrc = readFileSync(mainPath, 'utf8');
console.log('main.js sha256:', createHash('sha256').update(mainSrc).digest('hex'),
  'bytes:', Buffer.byteLength(mainSrc));

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, String(extra).slice(0, 200)); }
}

const a = mainSrc.indexOf('// THEME-MENU-LOGIC-START');
const b = mainSrc.indexOf('// THEME-MENU-LOGIC-END');
check('كتلة منطق الثيم/القائمة موجودة', a >= 0 && b > a);
const logic = new Function(`
  ${mainSrc.slice(a, b + '// THEME-MENU-LOGIC-END'.length)}
  return { THEME_STORAGE_KEY, FEEDBACK_STORAGE_KEY, FEEDBACK_MAX_ENTRIES,
    normalizeTheme, nextTheme, msgMenuItems, feedbackKey, feedbackToggle,
    sharePlan };
`)();

console.log('== ثيم ==');
check('الافتراضي أسود لأي قيمة غير light',
  logic.normalizeTheme(undefined) === 'dark'
  && logic.normalizeTheme('') === 'dark'
  && logic.normalizeTheme('DARK') === 'dark'
  && logic.normalizeTheme('light') === 'light');
check('التبديل ذهاباً وإياباً',
  logic.nextTheme('dark') === 'light' && logic.nextTheme('light') === 'dark'
  && logic.nextTheme('garbage') === 'light');
check('مفتاح حفظ الثيم ثابت', logic.THEME_STORAGE_KEY === 'rouks_theme');
check('خلفية سوداء أساسية وبيضاء في light',
  mainSrc.includes('--rk-bg:#000000') && mainSrc.includes('--rk-bg:#eef2f7')
  && mainSrc.includes(':root[data-theme="light"]'));
check('فقاعات تتغير مع الثيم (متغيرات مختلفة لا قلب أعمى)',
  mainSrc.includes('--rk-ai-bubble-bg:#1c1c1e')
  && mainSrc.includes('--rk-ai-bubble-bg:#ffffff')
  && mainSrc.includes('background:var(--rk-ai-bubble-bg)')
  && mainSrc.includes('background:var(--rk-user-bubble-bg)'));
check('زر تبديل في الترويسة ويحفظ الاختيار',
  mainSrc.includes('id="theme-btn"')
  && mainSrc.includes("getElementById('theme-btn').addEventListener('click', () => toggleTheme())")
  && mainSrc.includes('localStorage.setItem(THEME_STORAGE_KEY, t)'));
check('الثيم يُطبق عند الإقلاع من الحفظ',
  mainSrc.includes('applyTheme(localStorage.getItem(THEME_STORAGE_KEY))'));

console.log('== قائمة سباعية ==');
const items = logic.msgMenuItems({});
check('سبعة عناصر بترتيب اللقطة حرفياً',
  JSON.stringify(items.map((i) => i.label)) === JSON.stringify(
    ['نسخ الكل', 'تحديد للنسخ', 'إعادة توليد', 'أعجبني', 'لا يعجبني',
     'قراءة بصوت عالٍ', 'مشاركة']), JSON.stringify(items));
check('مع تحديد يصير النسخ للمحدد وتبقى سبعة',
  logic.msgMenuItems({ selectedText: 'جزء' }).length === 7
  && logic.msgMenuItems({ selectedText: 'جزء' })[0].label === 'نسخ المحدد'
  && logic.msgMenuItems({ selectedText: '   ' })[0].label === 'نسخ الكل');
check('حالة التقييم تنعكس pressed',
  logic.msgMenuItems({ rating: 'like' })[3].pressed === true
  && logic.msgMenuItems({ rating: 'like' })[4].pressed === false
  && logic.msgMenuItems({ rating: 'dislike' })[4].pressed === true);
check('بطاقة قائمة معاصرة مدوّرة بأيقونات برقائق',
  mainSrc.includes('#msg-context-menu {')
  && mainSrc.includes('border-radius:24px')
  && mainSrc.includes('#msg-context-menu .rk-menu-icon { width:36px; height:36px; border-radius:12px;')
  && mainSrc.includes('rk-menu-icon')
  && mainSrc.includes('id="msg-menu-scrim"'));
check('كل خيار موصول بمعالج فعلي',
  ["item.id === 'copy'", "item.id === 'select'", "item.id === 'regenerate'",
   "item.id === 'like'", "item.id === 'speak'", "item.id === 'share'",
   'selectBubbleText(state.bubble)', 'regenerateFrom(state.role, state.fullText)',
   'speakDevice(state.fullText)', 'shareMessage(state.fullText, state.bubble)']
    .every((x) => mainSrc.includes(x)));
check('إعادة توليد تعيد إرسال آخر سؤال وترفض أثناء الانشغال',
  mainSrc.includes('async function sendMessage(textOverride)')
  && mainSrc.includes('lastUserText = text')
  && mainSrc.includes('انتظر انتهاء الرد الحالي أولاً'));
check('قراءة بصوت عالٍ بنطق الجهاز فقط (لا حصة خادم)',
  mainSrc.includes("if (!('speechSynthesis' in window))")
  && !/speakDevice[\s\S]{0,600}apiFetch/.test(mainSrc));
check('مشاركة Web Share بسقوط نسخ صادق وإلغاء صامت',
  logic.sharePlan({ hasShareApi: true }) === 'web-share'
  && logic.sharePlan({}) === 'copy-fallback'
  && mainSrc.includes("err.name === 'AbortError'")
  && mainSrc.includes('المشاركة غير متاحة هنا — نُسخ النص بدلاً منها.'));

console.log('== تقييم محلي ==');
check('مفتاح ثابت يفرّق الدور والنص',
  logic.feedbackKey('assistant', 'مرحباً') === logic.feedbackKey('assistant', 'مرحباً')
  && logic.feedbackKey('user', 'مرحباً') !== logic.feedbackKey('assistant', 'مرحباً')
  && logic.feedbackKey('assistant', 'أ') !== logic.feedbackKey('assistant', 'ب'));
check('تبديل التقييم وإلغاؤه ورفض قيمة غريبة',
  (() => {
    let m = logic.feedbackToggle({}, 'k', 'like', 1);
    if (m.k.rating !== 'like') return false;
    m = logic.feedbackToggle(m, 'k', 'dislike', 2);
    if (m.k.rating !== 'dislike') return false;
    m = logic.feedbackToggle(m, 'k', 'dislike', 3);
    if (m.k) return false;
    return Object.keys(logic.feedbackToggle(m, 'k', 'meh', 4)).length === 0;
  })());
check('سقف الإدخالات cap+1 يحذف الأقدم',
  (() => {
    let m = {};
    for (let i = 0; i <= logic.FEEDBACK_MAX_ENTRIES; i++) {
      m = logic.feedbackToggle(m, `k${i}`, 'like', i);
    }
    return Object.keys(m).length === logic.FEEDBACK_MAX_ENTRIES && !m.k0
      && !!m[`k${logic.FEEDBACK_MAX_ENTRIES}`];
  })());
check('التقييم محلي موثق ولا مسار خادم له',
  mainSrc.includes('التقييم يُحفظ على الجهاز فقط ولا يُرسل للخادم')
  && !/rateMessage[\s\S]{0,500}(apiFetch|fetch\()/.test(mainSrc));

console.log('== لا كسر ==');
check('زر الوسائط الموحد والتحديد باقيان، بلا أيقونة نسخ ظاهرة',
  mainSrc.includes('id="media-btn"')
  && !mainSrc.includes('rouks-code-copy') && !mainSrc.includes('makeCopyButton')
  && mainSrc.includes('user-select: text'));
check('لا رمز في مسارات القائمة (نسخ/مشاركة/نطق من نص الفقاعة فقط)',
  !/shareMessage[\s\S]{0,700}getAgentToken/.test(mainSrc)
  && mainSrc.includes('navigator.share({ text: value })'));
check('إيماءات القائمة على كل الفقاعات بما فيها الصورة والترحيب',
  mainSrc.includes('attachCopyGestures(bubble, rawText, role)')
  && mainSrc.includes("attachCopyGestures(bubble, caption, 'assistant')")
  && mainSrc.includes("attachCopyGestures(welcome, welcomeText, 'assistant')"));

console.log('== تصميم البطاقات العصرية المعتمد M14 ==');
check('رقائق وبطاقات الترحيب محذوفة نهائياً (أمر أحمد 2026-12-13)',
  !mainSrc.includes('rk-actions') && !mainSrc.includes('rk-cards')
  && !mainSrc.includes('rk-chip') && !mainSrc.includes('data-q'));
check('أفاتار أيقونة المقنّع ونقطة حالة نابضة',
  mainSrc.includes('class="rk-face-img" src="/face.svg"')
  && mainSrc.includes('rk-status-dot') && mainSrc.includes('متصل، جاهز لخدمتك'));
check('أيقونات SVG عصرية: عقد مشاركة ومقص تحديد',
  mainSrc.includes('<circle cx="18" cy="5" r="3"/>')
  && mainSrc.includes('<circle cx="6" cy="6" r="3"/>')
  && mainSrc.includes('M20 4 8.12 15.88'));
check('حركة دخول فقاعات مع احترام تقليل الحركة',
  mainSrc.includes('rk-bubble-in')
  && mainSrc.includes('.rouks-bubble, .rk-status-dot { animation: none; }'));

console.log('== قائمة علوية واحدة + شعار تفاعلي + سرعة ==');
check('زر قائمة واحد يجمع الثيم والإعدادات والخروج',
  mainSrc.includes('id="header-menu-btn"') && mainSrc.includes('id="header-menu"')
  && mainSrc.includes('id="theme-btn"') && mainSrc.includes('id="settings-btn"')
  && mainSrc.includes('id="logout-btn"')
  && mainSrc.includes('aria-haspopup="menu"'));
check('شعار تفاعلي بحالات الأفعال كلها',
  mainSrc.includes('id="rk-logo"')
  && ['typing','send','waiting','done','menu','copy','error']
    .every(st => mainSrc.includes(`setLogoState('${st}'`) || mainSrc.includes(`rk-logo--${st}`)));
check('إشارة وصول فورية وحفظ محلي متوازٍ لا يؤخر الإرسال',
  mainSrc.includes("data.type === 'status'")
  && mainSrc.includes("saveMessage('user', text).catch")
  && !mainSrc.includes("await saveMessage('user'"));
check('مهلة عميل 55ث مرآة لميزانية عامل 45ث',
  mainSrc.includes('const WS_TIMEOUT_MS = 55000'));

console.log(`theme-menu: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
