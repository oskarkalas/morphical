#!/usr/bin/env node
// Spec validator (build step 3, see docs/generation-flow.md).
//
//   node tools/validate.mjs [--specs core/components] [--behaviors core/behaviors] [--catalog CATALOG.md]
//                           [--recipes core/tokens/recipes.yaml] [--phase MVP] [--quiet]
//
// 1. Catalog (CATALOG.md): IDs, names, phases and dependencies of all items → graph.
// 2. Each spec (component / behavior): JSON Schema + checks of references inside the spec.
// 3. Spec × catalog: the ID exists, name and phase match, dependencies exist and are reachable.
//    Token foundations (FND) are covered by recipes (recipes.covers).
// 4. Graph: cycles, dependencies on a later phase, generation order (layers) → build/graph.json.
// Exit code 1 on error. Token references are checked by `npm run tokens` (it needs the derived token set).

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import { profileIdiomErrors, overrideIdiomErrors } from './generate/idioms.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const DIRS = [path.resolve(ROOT, opt('specs', 'core/components')), path.resolve(ROOT, opt('behaviors', 'core/behaviors'))];
const CATALOG = path.resolve(ROOT, opt('catalog', 'CATALOG.md'));
const RECIPES = path.resolve(ROOT, opt('recipes', 'core/tokens/recipes.yaml'));
const PHASE = opt('phase', 'MVP');
const QUIET = argv.includes('--quiet');
const PHASES = ['MVP', '1', '2', '3'];

const errors = [], warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));

// ── 1. Catalog ──────────────────────────────────────────────────
function parseCatalog(file) {
  const items = new Map();
  const soft = []; // ambiguous dependencies (wildcards), not graph edges
  for (const [i, line] of fs.readFileSync(file, 'utf8').split('\n').entries()) {
    const m = line.match(/^\|\s*([A-Z]{3}-\d{2})\s*\|/);
    if (!m) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length !== 6) { err(`CATALOG.md:${i + 1}`, `row ${m[1]} has ${cols.length} columns instead of 6`); continue; }
    const [id, name, , depsCol, phase] = cols;
    if (items.has(id)) err(`CATALOG.md:${i + 1}`, `duplicate ID ${id}`);
    const deps = [];
    for (const d of depsCol === '–' ? [] : depsCol.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (/^[A-Z]{3}-\d{2}$/.test(d)) deps.push(d);
      else if (/^([A-Z]{3})-\*$/.test(d) || /^[A-Z]{3}-\d{2}–\d{2}$/.test(d)) soft.push({ id, dep: d });
      else err(`CATALOG.md:${i + 1}`, `${id}: unrecognized dependency "${d}"`);
    }
    items.set(id, { id, name, phase, deps, line: i + 1 });
  }
  return { items, soft };
}
const { items: catalog, soft: softDeps } = parseCatalog(CATALOG);
for (const it of catalog.values()) {
  if (!PHASES.includes(it.phase)) err(`CATALOG.md:${it.line}`, `${it.id}: unknown phase ${it.phase}`);
  for (const d of it.deps) {
    if (!catalog.has(d)) err(`CATALOG.md:${it.line}`, `${it.id} depends on ${d}, which is not in the catalog`);
    if (d === it.id) err(`CATALOG.md:${it.line}`, `${it.id} depends on itself`);
  }
}
const covered = new Map(Object.entries(fs.existsSync(RECIPES) ? readYaml(RECIPES).covers ?? {} : {}));
for (const id of covered.keys()) if (!catalog.has(id)) err('recipes.covers', `${id} is not in the catalog`);

// ── 2. Specs ────────────────────────────────────────────────────
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
const loadSchema = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'core/schema', n), 'utf8'));
ajv.addSchema(loadSchema('component.schema.json'));
const schemaFor = {
  component: ajv.getSchema('https://morphical.dev/schema/component.schema.json'),
  behavior: ajv.compile(loadSchema('behavior.schema.json')),
};
// Platform profiles (D8): schema, known capabilities, translation only of words from the a11yRole / a11yState vocabulary.
const PLATFORMS_DIR = path.join(ROOT, 'core/platforms');
const platforms = new Map();
{
  const validate = ajv.compile(loadSchema('platform.schema.json'));
  const caps = readYaml(path.join(PLATFORMS_DIR, '_capabilities.yaml'));
  const defs = loadSchema('component.schema.json').$defs;
  const vocab = { roles: defs.a11yRole.enum, states: defs.a11yState.enum };
  for (const file of fs.readdirSync(PLATFORMS_DIR).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort()) {
    const w = `core/platforms/${file}`;
    const pf = readYaml(path.join(PLATFORMS_DIR, file));
    if (!validate(pf)) { for (const e of validate.errors) err(w, `${e.instancePath || '/'} ${e.message}`); continue; }
    if (`${pf.id}.yaml` !== file) err(w, `id ${pf.id} does not match the file name`);
    for (const e of profileIdiomErrors(pf)) err(w, e);
    for (const n of Object.keys(pf.idioms ?? {})) if (pf.idioms[n].chosen !== undefined) err(w, `idioms.${n}.chosen: the core profile sets only defaults, chosen belongs in a project's copy`);
    for (const c of Object.keys(pf.capabilities ?? {})) if (!(c in caps)) err(w, `capabilities: unknown capability ${c} (see _capabilities.yaml)`);
    for (const k of ['roles', 'states']) {
      for (const n of Object.keys(pf.semantics?.[k] ?? {})) if (!vocab[k].includes(n)) err(w, `semantics.${k}: ${n} is not in the ${k === 'roles' ? 'a11yRole' : 'a11yState'} vocabulary`);
      const gaps = pf.kind === 'code' && pf.status === 'reference' ? vocab[k].filter((n) => !(n in (pf.semantics?.[k] ?? {}))) : [];
      if (gaps.length) warn(w, `semantics.${k}: without translation (debt) ${gaps.join(', ')}`);
    }
    platforms.set(pf.id, pf);
  }
}

// Visual properties with keywords (direction, align…): allowed values for the "$prop" check.
const KEYWORDS = Object.fromEntries(Object.entries(loadSchema('component.schema.json').$defs.partStyle.properties)
  .filter(([, d]) => d.anyOf?.some((x) => x.enum)).map(([k, d]) => [k, d.anyOf.find((x) => x.enum).enum]));
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const specs = new Map();
let fileCount = 0;

for (const dir of DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    fileCount++;
    const file = path.relative(ROOT, path.join(dir, name)).startsWith('..') ? name : path.relative(ROOT, path.join(dir, name));
    let spec;
    try { spec = readYaml(path.join(dir, name)); } catch (e) { err(file, `invalid YAML: ${e.message}`); continue; }
    const kind = String(spec?.id ?? name).startsWith('BHV-') ? 'behavior' : 'component';
    if (typeof spec?.id === 'string' && typeof spec?.name === 'string') {
      const expected = `${spec.id}.${kebab(spec.name)}`;
      if (name.replace(/\.ya?ml$/, '') !== expected) err(file, `the file should be named ${expected}.yaml`);
    }
    const validate = schemaFor[kind];
    if (!validate(spec)) {
      for (const e of validate.errors) {
        if (['oneOf', 'anyOf', 'if'].includes(e.keyword)) continue; // summary errors, the detail is in the others
        err(file, `schema ${e.instancePath || '/'} ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}${e.params?.unevaluatedProperty ? ` (${e.params.unevaluatedProperty})` : ''}${e.params?.allowedValues ? ` ${JSON.stringify(e.params.allowedValues)}` : ''}`);
      }
      continue; // references are checked only for a structurally valid spec
    }
    if (specs.has(spec.id)) { err(file, `ID ${spec.id} is already used by ${specs.get(spec.id).file}`); continue; }
    specs.set(spec.id, { file, spec, kind });
    checkInternal(file, spec, kind);
  }
}

function checkInternal(f, s, kind) {
  const isBhv = kind === 'behavior';
  const props = (isBhv ? s.options : s.props) ?? {};
  const events = s.events ?? {};
  const states = (isBhv ? s.state : s.states) ?? {};
  const parts = isBhv ? {} : s.anatomy;
  const fixture = s.fixture?.parts ?? {};
  const P = isBhv ? 'options' : 'props';
  const isProp = (p) => p in props, isPart = (p) => p in parts, isState = (p) => p in states;
  const isTarget = (p) => p in parts || p in fixture;
  for (const p of Object.keys(fixture)) if (isPart(p)) err(f, `fixture.parts.${p}: collides with an anatomy part`);
  // General prose is platform independent (D8): the web mechanism (aria-*) belongs only in platform hints.
  const prose = (node, where) => {
    if (typeof node === 'string') { if (/\baria-[a-z]/.test(node)) err(f, `${where}: mention of aria-* outside platforms (use abstract roles and states, see component-spec.md)`); return; }
    if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!(where === '' && k === 'platforms')) prose(v, where ? `${where}.${k}` : k);
  };
  prose(s, '');
  const propValueOk = (p, v) => {
    const t = props[p]?.type;
    if (v === null) return true;
    if (t === 'enum') return props[p].values.includes(v);
    if (t === 'boolean') return typeof v === 'boolean';
    if (t === 'number' || t === 'integer') return typeof v === 'number';
    if (t === 'list') return Array.isArray(v) && v.every((x) => (props[p].items === 'integer' ? Number.isInteger(x) : props[p].items === 'number' ? Number.isFinite(x) : typeof x === 'string'));
    if (t === 'node') return !isBhv && (typeof v !== 'string' || isTarget(v) || true);
    return true;
  };
  const cond = (c, where) => {
    if (!c) return;
    for (const [k, v] of Object.entries(c)) {
      if (k === '$state') { for (const st of [].concat(v)) if (!isState(st)) err(f, `${where}: unknown state ${st}`); continue; }
      if (!isProp(k)) { err(f, `${where}: unknown ${isBhv ? 'option' : 'prop'} ${k}`); continue; }
      if (props[k].type === 'list' && !(v === null || (v && typeof v === 'object' && 'not' in v && v.not === null))) { err(f, `${where}: a list prop ${k} can only be tested for null`); continue; }
      for (const x of v && typeof v === 'object' ? [].concat(v.in ?? v.not) : [v]) if (!propValueOk(k, x)) err(f, `${where}: ${k} cannot have the value ${JSON.stringify(x)}`);
    }
  };
  const styles = (ps, where) => { for (const k of Object.keys(ps ?? {})) if (!isPart(k)) err(f, `${where}: unknown part ${k}`); };

  for (const [n, p] of Object.entries(props)) {
    if (p.default !== undefined && !propValueOk(n, p.default)) err(f, `${P}.${n}.default ${JSON.stringify(p.default)} does not match the type/values`);
    if (p.required && p.default !== undefined) warn(f, `${P}.${n} is required and also has a default`);
    if (p.controllable) {
      if (!isProp(p.controllable.defaultProp)) err(f, `${P}.${n}.controllable.defaultProp ${p.controllable.defaultProp} does not exist`);
      if (!(p.controllable.changeEvent in events)) err(f, `${P}.${n}.controllable.changeEvent ${p.controllable.changeEvent} is not in events`);
      if (Object.values(events[p.controllable.changeEvent]?.payload ?? {}).some((t) => t.endsWith('?')) && !p.nullable) err(f, `${P}.${n}: ${p.controllable.changeEvent} can report null, so the prop must be nullable`);
    } else if (p.nullable) err(f, `${P}.${n}.nullable is only for a controllable prop`);
  }
  for (const [n, e] of Object.entries(events)) cond(e.suppressedWhen, `events.${n}.suppressedWhen`);
  (s.keyboard ?? []).forEach((k, i) => cond(k.when, `keyboard[${i}].when`));

  if (!isBhv) {
    for (const [n, p] of Object.entries(parts)) cond(p.presentWhen, `anatomy.${n}.presentWhen`);
    for (const a of s.variants?.axes ?? []) if (!['enum', 'boolean'].includes(props[a]?.type)) err(f, `variants.axes: ${a} is neither an enum nor a boolean prop`);
    (s.variants?.exclude ?? []).forEach((c, i) => cond(c, `variants.exclude[${i}]`));
    for (const [n, st] of Object.entries(states)) {
      cond(st.when, `states.${n}.when`);
      for (const x of st.suppresses ?? []) if (!isState(x)) err(f, `states.${n}.suppresses: unknown state ${x}`);
    }
    const prios = Object.entries(states).map(([n, st]) => [n, st.priority]);
    for (const [n, p] of prios) for (const [m, q] of prios) if (n < m && p === q) warn(f, `states ${n} and ${m} have the same priority ${p}`);
    styles(s.visual?.base, 'visual.base');
    (s.visual?.variants ?? []).forEach((v, i) => { cond(v.when, `visual.variants[${i}].when`); styles(v.parts, `visual.variants[${i}]`); });
    for (const [n, ps] of Object.entries(s.visual?.states ?? {})) { if (!isState(n)) err(f, `visual.states: unknown state ${n}`); styles(ps, `visual.states.${n}`); }
    const walk = (node, where) => {
      if (typeof node === 'string' && /^\{.*\}$/.test(node)) {
        for (const [, v] of node.matchAll(/\$([a-zA-Z][a-zA-Z0-9]*)/g)) if (props[v]?.type !== 'enum') err(f, `${where}: ${node} uses $${v}, but ${v} is not an enum prop`);
      } else if (typeof node === 'string' && node.startsWith('$')) {
        // keyword from a prop ("$align"): all values of the prop must be allowed keywords of the property
        const p = node.slice(1), prop = where.split('.').pop(), allowed = KEYWORDS[prop] ?? [];
        if (props[p]?.type !== 'enum') err(f, `${where}: ${node} – ${p} is not an enum prop`);
        else for (const v of props[p].values) if (!allowed.includes(v)) err(f, `${where}: value ${v} of prop ${p} is not allowed for ${prop} (${allowed.join(', ')})`);
      } else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, `${where}.${k}`);
    };
    walk(s.visual, 'visual');
    const a = s.a11y;
    for (const src of a.accessibleName.sources ?? []) if (!isProp(src)) err(f, `a11y.accessibleName.sources: unknown prop ${src}`);
    if (a.accessibleName.required && !(a.accessibleName.sources ?? []).some((p) => props[p]?.required)) warn(f, 'a11y: the accessible name is required, but none of its sources is a required prop');
    cond(a.focus.skipWhen, 'a11y.focus.skipWhen');
    (a.keyboard ?? []).forEach((k, i) => cond(k.when, `a11y.keyboard[${i}].when`));
    (a.attributes ?? []).forEach((x, i) => { cond(x.when, `a11y.attributes[${i}].when`); if (x.target && !isPart(x.target)) err(f, `a11y.attributes[${i}]: unknown part ${x.target}`); });
    (a.announcements ?? []).forEach((x, i) => cond(x.when, `a11y.announcements[${i}].when`));
    for (const [plat, hint] of Object.entries(s.platforms ?? {})) {
      if (!platforms.has(plat)) err(f, `platforms.${plat}: unknown target (missing core/platforms/${plat}.yaml)`);
      for (const k of ['unsupportedProps', 'booleanProps', 'textProps', 'instanceSwapProps']) for (const p of hint[k] ?? []) if (!isProp(p)) err(f, `platforms.${plat}.${k}: unknown prop ${p}`);
      for (const st of hint.stateAxis ?? []) if (!isState(st)) err(f, `platforms.figma.stateAxis: unknown state ${st}`);
      if (hint.idioms && platforms.has(plat)) for (const e of overrideIdiomErrors(platforms.get(plat), hint.idioms, `platforms.${plat}.idioms`)) err(f, e);
    }
    for (const p of s.platforms?.figma?.booleanProps ?? []) if (props[p]?.type !== 'boolean') err(f, `platforms.figma.booleanProps: ${p} is not a boolean`);
  } else {
    for (const [plat, hint] of Object.entries(s.platforms ?? {})) {
      if (!platforms.has(plat)) err(f, `platforms.${plat}: unknown target (missing core/platforms/${plat}.yaml)`);
      for (const p of hint.unsupportedProps ?? []) if (!isProp(p)) err(f, `platforms.${plat}.unsupportedProps: unknown option ${p}`);
    }
  }

  // Guardrails (D11): rules of a behavior and invariants of a component, both covered by scenarios
  const ruleList = isBhv ? s.rules ?? [] : s.invariants ?? [];
  const RW = isBhv ? 'rules' : 'invariants';
  const ruleIds = new Set();
  for (const r of ruleList) { if (ruleIds.has(r.id)) err(f, `${RW}: duplicate ID ${r.id}`); ruleIds.add(r.id); }
  // deviations and adapter implementations belong only to a project copy (D11, D13)
  if (s.deviations) err(f, 'deviations: only a project copy of a manifest records deviations, a core manifest has none');
  for (const [n, a] of Object.entries(s.adapters ?? {})) {
    if (a.implementations) err(f, `adapters.${n}.implementations: only a project copy points to its own code`);
    for (const [p, def] of Object.entries(a.params ?? {})) if (def.type === 'enum' && !def.values) err(f, `adapters.${n}.params.${p}: enum without values`);
  }
  const coveredRules = new Set();

  const seen = new Set();
  for (const sc of s.conformance) {
    const w = `conformance.${sc.id}`;
    if (seen.has(sc.id)) err(f, `${w}: duplicate scenario ID`);
    seen.add(sc.id);
    for (const r of sc.covers ?? []) {
      if (!ruleIds.has(r)) err(f, `${w}.covers: unknown ${isBhv ? 'rule' : 'invariant'} ${r}`);
      coveredRules.add(r);
    }
    for (const t of sc.platforms?.exclude ?? []) if (!platforms.has(t)) err(f, `${w}.platforms.exclude: unknown target ${t}`);
    for (const a of sc.adapters ?? []) if (!(a in (s.adapters ?? {}))) err(f, `${w}.adapters: unknown adapter ${a}`);
    for (const [k, v] of Object.entries(sc.given ?? {})) {
      if (!isProp(k)) err(f, `${w}.given: unknown ${isBhv ? 'option' : 'prop'} ${k}`);
      else if (!propValueOk(k, v)) err(f, `${w}.given: ${k} cannot have the value ${JSON.stringify(v)}`);
      else if (props[k].type === 'node' && typeof v === 'string' && Object.keys(fixture).length && !(v in fixture)) err(f, `${w}.given: ${k} references ${v}, which is not in the fixture`);
    }
    for (const p of Object.keys(props)) if (props[p].required && !(p in (sc.given ?? {}))) err(f, `${w}.given: missing required ${isBhv ? 'option' : 'prop'} ${p}`);
    sc.steps.forEach((st, i) => {
      const ws = `${w}.steps[${i}]`;
      if (st.target && !isTarget(st.target)) err(f, `${ws}: unknown target ${st.target}${isBhv ? ' (not in the fixture)' : ''}`);
      if (isBhv && !st.target && ['press', 'pointerDown', 'pointerUp', 'pointerLeave', 'pointerCancel', 'hover', 'focus', 'longPress', 'drag'].includes(st.do)) err(f, `${ws}: in a behavior the action ${st.do} must have a target`);
      if (st.onto && !isTarget(st.onto)) err(f, `${ws}: unknown drag destination ${st.onto}`);
      if (st.do === 'setProps') for (const [k, v] of Object.entries(st.props)) { if (!isProp(k)) err(f, `${ws}: unknown ${isBhv ? 'option' : 'prop'} ${k}`); else if (!propValueOk(k, v)) err(f, `${ws}: ${k} cannot have the value ${JSON.stringify(v)}`); }
      if (st.expect === 'event' && !(st.name in events)) err(f, `${ws}: unknown event ${st.name}`);
      if (st.expect === 'state' && !isState(st.name)) err(f, `${ws}: unknown state ${st.name}`);
      if (st.expect === 'style' && /^[a-z]+$/.test(st.value) && !['fill', 'hug', 'none'].includes(st.value) && !(KEYWORDS[st.property] ?? []).includes(st.value)) err(f, `${ws}: ${st.value} is not a keyword of property ${st.property}`);
      if (st.expect === 'geometry' && st.of && st.of !== 'viewport' && !isTarget(st.of)) err(f, `${ws}: unknown target of ${st.of}`);
      if (st.expect === 'geometry' && st.relation !== 'inside' && !st.of) err(f, `${ws}: relation ${st.relation} needs of`);
      if (st.expect === 'state' && isBhv && 'active' in st && states[st.name]?.type !== 'boolean') err(f, `${ws}: state ${st.name} is not a boolean, use value`);
    });
    if (!sc.steps.some((st) => st.expect)) warn(f, `${w}: the scenario verifies nothing (no expect step)`);
  }
  for (const r of ruleList) {
    const review = r.verifiedBy === 'review';
    const what = isBhv ? 'rule' : 'invariant';
    // An invariant without a test cannot be locked (D11): error. Older behavior rules keep the warning.
    if (!review && !coveredRules.has(r.id)) (isBhv ? warn : err)(f, `${what} ${r.id} is not verified by any scenario (add a scenario with covers, or verifiedBy: review)`);
    if (review && coveredRules.has(r.id)) warn(f, `${what} ${r.id} has verifiedBy: review, but a scenario verifies it`);
  }
}

// ── 3. Spec × catalog, graph ────────────────────────────────────
// Edges: items with spec use dependsOn from the spec, otherwise dependencies from the catalog.
const depsOf = (id) => specs.get(id)?.spec.dependsOn ?? catalog.get(id)?.deps ?? [];
const hasSpec = (id) => specs.has(id) || covered.has(id);
function reachable(from, target, seen = new Set()) {
  for (const d of depsOf(from)) {
    if (d === target) return true;
    if (!seen.has(d)) { seen.add(d); if (reachable(d, target, seen)) return true; }
  }
  return false;
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
for (const [id, { file: f, spec: s }] of specs) {
  const row = catalog.get(id);
  if (!row) { err(f, `${id} is not in the catalog (CATALOG.md)`); continue; }
  if (!row.name.split(' / ').some((n) => norm(n) === norm(s.name))) warn(f, `name ${s.name} differs from the catalog "${row.name}"`);
  if (row.phase !== s.phase) err(f, `phase ${s.phase} differs from the catalog (${row.phase})`);
  for (const d of s.dependsOn) if (!catalog.has(d)) err(f, `dependsOn: ${d} is not in the catalog`);
  for (const d of row.deps) if (!s.dependsOn.includes(d)) err(f, `dependsOn: missing ${d}, which the catalog lists`);
  for (const [n, p] of Object.entries(s.anatomy ?? {})) if (p.composes && !s.dependsOn.includes(p.composes)) err(f, `anatomy.${n}.composes ${p.composes} is not in dependsOn`);
  // Part tree: parent exists, root has none, no cycles.
  for (const [n, p] of Object.entries(s.anatomy ?? {})) {
    if (p.parent === undefined) continue;
    if (n === 'root') { err(f, 'anatomy.root must not have a parent'); continue; }
    if (p.parent !== 'none' && !(p.parent in s.anatomy)) { err(f, `anatomy.${n}.parent ${p.parent} is not an anatomy part`); continue; }
    const seen = new Set([n]);
    for (let x = p.parent; x && x !== 'none' && x !== 'root'; x = s.anatomy[x]?.parent) {
      if (seen.has(x)) { err(f, `anatomy.${n}.parent: cycle through ${x}`); break; }
      seen.add(x);
    }
  }
  for (const [n, st] of Object.entries(s.states ?? {})) if (st.from && st.from !== id && !s.dependsOn.includes(st.from) && !reachable(id, st.from)) err(f, `states.${n}.from ${st.from} is not in the dependencies (not even transitively)`);
  for (const b of s.behaviors ?? []) if (!s.dependsOn.includes(b.id) && !reachable(id, b.id)) err(f, `behaviors: ${b.id} is not in the dependencies (not even transitively)`);
  // behavior config: key = behavior option, value = a constant or "$prop" (binding to a component prop)
  for (const b of s.behaviors ?? []) {
    const opts = specs.get(b.id)?.spec.options;
    for (const [k, v] of Object.entries(b.config ?? {})) {
      if (opts && !(k in opts)) err(f, `behaviors.${b.id}.config: ${b.id} has no option ${k}`);
      if (typeof v === 'string' && v.startsWith('$') && !(v.slice(1) in (s.props ?? {}))) err(f, `behaviors.${b.id}.config.${k}: ${v} is not a prop`);
    }
  }
}

// Cycles (Tarjan) over the whole graph
function findCycles() {
  let index = 0; const idx = new Map(), low = new Map(), stack = [], on = new Set(), out = [];
  const visit = (v) => {
    idx.set(v, index); low.set(v, index); index++; stack.push(v); on.add(v);
    for (const w of depsOf(v)) {
      if (!catalog.has(w)) continue;
      if (!idx.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = []; let w;
      do { w = stack.pop(); on.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1) out.push(comp.reverse());
    }
  };
  for (const v of catalog.keys()) if (!idx.has(v)) visit(v);
  return out;
}
findCycles().forEach((c) => err('graph', `cycle: ${c.join(' → ')} → ${c[0]}`));

for (const it of catalog.values()) {
  for (const d of depsOf(it.id)) {
    const dp = catalog.get(d)?.phase;
    if (dp && PHASES.indexOf(dp) > PHASES.indexOf(it.phase)) warn('catalog', `${it.id} (${it.phase}) depends on ${d} (phase ${dp})`);
  }
}

// Generation order: an item is in layer n when all its dependencies are in layers < n
function layers(ids) {
  const set = new Set(ids), level = new Map();
  const lv = (id, stack = []) => {
    if (level.has(id)) return level.get(id);
    if (stack.includes(id)) return 0; // the cycle is already reported
    const l = Math.max(-1, ...depsOf(id).filter((d) => set.has(d)).map((d) => lv(d, [...stack, id]))) + 1;
    level.set(id, l);
    return l;
  };
  ids.forEach((id) => lv(id));
  const out = [];
  for (const [id, l] of level) (out[l] ??= []).push(id);
  return out.map((l) => l.sort());
}
const scope = new Set();
const addWithDeps = (id) => { if (scope.has(id) || !catalog.has(id)) return; scope.add(id); depsOf(id).forEach(addWithDeps); };
for (const it of catalog.values()) if (PHASES.indexOf(it.phase) <= PHASES.indexOf(PHASE)) addWithDeps(it.id);
const order = layers([...scope]);
const outside = [...scope].filter((id) => PHASES.indexOf(catalog.get(id).phase) > PHASES.indexOf(PHASE));

fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'build/graph.json'), JSON.stringify({
  phase: PHASE,
  layers: order,
  nodes: Object.fromEntries([...catalog.values()].map((it) => [it.id, {
    name: it.name, phase: it.phase, deps: depsOf(it.id),
    spec: specs.get(it.id)?.file ?? (covered.has(it.id) ? 'core/tokens/recipes.yaml' : null),
  }])),
  softDeps,
}, null, 2) + '\n');

// ── Output ──────────────────────────────────────────────────────
const inPhase = [...catalog.values()].filter((it) => it.phase === PHASE);
const done = inPhase.filter((it) => hasSpec(it.id));
const kinds = [...specs.values()].reduce((a, x) => ({ ...a, [x.kind]: (a[x.kind] ?? 0) + 1 }), {});
console.log(`platforms: ${[...platforms.values()].map((x) => `${x.id} (${x.platform}${x.status === 'draft' ? ', draft' : ''})`).join(', ')}`);
console.log(`catalog: ${catalog.size} items · specs: ${specs.size}/${fileCount} valid (components ${kinds.component ?? 0}, behaviors ${kinds.behavior ?? 0}) · recipes cover ${covered.size} FND`);
console.log(`phase ${PHASE}: ${done.length}/${inPhase.length} specified · generation order: ${order.length} layers, ${scope.size} items → build/graph.json`);
if (outside.length) console.log(`  ⚠ phase ${PHASE} needs items from later phases: ${outside.sort().join(', ')}`);
if (!QUIET) {
  order.forEach((l, i) => {
    const n = l.filter(hasSpec).length;
    console.log(`  ${String(i).padStart(2)} (${n}/${l.length}): ${l.map((id) => (hasSpec(id) ? `${id}✓` : id)).join(' ')}`);
  });
  if (softDeps.length) console.log(`  ambiguous dependencies in the catalog (not in the graph): ${softDeps.map((x) => `${x.id}→${x.dep}`).join(', ')}`);
}
if (warnings.length) { console.log(`\n${warnings.length} warnings:`); warnings.forEach((w) => console.log('  ⚠ ' + w)); }
if (errors.length) { console.error(`\n${errors.length} errors:`); errors.forEach((e) => console.error('  ✗ ' + e)); process.exit(1); }
console.log('\nOK');
