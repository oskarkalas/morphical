// Project tools as functions that return data (D9–D13): the CLI (tools/project.mjs) prints their results, the MCP server
// (tools/mcp.mjs) returns them as structured content. Nothing here prints or exits; errors are thrown.
//
//   catalogItems(), catalogRows(root, { query, specOnly })   what Morphical offers, ● = in the project
//   checkProject(root)                                        validation of the local set, guardrails (D11), adapters (D13)
//   verifyProject(root)                                       generated code edited, unstamped or stale (D12)
//   componentOf(root, id), contextFor(root, id, target)       a manifest, and everything needed to generate it on a target
//   guardrails(origin, local, err, warn)                      a modified manifest against its adopted origin (D11)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, CONTRACT_VERSION, PACKAGE, hashInputs, interfaceHash, interfaceOf, configure, morphicalSource } from './generate/lib.mjs';
import { resolveIconSet } from './icon-set.mjs';
import { profileIdiomErrors, overrideIdiomErrors, describeIdioms, resolveIdioms } from './generate/idioms.mjs';

export const DIR = 'morphical';
export const ORIGIN = 'origin'; // morphical/origin/: snapshots of adopted manifests (read-only, D11)
export const UPGRADE = 'upgrade'; // morphical/upgrade/: proposals from a newer core (D13)
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
export const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));

// Generated targets in a project. The package layout is the same as in packages/.
//   pkg       generator path (CTX.pkg) relative to --into
//   runtime   part of the generator: copied on every generate (runtime support, harness)
//   scaffold  package configuration: copied only once, then it belongs to the project
//   llm       folders of LLM files with a header (stamp)
export const TARGETS = {
  react: {
    src: 'packages/react', pkg: '.',
    runtime: ['src/runtime.ts', 'test/harness.tsx', 'test/embed-ok.html'],
    scaffold: ['package.json', 'tsconfig.json', 'vitest.config.ts'],
    llm: ['src/components', 'src/fixtures', 'src/behaviors'],
    ignore: ['src/generated/', 'src/index.ts', 'test/conformance/', 'src/runtime.ts', 'test/harness.tsx', 'test/embed-ok.html'],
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
    runtime: ['src/runtime.ts', 'test/harness.ts', 'test/providers.ts', 'test/embed-ok.html'],
    scaffold: ['package.json', 'angular.json', 'tsconfig.json', 'tsconfig.spec.json'],
    llm: ['src/components', 'src/fixtures', 'src/behaviors'],
    ignore: ['src/generated/', 'src/index.ts', 'test/conformance/', 'src/runtime.ts', 'test/harness.ts', 'test/providers.ts', 'test/embed-ok.html'],
    test: 'ng test (Angular unit-test builder, Vitest browser mode in Chromium through Playwright)',
  },
};

// Specs of the given folders, independent of the generator's configure() state: Map id → { spec, raw, file }.
export function loadSpecDirs(dirs) {
  const out = new Map();
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const raw = fs.readFileSync(path.join(dir, f), 'utf8');
      let spec;
      try { spec = YAML.parse(raw); } catch { continue; }
      if (spec?.id) out.set(spec.id, { spec, raw, file: path.join(dir, f) });
    }
  }
  return out;
}
const readCore = () => loadSpecDirs([path.join(ROOT, 'core/components'), path.join(ROOT, 'core/behaviors')]);
let coreOnce = null;
export const coreSpecs = () => coreOnce ?? readCore();
// Reads the core manifests once for the duration of fn (a build that asks for every component), not for a running server.
export function withCoreOnce(fn) {
  coreOnce = readCore();
  try { return fn(); } finally { coreOnce = null; }
}
const projectBase = (root) => path.join(root, DIR);
const projectSpecs = (root) => loadSpecDirs([path.join(projectBase(root), 'components'), path.join(projectBase(root), 'behaviors')]);
const readManifest = (root) => {
  const p = path.join(projectBase(root), 'manifest.json');
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
};

// ── catalog ─────────────────────────────────────────────────────
export function catalogItems() {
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
// Catalog rows with spec = ready to export and inProject = the project has a manifest with this ID.
export function catalogRows(root, { query = '', specOnly = false } = {}) {
  const specs = coreSpecs();
  const mine = new Set();
  for (const dir of ['components', 'behaviors']) {
    const abs = path.join(projectBase(root), dir);
    if (fs.existsSync(abs)) for (const f of fs.readdirSync(abs)) mine.add(f.split('.')[0]);
  }
  const q = query.toLowerCase();
  return [...catalogItems().values()]
    .map((it) => ({ ...it, spec: specs.has(it.id) || /^FND-/.test(it.id), inProject: mine.has(it.id) }))
    .filter((it) => !q || `${it.id} ${it.name} ${it.description} ${it.section}`.toLowerCase().includes(q))
    .filter((it) => !specOnly || it.spec);
}

// ── check ───────────────────────────────────────────────────────
// projectLabel: how the project is named in hints (the folder the user passed, '.' for the current one).
export function checkProject(root, { projectLabel = '.' } = {}) {
  const base = projectBase(root);
  if (!fs.existsSync(base)) throw new Error(`${base} does not exist (run export first)`);
  const errors = [], warnings = [];
  const err = (w, m) => errors.push(`${w}: ${m}`);
  const manifest = readManifest(root) ?? { items: {}, contractVersion: CONTRACT_VERSION };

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
  for (const [, { spec, file }] of specs) {
    for (const d of spec.dependsOn ?? []) {
      if (!specs.has(d) && !covered.has(d)) err(file, `depends on ${d}, which is not in the project (add it: npx morphical export ${d}${projectLabel === '.' ? '' : ` --to ${projectLabel}`})`);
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
  const items = {};
  for (const [id, { raw, file }] of specs) {
    const origin = manifest.items?.[id]?.origin;
    const status = !origin ? 'own' : origin.hash === sha(raw) ? 'adopted' : 'modified';
    items[id] = { file, status, origin: origin ? `${origin.version}@${origin.commit}` : null, inputs: hashInputs(specs, id, manifest.contractVersion) };
  }
  for (const [id, it] of Object.entries(manifest.items ?? {})) if (!fs.existsSync(path.join(base, it.file))) warnings.push(`${id}: listed in manifest.json, but file ${it.file} is not in the project (deleted?)`);

  // guardrails (D11): a modified manifest against its origin snapshot
  let noSnapshot = 0;
  for (const [id, r] of Object.entries(items)) {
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
        const abs = path.join(root, impl);
        if (!fs.existsSync(abs)) err(file, `adapters.${name}.implementations.${target}: ${impl} does not exist`);
        else if (/@(?:morphical|morfical)-generated/.test(fs.readFileSync(abs, 'utf8'))) err(file, `adapters.${name}: ${impl} is a generated file, adapter code must live outside generated files (e.g. custom/)`);
        adapters.push(`${id}.${name} → ${target}: ${impl}`);
      }
    }
  }
  for (const [id, r] of Object.entries(items)) r.interface = interfaceHash(specs.get(id).spec);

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
  // icons: the project's own drawings (morphical/icons) over the default set, only when something draws an icon
  const seedPath = path.join(base, 'seed.yaml');
  let set = 'morphical';
  try { set = readYaml(seedPath)?.icons?.set ?? set; } catch { /* no seed, or reported by the tokens */ }
  const r = resolveIconSet({ dir: path.join(base, 'icons'), set, ids: new Set(specs.keys()) });
  errors.push(...r.errors);
  warnings.push(...r.warnings);
  const named = (test) => Object.entries(r.icons).filter(([, i]) => test(i)).map(([n]) => n);
  const icons = {
    set,
    own: named((i) => i.origin === 'project' && !i.added),
    added: named((i) => i.added),
    adapter: named((i) => i.origin === 'adapter' && !i.added),
    default: named((i) => i.origin === 'default'),
  };
  return { ok: errors.length === 0, errors, warnings, layers, items, adapters, idioms, icons };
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
export function guardrails(origin, local, err, warn) {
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
// → { dirs, result: { edited, unstamped, unlocked, stale, missing, deferred }, failed }. Switches the generator's
// configure() state to the project, like the CLI does.
export async function verifyProject(root, { quiet = true } = {}) {
  const base = projectBase(root);
  const manifest = readManifest(root) ?? (() => { throw new Error(`${path.join(base, 'manifest.json')} does not exist (run export first)`); })();
  const dirs = Object.entries(manifest.generate ?? {}).flatMap(([target, g]) => (TARGETS[target]?.llm ?? []).map((d) => path.posix.join(g.into, d)));
  if (!dirs.length) throw new Error('nothing generated yet (generate --target … --into …)');
  configure({ specDirs: [path.join(base, 'components'), path.join(base, 'behaviors')], outRoot: root, contractVersion: manifest.contractVersion });
  const { verify, verifyFailed, LOCK } = await import('./generate/stamp.mjs');
  const result = verify(dirs, { lockPath: path.join(root, LOCK), quiet });
  return { dirs, result, failed: verifyFailed(result) };
}

// ── manifests and generation context ────────────────────────────
// A manifest from the project's local set (the source of truth, D9), or from the core when the project does not have it.
// → { id, name, version, source: 'project' | 'core', status: 'adopted' | 'modified' | 'own' | 'not in the project', file, raw, spec }
export function componentOf(root, id) {
  const local = projectSpecs(root);
  const manifest = readManifest(root);
  if (local.has(id)) {
    const { spec, raw, file } = local.get(id);
    const origin = manifest?.items?.[id]?.origin;
    return { id, name: spec.name, version: spec.version, source: 'project', status: !origin ? 'own' : origin.hash === sha(raw) ? 'adopted' : 'modified', file: path.relative(root, file), raw, spec };
  }
  const core = coreSpecs();
  if (core.has(id)) {
    const { spec, raw, file } = core.get(id);
    return { id, name: spec.name, version: spec.version, source: 'core', status: 'not in the project', file: path.relative(ROOT, file), raw, spec };
  }
  const it = catalogItems().get(id);
  throw new Error(it ? `${id} ${it.name} is in the catalog (phase ${it.phase}) but has no spec yet: write it as the project's own manifest (docs/component-spec.md, ID ${id.slice(0, 3)}-90…99)` : `${id} is neither in the project nor in the Morphical catalog`);
}

const TOKEN_REF = /\{([a-zA-Z][\w-]*(?:\.[\w-]+)+)\}/g;
const tokenRefs = (v, out = new Set()) => {
  if (typeof v === 'string') for (const m of v.matchAll(TOKEN_REF)) out.add(m[1]);
  else if (Array.isArray(v)) v.forEach((x) => tokenRefs(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => tokenRefs(x, out));
  return out;
};
const HEADER = /@(?:morphical|morfical)-generated (\S+) (\S+) (\S+) inputs:(\S+)(?: output:(\S+))?/;

// Everything an AI tool needs to write a component on a target: the manifest, the interface of each direct dependency
// (the same selection as the input hash, D12), the token references it uses, the platform profile with the stack idioms
// in effect, the input hash, and where the implementation lives and whether it is current.
export function contextFor(root, id, target) {
  const c = componentOf(root, id);
  const base = projectBase(root);
  const manifest = readManifest(root);
  const fromProject = c.source === 'project';
  const set = fromProject ? projectSpecs(root) : coreSpecs();
  const recipesPath = fromProject && fs.existsSync(path.join(base, 'tokens/recipes.yaml')) ? path.join(base, 'tokens/recipes.yaml') : path.join(ROOT, 'core/tokens/recipes.yaml');
  const covers = readYaml(recipesPath).covers ?? {};

  const dependencies = {}, missing = [];
  for (const d of c.spec.dependsOn ?? []) {
    if (set.has(d)) dependencies[d] = { name: set.get(d).spec.name, version: set.get(d).spec.version, interface: interfaceOf(set.get(d).spec) };
    else if (d in covers) dependencies[d] = { foundation: true, coveredBy: 'tokens/recipes.yaml' };
    else missing.push(d);
  }

  let platform = null;
  if (target) {
    const local = path.join(base, 'platforms', `${target}.yaml`), core = path.join(ROOT, 'core/platforms', `${target}.yaml`);
    const file = fromProject && fs.existsSync(local) ? local : fs.existsSync(core) ? core : null;
    if (!file) throw new Error(`unknown target ${target} (profiles: ${fs.readdirSync(path.join(ROOT, 'core/platforms')).filter((f) => !f.startsWith('_')).map((f) => f.replace('.yaml', '')).join(', ')})`);
    const profile = readYaml(file);
    const guide = path.join(ROOT, 'docs/targets', `${target}.md`);
    platform = {
      profile,
      profileSource: file === local ? 'project' : 'core',
      idioms: resolveIdioms(profile, c.spec),
      hint: c.spec.platforms?.[target] ?? null,
      guide: fs.existsSync(guide) ? `morphical://docs/targets/${target}` : null,
    };
  }

  // implementation: LLM files of the target in the project whose header names this ID
  let implementation = null;
  const into = target && manifest?.generate?.[target]?.into;
  if (fromProject && into && TARGETS[target]) {
    const inputs = hashInputs(set, id, manifest.contractVersion);
    const files = [];
    for (const d of TARGETS[target].llm) {
      const abs = path.join(root, into, d);
      if (!fs.existsSync(abs)) continue;
      for (const f of fs.readdirSync(abs, { recursive: true })) {
        const p = path.join(abs, String(f));
        if (!fs.statSync(p).isFile()) continue;
        const m = fs.readFileSync(p, 'utf8').slice(0, 600).match(HEADER);
        if (m && m[1] === id) files.push({ file: path.relative(root, p), stampedInputs: m[4], current: m[4] === inputs });
      }
    }
    implementation = { folder: path.posix.join(into, TARGETS[target].llm[0]), files, test: TARGETS[target].test };
  }

  return {
    id, name: c.name, version: c.version, source: c.source, status: c.status, file: c.file,
    inputHash: fromProject ? hashInputs(set, id, manifest?.contractVersion ?? CONTRACT_VERSION) : hashInputs(set, id, CONTRACT_VERSION),
    contractVersion: manifest?.contractVersion ?? CONTRACT_VERSION,
    manifest: c.spec,
    dependencies,
    missingDependencies: missing,
    tokens: [...tokenRefs(c.spec)].sort(),
    platform,
    implementation,
    next: fromProject
      ? 'Write or update the implementation from the manifest and the dependency interfaces, keep the invariants and mustNot, then run check and verify. Stamping (npx morphical stamp) is for the user after review.'
      : `Not in the project yet: npx morphical export ${id}${target ? ` --target ${target}` : ''} adds it with its dependencies (the local copy then becomes the source of truth).`,
  };
}

export const morphicalInfo = () => ({ version: PACKAGE.version, source: morphicalSource(), root: ROOT, contractVersion: CONTRACT_VERSION });
