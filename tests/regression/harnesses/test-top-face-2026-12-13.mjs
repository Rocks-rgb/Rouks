// وجه Rouks المقنّع الثابت في الأعلى (اختيار أحمد 2026-12-15):
// صورة /face.svg دائرية 64px في الترويسة الثابتة بعد PIN، تتفاعل
// بحركات الحاوية وحلقات لونية لكل حالة. لا وجه SVG مرسوم ولا
// حدقات/جفون ولا سحب ولا إخفاء. فحص بايتات العميل المشحونة. صفر شبكة.
import { readFileSync, existsSync } from 'node:fs';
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
check('حجم واضح 64px دائري', main.includes('.rk-face-btn { position:relative; width:64px; height:64px;')
  && main.includes('.rk-face-img { display:block; width:64px; height:64px; border-radius:50%;'));
check('صورة المقنّع /face.svg في الزر', main.includes('<img class="rk-face-img" src="/face.svg"'));
check('لا وجه SVG مرسوم ولا حدقات ولا جفون',
  !main.includes('rk-pupil') && !main.includes('rk-lid') && !main.includes('class="rk-face"')
  && !main.includes('lookAt') && !main.includes('blinkFace'));
// أصل الصورة موجود في public (نصي: SVG يضمّن webp base64)
const faceCandidates = [
  join(here, '../publish/public/face.svg'),
  join(here, '../../public/face.svg'),
  join(process.env.ROUKS_PUBLIC_DIR || '/nonexistent', 'face.svg'),
  process.env.ROUKS_MAIN_PATH
    ? join(dirname(process.env.ROUKS_MAIN_PATH), '../publish/public/face.svg') : '/nonexistent',
  process.env.ROUKS_MAIN_PATH
    ? join(dirname(process.env.ROUKS_MAIN_PATH), '../public/face.svg') : '/nonexistent',
];
const facePath = faceCandidates.find((p) => existsSync(p));
check('أصل face.svg موجود في public', !!facePath);
if (facePath) {
  const face = readFileSync(facePath, 'utf8');
  check('face.svg نصي يضمّن صورة base64', face.startsWith('<svg') && face.includes('data:image/webp;base64,'));
}

// لا سحب ولا إخفاء ولا موضع محفوظ
check('لا سحب', !main.includes('setPointerCapture') && !main.includes('dragging'));
check('لا إخفاء ولا زر إرجاع', !main.includes('data-float-action="hide"') && !main.includes('rk-float-restore'));
check('لا حفظ موضع (تنظيف البقايا فقط)',
  !main.includes("localStorage.setItem('rouks_float") && main.includes("localStorage.removeItem('rouks_float_pos')"));
check('لا طفو ولا حلقة توهج عائمة', !main.includes('rk-float-bob') && !main.includes('rk-float-ring'));

// تفاعل كل حالة من آلة الحالات الواحدة: حركة حاوية + حلقة لونية
for (const st of ['typing', 'send', 'waiting', 'done', 'menu', 'copy', 'error', 'media']) {
  check(`حالة ${st} على الوجه`, main.includes(`rk-logo--${st}`) && main.includes(`'${st}'`));
}
for (const st of ['typing', 'waiting', 'done', 'error', 'menu', 'media']) {
  check(`حلقة لونية لحالة ${st}`, main.includes(`.rk-face-btn[data-state="${st}"] .rk-face-img`));
}
check('تفكير: تنفس الحاوية', main.includes('animation:rk-logo-wait 1.6s ease-in-out infinite'));
check('رد: قفزة الحاوية', main.includes('animation:rk-logo-done .55s ease'));
check('خطأ: اهتزاز الحاوية', main.includes('animation:rk-logo-shake .45s ease'));
check('قائمة: ميلان الحاوية', main.includes('.rk-logo--menu { transform:rotate(7deg) scale(1.05); }'));
check('كتابة: تكبير وميلان', main.includes('.rk-logo--typing { transform:scale(1.06) rotate(-3deg); }'));
check('إرسال: نبضة الحاوية', main.includes('animation:rk-logo-send .5s ease'));
check('وسائط ونسخ: نبضة', main.includes('.rk-logo--media { animation:rk-logo-pop .45s ease; }')
  && main.includes('.rk-logo--copy { animation:rk-logo-pop .45s ease; }'));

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
check('تقليل الحركة يوقف حركات الوجه في CSS',
  /\.rk-logo, \.rk-face-img \{ animation: none !important; transition: none !important; \}/.test(main));
check('ألوان إجراءات من متغيرات الثيم', main.includes('background:var(--rk-panel-bg)'));
check('حركات transform/opacity فقط', !main.includes('transition:left') && !main.includes('transition:top'));

console.log(`top-face: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
