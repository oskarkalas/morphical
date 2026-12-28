#!/usr/bin/env node
// Runs the Angular conformance suite (and test/idioms.test.ts) with non-default stack idioms, so the generated contracts,
// the runtime helpers and the LLM components are shown to work with every option, not only the core defaults.
// Each variant copies core/platforms into build/idioms/<n>/platforms with idioms.<name>.chosen set (as a project would in
// its copy), regenerates the Angular template part, type checks and runs ng test. At the end the default generation is
// restored (tools/generate/index.mjs).
// Usage: node tools/test-angular-idioms.mjs [--variant N]   (needs npm ci --prefix packages/angular; --variant repeats one)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Every option of every idiom appears in at least one variant (the defaults are covered by npm run test:angular).
const VARIANTS = [
  { hostAttributes: 'host', namedContent: 'content-projection', controllableValues: 'input-output', selector: { kind: 'attribute', prefix: 'ui' } },
  { hostAttributes: 'none', namedContent: 'both', controllableValues: 'model', selector: { kind: 'element', prefix: 'app' } },
];

const run = (cmd, args, env) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } });

const only = process.argv.includes('--variant') ? Number(process.argv[process.argv.indexOf('--variant') + 1]) : null;
if (only !== null && !VARIANTS[only - 1]) { console.error(`--variant takes 1 to ${VARIANTS.length}`); process.exit(1); }

let failed = 0;
try {
  for (const [i, chosen] of VARIANTS.entries()) {
    if (only !== null && only !== i + 1) continue;
    const dir = path.join(ROOT, 'build/idioms', String(i + 1), 'platforms');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(path.join(ROOT, 'core/platforms'))) fs.copyFileSync(path.join(ROOT, 'core/platforms', f), path.join(dir, f));
    const file = path.join(dir, 'angular.yaml');
    const profile = YAML.parse(fs.readFileSync(file, 'utf8'));
    for (const [k, v] of Object.entries(chosen)) profile.idioms[k].chosen = v;
    fs.writeFileSync(file, YAML.stringify(profile));
    const label = Object.entries(chosen).map(([k, v]) => `${k} ${typeof v === 'string' ? v : Object.values(v).join(' ')}`).join(', ');
    console.log(`\n=== idioms variant ${i + 1}: ${label}`);
    try {
      // Generate the Angular part only, from the variant profile (the other targets are untouched).
      run(process.execPath, ['--input-type=module', '-e', [
        `import { configure } from ${JSON.stringify(path.join(ROOT, 'tools/generate/lib.mjs'))};`,
        `configure({ platformsDir: ${JSON.stringify(dir)} });`,
        `const { generateAngular } = await import(${JSON.stringify(path.join(ROOT, 'tools/generate/angular.mjs'))});`,
        `const r = generateAngular();`,
        `if (r.report.stale.length) { console.error('stale: ' + r.report.stale.join(', ')); process.exit(1); }`,
        `console.log('angular ' + r.written.length + ' files');`,
      ].join('\n')]);
      run('npm', ['--prefix', 'packages/angular', 'run', 'typecheck']);
      run('npm', ['--prefix', 'packages/angular', 'test']);
    } catch {
      failed++;
      console.error(`✗ idioms variant ${i + 1} failed`);
    }
  }
} finally {
  console.log('\n=== restoring the default generation');
  execFileSync(process.execPath, ['tools/generate/index.mjs'], { cwd: ROOT, stdio: 'ignore' });
}
if (failed) process.exit(1);
console.log(`\n✓ ${only ? `idiom variant ${only}` : `${VARIANTS.length} idiom variants`} passed`);
