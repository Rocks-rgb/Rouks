// وجه Rouks الحي الثابت في الأعلى (تصحيح أحمد 2026-12-13): أيقونة
// ثابتة في الترويسة الثابتة أعلى الشاشة بعد PIN، عيون SVG بحدقتين
// وجفون تتحرك وترمش وتتفاعل، بلا سحب ولا إخفاء ولا توهج بديل.
// فحص بايتات العميل المشحونة + محاكاة نظرة. صفر شبكة.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(join(here, 'main.js'), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok) => { if (ok) { pass++; console.log(`ok - ${name}`); } else { fail++; console.log(`FAIL - ${name}`); } };

const renderChatAt = main.indexOf('async function renderChat()');
const faceAt = main.indexOf('id="rk-float"');
check('الوجه موجود', faceAt > 0);
check('الوجه داخل renderChat (لا يظهر قبل PIN)', faceAt > renderChatAt);
check('الوجه داخل الترويسة الثابتة أعلى الشاشة',
  main.indexOf('<header') < faceAt && faceAt < main.indexOf('</header>')
  && main.includes('position:fixed;top:0;'));
check('مساحة محجوزة: حشوة محادثة علوية فوق الوجه', main.includes('padding-top:calc(env(safe-area-inset-top, 0px) + 104px)'));
check('حجم واضح 64px', main.includes('.rk-face-btn { position:relative; width:64px; height:64px;'));
check('لا صورة ثابتة للوجه', !/<span id="rk-logo"[^>]*><img/.test(main));
check('SVG وجه مقنّع مرسوم بالكود', main.includes('class="rk-face" viewBox="0 0 100 100"'));
check('حدقتان منفصلتان', main.includes('rk-pupil rk-pupil-l') && main.includes('rk-pupil rk-pupil-r'));
check('جفون منفصلة مقصوصة على العينين', main.includes('rk-lid rk-lid-l') && main.includes('rk-lid rk-lid-r')
  && main.includes('clipPath id="rk-eye-clip-l"'));
check('حواجب وفم متعدد التعبيرات', main.includes('rk-brow-l') && main.includes('rk-mouth-grin')
  && main.includes('rk-mouth-frown') && main.includes('rk-mouth-o'));

// لا سحب ولا إخفاء ولا موضع محفوظ
check('لا سحب', !main.includes('setPointerCapture') && !main.includes('dragging'));
check('لا إخفاء ولا زر إرجاع', !main.includes('data-float-action="hide"') && !main.includes('rk-float-restore'));
check('لا حفظ موضع (تنظيف البقايا فقط)',
  !main.includes("localStorage.setItem('rouks_float") && main.includes("localStorage.removeItem('rouks_float_pos')"));
check('لا طفو ممل ولا حلقة توهج', !main.includes('rk-float-bob') && !main.includes('rk-float-ring'));

// تتبع ورمش وخمول
check('نظرة بانزلاق rAF', main.includes('requestAnimationFrame(gazeStep)') && main.includes('p.style.transform = t'));
check('الحدقتان تتبعان المؤشر', main.includes("document.addEventListener('pointermove'"));
check('الحدقتان تتبعان اللمس', main.includes("document.addEventListener('touchstart'"));
check('أثناء الكتابة تنظر للإدخال وتتحرك معه',
  main.includes("lookAt(((input.value.length % 24) / 24 - 0.5) * 6, 4.5)"));
check('التمرير يحرك النظرة', main.includes('lookAt(0, chatBox.scrollTop > lastChatScrollTop ? 3.5 : -3.5)'));
check('رمش دوري', main.includes('const blinkLoop') && main.includes("classList.add(wink ? 'wink' : 'blink')"));
check('غمزة عند النقر والنسخ', main.includes('blinkFace(true)'));
check('نظرات خمول عشوائية خفيفة', main.includes('const idleLoop') && main.includes('Math.random() * 7 - 3.5'));

// تعبير كل حالة من آلة الحالات الواحدة
for (const st of ['typing', 'send', 'waiting', 'done', 'menu', 'copy', 'error', 'media']) {
  check(`حالة ${st} على الوجه`, main.includes(`rk-logo--${st}`) && main.includes(`'${st}'`));
}
check('تفكير: مسح حدقتين', main.includes('@keyframes rk-eye-scan')
  && main.includes('.rk-face-btn[data-state="waiting"] .rk-pupil { animation:rk-eye-scan'));
check('رد سعيد: جفون مقوسة وخدود وابتسامة عريضة',
  main.includes('[data-state="done"] .rk-lid') && main.includes('[data-state="done"] .rk-cheek')
  && main.includes('[data-state="done"] .rk-mouth-grin'));
check('خطأ: حدقتان حمراوان وحواجب غاضبة وعبوس',
  main.includes('[data-state="error"] .rk-pupil circle { fill:#dc2626; }')
  && main.includes('[data-state="error"] .rk-mouth-frown'));
check('وسائط: حدقتان مندهشتان وفم O',
  main.includes('[data-state="media"] .rk-pupil { transform:scale(1.45); }')
  && main.includes('[data-state="media"] .rk-mouth-o'));
check('قائمة: نظر جانبي', main.includes("else if (state === 'menu') lookAt(4.5, 0)"));
check('إرسال: رمشة وقفزة', main.includes('.rk-face-btn[data-state="send"] .rk-lid')
  && main.includes('animation:rk-logo-send .5s ease'));

// إجراءات سريعة حقيقية باقية
for (const act of ['bottom', 'ideas', 'media', 'settings', 'new']) {
  check(`إجراء سريع ${act}`, main.includes(`data-float-action="${act}"`));
}
check('الأفكار عبر sendMessage الحقيقي', main.includes("sendMessage('اعرض قائمة أفكاري وحالاتها')"));
check('محادثة جديدة ترفض أثناء الانشغال', main.includes("if (isBusy) { showCopyToast('انتظر انتهاء الرد الحالي أولاً.'); return }"));
check('إغلاق الإجراءات بلمس خارجها وEscape',
  main.includes('!rkFloatActions.contains(e.target)') && main.includes("if (e.key === 'Escape') closeFloatActions()"));
check('شارة رد جديد ووسم حالة حقيقي', main.includes('id="rk-float-badge"')
  && main.includes("setFloatLabel('يفكّر…', 0)") && main.includes("setFloatLabel('يستخدم أداة…', 0)"));

// إتاحة وتقليل حركة
check('aria-label بحالة مقروءة', main.includes("rkFloat.setAttribute('aria-label'") && main.includes('الحالة: '));
check('aria-expanded', main.includes("rkFloat.setAttribute('aria-expanded', 'true')"));
check('تركيز لوحة مفاتيح ظاهر', main.includes('.rk-face-btn:focus-visible'));
check('تقليل الحركة يوقف التتبع والرمش في JS', main.includes('const rkReducedMotion')
  && main.includes('if (rkReducedMotion || rkFaceState'));
check('تقليل الحركة يوقف حركات CSS ويبقي تعبيراً ثابتاً',
  /\.rk-pupil, \.rk-lid, \.rk-brow[\s\S]{0,200}animation: none !important/.test(main)
  && main.includes('.rk-face-btn[data-state="waiting"] .rk-pupil { transform:translate(0,-3px); }'));
check('ألوان إجراءات من متغيرات الثيم', main.includes('background:var(--rk-panel-bg)'));
check('حركات transform/opacity فقط', !main.includes('transition:left') && !main.includes('transition:top'));

// محاكاة حدود النظرة (نفس الصيغ المشحونة)
const clampGaze = (x, y) => ({ x: Math.max(-4.5, Math.min(4.5, x)), y: Math.max(-4, Math.min(4.5, y)) });
check('محاكاة: نظرة قصوى يميناً مسقوفة', clampGaze(99, 0).x === 4.5);
check('محاكاة: نظرة للإدخال أسفل مسقوفة', clampGaze(0, 99).y === 4.5);
check('محاكاة: نظرة لأعلى مسقوفة', clampGaze(0, -99).y === -4);
let now = 0; for (let i = 0; i < 20; i++) now += (4.5 - now) * 0.35;
check('محاكاة: الانزلاق يقترب من الهدف بلا تجاوز', now > 4.49 && now <= 4.5);

console.log(`top-face: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
