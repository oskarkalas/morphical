#!/usr/bin/env node
// Conformance tests of selected components only, with a short report: one line per component and target, and for a
// failure only the test name and the first lines of its message. Meant for the write-test-fix loop of an LLM (or a
// person) working on a few components, where the full suites and their verbose output cost time and context. The full
// suites (npm run test:react, test:react-native, test:angular) still run before a commit.
// Steps: generation (template part; only the stale or missing selected components are reported), type check of each
// target (only errors, files of the selected components first), then the conformance tests of the selected components
// through each runner's JSON reporter.
// Usage: node tools/test-one.mjs <ID|Name>… [--target react,react-native,angular] [--no-typecheck] [--max-failures N]
//   npm run test:one -- ACT-01 Badge --target angular
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'build/test-one');
const TARGETS = {
  react: { pkg: 'packages/react', ext: 'tsx' },
  'react-native': { pkg: 'packages/react-native', ext: 'tsx' },
  angular: { pkg: 'packages/angular', ext: 'ts' },
};

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const targets = (opt('--target') ?? Object.keys(TARGETS).join(',')).split(',').map((t) => t.trim()).filter(Boolean);
const maxFailures = Number(opt('--max-failures') ?? 5);
const typecheck = !flag('--no-typecheck');
for (const t of targets) if (!TARGETS[t]) die(`unknown target ${t} (${Object.keys(TARGETS).join(', ')})`);
if (!args.length) die('usage: node tools/test-one.mjs <ID|Name>… [--target react,react-native,angular] [--no-typecheck] [--max-failures N]');

function die(msg) { console.error(`✗ ${msg}`); process.exit(2); }
const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');
const run = (cmd, argv, cwd = ROOT) => {
  const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CI: '1', FORCE_COLOR: '0' } });
  return { code: r.status ?? 1, out: strip(`${r.stdout ?? ''}${r.stderr ?? ''}`) };
};
const tail = (s, n) => s.trim().split('\n').slice(-n).map((l) => `    ${l}`).join('\n');

// Selected specs: an ID (ACT-01) or a name (Button, button), components and behaviors.
const specs = [];
for (const dir of ['core/components', 'core/behaviors']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.yaml'))) {
    const y = YAML.parse(fs.readFileSync(path.join(ROOT, dir, f), 'utf8'));
    specs.push({ id: y.id, name: y.name });
  }
}
const selected = args.map((a) => {
  const s = specs.find((x) => x.id.toLowerCase() === a.toLowerCase() || x.name.toLowerCase() === a.toLowerCase());
  if (!s) die(`no spec ${a}`);
  return s;
});
const ids = new Set(selected.map((s) => s.id));
const label = (s) => `${s.id} ${s.name}`;
let failed = false;

// 1. Generation (tokens first in a fresh checkout). Only what concerns the selected specs is printed.
if (!fs.existsSync(path.join(ROOT, 'build/tokens'))) {
  const tok = run(process.execPath, ['tools/derive-tokens.mjs']);
  if (tok.code) { console.log(`✗ tokens\n${tail(tok.out, 15)}`); process.exit(1); }
}
// Only the selected targets are regenerated, so runs for different targets can go in parallel (each target generator
// rewrites only its own package). Tokens are not regenerated (npm run generate or check does that).
const GENERATORS = { react: ['react.mjs', 'generateReact'], 'react-native': ['react-native.mjs', 'generateReactNative'], angular: ['angular.mjs', 'generateAngular'] };
for (const t of targets) {
  const [file, fn] = GENERATORS[t];
  let r;
  try { r = (await import(`./generate/${file}`))[fn](); }
  catch (e) { console.log(`✗ ${t.padEnd(12)} generate: ${e.message}`); process.exit(1); }
  // A new file with a placeholder input hash (inputs:0000000000000000; the generator accepts only hex) is expected until
  // the stamp at the end of the session.
  for (const l of r.report.stale.filter((l) => [...ids].some((id) => l.includes(` ${id} `)) && !/\((HASH|0+) →/.test(l))) {
    console.log(`⚠ ${t.padEnd(12)} stale: ${l} (manifest changed since the stamp)`);
  }
}

fs.mkdirSync(OUT, { recursive: true });
for (const t of targets) {
  const { pkg, ext } = TARGETS[t];
  if (!fs.existsSync(path.join(ROOT, pkg, 'node_modules')) && t !== 'react') { console.log(`✗ ${t}: dependencies missing (npm ci --prefix ${pkg})`); failed = true; continue; }
  const files = new Map(selected.map((s) => [s.id, `test/conformance/${s.id}.${s.name}.test.${ext}`]));
  const present = selected.filter((s) => fs.existsSync(path.join(ROOT, pkg, files.get(s.id))));
  for (const s of selected.filter((s) => !present.includes(s))) console.log(`– ${t.padEnd(12)} ${label(s)}: no tests generated (implementation missing, or no scenarios)`);
  if (!present.length) continue;

  // 2. Type check of the whole package (types cross files), errors in the selected components first.
  if (typecheck) {
    const tc = run('npm', ['--prefix', pkg, 'run', '--silent', 'typecheck']);
    if (tc.code) {
      const errs = tc.out.split('\n').filter((l) => /error TS\d+/.test(l));
      const mine = errs.filter((l) => selected.some((s) => l.includes(s.name) || l.includes(s.id)));
      const shown = [...mine, ...errs.filter((l) => !mine.includes(l))].slice(0, 10);
      console.log(`✗ ${t.padEnd(12)} typecheck: ${errs.length || '?'} errors${errs.length > shown.length ? `, first ${shown.length}` : ''}`);
      console.log(shown.length ? shown.map((l) => `    ${l.trim()}`).join('\n') : tail(tc.out, 15));
      failed = true;
      continue;
    }
  }

  // 3. Tests of the selected components through the JSON reporter (Vitest and Jest share the format).
  const json = path.join(OUT, `${t}.json`);
  fs.rmSync(json, { force: true });
  const list = present.map((s) => files.get(s.id));
  const res =
    t === 'react' ? run('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${json}`, ...list], path.join(ROOT, pkg))
    : t === 'react-native' ? run('npx', ['jest', '--json', `--outputFile=${json}`, '--testPathPatterns', ...present.map((s) => `test/conformance/${s.id}\\.`)], path.join(ROOT, pkg))
    : run('npx', ['ng', 'test', ...list.flatMap((f) => ['--include', f]), '--reporters', 'json', '--output-file', json], path.join(ROOT, pkg));
  if (!fs.existsSync(json)) { console.log(`✗ ${t.padEnd(12)} runner failed (exit ${res.code})\n${tail(res.out, 20)}`); failed = true; continue; }
  const report = JSON.parse(fs.readFileSync(json, 'utf8'));
  // An error outside a test (an unhandled rejection, an Angular effect) fails the run although every test passed.
  const unhandled = res.code && !report.testResults.some((r) => r.status === 'failed');
  for (const s of present) {
    const file = report.testResults.find((r) => r.name.includes(`${s.id}.${s.name}.test.`));
    const tests = file?.assertionResults ?? [];
    const pass = tests.filter((a) => a.status === 'passed').length;
    const bad = tests.filter((a) => a.status === 'failed');
    const skipped = tests.length - pass - bad.length;
    if (!file || !tests.length) {
      // No test ran: the suite did not load (import or browser error); the runner output says why.
      const why = strip(file?.message || res.out).split('\n').filter((l) => /error|Error|✗|FAIL/.test(l) && !/^\s+at /.test(l)).slice(0, 8);
      console.log(`✗ ${t.padEnd(12)} ${label(s)}: suite failed to run`);
      console.log(why.length ? why.map((l) => `    ${l.trim()}`).join('\n') : tail(res.out, 15));
      failed = true;
      continue;
    }
    console.log(`${bad.length ? '✗' : '✓'} ${t.padEnd(12)} ${label(s)}: ${pass}/${tests.length} passed${skipped ? ` (${skipped} skipped: untestable on the target)` : ''}`);
    for (const a of bad.slice(0, maxFailures)) {
      const msg = strip((a.failureMessages ?? []).join('\n')).split('\n').filter((l) => l.trim() && !/^\s+at /.test(l)).slice(0, 6);
      console.log(`    ✗ ${a.title}\n${msg.map((l) => `      ${l.trim()}`).join('\n')}`);
    }
    if (bad.length > maxFailures) console.log(`    … ${bad.length - maxFailures} more (--max-failures)`);
    if (bad.length) failed = true;
  }
  if (unhandled) {
    console.log(`✗ ${t.padEnd(12)} errors outside the tests (exit ${res.code})\n${tail(strip(res.out), 20)}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
