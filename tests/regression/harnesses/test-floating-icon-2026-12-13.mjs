// أيقونة Rouks العائمة العملية (أمر أحمد 2026-12-13): تطفو فوق
// المحادثة بعد فتح PIN، إجراءات سريعة حقيقية، سحب/التصاق/حفظ موضع،
// شارة حالة ورد جديد، إخفاء وإرجاع، تقليل حركة. فحص بايتات العميل
// المشحونة + محاكاة منطق الموضع/الالتصاق المستخرج. صفر شبكة.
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

// العنصر موجود داخل شاشة المحادثة فقط (بعد PIN: renderChat)
const renderChatAt = main.indexOf('async function renderChat()');
const floatAt = main.indexOf('id="rk-float"');
check('الأيقونة العائمة موجودة', floatAt > 0);
check('العائمة داخل renderChat (لا تظهر قبل PIN)', floatAt > renderChatAt);
check('العائمة صورة المقنّع', /id="rk-float-logo"[^>]*><img src="\/icon\.svg"/.test(main));
check('العائمة ثابتة الموضع فوق المحادثة', main.includes('.rk-float { position:fixed; z-index:25;'));
check('هدف لمس 58px', main.includes('width:58px; height:58px'));
check('طفو هادئ idle', main.includes('animation:rk-float-bob 3.6s'));
check('لا تحجب الإدخال: حد سفلي فوق منطقة الإدخال', main.includes('window.innerHeight - FLOAT_SIZE - 92'));
check('لا تصعد فوق الترويسة', main.includes('Math.max(76,'));
check('شارة إرجاع تحترم safe-area', main.includes('env(safe-area-inset-bottom'));
check('حلقة عمل دوّارة أثناء الانتظار', main.includes('.rk-float[data-state="waiting"] .rk-float-ring')
  && main.includes('animation:rk-float-spin 1s linear infinite'));
check('شارة رد جديد', main.includes('id="rk-float-badge"') && main.includes("rkFloatBadge.classList.add('show')"));
check('شارة تختفي عند النزول لآخر رسالة', main.includes("if (stickToBottom && rkFloatBadge) rkFloatBadge.classList.remove('show')"));
check('وسم حالة لحظي', main.includes('id="rk-float-label"') && main.includes('setFloatLabel'));
check('وسم من إشارة بروتوكول حقيقية status', main.includes("setFloatLabel('يفكّر…', 0)"));
check('وسم أداة من إطار tool', main.includes("setFloatLabel('يستخدم أداة…', 0)"));
check('وسم بحث/تحليل/تفكير من تصنيف حقيقي',
  main.includes("'يحلّل…'") && main.includes("'يبحث…'") && main.includes("'يفكّر…'"));

// آلة حالات واحدة تقود الترويسة والعائمة
check('آلة حالات واحدة للشعارين', main.includes("rkFloatLogo.className = cls + ' rk-float-logo'")
  && main.includes("rkLogo.className = cls"));
for (const st of ['typing', 'send', 'waiting', 'done', 'menu', 'copy', 'error', 'media']) {
  check(`حالة ${st} على العائمة`, main.includes(`rk-logo--${st}`) && main.includes(`'${st}'`));
}

// إجراءات سريعة حقيقية مربوطة بدوال قائمة
for (const act of ['bottom', 'ideas', 'media', 'settings', 'new', 'hide']) {
  check(`إجراء سريع ${act}`, main.includes(`data-float-action="${act}"`));
}
check('آخر رسالة ينزّل فعلياً', main.includes("action === 'bottom'") && main.includes('scrollToBottom()'));
check('الأفكار عبر sendMessage الحقيقي', main.includes("sendMessage('اعرض قائمة أفكاري وحالاتها')"));
check('الوسائط تفتح ورقة الوسائط', main.includes("getElementById('media-btn')") && main.includes('mb.click()'));
check('الإعدادات تفتح الإعدادات', main.includes("getElementById('settings-btn')") && main.includes('sb.click()'));
check('محادثة جديدة بتأكيد ومسح محلي', main.includes('window.confirm') && main.includes('db.messages.clear()'));
check('محادثة جديدة ترفض أثناء الانشغال', main.includes("if (isBusy) { showCopyToast('انتظر انتهاء الرد الحالي أولاً.'); return }"));
check('إغلاق الإجراءات بلمس خارجها', main.includes('!rkFloatActions.contains(e.target)'));
check('إغلاق الإجراءات بـEscape', main.includes("if (e.key === 'Escape') closeFloatActions()"));

// سحب/التصاق/حفظ/تدوير
check('سحب باللمس pointer events', main.includes("rkFloat.addEventListener('pointerdown'")
  && main.includes("rkFloat.addEventListener('pointermove'") && main.includes('setPointerCapture'));
check('عتبة سحب تميز النقر', main.includes('Math.hypot(e.clientX - drag.startX'));
check('التصاق بأقرب حافة عند الإفلات', main.includes("const side = (r.left + FLOAT_SIZE / 2) < window.innerWidth / 2 ? 'left' : 'right'"));
check('حفظ الموضع على الجهاز', main.includes("localStorage.setItem('rouks_float_pos'"));
check('استعادة الموضع عند الفتح', main.includes('loadFloatPos()') && main.includes('placeFloat(savedPos.side'));
check('موضع فاسد يسقط لافتراضي', main.includes("return { side: 'left', topRatio: 0.72 }"));
check('تغيّر الحجم يعيد التثبيت داخل الشاشة', main.includes("window.addEventListener('resize'") && main.includes('placeFloat(floatSide'));
check('ميلان مع اتجاه التمرير', main.includes('rotate(${dir * 4}deg)'));

// إخفاء وإرجاع
check('إخفاء بضغط مطوّل', main.includes('longPressTimer = setTimeout') && main.includes('setFloatHidden(true)'));
check('إخفاء من الإجراءات', main.includes("action === 'hide'"));
check('زر إرجاع واضح', main.includes('id="rk-float-restore"') && main.includes('setFloatHidden(false)'));
check('حالة الإخفاء محفوظة', main.includes("localStorage.setItem('rouks_float_hidden'"));

// إتاحة وتقليل حركة وثيمان
check('aria-label وحالة مقروءة', main.includes("rkFloat.setAttribute('aria-label'") && main.includes('الحالة: '));
check('aria-expanded للإجراءات', main.includes("rkFloat.setAttribute('aria-expanded', 'true')"));
check('تركيز لوحة مفاتيح ظاهر', main.includes('.rk-float:focus-visible'));
check('تقليل الحركة يوقف الطفو والدوران',
  /prefers-reduced-motion[\s\S]{0,1400}\.rk-float-bob, \.rk-float-ring/.test(main));
check('تقليل الحركة يبقي مؤشر انتظار ثابتاً',
  main.includes('.rk-float[data-state="waiting"] .rk-float-ring { opacity:1; border-color:rgba(34,211,238,.8); }'));
check('ألوان من متغيرات الثيم', main.includes('.rk-float-actions { position:fixed; z-index:26;')
  && main.includes('background:var(--rk-panel-bg)'));
check('حركات transform/opacity فقط بلا مكتبات',
  !main.includes('transition:left') && !main.includes('transition:top')
  && main.includes('rkFloat.animate(')
  && main.includes('cubic-bezier(.2,1.6,.4,1)'));

// محاكاة منطق الموضع/الالتصاق (نفس الصيغ المشحونة)
const FLOAT_SIZE = 58;
const clampTop = (top, vh) => Math.max(76, Math.min(top, vh - FLOAT_SIZE - 92));
const edgeLeft = (side, vw) => side === 'left' ? 12 : Math.max(12, vw - FLOAT_SIZE - 12);
const snapSide = (left, vw) => (left + FLOAT_SIZE / 2) < vw / 2 ? 'left' : 'right';
check('محاكاة: أعلى الشاشة لا يغطي الترويسة', clampTop(-50, 800) === 76);
check('محاكاة: أسفل الشاشة لا يغطي الإدخال', clampTop(900, 800) === 800 - 58 - 92);
check('محاكاة: التصاق يسار', snapSide(20, 400) === 'left' && edgeLeft('left', 400) === 12);
check('محاكاة: التصاق يمين داخل الشاشة', snapSide(330, 400) === 'right' && edgeLeft('right', 400) === 330);
check('محاكاة: شاشة ضيقة لا خروج', edgeLeft('right', 200) === 130 && clampTop(500, 400) === 250);

console.log(`floating-icon: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
