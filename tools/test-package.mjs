// Test of the installable package: npm pack, install the archive into an empty project and run its commands there, the way
// a user gets it. Catches a file missing from `files` in package.json, which a run in the repository cannot see.
//   npm run test:package
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'morphical-package-'));
const app = path.join(tmp, 'app');
const exec = promisify(execFile);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const failures = [];
const step = async (name, fn) => {
  try { await fn(); console.log(`✓ ${name}`); }
  catch (e) { failures.push(name); console.error(`✗ ${name}\n${[e.stdout, e.stderr, e.message].filter(Boolean).join('\n').slice(0, 2000)}`); }
};
const expect = (ok, message) => { if (!ok) throw new Error(message); };

try {
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'package.json'), '{"name":"app","private":true}');
  const { stdout } = await exec(npm, ['pack', '--json', '--pack-destination', tmp], { cwd: ROOT, maxBuffer: 1 << 26 });
  const packed = JSON.parse(stdout);
  const archive = (Array.isArray(packed) ? packed : Object.values(packed))[0];
  const files = archive.files.map((f) => f.path);
  await step(`archive: ${files.length} files, ${Math.round(archive.size / 1024)} kB`, () => {
    const unwanted = files.filter((f) => /(^|\/)(node_modules|build|\.claude)\/|(^|\/)(\.env|TODO|IDEAS|CLAUDE)|^services\/|^tools\/(test|vendor)-|\/src\/(components|generated|fixtures)\//.test(f));
    expect(!unwanted.length, `should not ship: ${unwanted.join(', ')}`);
    for (const f of ['README.md', 'LICENSE', 'NOTICE', 'CATALOG.md', 'bin/morphical.mjs']) expect(files.includes(f), `missing ${f}`);
  });
  await exec(npm, ['install', '-D', '--no-audit', '--no-fund', path.join(tmp, archive.filename)], { cwd: app, maxBuffer: 1 << 26 });
  const bin = path.join(app, 'node_modules/morphical/bin/morphical.mjs');
  const run = (cwd, ...args) => exec(process.execPath, [bin, ...args], { cwd, env: { ...process.env, INIT_CWD: cwd }, maxBuffer: 1 << 26 });

  await step('version, help, catalog, badge', async () => {
    expect((await run(app, '--version')).stdout.trim() === version, 'wrong version');
    await run(app, 'help');
    expect(/SEL-09/.test((await run(app, 'catalog', 'combo')).stdout), 'catalog does not find SEL-09');
    await run(app, 'badge', '--list');
  });
  await Promise.all(['react', 'angular', 'react-native', 'swiftui', 'compose'].map((target) => step(`${target}: export, check, generate`, async () => {
    const dir = path.join(tmp, target);
    fs.mkdirSync(dir);
    await run(dir, 'export', '--target', target, 'SEL-09');
    await run(dir, 'check');
    await run(dir, 'generate', '--target', target, '--into', 'ui');
    expect(fs.existsSync(path.join(dir, 'ui')), 'nothing generated');
  })));
  await step('openui, tokens', async () => {
    const dir = path.join(tmp, 'react');
    await run(dir, 'openui');
    expect(fs.existsSync(path.join(dir, 'openui.yaml')), 'no openui.yaml');
    await run(dir, 'tokens', '--seed', 'morphical/seed.yaml', '--out', 'tokens');
  });
  await step('mcp: a client connects and reads a manifest', async () => {
    const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
    const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
    const client = new Client({ name: 'test', version: '0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [bin, 'mcp', path.join(tmp, 'react')], stderr: 'ignore' }));
    try {
      const r = await client.callTool({ name: 'get_component', arguments: { id: 'SEL-09' } });
      expect(r.structuredContent.source === 'project', 'the project manifest was not read');
    } finally { await client.close(); }
  });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failures.length) { console.error(`\n✗ ${failures.length} failed`); process.exit(1); }
console.log(`\n✓ package ${version} installs and works`);
