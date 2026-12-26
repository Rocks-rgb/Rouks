#!/usr/bin/env python3
"""Deploy rouks-worker-v2.js to Cloudflare via the connector's execute JS.

Regression gate (item 3, 2026-12-11): the unified regression harness
(files/regression/run-regression.mjs locally, tests/regression/ in the
repo) runs automatically BEFORE any PUT, against the exact candidate
worker bytes. Any failure blocks the deploy: non-zero exit, no PUT.
There is no silent bypass; the only emergency override is
--skip-regression "<reason>" with a non-empty reason printed loudly.
--check-only runs the gate and exits without deploying.

The sandbox fetch is restricted to the Cloudflare API base URL, so the
worker source cannot be fetched from a link. This script reads the file
locally, gzip+base64-embeds it into the execute code (the raw source
outgrew the OS argument limit at ~73KB, 2026-12-11), and the sandbox
decompresses it and verifies SHA-256 before the PUT.
No secret values are in this script.
"""
import argparse
import base64
import gzip
import hashlib
import json
import os
import subprocess
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def first_existing(candidates):
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


SRC_PATH = first_existing([
    os.environ.get("ROUKS_WORKER_SRC"),
    os.path.join(SCRIPT_DIR, "files", "rouks-worker-v2.js"),
    os.path.join(SCRIPT_DIR, "worker", "rouks-worker-v2.js"),
    "/home/hatch/workspace/goals/rouks-pwa/files/rouks-worker-v2.js",
])
MAIN_PATH = first_existing([
    os.environ.get("ROUKS_MAIN_SRC"),
    os.path.join(SCRIPT_DIR, "files", "main.js"),
    os.path.join(SCRIPT_DIR, "src", "main.js"),
    "/home/hatch/workspace/goals/rouks-pwa/files/main.js",
])
RUNNER_PATH = first_existing([
    os.environ.get("ROUKS_REGRESSION_RUNNER"),
    os.path.join(SCRIPT_DIR, "files", "regression", "run-regression.mjs"),
    os.path.join(SCRIPT_DIR, "tests", "regression", "run-regression.mjs"),
])


def run_regression_gate():
    """Run the harness on the candidate bytes. True only on full pass."""
    if not RUNNER_PATH:
        print("REGRESSION GATE: runner not found — deploy BLOCKED (fail closed)")
        return False
    if not MAIN_PATH:
        print("REGRESSION GATE: main.js not found — deploy BLOCKED (fail closed)")
        return False
    env = dict(os.environ)
    env["ROUKS_WORKER_PATH"] = SRC_PATH
    env["ROUKS_MAIN_PATH"] = MAIN_PATH
    print(f"REGRESSION GATE: node {RUNNER_PATH}")
    print(f"REGRESSION GATE: candidate worker {SRC_PATH}")
    proc = subprocess.run(
        ["node", RUNNER_PATH], env=env, timeout=1200,
    )
    if proc.returncode != 0:
        print(f"REGRESSION GATE: FAIL (exit {proc.returncode}) — deploy BLOCKED, no PUT sent")
        return False
    print("REGRESSION GATE: PASS")
    return True


def main():
    parser = argparse.ArgumentParser(description="Deploy Rouks worker (regression-gated)")
    parser.add_argument("--check-only", action="store_true",
                        help="run the regression gate only; do not deploy")
    parser.add_argument("--skip-regression", metavar="REASON", default=None,
                        help="EMERGENCY override: skip the gate; reason is required and printed")
    args = parser.parse_args()

    if not SRC_PATH:
        print("ERROR: worker source not found — nothing deployed")
        return 2
    with open(SRC_PATH, "rb") as f:
        raw = f.read()
    expected_sha = hashlib.sha256(raw).hexdigest()
    print(f"candidate: {SRC_PATH} bytes={len(raw)} sha256={expected_sha}")

    if args.skip_regression is not None:
        reason = args.skip_regression.strip()
        if not reason:
            print("ERROR: --skip-regression requires a non-empty reason — deploy BLOCKED")
            return 2
        print("=" * 60)
        print(f"WARNING: REGRESSION GATE SKIPPED BY EMERGENCY OVERRIDE: {reason}")
        print("=" * 60)
    elif not run_regression_gate():
        return 3

    if args.check_only:
        print("CHECK-ONLY: gate done, no PUT sent")
        return 0

    src_b64 = base64.b64encode(gzip.compress(raw, 9)).decode()
    metadata = {
        "main_module": "worker.js",
        "compatibility_date": "2026-12-08",
        # لا تمسح الأسرار/المتغيرات القائمة (AGENT_TOKEN وغيرها بالأسماء)
        "keep_bindings": ["secret_text", "plain_text"],
        "bindings": [
            {"type": "durable_object_namespace", "name": "ROUKS_AGENT", "class_name": "RouksAgent"},
            {"type": "durable_object_namespace", "name": "ROUKS_CONN_GATE", "class_name": "RouksConnGate"},
            {"type": "d1", "name": "ROUKS_DB", "id": "7277bf21-06e8-4b17-9e9f-afb3a08bb5dc"},
            {"type": "ai", "name": "AI"},
            {"type": "vectorize", "name": "ROUKS_VEC", "index_name": "rouks-memory"},
        ],
    }

    js = """
async () => {
  const b64 = SRC_B64_JSON;
  const metadata = META_JSON;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const src = await new Response(stream).text();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== EXPECTED_SHA) return { putSuccess: false, error: 'sha256 mismatch', got: hex };
  // ترحيل v3 مرة واحدة: إن كان ربط البوابة موجوداً أصلاً لا يُعاد
  // الترحيل (إعادة old_tag مرفوضة) — النشر idempotent.
  const settings = await cloudflare.request({ method: "GET", path: `/accounts/${accountId}/workers/scripts/rouks-agent/settings` });
  const bindings = (settings.result && settings.result.bindings) || [];
  if (!bindings.some((b) => b.name === "ROUKS_CONN_GATE")) {
    metadata.migrations = { new_sqlite_classes: ["RouksConnGate"] }; // بلا وسوم: المنصة رفضت old_tag (10079، لا وسوم سابقة)
  }
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("worker.js", new Blob([src], { type: "application/javascript+module" }), "worker.js");
  const put = await cloudflare.request({ method: "PUT", path: `/accounts/${accountId}/workers/scripts/rouks-agent`, body: form });
  if (!put.success) return { putSuccess: false, errors: put.errors };
  return { putSuccess: true, id: put.result && put.result.id, sha256: hex };
}
""".replace("SRC_B64_JSON", json.dumps(src_b64)).replace("META_JSON", json.dumps(metadata)).replace("EXPECTED_SHA", json.dumps(expected_sha))

    proc = subprocess.run(
        ["/opt/hatch/bin/cloudflare", "execute", "--arguments-json", json.dumps({"code": js})],
        capture_output=True, text=True, timeout=180,
    )
    print("STDOUT:", proc.stdout[:4000])
    print("STDERR:", proc.stderr[:2000])
    print("RC:", proc.returncode)
    if proc.returncode != 0 or '"putSuccess": true' not in proc.stdout and '"putSuccess":true' not in proc.stdout.replace(" ", ""):
        print("DEPLOY FAILED: PUT not confirmed")
        return 4
    print("DEPLOY OK: putSuccess confirmed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
