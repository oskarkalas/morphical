// Tests of the icon set (FND-13, docs/icons.md): the catalog, the reader of a project's SVG files and the project's folder:
// npm run test:icons.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import YAML from 'yaml';
import { ROOT, loadSpecs } from './generate/lib.mjs';
import { defaultDrawings, iconCatalog, loadProjectIcons, NAME, parseSvg, resolveIconSet } from './icon-set.mjs';

const svg = (body, attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;
const folder = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morphical-icons-'));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  return dir;
};
const LINE = svg('<path d="M4 12h16"/>');

test('every name of the catalog has a meaning and a default drawing', () => {
  const catalog = iconCatalog(), drawings = defaultDrawings();
  assert.deepEqual(Object.keys(drawings), Object.keys(catalog));
  for (const [name, c] of Object.entries(catalog)) { assert.match(name, NAME); assert.ok(c.meaning, name); assert.ok(drawings[name].length, name); }
});

test('usedBy lists every component that draws the icon, or one it is made of', () => {
  const catalog = iconCatalog(), missing = new Set();
  // A component that composes another may repeat its part: the other one comes with it into a project.
  const specs = loadSpecs(), within = (id, seen = new Set()) => { if (!seen.has(id)) { seen.add(id); for (const d of specs.get(id)?.spec.dependsOn ?? []) within(d, seen); } return seen; };
  for (const target of ['react', 'angular', 'react-native']) {
    const dir = path.join(ROOT, 'packages', target, 'src/components');
    for (const f of fs.readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/^Icon\.tsx?$/.test(f))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8'), id = src.match(/@morphical-generated (\S+)/)[1];
      for (const line of src.split('\n').filter((l) => /icon/i.test(l) && !/^\s*(\*|\/\/|import)/.test(l))) {
        for (const [, name] of line.matchAll(/["']([a-zA-Z]+)["']/g)) if (Object.hasOwn(catalog, name) && !(catalog[name].usedBy ?? []).some((u) => within(id).has(u))) missing.add(`${name}: ${id} (${target}/${f}: ${line.trim().slice(0, 90)})`);
      }
    }
  }
  assert.deepEqual([...missing], []);
});

test('no component mirrors an icon itself', () => {
  // Sparkline and OrgChart mirror their own drawing (a line, the connectors), not an icon.
  for (const target of ['react', 'angular', 'react-native']) {
    const dir = path.join(ROOT, 'packages', target, 'src/components');
    for (const f of fs.readdirSync(dir).filter((f) => !/^(Icon|Sparkline|OrgChart)\./.test(f))) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /scaleX\(-1\)|scale: -1 1|scaleX: -1/, `${target}/${f}`);
  }
});

test('a drawing with the paint of the default set stays bare', () => {
  assert.deepEqual(parseSvg(svg('<path d="M4 12h16"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"')).nodes,
    [['path', { d: 'M4 12h16', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]);
});

test('a filled icon has no stroke; a frame around it is dropped', () => {
  const r = parseSvg('<?xml version="1.0"?><!-- x --><svg width="16" height="16"><title>a &gt; b</title><path d="M0 0h16v16H0z" fill="none"/><path fill="#111827" fill-rule="evenodd" d="M2 2h4v4z"/></svg>');
  assert.equal(r.viewBox, '0 0 16 16');
  assert.deepEqual(r.nodes, [['path', { d: 'M2 2h4v4z', fill: 'currentColor', stroke: 'none', 'fill-rule': 'evenodd' }]]);
  assert.match(r.notes[0], /#111827/);
});

test('groups pass on paint, transform and opacity; style wins over attributes', () => {
  const { nodes } = parseSvg(svg('<g transform="translate(1 2)" opacity="0.5" stroke-width="2"><g transform="rotate(45)"><circle cx="5" cy="5" r="2" style="stroke:#000;stroke-width:3px"/></g></g>'));
  assert.deepEqual(nodes, [['circle', { cx: '5', cy: '5', r: '2', 'stroke-width': '3', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', opacity: '0.5', transform: 'translate(1 2) rotate(45)' }]]);
});

test('what an icon cannot have is refused with a reason', () => {
  for (const [body, reason] of [
    ['<path d="M0 0" fill="red"/><path d="M1 1" fill="#00f"/>', /2 colors/], ['<path d="M0 0" fill="url(#g)"/>', /gradient/], ['<text x="1">A</text>', /<text>/],
    ['<image href="a.png"/>', /<image>/], ['<path class="a" d="M0 0"/>', /classes/], ['<g mask="url(#m)"><path d="M0 0"/></g>', /mask/], ['<defs><path d="M0 0"/></defs>', /draws nothing/],
    ['<path d="M0 0 javascript"/>', /unknown commands/], ['<circle cx="50%" cy="1" r="1"/>', /not a number/], ['<script>alert(1)</script>', /<script>/], ['<path d="M0 0"', /well-formed/],
  ]) assert.throws(() => parseSvg(svg(body)), reason, body);
  assert.throws(() => parseSvg('<svg><path d="M0 0"/></svg>'), /viewBox/);
  assert.throws(() => parseSvg('hello'), /well-formed/);
});

test('file names in either case, own names, icons.yaml', () => {
  const dir = folder({
    'close.svg': LINE, 'chevron-left.svg': LINE, 'truck.svg': LINE, 'arrow_big.svg': LINE,
    'icons.yaml': YAML.stringify({ plus: { file: 'arrow_big' }, truck: { mirror: true }, logout: { adapter: true, mirror: true }, search: { adapter: true }, send: { mirror: false } }),
  });
  const { icons, errors, warnings } = resolveIconSet({ dir });
  assert.deepEqual([errors, warnings], [[], []]);
  assert.equal(icons.close.origin, 'project');
  assert.deepEqual([icons.chevronLeft.origin, icons.chevronLeft.mirror], ['project', true]);
  assert.deepEqual([icons.truck.added, icons.truck.mirror], [true, true]);
  assert.equal(icons.plus.file, 'arrow_big.svg');
  assert.equal(icons.arrowBig, undefined);
  assert.deepEqual([icons.logout.nodes, icons.search.nodes, icons.logout.mirror], [null, null, true]);
  assert.deepEqual([icons.send.mirror, icons.send.origin], [false, 'default']);
  assert.equal(icons.check.origin, 'default');
});

test('mistakes in the folder are reported, not guessed', () => {
  const { errors } = loadProjectIcons(folder({ 'close.svg': LINE, 'Close.SVG.svg': LINE, '3d.svg': LINE, 'icons.yaml': 'ghost: {}\nplus: { file: nowhere }\ncheck: { colour: red }' }));
  for (const m of [/3d\.svg: the name/, /ghost has no drawing/, /nowhere\.svg does not exist/, /unknown colour/]) assert.ok(errors.some((e) => m.test(e)), `${m} in ${errors.join(' | ')}`);
});

test('icons.set project: an icon the components draw must be the project\'s', () => {
  const dir = folder({ 'close.svg': LINE });
  const r = resolveIconSet({ dir, set: 'project', ids: new Set(['ACT-09', 'SEL-01']) });
  assert.deepEqual(r.missing, ['check', 'minus']);
  assert.match(r.errors[0], /check, minus/);
  assert.equal(resolveIconSet({ dir: null, set: 'lucide' }).warnings.length, 0);
  assert.match(resolveIconSet({ set: 'phosphor' }).warnings[0], /phosphor/);
});

test('a project: check reports the icons, generate types them and Figma redraws them', { timeout: 60000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'morphical-icons-project-'));
  const run = (...args) => execFileSync(process.execPath, [path.join(ROOT, 'bin/morphical.mjs'), ...args], { cwd: root, env: { ...process.env, INIT_CWD: root }, encoding: 'utf8' });
  try {
    run('export', '--target', 'react,angular,react-native', 'ACT-01');
    assert.match(run('check'), /icons: the default set/);
    fs.mkdirSync(path.join(root, 'morphical/icons'));
    fs.writeFileSync(path.join(root, 'morphical/icons/close.svg'), svg('<path d="M1 1l8 8" fill="#123456"/>', 'viewBox="0 0 10 10"'));
    fs.writeFileSync(path.join(root, 'morphical/icons/truck.svg'), LINE);
    const out = run('check');
    assert.match(out, /1 own \(close\) · 1 added \(truck\)/);
    assert.match(out, /#123456/);
    for (const target of ['react', 'angular', 'react-native']) {
      run('generate', '--target', target, '--into', target);
      const ts = fs.readFileSync(path.join(root, target, 'src/generated/icons.ts'), 'utf8');
      assert.match(ts, /\| "truck"/);
      assert.match(ts, /close: \{ viewBox: "0 0 10 10"/);
    }
    run('generate', '--target', 'figma');
    const js = fs.readFileSync(path.join(root, 'morphical/build/figma/icons.js'), 'utf8');
    assert.match(js, /\["close","truck"\]\);\s*$/);
    fs.writeFileSync(path.join(root, 'morphical/icons/truck.svg'), svg('<text>x</text>'));
    const bad = spawnSync(process.execPath, [path.join(ROOT, 'bin/morphical.mjs'), 'check'], { cwd: root, env: { ...process.env, INIT_CWD: root }, encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /icons\/truck\.svg: <text> is not supported/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
