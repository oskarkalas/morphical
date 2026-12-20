#!/usr/bin/env node
// Manifests in a project (D9, docs/generation-flow.md): moving the context into a project and checking the local set.
//
//   node tools/project.mjs export --to <project> [--target react,swiftui] [ID…]
//       Copies into <project>/morphical/ the manifests of the selected components and all their dependencies (no ID: all),
//       schemas, platform profiles, token recipes and the seed. It never overwrites what is already in the project:
//       the local copy is the source of truth, export only adds new items.
//   node tools/project.mjs check <project> [--json]
//       Validates the local set: schema, file name, dependencies (they exist in the project or token recipes cover them),
//       cycles, generation order, stack idioms of the platform profiles. Shows what the project changed or added, the input
//       hash of each component and the idioms in effect (unset ones are for the generating AI to choose).
//   node tools/project.mjs generate <project> [--target react|swiftui|compose|react-native|angular] [--into <package folder>] [--strict]
//       Template part of a target from the local set (D1): derives tokens from the project's seed, generates platform tokens,
//       contracts and conformance tests into <project>/<into> and reports implementations as current, stale and missing.
//       React, SwiftUI and Compose. Package configuration is copied only the first time, runtime support and the harness every time. The package folder is saved to manifest.json, next time --into is not needed.
//   node tools/project.mjs stamp <project> [--target react|swiftui|compose|react-native|angular] [--reviewed ID…] [--model <id>] [--via <skill>]
//       Fills the input hash from the local set into headers of the project's LLM files (inputs:HASH) and their output hash,
//       with --reviewed also the spec version for files that passed review after a manifest change (like npm run stamp in
//       the core). Records each file in <project>/morphical.lock.json with the model and skill or prompt that wrote it (D12).
//   node tools/project.mjs verify <project>
//       For CI and pre-commit: fails when an LLM file was edited after stamping, is unstamped, missing from the lockfile,
//       or stale (its manifest changed). All generated targets.
//   node tools/project.mjs upgrade <project> [ID…] [--apply] [--accept ID…]
//       Compares the project's manifests with the current Morphical core (D13). Never overwrites a modified manifest:
//       adopted unchanged ones are updated with --apply, modified ones get a proposal in morphical/upgrade/ to merge by
//       review (by hand or with AI). --accept records a merged proposal as the new origin, so check guards against it.
//
// Exit code 1 on error.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, CONTRACT_VERSION, PACKAGE, loadSpecs, hashInputs, interfaceHash, configure, writeFile, morphicalSource } from './generate/lib.mjs';
import { profileIdiomErrors, overrideIdiomErrors, describeIdioms } from './generate/idioms.mjs';

const DIR = 'morphical';
const ORIGIN = 'origin'; // morphical/origin/: snapshots of adopted manifests (read-only, D11)
const UPGRADE = 'upgrade'; // morphical/upgrade/: proposals from a newer core (D13)
const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
// Positional arguments: everything that is not a flag, a flag's value (--to, --target, --into, --model, --via) or an ID list
// after --reviewed / --accept (those run to the next flag).
const listAfter = (flag) => { const i = argv.indexOf(flag); if (i < 0) return []; const out = []; for (const a of argv.slice(i + 1)) { if (a.startsWith('--')) break; out.push(a); } return out; };
const VALUE_FLAGS = new Set(['--to', '--target', '--into', '--model', '--via']), LIST_FLAGS = new Set(['--reviewed', '--accept']);
const positional = [];
for (let i = 1, list = false; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { list = LIST_FLAGS.has(a); if (VALUE_FLAGS.has(a)) i++; continue; }
  if (!list) positional.push(a);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
// Project paths are relative to the folder the user ran the command from (npm run changes cwd to the repository root).
const here = (p) => path.resolve(process.env.INIT_CWD ?? process.cwd(), p);
const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };
// The project folder is optional (default: the current folder); the first positional counts as it only when it is a folder.
const isDir = (p) => { try { return fs.statSync(here(p)).isDirectory(); } catch { return false; } };
const PROJECT = positional[0] && isDir(positional[0]) ? positional[0] : '.';
const REST = PROJECT === positional[0] ? positional.slice(1) : positional;


// Files export copies besides the manifests and the seed, and upgrade keeps current: schemas, platform profiles of the
// project's targets, token recipes and the README of the folder.
function supportFiles(targets) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const out = fs.readdirSync(path.join(ROOT, 'core/schema')).sort().map((f) => [`schema/${f}`, read(`core/schema/${f}`)]);
  out.push(['platforms/_capabilities.yaml', read('core/platforms/_capabilities.yaml')]);
  for (const t of [...new Set(targets)].sort()) if (fs.existsSync(path.join(ROOT, 'core/platforms', `${t}.yaml`))) out.push([`platforms/${t}.yaml`, read(`core/platforms/${t}.yaml`)]);
  out.push(['tokens/recipes.yaml', read('core/tokens/recipes.yaml')]);
  out.push(['README.md', readme()]);
  return out;
}
// Hashes of the support files in every released version (tools/support-hashes.mjs): a project exported before 0.3.1
// has no manifest.files, its copy counts as unchanged when it matches one of them.
const RELEASED_SUPPORT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/released-support.json'), 'utf8'));

// ── export ──────────────────────────────────────────────────────
function exportTo() {
  const to = opt('to') ?? '.';
  if (!fs.existsSync(here(to))) die(`folder ${to} does not exist`);
  const dest = path.join(here(to), DIR);
  const specs = loadSpecs();
  const targets = (opt('target') ?? '').split(',').filter(Boolean);
  for (const t of targets) if (!fs.existsSync(path.join(ROOT, 'core/platforms', `${t}.yaml`))) die(`unknown target ${t} (core/platforms/)`);

  // selection: the given IDs + all dependencies with spec (FND are covered by token recipes)
  const ids = positional.length ? positional : [...specs.keys()];
  const picked = new Set();
  const add = (id) => {
    if (picked.has(id)) return;
    if (!specs.has(id)) {
      if (/^FND-/.test(id)) return;
      const it = catalogItems().get(id);
      die(it ? `${id} ${it.name} is in the catalog (phase ${it.phase}) but has no spec yet. Write it as the project's own manifest following\n  ${path.join(ROOT, 'docs/component-spec.md')} (ID ${id.slice(0, 3)}-90…99, so it never collides with the catalog), and consider proposing it to Morphical.` : `${id} is not in the Morphical catalog (morphical catalog lists it)`);
    }
    picked.add(id);
    for (const d of specs.get(id).spec.dependsOn ?? []) add(d);
  };
  ids.forEach(add);

  const commit = morphicalSource();

  const manifestPath = path.join(dest, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { about: 'Morphical manifests adopted into the project (D9). The local copy is the source of truth, origin is for information only.', contractVersion: CONTRACT_VERSION, targets: [], items: {}, exports: [] };

  const stats = { added: [], same: [], kept: [] };
  // Copies a file only when it is not in the project yet. An existing (even modified) file stays.
  const place = (rel, content) => {
    const p = path.join(dest, rel);
    if (fs.existsSync(p)) { (fs.readFileSync(p, 'utf8') === content ? stats.same : stats.kept).push(rel); return false; }
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
    stats.added.push(rel);
    return true;
  };

  // Support files: the hash of what was copied goes into manifest.files, so upgrade can tell an unchanged copy from
  // a local change. A file kept with local changes records nothing.
  manifest.files ??= {};
  for (const [rel, content] of supportFiles(targets)) {
    place(rel, content);
    if (fs.readFileSync(path.join(dest, rel), 'utf8') === content) manifest.files[rel] = sha(content);
  }
  manifest.files = Object.fromEntries(Object.entries(manifest.files).sort());
  place('seed.yaml', fs.readFileSync(path.join(ROOT, 'brand/seed.yaml'), 'utf8')); // the project's brand: never upgraded

  const added = [];
  for (const id of [...picked].sort()) {
    const { file, raw, spec } = specs.get(id);
    const rel = `${id.startsWith('BHV-') ? 'behaviors' : 'components'}/${path.basename(file)}`;
    if (place(rel, raw)) {
      manifest.items[id] = { file: rel, origin: { id, version: spec.version, hash: sha(raw), commit } };
      added.push(id);
    }
    // origin snapshot (D11): the adopted manifest as it came from Morphical; check guards fixed entries and invariants
    // against it, upgrade compares with it. Also filled in for older exports while the core still has the same manifest.
    const snap = path.join(dest, ORIGIN, rel);
    if (!fs.existsSync(snap) && manifest.items[id]?.origin?.hash === sha(raw)) {
      fs.mkdirSync(path.dirname(snap), { recursive: true });
      fs.writeFileSync(snap, raw);
    }
  }
  manifest.source = { package: `${PACKAGE.name}@${PACKAGE.version}`, commit, path: ROOT, repository: 'https://github.com/oskarkalas/morphical', cli: 'npx morphical' };
  manifest.targets = [...new Set([...manifest.targets, ...targets])].sort();
  manifest.exports.push({ date: new Date().toISOString().slice(0, 10), commit, added });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  if (!argv.includes('--no-agents')) for (const f of agentFiles(here(to))) console.log(`  ${f}: Morphical block ${f.startsWith('+') ? 'added' : 'updated'}`.replace(/^  [+~]/, '  '));
  console.log(`export → ${path.relative(process.cwd(), dest).startsWith('..') ? dest : path.relative(process.cwd(), dest)}  (Morphical ${commit}, contract ${manifest.contractVersion})`);
  console.log(`manifests: ${added.length} new, ${picked.size - added.length} already in the project · files: ${stats.added.length} added, ${stats.same.length} unchanged, ${stats.kept.length} kept (local changes)`);
  for (const rel of stats.kept) console.log(`  kept: ${rel}`);
  if (manifest.contractVersion !== CONTRACT_VERSION) console.log(`  ⚠ the project has contract ${manifest.contractVersion}, Morphical ${CONTRACT_VERSION}: new manifests may expect a newer contract`);
}

// ── check ───────────────────────────────────────────────────────
function check() {
  const project = PROJECT;
  const base = path.join(here(project), DIR);
  if (!fs.existsSync(base)) die(`${base} does not exist (run export first)`);
  const json = argv.includes('--json');
  const errors = [], warnings = [];
  const err = (w, m) => errors.push(`${w}: ${m}`);
  const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
  const manifestPath = path.join(base, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { items: {}, contractVersion: CONTRACT_VERSION };

  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
  const schema = (n) => JSON.parse(fs.readFileSync(path.join(base, 'schema', n), 'utf8'));
  // By the schema's own $id: a project set up before the rename (0.3.0) has schemas with https://morfical.dev/… ids.
  const componentSchema = schema('component.schema.json');
  ajv.addSchema(componentSchema);
  const validate = { component: ajv.getSchema(componentSchema.$id), behavior: ajv.compile(schema('behavior.schema.json')) };

  const specs = new Map();
  for (const dir of ['components', 'behaviors']) {
    const abs = path.join(base, dir);
    if (!fs.existsSync(abs)) continue;
    for (const name of fs.readdirSync(abs).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const rel = `${dir}/${name}`;
      const raw = fs.readFileSync(path.join(abs, name), 'utf8');
      let spec;
      try { spec = YAML.parse(raw); } catch (e) { err(rel, `invalid YAML: ${e.message}`); continue; }
      const kind = String(spec?.id).startsWith('BHV-') ? 'behavior' : 'component';
      if (!validate[kind](spec)) {
        for (const e of validate[kind].errors) if (!['oneOf', 'anyOf', 'if'].includes(e.keyword)) err(rel, `schema ${e.instancePath || '/'} ${e.message}`);
        continue;
      }
      if (name.replace(/\.ya?ml$/, '') !== `${spec.id}.${kebab(spec.name)}`) err(rel, `the file should be named ${spec.id}.${kebab(spec.name)}.yaml`);
      if (specs.has(spec.id)) err(rel, `duplicate ID ${spec.id} (${specs.get(spec.id).file})`);
      specs.set(spec.id, { spec, raw, file: rel });
    }
  }

  // invariants (rules of a behavior) and their scenarios (D11): an invariant without a test cannot be locked
  for (const [, { spec, file }] of specs) {
    const list = spec.invariants ?? spec.rules ?? [], ids = new Set(list.map((r) => r.id)), covered = new Set();
    for (const sc of spec.conformance ?? []) for (const c of sc.covers ?? []) { if (!ids.has(c)) err(file, `conformance.${sc.id}.covers: unknown ${spec.rules ? 'rule' : 'invariant'} ${c}`); covered.add(c); }
    for (const r of list) if ((r.verifiedBy ?? 'conformance') === 'conformance' && !covered.has(r.id)) (spec.rules ? (m) => warnings.push(`${file}: ${m}`) : (m) => err(file, m))(`${spec.rules ? 'rule' : 'invariant'} ${r.id} is not verified by any scenario (add one with covers, or verifiedBy: review)`);
  }

  const recipes = path.join(base, 'tokens/recipes.yaml');
  const covered = new Set(Object.keys(fs.existsSync(recipes) ? readYaml(recipes).covers ?? {} : {}));
  for (const [id, { spec, file }] of specs) {
    for (const d of spec.dependsOn ?? []) {
      if (!specs.has(d) && !covered.has(d)) err(file, `depends on ${d}, which is not in the project (add it: npx morphical export ${d}${project === '.' ? '' : ` --to ${project}`})`);
    }
  }

  // cycles and layers (generation order)
  const layer = new Map(), state = new Map();
  const visit = (id, stack) => {
    if (state.get(id) === 'done') return layer.get(id);
    if (state.get(id) === 'open') { err(specs.get(id).file, `dependency cycle: ${[...stack, id].join(' → ')}`); return 0; }
    state.set(id, 'open');
    let l = 0;
    for (const d of specs.get(id).spec.dependsOn ?? []) if (specs.has(d)) l = Math.max(l, visit(d, [...stack, id]) + 1);
    state.set(id, 'done');
    layer.set(id, l);
    return l;
  };
  for (const id of specs.keys()) visit(id, []);
  const layers = [];
  for (const [id, l] of layer) (layers[l] ??= []).push(id);
  layers.forEach((ids) => ids.sort());

  // origin: adopted unchanged / modified in the project / the project's own component
  const report = {};
  for (const [id, { raw, file }] of specs) {
    const origin = manifest.items?.[id]?.origin;
    const status = !origin ? 'own' : origin.hash === sha(raw) ? 'adopted' : 'modified';
    report[id] = { file, status, origin: origin ? `${origin.version}@${origin.commit}` : null, inputs: hashInputs(specs, id, manifest.contractVersion) };
  }
  for (const [id, it] of Object.entries(manifest.items ?? {})) if (!fs.existsSync(path.join(base, it.file))) warnings.push(`${id}: listed in manifest.json, but file ${it.file} is not in the project (deleted?)`);

  // guardrails (D11): a modified manifest against its origin snapshot
  let noSnapshot = 0;
  for (const [id, r] of Object.entries(report)) {
    if (r.status === 'own') continue;
    const snap = path.join(base, ORIGIN, manifest.items[id].file);
    if (!fs.existsSync(snap)) { noSnapshot++; continue; }
    if (r.status === 'modified') guardrails(YAML.parse(fs.readFileSync(snap, 'utf8')), specs.get(id).spec, (m) => err(r.file, m), (m) => warnings.push(`${r.file}: ${m}`));
  }
  if (noSnapshot) warnings.push(`${noSnapshot} adopted manifests have no origin snapshot in ${DIR}/${ORIGIN}/, their guardrails are not checked (run export again while Morphical has the same version to fill them in)`);
  for (const [id, { spec }] of specs) if (spec.deviations && !manifest.items?.[id]) warnings.push(`${id}: deviations make sense only in an adopted manifest`);

  // escape hatches (D13): adapters implemented by the project's own code
  const adapters = [];
  for (const [id, { spec, file }] of specs) {
    for (const [name, a] of Object.entries(spec.adapters ?? {})) {
      for (const [target, impl] of Object.entries(a.implementations ?? {})) {
        const abs = path.join(here(project), impl);
        if (!fs.existsSync(abs)) err(file, `adapters.${name}.implementations.${target}: ${impl} does not exist`);
        else if (/@(?:morphical|morfical)-generated/.test(fs.readFileSync(abs, 'utf8'))) err(file, `adapters.${name}: ${impl} is a generated file, adapter code must live outside generated files (e.g. custom/)`);
        adapters.push(`${id}.${name} → ${target}: ${impl}`);
      }
    }
  }
  for (const [id, r] of Object.entries(report)) r.interface = interfaceHash(specs.get(id).spec);

  // stack idioms (platforms/<target>.yaml idioms): the project's chosen values and component overrides are valid options;
  // an unset idiom is for the generating AI to decide from the project's code and record as chosen
  const idioms = {};
  const profiles = new Map();
  const pdir = path.join(base, 'platforms');
  for (const f of fs.existsSync(pdir) ? fs.readdirSync(pdir).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort() : []) {
    const pf = readYaml(path.join(pdir, f));
    profiles.set(pf.id, pf);
    for (const e of profileIdiomErrors(pf)) err(`platforms/${f}`, e);
    if (pf.idioms) idioms[pf.id] = describeIdioms(pf);
  }
  for (const [, { spec, file }] of specs) {
    for (const [plat, hint] of Object.entries(spec.platforms ?? {})) {
      if (!hint?.idioms) continue;
      if (!profiles.has(plat)) { warnings.push(`${file}: platforms.${plat}.idioms: no profile platforms/${plat}.yaml in the project, not checked`); continue; }
      for (const e of overrideIdiomErrors(profiles.get(plat), hint.idioms, `platforms.${plat}.idioms`)) err(file, e);
    }
  }

  if (json) {
    console.log(JSON.stringify({ errors, warnings, layers, items: report, adapters, idioms }, null, 2));
  } else {
    const count = (s) => Object.values(report).filter((r) => r.status === s).length;
    console.log(`project: ${specs.size} manifests (${count('adopted')} adopted, ${count('modified')} modified, ${count('own')} own) · ${layers.length} generation layers`);
    for (const [id, r] of Object.entries(report).sort()) if (r.status !== 'adopted') console.log(`  ${r.status.padEnd(9)} ${id}  inputs:${r.inputs}${r.origin ? `  (from ${r.origin})` : ''}`);
    if (adapters.length) console.log(`  escape hatches in use (${adapters.length}), candidates for the manifest or the core:\n${adapters.map((a) => `    ${a}`).join('\n')}`);
    for (const [t, list] of Object.entries(idioms)) {
      console.log(`  idioms ${t}: ${list.map((i) => `${i.name} ${i.value}${i.unset ? ' (default, unset)' : ''}`).join(' · ')}`);
      const unset = list.filter((i) => i.unset).map((i) => i.name);
      if (unset.length) console.log(`    unset (${unset.join(', ')}): decide from the project's code and record idioms.<name>.chosen in ${DIR}/platforms/${t}.yaml`);
    }
    for (const w of warnings) console.log(`  ⚠ ${w}`);
    for (const e of errors) console.log(`  ✗ ${e}`);
    if (!errors.length) console.log('OK');
  }
  if (errors.length) process.exit(1);
}

// ── catalog ─────────────────────────────────────────────────────
// What Morphical offers, read from its CATALOG.md and specs: morphical catalog [<project>] [query] [--spec] [--json].
// Marks what the project already has, so an AI tool looks here before designing its own component.
function catalogItems() {
  const items = new Map();
  let section = '';
  for (const line of fs.readFileSync(path.join(ROOT, 'CATALOG.md'), 'utf8').split('\n')) {
    const h = line.match(/^## (.+)/); if (h) section = h[1].replace(/^\d+\.\s*/, '');
    const m = line.match(/^\|\s*([A-Z]{3}-\d{2})\s*\|/); if (!m) continue;
    const [id, name, description, deps, phase, status] = line.split('|').slice(1, -1).map((c) => c.trim());
    items.set(id, { id, name, description, deps, phase, status, section });
  }
  return items;
}
function catalog() {
  const args = positional.slice();
  const root = args[0] && fs.existsSync(here(args[0])) && fs.statSync(here(args[0])).isDirectory() ? here(args.shift()) : here('.');
  const query = args.join(' ').toLowerCase();
  const specs = loadSpecs();
  const manifestPath = path.join(root, DIR, 'manifest.json');
  const mine = new Set();
  for (const dir of ['components', 'behaviors']) {
    const abs = path.join(root, DIR, dir);
    if (fs.existsSync(abs)) for (const f of fs.readdirSync(abs)) mine.add(f.split('.')[0]);
  }
  const rows = [...catalogItems().values()]
    .map((it) => ({ ...it, spec: specs.has(it.id) || /^FND-/.test(it.id), inProject: mine.has(it.id) }))
    .filter((it) => !query || `${it.id} ${it.name} ${it.description} ${it.section}`.toLowerCase().includes(query))
    .filter((it) => !argv.includes('--spec') || it.spec);
  if (argv.includes('--json')) { console.log(JSON.stringify(rows, null, 2)); return; }
  console.log(`Morphical ${PACKAGE.version} (${morphicalSource()}): ${rows.length} items${query ? ` matching "${query}"` : ''} · spec = ready to export · ☑ = verified on all targets${fs.existsSync(manifestPath) ? ' · ● = in this project' : ''}`);
  let sec;
  for (const it of rows) {
    if (it.section !== sec) { sec = it.section; console.log(`\n${sec}`); }
    console.log(`  ${it.inProject ? '●' : ' '} ${it.id}  ${it.name.padEnd(24)} ${it.phase.padEnd(3)} ${it.status} ${it.spec ? 'spec ' : '–    '} ${it.description.slice(0, 70)}`);
  }
  console.log(`\nAdd with dependencies: morphical export ${rows.find((r) => r.spec && !r.inProject && !/^FND-/.test(r.id))?.id ?? '<ID>'}  (items without a spec: write an own manifest, see docs/component-spec.md)`);
}

// Block in the project's AGENTS.md and CLAUDE.md that points AI tools to the local manifests and the CLI.
// Only the part between the markers is written; the rest of the file is never touched.
const AGENTS_START = '<!-- morphical:start -->', AGENTS_END = '<!-- morphical:end -->';
// Before the rename to Morphical (0.3.0) the markers said morfical; such a block is replaced in place, not added twice.
const LEGACY_AGENTS_START = '<!-- morfical:start -->', LEGACY_AGENTS_END = '<!-- morfical:end -->';
const legacyAgents = (s) => s.replace(LEGACY_AGENTS_START, AGENTS_START).replace(LEGACY_AGENTS_END, AGENTS_END);
function agentFiles(root, { onlyLegacy = false } = {}) {
  const block = `${AGENTS_START}
## Morphical (UI components)

UI components in this project are generated from Morphical manifests in \`morphical/\`. Read \`morphical/README.md\` before
changing or adding a component.

- Manifest first: a change goes into \`morphical/components/<ID>.*.yaml\`, respecting its \`invariants\`, \`mustNot\` and
  \`change\` rules; then \`npx morphical check\`, regenerate only what is stale, \`npx morphical stamp --reviewed <ID>\`.
- Never edit generated or stamped code by hand; \`npx morphical verify\` fails on it.
- Need a new component? Look in the catalog first: \`npx morphical catalog <query>\`, then \`npx morphical export <ID…>\`
  (adds it with its dependencies). Only if Morphical has no spec for it, write an own manifest (ID 90–99).
${AGENTS_END}`;
  const out = [];
  for (const name of ['AGENTS.md', 'CLAUDE.md']) {
    const p = path.join(root, name);
    const raw = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (onlyLegacy && !(raw ?? '').includes(LEGACY_AGENTS_START)) continue;
    const cur = raw === null ? null : legacyAgents(raw);
    let next;
    if (cur === null) next = `${block}\n`;
    else if (cur.includes(AGENTS_START) && cur.includes(AGENTS_END)) next = cur.slice(0, cur.indexOf(AGENTS_START)) + block + cur.slice(cur.indexOf(AGENTS_END) + AGENTS_END.length);
    else next = `${cur.replace(/\n*$/, '\n\n')}${block}\n`;
    if (next !== raw) { fs.writeFileSync(p, next); out.push(`${cur === null || !cur.includes(AGENTS_START) ? '+' : '~'}${name}`); }
  }
  return out;
}

// ── guardrails (D11) ────────────────────────────────────────────
// Compares a project's copy of a manifest with the adopted origin. fixed entries stay as adopted, extendable ones only grow
// (more enum values, more keys), overridable ones are free. Invariants (rules of a behavior), the scenarios that verify them,
// mustNot entries and the accessibility contract can only grow. A deliberate departure needs a deviation with a reason.
const PROSE = new Set(['description', 'rationale', 'title', 'summary', 'notes']);
const stripProse = (v) => Array.isArray(v) ? v.map(stripProse)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !PROSE.has(k)).map(([k, x]) => [k, stripProse(x)])) : v;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// b keeps everything a has (arrays: every item of a is in b; objects: every key of a, recursively)
const grows = (a, b) => {
  if (Array.isArray(a)) return Array.isArray(b) && a.every((x) => b.some((y) => same(x, y) || (x && typeof x === 'object' && grows(x, y))));
  if (a && typeof a === 'object') return !!b && typeof b === 'object' && Object.entries(a).every(([k, x]) => k in b && grows(x, b[k]));
  return a === b;
};
function guardrails(origin, local, err, warn) {
  const dev = new Map((local.deviations ?? []).map((d) => [d.path, d.reason]));
  const used = new Set();
  const excused = (p) => { if (dev.has(p)) { used.add(p); return true; } return false; };
  const bhv = String(origin.id).startsWith('BHV-');
  const tail = 'restore it, or record a deviation with a reason (deviations: [{ path, reason }])';
  for (const sec of bhv ? ['options', 'events', 'state'] : ['props', 'events', 'states', 'anatomy']) {
    for (const [name, o] of Object.entries(origin[sec] ?? {})) {
      const p = `${sec}.${name}`, mode = o.change ?? 'extendable', l = local[sec]?.[name];
      if (mode === 'overridable') continue;
      if (l === undefined) { if (!excused(p)) err(`${p} (${mode}) was removed: ${tail}`); continue; }
      const ok = mode === 'fixed' ? same(stripProse(o), stripProse(l)) : grows(stripProse(o), stripProse(l));
      if (!ok && !excused(p)) err(`${p} is ${mode}: ${mode === 'fixed' ? 'it must stay as adopted' : 'only additions are allowed'}; ${tail}`);
    }
  }
  const inv = bhv ? 'rules' : 'invariants';
  for (const r of origin[inv] ?? []) {
    const l = (local[inv] ?? []).find((x) => x.id === r.id), p = `${inv}.${r.id}`;
    if ((!l || l.rule !== r.rule || (l.verifiedBy ?? 'conformance') !== (r.verifiedBy ?? 'conformance')) && !excused(p)) err(`${p} ${l ? 'was changed' : 'was removed'}, invariants only grow: ${tail}`);
  }
  for (const sc of origin.conformance ?? []) {
    if (!sc.covers?.length) continue;
    const l = (local.conformance ?? []).find((x) => x.id === sc.id), p = `conformance.${sc.id}`;
    if ((!l || !grows(stripProse(sc), stripProse(l))) && !excused(p)) err(`${p} verifies ${sc.covers.join(', ')} and must stay (steps can only be added): ${tail}`);
  }
  for (const m of origin.mustNot ?? []) if (!(local.mustNot ?? []).includes(m) && !excused('mustNot')) err(`mustNot entry removed ("${m}"): ${tail}`);
  if (!bhv && !grows(stripProse(origin.a11y), stripProse(local.a11y)) && !excused('a11y')) err(`a11y can only be extended: ${tail}`);
  for (const [n, a] of Object.entries(origin.adapters ?? {})) {
    const { implementations, ...l } = local.adapters?.[n] ?? {};
    if (!local.adapters?.[n] || !same(stripProse(a), stripProse(l))) { if (!excused(`adapters.${n}`)) err(`adapters.${n} interface changed: ${tail}`); }
  }
  for (const p of dev.keys()) if (!used.has(p)) warn(`deviation ${p} matches no guarded change (remove it, or check the path)`);
  if (origin.version === local.version) warn(`changed against Morphical ${origin.version}, but keeps that version: bump it so code headers and the lockfile show the change`);
}

// ── verify (D12) ────────────────────────────────────────────────
async function verifyProject() {
  const root = here(PROJECT);
  const base = path.join(root, DIR);
  const manifestPath = path.join(base, 'manifest.json');
  if (!fs.existsSync(manifestPath)) die(`${manifestPath} does not exist (run export first)`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const dirs = Object.entries(manifest.generate ?? {}).flatMap(([target, g]) => (TARGETS[target]?.llm ?? []).map((d) => path.posix.join(g.into, d)));
  if (!dirs.length) die('nothing generated yet (generate --target … --into …)');
  configure({ specDirs: [path.join(base, 'components'), path.join(base, 'behaviors')], outRoot: root, contractVersion: manifest.contractVersion });
  const { verify, verifyFailed, LOCK } = await import('./generate/stamp.mjs');
  if (verifyFailed(verify(dirs, { lockPath: path.join(root, LOCK) }))) process.exit(1);
}

// ── upgrade (D13) ───────────────────────────────────────────────
function upgrade() {
  const root = here(PROJECT);
  const base = path.join(root, DIR);
  const manifestPath = path.join(base, 'manifest.json');
  if (!fs.existsSync(manifestPath)) die(`${manifestPath} does not exist (run export first)`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const core = loadSpecs();
  const commit = morphicalSource();
  const accept = listAfter('--accept');
  const only = REST.filter((a) => !accept.includes(a));
  const apply = argv.includes('--apply');
  const write = (p, c) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };
  const diffStat = (a, b) => { try { execFileSync('git', ['diff', '--no-index', '--stat', a, b], { encoding: 'utf8' }); return ''; } catch (e) { return (e.stdout ?? '').trim().split('\n').slice(0, -1).join(' ').replace(/\s+/g, ' '); } };

  const isFile = (a) => a.includes('/') || /\.(md|json|ya?ml)$/.test(a);
  for (const rel of accept.filter(isFile)) {
    const prop = path.join(base, UPGRADE, rel);
    if (!fs.existsSync(prop)) die(`no proposal for ${rel} in ${DIR}/${UPGRADE}/`);
    (manifest.files ??= {})[rel] = sha(fs.readFileSync(prop, 'utf8'));
    fs.rmSync(prop);
    console.log(`accepted: ${rel}, your copy stays; the next core change to it comes as a proposal again unless the copy equals the core`);
  }
  for (const id of accept.filter((a) => !isFile(a))) {
    const it = manifest.items?.[id] ?? die(`${id} is not an adopted manifest`);
    const prop = path.join(base, UPGRADE, it.file);
    if (!fs.existsSync(prop)) die(`no proposal for ${id} in ${DIR}/${UPGRADE}/`);
    const raw = fs.readFileSync(prop, 'utf8');
    write(path.join(base, ORIGIN, it.file), raw);
    it.origin = { id, version: YAML.parse(raw).version, hash: sha(raw), commit };
    fs.rmSync(prop);
    console.log(`accepted: ${id} ${it.origin.version} is the new origin, check now guards against it`);
  }
  if (accept.length) { fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`); return; }

  const rows = { current: [], updated: [], proposed: [], removed: [], noSnapshot: [] };
  const newDeps = new Set();
  for (const [id, it] of Object.entries(manifest.items ?? {}).sort()) {
    if (only.length && !only.includes(id)) continue;
    const c = core.get(id);
    if (!c) { rows.removed.push(id); continue; }
    if (sha(c.raw) === it.origin.hash) { rows.current.push(id); continue; }
    const local = path.join(base, it.file), snap = path.join(base, ORIGIN, it.file);
    const localRaw = fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : null;
    for (const d of c.spec.dependsOn ?? []) if (core.has(d) && !manifest.items[d]) newDeps.add(d);
    if (localRaw !== null && sha(localRaw) === it.origin.hash) {
      // adopted unchanged: fast-forward
      if (apply) {
        write(local, c.raw); write(snap, c.raw);
        it.origin = { id, version: c.spec.version, hash: sha(c.raw), commit };
      }
      rows.updated.push(`${id} ${YAML.parse(localRaw).version} → ${c.spec.version}`);
    } else {
      // modified in the project: proposal only, never a silent merge
      const prop = path.join(base, UPGRADE, it.file);
      write(prop, c.raw);
      if (!fs.existsSync(snap)) rows.noSnapshot.push(id);
      rows.proposed.push(`${id} ${it.origin.version} → ${c.spec.version}  core changes: ${fs.existsSync(snap) ? diffStat(snap, prop) || 'none' : 'unknown (no origin snapshot)'}`);
    }
  }
  // Support files (schemas, platform profiles, recipes, README): the same rules as manifests. Updated manifests can need
  // the newer schema, so they are part of every upgrade that is not limited to IDs.
  if (!only.length) {
    manifest.files ??= {};
    for (const [rel, content] of supportFiles(manifest.targets ?? [])) {
      const local = path.join(base, rel), h = sha(content);
      const localRaw = fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : null;
      // current: the copy is the core's, or the core has not changed since the version adopted or accepted (local
      // changes stay); otherwise an unchanged (or missing) copy is updated and a changed one gets a proposal.
      if (localRaw !== null && (sha(localRaw) === h || manifest.files[rel] === h)) { rows.current.push(rel); manifest.files[rel] = h; continue; }
      const unchanged = localRaw === null || sha(localRaw) === manifest.files[rel] || (!manifest.files[rel] && (RELEASED_SUPPORT[rel] ?? []).includes(sha(localRaw)));
      if (unchanged) {
        if (apply) { write(local, content); manifest.files[rel] = h; }
        rows.updated.push(`${rel}${localRaw === null ? ' (new)' : ''}`);
      } else {
        const prop = path.join(base, UPGRADE, rel);
        write(prop, content);
        rows.proposed.push(`${rel}  core changes: ${diffStat(local, prop) || 'none'}`);
      }
    }
    manifest.files = Object.fromEntries(Object.entries(manifest.files).sort());
  }
  if (apply) fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`upgrade against Morphical ${commit}: ${rows.current.length} current, ${rows.updated.length} ${apply ? 'updated' : 'can be updated (--apply)'}, ${rows.proposed.length} proposals, ${rows.removed.length} not in the core`);
  for (const x of rows.updated) console.log(`  ${apply ? 'updated ' : 'adopted '} ${x}`);
  for (const x of rows.proposed) console.log(`  proposal ${x}`);
  if (rows.proposed.length) console.log(`  proposals are in ${DIR}/${UPGRADE}/. Merge the core changes into your copy by review (manifests: diff origin/ → upgrade/; other files: your copy → upgrade/), keep your own changes,\n  run check, then: upgrade --accept <ID or file>…`);
  for (const x of rows.removed) console.log(`  ⚠ ${x} is no longer in the Morphical core, the local copy stays yours`);
  if (newDeps.size) console.log(`  new dependencies in the core: ${[...newDeps].sort().join(', ')} (export --to . ${[...newDeps].sort().join(' ')})`);
  if (apply && rows.updated.length) console.log('  updated manifests change input hashes: regenerate the affected components, then stamp --reviewed');
}

// ── README of the folder in the project ─────────────────────────
function readme() {
  return `# Morphical manifests (local copy)

This folder holds the Morphical manifests of the components used in this project: component and behavior specs,
their schemas, platform profiles, token recipes and the brand seed. They were copied here when the components
were generated (Morphical decision D9).

**This copy is the source of truth for this project and its AI tools.** It is not synced with Morphical.

The commands below use the Morphical CLI. Install it as a dev dependency (\`npm i -D github:oskarkalas/morphical#v0.4.0\`)
or run it without installing (\`npx github:oskarkalas/morphical#v0.4.0 <command>\`); \`manifest.json\` (\`source\`) records which
Morphical the manifests came from. Outside Node projects, \`node <morphical checkout>/bin/morphical.mjs\` works the same.

## Rules for people and AI tools

1. **Manifest first.** Any change to a component (new prop, variant, state, behavior, accessibility) is written
   into its manifest in \`components/\` or \`behaviors/\` first. Then the code is updated to match, then the tests.
2. **Do not fetch the original.** The manifests in the Morphical repository are not consulted after generation.
   \`manifest.json\` records where each manifest came from (\`origin\`), for information only.
3. **Keep dependencies valid.** A component may only depend on manifests that exist here (or on token foundations
   \`FND-*\` covered by \`tokens/recipes.yaml\`). Run the check after every change:

   \`\`\`bash
   npx morphical check
   \`\`\`

   It validates the schema, file names, dependencies and cycles, lists what this project changed or added, and prints
   the input hash of each component. When a manifest changes, the hash of every component depending on it changes too:
   those implementations need a review.
4. **Respect the guardrails (D11).** \`invariants\` always hold, \`mustNot\` lists what must never be done, \`rationale\`
   says why. Entries marked \`change: fixed\` stay as adopted, \`extendable\` ones (the default) only grow, \`overridable\` ones
   are free. \`check\` compares every changed manifest with its adopted original in \`origin/\` and fails on a guarded change
   unless the manifest records it under \`deviations\` with a reason. Invariants, their scenarios and \`mustNot\` only grow.
5. **Own components** get a new manifest here, following \`schema/component.schema.json\`. Use an ID from the matching
   category with a number from 90 to 99 (e.g. \`DAT-90\`) so it never collides with the Morphical catalog.
6. **Tokens** are derived from \`seed.yaml\`:

   \`\`\`bash
   npx morphical tokens --seed morphical/seed.yaml --recipes morphical/tokens/recipes.yaml \\
     --specs morphical/components --out build/morphical-tokens
   \`\`\`

## Generating code

\`npx morphical generate --target react --into <package folder>\` checks this folder,
derives the tokens from \`seed.yaml\` and writes the template part (tokens, component contracts and CSS, conformance
tests, runtime and test harness) into the package folder. Component logic goes to \`<package folder>/src/components/\`,
written from the manifest and the contract. Every such file starts with a
\`@morphical-generated <ID> <Name> <version> inputs:HASH\` header and \`npx morphical stamp\` fills in the hash.
After a manifest change, \`generate --strict\` fails until the affected files are reviewed and stamped with
\`stamp . --reviewed <ID>…\`. Targets: react, swiftui, compose, react-native, angular (\`--target\`).

**Generated code is a build output (D12): never edit it by hand.** \`stamp\` also writes the hash of each reviewed file into
its header and into \`morphical.lock.json\` in the project root, together with the model and skill that wrote it
(\`--model\`, \`--via\`). \`npx morphical verify\` fails on a file edited after stamping, a missing or unstamped file and a
stale one; run it in CI and in a pre-commit hook. Only the components whose manifest, or the interface of a direct
dependency, changed become stale; regenerate just those, from the existing file and the manifest diff.

**Stack idioms.** \`platforms/<target>.yaml\` lists \`idioms\`: API shapes the generated code can take so it fits this
project (Angular: how host attributes, named content and controllable values look, and the selector). Morphical sets only
\`default\`. Before generating, read the project's existing code, pick an option for each idiom and record it as
\`chosen\` in that file (\`check\` lists the unset ones); one component can override it in its manifest under
\`platforms.<target>.idioms\`. The conformance tests pass with every option.

**Escape hatch (D13).** What a manifest cannot express goes through an adapter declared in the manifest (\`adapters\`), with
its implementation in your own folder (e.g. \`custom/\`), never inside a generated file. \`check\` lists the adapters in use:
recurring ones are candidates for the manifest.

## Upgrading from Morphical

\`npx morphical upgrade\` compares your manifests, schemas, platform profiles, token recipes and this README with the current
Morphical (\`seed.yaml\` stays yours). Unchanged ones are updated with \`--apply\`; for the ones you changed it writes a proposal
to \`upgrade/\` and never merges silently. Merge it into your copy by review, run \`check\`, then
\`npx morphical upgrade --accept <ID or file>…\`.

## Adding more components from Morphical

\`npx morphical catalog <query>\` shows what Morphical offers (● = already here). \`npx morphical export ID…\` adds the manifests of new components and their missing
dependencies. Files that already exist here are never overwritten.
`;
}

// ── generate ────────────────────────────────────────────────────
// Template part of a target (platform tokens, contracts, tests) from the project's local set. The project's LLM writes
// the component logic into the `llm` folders with a header and input hash (D1, D9). The package layout is the same as in packages/.
//   pkg       generator path (CTX.pkg) relative to --into
//   runtime   part of the generator: copied on every generate (runtime support, harness)
//   scaffold  package configuration: copied only once, then it belongs to the project
//   llm       folders of LLM files with a header (stamp)
const TARGETS = {
  react: {
    src: 'packages/react', pkg: '.',
    runtime: ['src/runtime.ts', 'test/harness.tsx'],
    scaffold: ['package.json', 'tsconfig.json', 'vitest.config.ts'],
    llm: ['src/components', 'src/fixtures', 'src/behaviors'],
    ignore: ['src/generated/', 'src/index.ts', 'test/conformance/', 'src/runtime.ts', 'test/harness.tsx'],
    test: 'vitest run (Chromium through Playwright)',
  },
  swiftui: {
    src: 'packages/swiftui', pkg: '.',
    runtime: ['Sources/Morphical/Support.swift', 'Conformance/Host/HostApp.swift', 'Conformance/UITests/Support/Harness.swift'],
    scaffold: ['Package.swift', 'Conformance/Conformance.xcodeproj/project.pbxproj', 'Conformance/Conformance.xcodeproj/xcshareddata/xcschemes/Conformance.xcscheme'],
    llm: ['Sources/Morphical/Components', 'Conformance/Host/Fixtures', 'Sources/Morphical/Behaviors'],
    ignore: ['Sources/Morphical/Generated/', 'Conformance/Host/Generated/', 'Conformance/UITests/Generated/'],
    test: 'xcodebuild test -project Conformance/Conformance.xcodeproj -scheme Conformance (iOS simulator)',
  },
  compose: {
    src: 'packages/compose', pkg: 'morphical',
    runtime: ['morphical/src/main/kotlin/dev/morphical/Support.kt', 'morphical/src/test/kotlin/dev/morphical/conformance/Harness.kt', 'morphical/src/test/resources/robolectric.properties'],
    scaffold: ['settings.gradle.kts', 'build.gradle.kts', 'gradle.properties', '.gitignore', '.gitattributes', 'gradlew', 'gradlew.bat',
      'gradle/wrapper/gradle-wrapper.jar', 'gradle/wrapper/gradle-wrapper.properties', 'morphical/build.gradle.kts'],
    llm: ['morphical/src/main/kotlin/dev/morphical/components', 'morphical/src/main/kotlin/dev/morphical/behaviors', 'morphical/src/test/kotlin/dev/morphical/conformance/fixtures'],
    ignore: ['morphical/src/main/kotlin/dev/morphical/generated/', 'morphical/src/test/kotlin/dev/morphical/conformance/generated/'],
    test: './gradlew :morphical:testDebugUnitTest (JDK 17, Android SDK platforms;android-37.1)',
  },
  'react-native': {
    src: 'packages/react-native', pkg: '.',
    runtime: ['src/runtime.ts', 'test/harness.tsx'],
    scaffold: ['package.json', 'tsconfig.json', 'jest.config.js', 'babel.config.js'],
    llm: ['src/components', 'src/fixtures', 'src/behaviors'],
    ignore: ['src/generated/', 'src/index.ts', 'test/conformance/'],
    test: 'jest (React Native Testing Library in Node)',
  },
  angular: {
    src: 'packages/angular', pkg: '.',
    runtime: ['src/runtime.ts', 'test/harness.ts', 'test/providers.ts'],
    scaffold: ['package.json', 'angular.json', 'tsconfig.json', 'tsconfig.spec.json'],
    llm: ['src/components', 'src/fixtures', 'src/behaviors'],
    ignore: ['src/generated/', 'src/index.ts', 'test/conformance/', 'src/runtime.ts', 'test/harness.ts', 'test/providers.ts'],
    test: 'ng test (Angular unit-test builder, Vitest browser mode in Chromium through Playwright)',
  },
};

// Project, target and package folder from arguments and manifest.json.
function projectTarget({ needInto }) {
  const root = here(PROJECT);
  const base = path.join(root, DIR);
  const target = opt('target') ?? 'react';
  const t = TARGETS[target] ?? die(`unknown target ${target} (supported: ${Object.keys(TARGETS).join(', ')})`);
  const manifestPath = path.join(base, 'manifest.json');
  if (!fs.existsSync(manifestPath)) die(`${manifestPath} does not exist (run export first)`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const into = opt('into') ?? manifest.generate?.[target]?.into
    ?? die(needInto ? `missing --into <${target} package folder in the project>, e.g. --into packages/ui-${target}` : `target ${target} has not been generated yet (generate --into …)`);
  if (path.isAbsolute(into) || into.startsWith('..')) die('--into must be a folder inside the project (relative path)');
  return { root, base, target, t, manifest, manifestPath, into, pkg: path.posix.join(into, t.pkg) };
}

async function generate() {
  const { root, base, target, t, manifest, manifestPath, into, pkg } = projectTarget({ needInto: true });
  if (!fs.existsSync(path.join(base, 'platforms', `${target}.yaml`))) die(`missing profile morphical/platforms/${target}.yaml (export --target ${target})`);

  // 1. check the local set
  const self = new URL(import.meta.url).pathname;
  try { execFileSync(process.execPath, [self, 'check', root], { stdio: ['ignore', 'pipe', 'inherit'] }); }
  catch (e) { process.stdout.write(e.stdout ?? ''); die('the local set failed the check'); }

  // 2. tokens from the project's seed
  const seed = YAML.parse(fs.readFileSync(path.join(base, 'seed.yaml'), 'utf8'));
  const tokensOut = path.join(base, 'build/tokens');
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'tools/derive-tokens.mjs'), '--seed', path.join(base, 'seed.yaml'),
      '--recipes', path.join(base, 'tokens/recipes.yaml'), '--specs', path.join(base, 'components'), '--out', tokensOut], { stdio: 'pipe' });
  } catch (e) { process.stdout.write(e.stdout ?? ''); process.stderr.write(e.stderr ?? ''); die('token derivation failed (seed, contrast or token reference)'); }

  // Modes per seed (schema default light and dark). Light is the default mode of all targets, it is required.
  const modes = ['light', 'dark', 'highContrast'].filter((m) => (seed.modes ?? ['light', 'dark']).includes(m));
  if (!modes.includes('light')) die('seed.modes must contain light (the default mode of all targets)');

  // 3. package configuration (first time only) and generator parts (every time)
  const put = (rel, always) => {
    const dst = path.join(root, into, rel);
    // npm leaves .gitignore out of installed packages: a missing optional scaffold file is skipped
    if (!fs.existsSync(path.join(ROOT, t.src, rel))) return 0;
    if (!always && fs.existsSync(dst)) return 0;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(ROOT, t.src, rel), dst);
    fs.chmodSync(dst, fs.statSync(path.join(ROOT, t.src, rel)).mode);
    return 1;
  };
  const scaffolded = t.scaffold.reduce((n, f) => n + put(f, false), 0);
  t.runtime.forEach((f) => put(f, true));

  // 4. template over the local set
  configure({
    specDirs: [path.join(base, 'components'), path.join(base, 'behaviors')],
    platformsDir: path.join(base, 'platforms'),
    tokensDir: path.join(tokensOut, seed.brand?.id ?? 'default'),
    outRoot: root,
    contractVersion: manifest.contractVersion,
    modes,
    pkg: { [target]: pkg },
    conformanceDir: `${DIR}/build/conformance`,
  });
  const tokens = await import('./generate/tokens.mjs');
  let r;
  try {
    if (target === 'react') {
      writeFile(`${pkg}/src/generated/tokens.css`, tokens.tokensCss());
      r = (await import('./generate/react.mjs')).generateReact();
    } else if (target === 'swiftui') {
      writeFile(`${pkg}/Sources/Morphical/Generated/MorphicalTokens.swift`, tokens.tokensSwift());
      r = (await import('./generate/swiftui.mjs')).generateSwift();
    } else if (target === 'react-native') {
      r = (await import('./generate/react-native.mjs')).generateReactNative(); // the generator writes TS tokens and icons itself
    } else if (target === 'angular') {
      r = (await import('./generate/angular.mjs')).generateAngular(); // the generator writes the token CSS itself
    } else {
      r = (await import('./generate/compose.mjs')).generateCompose(); // the generator writes Kotlin tokens and icons itself
    }
  } catch (e) { die(e.message); }

  manifest.generate = { ...manifest.generate, [target]: { into } };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const st = r.stats;
  console.log(`${target} → ${into}  (${r.written.length} generated files${scaffolded ? `, package configuration: ${scaffolded} new files` : ''})`);
  console.log(`implementations ${r.report.ok.length} current, ${r.report.stale.length} stale, ${r.report.missing.length} missing`);
  console.log(`scenarios   ${st.full} full, ${st.partial} partial, ${st.debt} debt, ${st.na} N/A, ${st.untestable} untestable, ${st.untranslated} untranslated`);
  for (const x of r.report.stale) console.log(`  ⚠ stale: ${x}`);
  if (r.report.missing.length) console.log(`  missing implementations (${into}/${t.llm[0]}): ${r.report.missing.join(', ')}`);
  console.log(`  tests: ${t.test}, in folder ${into}`);
  console.log(`  do not commit: ${t.ignore.map((x) => `${into}/${x}`).join(', ')}, ${DIR}/build/`);
  if (argv.includes('--strict') && r.report.stale.length) process.exit(1);
}

// ── stamp ───────────────────────────────────────────────────────
async function stampProject() {
  const { root, base, t, manifest, into } = projectTarget({ needInto: false });
  configure({ specDirs: [path.join(base, 'components'), path.join(base, 'behaviors')], outRoot: root, contractVersion: manifest.contractVersion });
  const { stamp, LOCK } = await import('./generate/stamp.mjs');
  const ri = argv.indexOf('--reviewed');
  const reviewed = ri < 0 ? [] : listAfter('--reviewed');
  stamp(t.llm.map((d) => path.posix.join(into, d)), reviewed, { lockPath: path.join(root, LOCK), model: opt('model') ?? process.env.MORPHICAL_MODEL ?? process.env.MORFICAL_MODEL, via: opt('via') ?? process.env.MORPHICAL_VIA ?? process.env.MORFICAL_VIA });
}

// ── migration from Morfical (before 0.3.0) ──────────────────────
// A project set up before the rename keeps its manifests in morfical/ and a morfical block in AGENTS.md / CLAUDE.md.
// Every command moves them once: morfical/ → morphical/ (git sees a rename) and the block to the current text.
// The lockfile (morfical.lock.json) and @morfical-generated headers are renamed by stamp.
const LEGACY_DIR = 'morfical';
function migrateLegacy(root) {
  const from = path.join(root, LEGACY_DIR), to = path.join(root, DIR);
  if (fs.existsSync(path.join(from, 'manifest.json'))) {
    if (fs.existsSync(to)) console.warn(`⚠ both ${LEGACY_DIR}/ and ${DIR}/ exist in ${root}: Morphical reads ${DIR}/ only, merge ${LEGACY_DIR}/ into it and delete it`);
    else { fs.renameSync(from, to); console.log(`  moved ${LEGACY_DIR}/ → ${DIR}/ (Morfical was renamed to Morphical)`); }
  }
  for (const f of agentFiles(root, { onlyLegacy: true })) console.log(`  ${f.slice(1)}: Morfical block replaced by the Morphical block`);
}

// ── run (at the end, once the module constants are defined) ─────
{
  const root = here(cmd === 'export' ? (opt('to') ?? '.') : PROJECT);
  if (fs.existsSync(root)) migrateLegacy(root);
}
if (cmd === 'export') exportTo();
else if (cmd === 'check') check();
else if (cmd === 'generate') await generate();
else if (cmd === 'stamp') await stampProject();
else if (cmd === 'verify') await verifyProject();
else if (cmd === 'upgrade') upgrade();
else if (cmd === 'catalog') catalog();
else die('usage: project.mjs export --to <project> [--target react] [ID…] | check <project> [--json] | generate <project> [--target react|swiftui|compose|react-native|angular] [--into <folder>] [--strict] | stamp <project> [--target …] [--reviewed ID…] [--model <id>] [--via <skill>] | verify <project> | upgrade <project> [ID…] [--apply] [--accept ID…]');
