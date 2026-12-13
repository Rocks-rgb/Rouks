// حذف رقائق الإجراءات وبطاقات الترحيب (أمر أحمد «أزلهم»
// 2026-12-13) + أزرار وقوائم معاصرة. فحوص ثابتة على بايتات
// العميل المشحونة نفسها: لا رقائق ولا بطاقات ولا معالجاتها،
// منطقة المحادثة تملأ المساحة وقابلة للتمرير، زر رفع وقائمة
// خيارات بأيقونات SVG وحالات لمس وتقليل حركة. صفر شبكة.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name}`); }
};

// الحذف النهائي
for (const gone of ['rk-actions', 'rk-cards', 'rk-chip', 'rk-card', 'data-q', 'rk-welcome']) {
  check(`لا أثر لـ ${gone}`, !main.includes(gone));
}
check('فقاعة الترحيب باقية', main.includes('id="welcome-bubble"'));
check('منطقة المحادثة تملأ الارتفاع وقابلة للتمرير',
  main.includes('min-height:100vh;height:100dvh;')
  && /chatBox: 'flex:1;overflow-y:auto;/.test(main));

// زر رفع الملفات المعاصر
check('زر الرفع أيقونة SVG لا إيموجي',
  /id="media-btn"[^>]*class="rk-icon-btn[^"]*"[^>]*><svg/.test(main));
check('زر الرفع يحتفظ بوظيفته ووصوله',
  main.includes('aria-label="فتح قائمة الوسائط"')
  && main.includes("getElementById('media-btn')"));
check('زر أيقونة: لمس 48 وزوايا وظل وحالات',
  /\.rk-icon-btn \{ width:48px; height:48px; border-radius:16px;/.test(main)
  && main.includes('.rk-icon-btn:hover') && main.includes('.rk-icon-btn:active')
  && main.includes('.rk-icon-btn:focus-visible'));

// قائمة الخيارات المعاصرة
check('زر القائمة أيقونة SVG لا ☰',
  /id="header-menu-btn"[^>]*class="rk-icon-btn"><svg/.test(main));
check('خيارات القائمة بأيقونات SVG ورقائق أيقونة',
  ((main.split('id="header-menu"')[1] || '').split('</header>')[0].match(/class="rk-hmenu-icon"/g) || []).length === 3
  && !main.includes('>☀️<span>') && !main.includes('>⚙️<span>') && !main.includes('>🚪<span>'));
check('تبديل الثيم يبدّل الأيقونة ويبقي التسمية',
  main.includes("getElementById('theme-icon')")
  && !main.includes("btn.textContent = t === 'dark'"));
check('قائمة الترويسة: زوايا وظل ولمس مريح وحالات',
  /\.rk-header-menu \{[^}]*border-radius:20px;[^}]*box-shadow:0 24px 56px/.test(main)
  && /\.rk-header-menu button \{[^}]*min-height:52px;/.test(main)
  && main.includes('.rk-header-menu button:hover')
  && main.includes('.rk-header-menu button:active'));
check('قائمة الضغط المطوّل: زوايا وظل وأيقونات برقائق وحالات',
  /#msg-context-menu \{[^}]*border-radius:24px;/.test(main)
  && /#msg-context-menu \.rk-menu-icon \{ width:36px; height:36px; border-radius:12px;/.test(main)
  && main.includes('#msg-context-menu button:hover'));
check('تقليل الحركة يشمل الأزرار والقوائم الجديدة',
  /prefers-reduced-motion[\s\S]{0,600}\.rk-icon-btn, \.rk-header-menu button, #msg-context-menu button \{ transition: none; \}/.test(main));

console.log(`welcome-layout: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
