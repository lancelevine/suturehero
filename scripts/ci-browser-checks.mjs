// Runs the fast, reliable browser checks against a fresh dev server (CI and local).
// Usage: node scripts/ci-browser-checks.mjs [check-name ...]
//   CHROMIUM_PATH   browser binary (CI: /usr/bin/google-chrome)
//   CI_CHECK_RETRIES  extra attempts for a failing check (default 1; a pass on retry is reported as flaky)
//   CI_SHARD        "k/n": run only shard k of n (CI runs the shards on separate machines in parallel)
// Each check runs alone, with a time limit; the script exits non-zero if any check fails.
import {spawn} from 'node:child_process';

/** Checks that pass reliably in a software-rendered browser (timed 2026-11-26: about 7.5 min in total). */
const DEFAULT_CHECKS = [
  'check-ov9281-detect',
  'check-tracking-storage',
  'check-iphone-start',
  'check-camera-controls',
  'check-detection-previews',
  'check-production-mode',
  'check-hall-sensor',
  'check-layout',
  'check-tracking-lab',
  'check-tracking-lab-scroll',
  'check-free-tying',
  'check-sandbox',
  'check-course-export',
  'check-practice-setup',
  // Added 2026-11-27 after two clean sweeps in a software-rendered sandbox.
  'check-calibration-preview',
  // check-calibration-rotation: out of CI since 2026-11-30 with Lance's OK (fails in CI only, from build 0.308;
  // passes locally, also with Google Chrome). See docs/AGENT_HANDOFF.md Known issues; run it locally until fixed.
  'check-camera-aspect',
  'check-checkerboard-worker',
  'check-driver-depth',
  'check-dual-camera-fit',
  'check-full-scan',
  'check-guided-calibration',
  'check-marker-motion',
  'check-marker-recognition',
  'check-marker-rest',
  'check-neutral-placement',
  'check-predictive-decode',
  'check-profiler',
  'check-render-recovery',
  'check-ring-configuration',
  'check-ring-handoffs',
  'check-ring-markers',
  'check-rotation-frame',
  'check-status-strip',
  'check-stereo-motion',
  'check-stereo-rig-faces',
  'check-stereo-shortcut',
  'check-tracking-lab-layout',
  'check-tracking-motion',
  'check-tracking-panels',
  // Updated for bitmap flow frames (2026-11-27); passed 4/4 here.
  'check-performance',
  // Added 2026-11-28 after passing every local run: guided thread (many runs), stereo capture quality 3/3,
  // calibration UI 3/3 (after scrolling to the camera feed on phones).
  'check-guided-thread',
  'check-stereo-capture-quality',
  'check-calibration-ui',
  // Locked running stitch (2026-11-28): 3/3 locally.
  'check-running-lock',
  // Needle targeting drill (2026-11-30): 3/3 locally.
  'check-targeting',
  // Mode picker (2026-11-30): 3/3 locally.
  'check-mode-picker',
];
const PORT = 5173;
const SERVER_START_TIMEOUT_MS = 60_000;
const CHECK_TIMEOUT_MS = 6 * 60_000;
const RETRIES = Number(process.env.CI_CHECK_RETRIES ?? 1);

/** Seconds per check in CI (run 2026-11-28), used to balance shards; unlisted checks count as 15 s. */
const CHECK_SECONDS = {
  'check-running-lock': 261, 'check-practice-setup': 186, 'check-sandbox': 122, 'check-free-tying': 97,
  'check-layout': 93, 'check-calibration-ui': 91, 'check-tracking-lab': 76, 'check-guided-thread': 72,
  'check-hall-sensor': 47, 'check-stereo-capture-quality': 44, 'check-predictive-decode': 28,
  'check-render-recovery': 28, 'check-guided-calibration': 26, 'check-production-mode': 24,
  'check-rotation-frame': 24, 'check-performance': 23, 'check-calibration-rotation': 22,
  'check-tracking-panels': 20, 'check-calibration-preview': 18, 'check-targeting': 50,
};
const DEFAULT_CHECK_SECONDS = 15;

/** Longest-first greedy split of checks into `count` shards of similar total time; returns shard `index` (1-based). */
export function shardChecks(names, index, count) {
  const shards = Array.from({length: count}, () => ({seconds: 0, names: []}));
  const bySeconds = [...names].sort((a, b) => (CHECK_SECONDS[b] ?? DEFAULT_CHECK_SECONDS) - (CHECK_SECONDS[a] ?? DEFAULT_CHECK_SECONDS));
  for (const name of bySeconds) {
    const lightest = shards.reduce((best, shard) => (shard.seconds < best.seconds ? shard : best));
    lightest.names.push(name);
    lightest.seconds += CHECK_SECONDS[name] ?? DEFAULT_CHECK_SECONDS;
  }
  return shards[index - 1].names;
}

const requested = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_CHECKS;
const shardMatch = /^(\d+)\/(\d+)$/.exec(process.env.CI_SHARD ?? '');
if (process.env.CI_SHARD && (!shardMatch || Number(shardMatch[1]) < 1 || Number(shardMatch[1]) > Number(shardMatch[2]))) {
  console.error(`CI_SHARD must be "k/n" with 1 <= k <= n (got "${process.env.CI_SHARD}")`);
  process.exit(2);
}
const checks = shardMatch ? shardChecks(requested, Number(shardMatch[1]), Number(shardMatch[2])) : requested;
if (shardMatch) console.log(`Shard ${shardMatch[1]}/${shardMatch[2]}: ${checks.length} checks`);
const url = `http://127.0.0.1:${PORT}/`;

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {stdio: ['ignore', 'pipe', 'pipe']});
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += chunk; });
server.stderr.on('data', (chunk) => { serverLog += chunk; });

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < SERVER_START_TIMEOUT_MS) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Dev server did not start within ${SERVER_START_TIMEOUT_MS / 1000} s\n${serverLog}`);
}

function runCheck(name) {
  return new Promise((resolve) => {
    const started = Date.now();
    let output = '';
    const child = spawn(process.execPath, [`scripts/${name}.mjs`], {env: {...process.env, SUTURE_TEST_URL: url}, stdio: ['ignore', 'pipe', 'pipe']});
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    const timer = setTimeout(() => { output += `\nTimed out after ${CHECK_TIMEOUT_MS / 1000} s`; child.kill('SIGKILL'); }, CHECK_TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({passed: code === 0, seconds: Math.round((Date.now() - started) / 1000), output});
    });
  });
}

const results = [];
try {
  await waitForServer();
  for (const name of checks) {
    let attempt = 0, result;
    do {
      result = await runCheck(name);
      attempt++;
    } while (!result.passed && attempt <= RETRIES);
    const status = result.passed ? (attempt > 1 ? 'PASS (flaky: passed on retry)' : 'PASS') : 'FAIL';
    results.push({name, status, passed: result.passed});
    console.log(`${status.padEnd(30)} ${name} (${result.seconds} s)`);
    if (!result.passed || attempt > 1) console.log(result.output.split('\n').slice(-25).map((line) => '    ' + line).join('\n'));
  }
} finally {
  server.kill();
}
const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed${failed.length ? ' · failed: ' + failed.map((r) => r.name).join(', ') : ''}`);
process.exit(failed.length ? 1 : 0);
