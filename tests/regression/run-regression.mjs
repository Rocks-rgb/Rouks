// مشغّل حزام الانحدار الموحّد — Rouks (بند 3، 2026-12-11)
// يجمع: core-fw (F/W) + أحزمة الموجات أ/ج/د/هـ + QR، على بايتات
// العامل والعميل المشحونة بعينها (هاشات مطبوعة)، وخرج بعدّ واضح.
// فشل أي حزام أو غيابه أو تعذر قراءة عدّه = فشل كلي (fail closed).
// تشغيل يدوي: node run-regression.mjs [--only core|a|c|d|e|qr]
// مسارات بديلة: ROUKS_WORKER_PATH / ROUKS_MAIN_PATH / ROUKS_HARNESS_DIR
// (deploy-v2.py يمرر مسار النسخة المرشحة قبل أي نشر).
// صفر شبكة حقيقية وصفر توليد بحصة حقيقية في كل الأحزمة.
import { spawnSync } from 'node:child_process';
import {
  readFileSync, writeFileSync, mkdtempSync, existsSync, copyFileSync, rmSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function locate(envName, candidates, label) {
  if (process.env[envName]) {
    const p = resolve(process.env[envName]);
    if (!existsSync(p)) { console.error(`REGRESSION FAIL: ${label} missing at ${p}`); process.exit(2); }
    return p;
  }
  for (const c of candidates) {
    const p = resolve(here, c);
    if (existsSync(p)) return p;
  }
  console.error(`REGRESSION FAIL: ${label} not found (${candidates.join(', ')})`);
  process.exit(2);
}

const workerPath = locate('ROUKS_WORKER_PATH',
  ['../rouks-worker-v2.js', '../../worker/rouks-worker-v2.js'], 'worker');
const mainPath = locate('ROUKS_MAIN_PATH',
  ['../main.js', '../../src/main.js'], 'main.js');
const harnessDir = (() => {
  if (process.env.ROUKS_HARNESS_DIR) return locate('ROUKS_HARNESS_DIR', [], 'harness dir');
  for (const c of ['..', './harnesses']) {
    const p = resolve(here, c);
    if (existsSync(join(p, 'test-wave-a-2026-12-11.mjs'))) return p;
  }
  console.error('REGRESSION FAIL: harness dir not found (../ or ./harnesses)');
  process.exit(2);
})();

const workerBytes = readFileSync(workerPath);
const mainBytes = readFileSync(mainPath);
console.log('=== Rouks regression harness ===');
console.log(`worker: ${workerPath}`);
console.log(`worker sha256: ${sha(workerBytes)} bytes: ${workerBytes.length}`);
console.log(`main:   ${mainPath}`);
console.log(`main sha256:   ${sha(mainBytes)} bytes: ${mainBytes.length}`);

// مرحلة تجهيز: الأحزمة القائمة تقرأ rouks-worker-v2.js وmain.js
// بجانبها — نجهز نسخة مؤقتة بالبايتات نفسها (هاشها يطابق أعلاه)
// فتُختبر النسخة المرشحة بعينها أينما كان مسارها.
const stage = mkdtempSync(join(tmpdir(), 'rouks-regression-'));
writeFileSync(join(stage, 'rouks-worker-v2.js'), workerBytes);
writeFileSync(join(stage, 'main.js'), mainBytes);
if (sha(readFileSync(join(stage, 'rouks-worker-v2.js'))) !== sha(workerBytes)
  || sha(readFileSync(join(stage, 'main.js'))) !== sha(mainBytes)) {
  console.error('REGRESSION FAIL: staged bytes differ from shipped bytes');
  process.exit(2);
}

// stage _headers (CSP المشحون) بجانب النسخة المجهزة لفحص csp-fetch.
for (const c of ['../../publish/public/_headers', '../../public/_headers']) {
  const hp = resolve(here, c);
  if (existsSync(hp)) { copyFileSync(hp, join(stage, '_headers')); break; }
}

const SUITES = [
  { id: 'core', label: 'core-fw (F/W)', file: join(here, 'test-core-fw.mjs'), staged: false },
  { id: 'a', label: 'wave-a', file: join(harnessDir, 'test-wave-a-2026-12-11.mjs'), staged: true },
  { id: 'c', label: 'wave-c', file: join(harnessDir, 'test-wave-c-2026-12-11.mjs'), staged: true },
  { id: 'd', label: 'wave-d', file: join(harnessDir, 'test-wave-d-2026-12-11.mjs'), staged: true },
  { id: 'e', label: 'wave-e', file: join(harnessDir, 'test-wave-e-2026-12-11.mjs'), staged: true },
  { id: 'qr', label: 'qr', file: join(harnessDir, 'test-qr-2026-12-11.mjs'), staged: true },
  { id: 'theme', label: 'theme-menu', file: join(harnessDir, 'test-theme-menu-2026-12-11.mjs'), staged: true },
  { id: 'supplied', label: 'supplied-copy', file: join(harnessDir, 'test-supplied-copy-2026-12-11.mjs'), staged: true },
  { id: 'typo', label: 'typo-dialect', file: join(harnessDir, 'test-typo-dialect-2026-12-11.mjs'), staged: true },
  { id: 'pin', label: 'pin-session', file: join(harnessDir, 'test-pin-session-2026-12-13.mjs'), staged: true },
  { id: 'pin-recovery', label: 'pin-recovery', file: join(harnessDir, 'test-pin-recovery-2026-12-14.mjs'), staged: true },
  { id: 'icon', label: 'app-icon', file: join(harnessDir, 'test-icon-2026-12-13.mjs'), staged: true },
  { id: 'layout', label: 'welcome-layout', file: join(harnessDir, 'test-welcome-layout-2026-12-13.mjs'), staged: true },
  { id: 'csp', label: 'csp-fetch', file: join(harnessDir, 'test-csp-fetch-2026-12-13.mjs'), staged: true },
  { id: 'face', label: 'top-face', file: join(harnessDir, 'test-top-face-2026-12-13.mjs'), staged: true },
  { id: 'audit', label: 'code-audit', file: join(harnessDir, 'test-code-audit-2026-12-25.mjs'), staged: true },
  { id: 'pwa', label: 'pwa-audit', file: join(harnessDir, 'test-pwa-audit-2026-12-26.mjs'), staged: false },
];

const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : null;
const selected = only ? SUITES.filter((s) => s.id === only) : SUITES;
if (!selected.length) {
  console.error(`REGRESSION FAIL: unknown --only ${only}`);
  process.exit(2);
}

function parseCounts(out) {
  const matches = [...out.matchAll(/(\d+)\s*(?:pass|ناجح)[,،]?\s*(\d+)\s*(?:fail|فاشل)/g)];
  if (!matches.length) return null;
  const m = matches[matches.length - 1];
  return { pass: Number(m[1]), fail: Number(m[2]) };
}

let totalPass = 0, totalFail = 0, suitesFailed = 0;
const rows = [];
for (const suite of selected) {
  if (!existsSync(suite.file)) {
    console.log(`\n--- ${suite.label}: MISSING ${suite.file}`);
    rows.push([suite.label, 0, 1, 'missing']);
    totalFail += 1; suitesFailed++;
    continue;
  }
  let runPath = suite.file;
  if (suite.staged) {
    runPath = join(stage, basename(suite.file));
    copyFileSync(suite.file, runPath);
  }
  console.log(`\n--- ${suite.label} (${basename(suite.file)}) ---`);
  const started = Date.now();
  const proc = spawnSync(process.execPath, [runPath], {
    encoding: 'utf8',
    timeout: 240000,
    maxBuffer: 32 * 1024 * 1024,
    env: {
      ...process.env,
      ROUKS_WORKER_PATH: workerPath,
      ROUKS_MAIN_PATH: mainPath,
      ROUKS_PUBLIC_DIR: process.env.ROUKS_PUBLIC_DIR || join(dirname(mainPath), '../public'),
    },
  });
  const out = `${proc.stdout || ''}${proc.stderr || ''}`;
  process.stdout.write(out.endsWith('\n') ? out : `${out}\n`);
  const counts = parseCounts(out);
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  if (proc.error || proc.status !== 0 || !counts || counts.fail > 0) {
    const why = proc.error ? String(proc.error.message || proc.error)
      : !counts ? 'unparseable counts (fail closed)'
        : `exit ${proc.status}`;
    console.log(`--- ${suite.label}: FAILED (${why}, ${secs}s)`);
    rows.push([suite.label, counts ? counts.pass : 0, counts ? Math.max(counts.fail, 1) : 1, why]);
    totalPass += counts ? counts.pass : 0;
    totalFail += counts ? Math.max(counts.fail, 1) : 1;
    suitesFailed++;
  } else {
    console.log(`--- ${suite.label}: OK ${counts.pass}/${counts.pass + counts.fail} (${secs}s)`);
    rows.push([suite.label, counts.pass, 0, 'ok']);
    totalPass += counts.pass;
  }
}

rmSync(stage, { recursive: true, force: true });
console.log('\n=== regression summary ===');
for (const [label, p, f, note] of rows) {
  console.log(`${label}: ${p} pass, ${f} fail (${note})`);
}
console.log(`TOTAL: ${totalPass} pass, ${totalFail} fail, suites failed: ${suitesFailed}/${selected.length}`);
if (totalFail > 0 || suitesFailed > 0) {
  console.log('REGRESSION: FAIL — deploy must be blocked');
  process.exit(1);
}
console.log('REGRESSION: PASS');
process.exit(0);
