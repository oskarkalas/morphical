#!/usr/bin/env node
// Tests of the MCP server (tools/mcp.mjs) through an in-memory MCP client, on a temporary project exported with the CLI.
//   npm run test:mcp
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from './mcp.mjs';
import { ROOT } from './generate/lib.mjs';

const CLI = path.join(ROOT, 'bin/morphical.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'morphical-mcp-'));
const empty = path.join(tmp, 'empty'), project = path.join(tmp, 'project');
const cli = (cwd, ...args) => execFileSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, INIT_CWD: cwd } });

async function connect(root) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await createServer(root).connect(a);
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(b);
  return client;
}
const call = async (c, name, args = {}) => {
  const r = await c.callTool({ name, arguments: args });
  return { ...r, data: r.structuredContent, text: r.content?.[0]?.text ?? '' };
};

let none, proj;
before(async () => {
  fs.mkdirSync(empty); fs.mkdirSync(project);
  cli(project, 'export', 'SEL-09', '--target', 'react', '--no-agents');
  none = await connect(empty);
  proj = await connect(project);
});
after(async () => { await none?.close(); await proj?.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('lists six read-only tools and server instructions', async () => {
  const { tools } = await proj.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['catalog', 'check', 'get_component', 'get_context', 'get_doc', 'verify']);
  for (const t of tools) assert.equal(t.annotations.readOnlyHint, true, t.name);
  assert.match(proj.getInstructions(), /get_context/);
});

test('catalog finds items and marks what the project has', async () => {
  const a = await call(none, 'catalog', { query: 'combo' });
  const b = await call(proj, 'catalog', { query: 'combo' });
  assert.equal(a.data.items.find((i) => i.id === 'SEL-09').inProject, false);
  assert.equal(b.data.items.find((i) => i.id === 'SEL-09').inProject, true);
  assert.equal(b.data.items.find((i) => i.id === 'SEL-09').spec, true);
  const spec = await call(proj, 'catalog', { specOnly: true });
  assert.ok(spec.data.items.every((i) => i.spec));
});

test('without a project: core context with an export hint, check explains what to do', async () => {
  const ctx = await call(none, 'get_context', { id: 'SEL-09', target: 'react' });
  assert.equal(ctx.data.source, 'core');
  assert.match(ctx.data.next, /npx morphical export SEL-09 --target react/);
  const chk = await call(none, 'check');
  assert.equal(chk.isError, true);
  assert.match(chk.text, /run export first/);
});

test('get_component returns the project manifest as YAML', async () => {
  const r = await call(proj, 'get_component', { id: 'SEL-09' });
  assert.equal(r.data.source, 'project');
  assert.equal(r.data.status, 'adopted');
  assert.match(r.text, /^# SEL-09 Combobox/);
  assert.match(r.text, /\nid: SEL-09\n/);
  const missing = await call(proj, 'get_component', { id: 'XYZ-99' });
  assert.equal(missing.isError, true);
});

test('get_context: manifest, dependency interfaces, tokens, idioms and the same input hash as check', async () => {
  const ctx = (await call(proj, 'get_context', { id: 'SEL-09', target: 'react' })).data;
  assert.equal(ctx.source, 'project');
  assert.ok(ctx.dependencies['SEL-08'].interface.props, 'Listbox interface');
  assert.deepEqual(ctx.missingDependencies, []);
  assert.ok(ctx.tokens.length > 0 && ctx.tokens.every((t) => !t.includes('{')));
  assert.equal(ctx.platform.profile.id, 'react');
  assert.equal(ctx.platform.guide, 'morphical://docs/targets/react');
  const chk = (await call(proj, 'check')).data;
  assert.equal(chk.ok, true);
  assert.equal(ctx.inputHash, chk.items['SEL-09'].inputs);
  const bad = await call(proj, 'get_context', { id: 'SEL-09', target: 'nope' });
  assert.equal(bad.isError, true);
});

test('check reports a guardrail violation in a modified manifest', async () => {
  const file = path.join(project, 'morphical/components/SEL-09.combobox.yaml');
  const raw = fs.readFileSync(file, 'utf8');
  try {
    fs.writeFileSync(file, raw.replace(/^mustNot:\n  - .*\n/m, 'mustNot:\n'));
    assert.notEqual(fs.readFileSync(file, 'utf8'), raw, 'test fixture: the manifest has a mustNot list');
    const r = (await call(proj, 'check')).data;
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => /mustNot entry removed/.test(e)), r.errors.join('\n'));
    assert.equal(r.items['SEL-09'].status, 'modified');
  } finally { fs.writeFileSync(file, raw); }
});

test('verify: explains before generate, passes after it, and sees a hand edit', async () => {
  const before = await call(proj, 'verify');
  assert.equal(before.isError, true);
  assert.match(before.text, /nothing generated/);
  cli(project, 'generate', '--target', 'react', '--into', 'ui');
  const ok = (await call(proj, 'verify')).data;
  assert.equal(ok.ok, true);
  const comp = path.join(project, 'ui/src/components/Spinner.tsx');
  fs.mkdirSync(path.dirname(comp), { recursive: true });
  fs.writeFileSync(comp, '// @morphical-generated FBK-08 Spinner 0.2.0 inputs:HASH\nexport {};\n');
  const r = (await call(proj, 'verify')).data;
  assert.equal(r.ok, false);
  assert.ok(r.unstamped.some((x) => x.endsWith('Spinner.tsx')));
  const ctx = (await call(proj, 'get_context', { id: 'FBK-08', target: 'react' })).data;
  assert.equal(ctx.implementation.files[0].file, 'ui/src/components/Spinner.tsx');
  assert.equal(ctx.implementation.files[0].current, false);
});

test('get_doc: whole short docs, outline of long ones, sections', async () => {
  const guide = await call(proj, 'get_doc', { doc: 'guide' });
  assert.match(guide.text, /^# /);
  const outline = await call(proj, 'get_doc', { doc: 'targets/angular' });
  assert.match(outline.text, /Pass a section/);
  const part = await call(proj, 'get_doc', { doc: 'targets/angular', section: 'Pitfalls' });
  assert.match(part.text, /^#+ Pitfalls/);
  assert.ok(part.text.length < fs.readFileSync(path.join(ROOT, 'docs/targets/angular.md'), 'utf8').length);
  assert.doesNotMatch(part.text, /\n## (?!Pitfalls)/, 'stops at the next heading of the same level');
  const bad = await call(proj, 'get_doc', { doc: 'guide', section: 'no such heading at all' });
  assert.equal(bad.isError, true);
});

test('resources: documents and the project manifests', async () => {
  const { resources } = await proj.listResources();
  assert.ok(resources.some((r) => r.uri === 'morphical://docs/guide'));
  assert.ok(resources.some((r) => r.uri === 'morphical://manifests/SEL-09'));
  const r = await proj.readResource({ uri: 'morphical://manifests/SEL-08' });
  assert.match(r.contents[0].text, /id: SEL-08/);
  const { resourceTemplates } = await proj.listResourceTemplates();
  assert.equal(resourceTemplates[0].uriTemplate, 'morphical://manifests/{id}');
});
