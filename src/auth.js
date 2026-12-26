// تجزئة PIN بـ PBKDF2 + ملح عشوائي (F-08) — بدل SHA-256 بلا ملح.
// الصيغة المحفوظة: pbkdf2$<iterations>$<saltHex>$<hashHex>
// verifyPin يقبل أيضاً التجزئة القديمة (SHA-256 hex) حتى لا يُقفل صاحب
// الجهاز، والعميل يرقّيها إلى الصيغة الجديدة عند أول دخول ناجح.
// تنبيه صادق: 4 أرقام = 10,000 احتمال مهما قويت التجزئة — PIN قفل
// واجهة ضد العبث العابر، لا حماية تشفيرية للبيانات أو رمز الوكيل.
const ITERATIONS = 150000;
const MAX_ITERATIONS = 2000000; // سقف ضد قيمة مخزنة فاسدة تجمّد الواجهة بحساب لا نهائي عملياً

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

async function pbkdf2(pin, saltBytes, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations },
    key,
    256
  );
  return toHex(bits);
}

export async function hashPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(pin, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toHex(salt.buffer)}$${hash}`;
}

export async function verifyPin(pin, stored) {
  if (typeof pin !== 'string' || typeof stored !== 'string' || !stored) return false;
  if (stored.startsWith('pbkdf2$')) {
    const parts = stored.split('$');
    if (parts.length !== 4) return false;
    if (!/^\d+$/.test(parts[1])) return false;
    const iterations = parseInt(parts[1], 10);
    if (!iterations || iterations < 10000 || iterations > MAX_ITERATIONS) return false;
    if (!/^[0-9a-f]{32}$/.test(parts[2]) || !/^[0-9a-f]{64}$/.test(parts[3])) return false;
    const candidate = await pbkdf2(pin, fromHex(parts[2]), iterations);
    // مقارنة بزمن ثابت تقريباً
    if (candidate.length !== parts[3].length) return false;
    let diff = 0;
    for (let i = 0; i < candidate.length; i++) diff |= candidate.charCodeAt(i) ^ parts[3].charCodeAt(i);
    return diff === 0;
  }
  // صيغة قديمة: SHA-256 hex بلا ملح — تُقبل مرة للترقية فقط.
  if (!/^[0-9a-f]{64}$/.test(stored)) return false;
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  const candidate = toHex(hashBuffer);
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) diff |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}
