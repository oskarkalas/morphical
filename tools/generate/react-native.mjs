// Spec and tokens → deterministic parts of the React Native target (iOS and Android from one code base):
//   - src/generated/tokens.ts              tokens for each mode (values in points, ms, hex colors)
//   - src/generated/icons.ts               lucide icons as element data for react-native-svg (the same set as Compose and Figma)
//   - src/generated/<Name>.contract.ts     props, defaults, events, parts, states, style from visual, inspection
//   - test/conformance/<ID>.<Name>.test.tsx conformance scenarios as Jest tests (React Native Testing Library)
// The component (src/components/<Name>.tsx), behaviors (src/behaviors) and fixtures (src/fixtures/<Name>.fixture.tsx) are
// written by an LLM from the spec and the contract. This script checks their input hash.
import fs from 'node:fs';
import path from 'node:path';
import {
  CTX, MODES, loadSpecs, inputHash, tokenIndex, flattenTokens, loadTokens, camel, writeFile, writeDataModules, GENERATED_HEADER,
  getPlatform, semantic, buildScenario, emptyStats, readyForDone, adaptersTs, payloadType } from './lib.mjs';
import { ICONS, lucideNodes } from './icons.mjs';
import { densityTokens } from './tokens.mjs';

export const TARGET = 'react-native';
const PKG = CTX.pkg[TARGET];
const TOKENS = tokenIndex('light');
const HEADER_RE = /@(?:morphical|morfical)-generated\s+(\S+)\s+(\S+)\s+(\S+)\s+inputs:([0-9a-f]+)/;
const PLATFORM = () => getPlatform(TARGET);
const J = (v) => JSON.stringify(v);

// --- tokens -----------------------------------------------------------------

const px = (d) => (d.unit === 'rem' ? d.value * 16 : d.value);
const ms = (d) => Math.round(d.unit === 's' ? d.value * 1000 : d.value);
const TS_TYPES = {
  color: 'string', dimension: 'number', duration: 'number', number: 'number', fontWeight: 'number', string: 'string',
  fontFamily: 'string[]', cubicBezier: '[number, number, number, number]', typography: 'Typography', focusRing: 'FocusRing',
  shadow: 'Shadow', transition: 'TransitionToken',
};

function tokenValue(t) {
  const v = t.value;
  switch (t.type) {
    case 'color': case 'number': case 'fontWeight': case 'string': case 'fontFamily': case 'cubicBezier': return v;
    case 'dimension': return px(v);
    case 'duration': return ms(v);
    case 'typography':
      return { fontFamily: v.fontFamily, fontSize: px(v.fontSize), fontWeight: v.fontWeight, lineHeight: v.lineHeight, letterSpacing: px(v.letterSpacing) };
    case 'focusRing': return { color: v.color, width: px(v.width), offset: px(v.offset) };
    case 'shadow': return { color: v.color, offsetX: px(v.offsetX), offsetY: px(v.offsetY), blur: px(v.blur), spread: px(v.spread) };
    case 'transition': return { duration: ms(v.duration), delay: ms(v.delay), timingFunction: v.timingFunction };
    default: throw new Error(`Unknown token type ${t.type}.`);
  }
}

export function tokensTs() {
  const byMode = Object.fromEntries(MODES.map((m) => [m, flattenTokens(loadTokens(m))]));
  let s = `// ${GENERATED_HEADER('build/tokens')}\n`;
  s += `import type { FocusRing, Shadow, TransitionToken, Typography } from '../runtime';\n\n`;
  s += `export type MorphicalMode = ${MODES.map(J).join(' | ')};\n\n`;
  s += `/** Tokens by path (color.fg.default). Dimensions in points, durations in ms. */\nexport interface MorphicalTokens {\n`;
  for (const t of byMode.light) s += `  ${J(t.path.join('.'))}: ${TS_TYPES[t.type]};\n`;
  s += `}\n\nexport const MORPHICAL_TOKENS: Record<MorphicalMode, MorphicalTokens> = {\n`;
  for (const m of MODES) {
    s += `  ${J(m)}: {\n`;
    for (const t of byMode[m]) s += `    ${J(t.path.join('.'))}: ${J(tokenValue(t))},\n`;
    s += `  },\n`;
  }
  s += `};\n\n/** Tokens a density replaces (DensityProvider, SYS-08): token components read → token with the density's value. */\n`;
  const densities = densityTokens();
  s += `export type MorphicalDensity = ${Object.keys(densities).map(J).join(' | ') || 'never'};\n`;
  s += `export const MORPHICAL_DENSITIES: Record<MorphicalDensity, Partial<Record<keyof MorphicalTokens, keyof MorphicalTokens>>> = {\n`;
  for (const [d, pairs] of Object.entries(densities)) s += `  ${J(d)}: ${J(Object.fromEntries(pairs))},\n`;
  return s + `};\n`;
}

export function iconsTs() {
  let s = `// ${GENERATED_HEADER('the lucide set (tools/generate/icons.mjs)')}\n`;
  s += `/** Icon elements by abstract name (Icon.name): [tag, attributes], viewBox 24 × 24. Stroke width comes from the icon.strokeWidth token. */\n`;
  s += `export type IconNode = [tag: 'path' | 'circle' | 'line' | 'rect' | 'polyline' | 'polygon' | 'ellipse', attributes: Record<string, string>];\n\n`;
  s += `export const MORPHICAL_ICONS: Record<string, IconNode[]> = {\n`;
  for (const [k, file] of Object.entries(ICONS)) {
    const nodes = lucideNodes(file).map(([tag, a]) => [tag, Object.fromEntries(Object.entries(a).filter(([n]) => n !== 'key').map(([n, v]) => [n, String(v)]))]);
    s += `  ${J(k)}: ${J(nodes)},\n`;
  }
  return s + `};\n`;
}

// --- contract -----------------------------------------------------------------

const PAYLOAD_TS = { boolean: 'boolean', string: 'string', number: 'number', integer: 'number', pointerType: 'PointerType', key: 'string', value: 'unknown', files: 'readonly { uri: string; name: string; size: number; type: string }[]' };

function propTsBase(p) {
  switch (p.type) {
    case 'enum': return p.values.map(J).join(' | ');
    case 'boolean': return 'boolean';
    case 'string': case 'key': return 'string';
    case 'number': case 'integer': return 'number';
    case 'list': return `readonly ${['integer', 'number'].includes(p.items) ? 'number' : 'string'}[]`;
    case 'node': return 'ReactNode';
    case 'icon': return 'IconName';
    default: return 'unknown';
  }
}
const propTs = (p) => (p.default === null || p.nullable || (p.type === 'icon' && !p.required) ? `${propTsBase(p)} | null` : propTsBase(p));
const unsupported = (spec, k) => (spec.platforms?.[TARGET]?.unsupportedProps ?? []).includes(k);
const rnProps = (spec) => Object.entries(spec.props ?? {}).filter(([k]) => !unsupported(spec, k));
const isTokenRef = (v) => typeof v === 'string' && /^\{[^}]+\}$/.test(v);

function condExpr(spec, cond = {}) {
  const parts = [];
  for (const [k, c] of Object.entries(cond)) {
    if (k === '$state') { parts.push(`(${[].concat(c).map((s) => `has(${J(s)})`).join(' || ')})`); continue; }
    if (!spec.props?.[k]) throw new Error(`${spec.id}: a condition references an unknown prop ${k}.`);
    const acc = `(p.${k} ?? null)`;
    if (c && typeof c === 'object' && 'in' in c) parts.push(`(${c.in.map((x) => `${acc} === ${J(x)}`).join(' || ')})`);
    else if (c && typeof c === 'object' && 'not' in c) parts.push(`${acc} !== ${J(c.not)}`);
    else parts.push(`${acc} === ${J(c)}`);
  }
  return parts.length ? parts.join(' && ') : 'true';
}

function expand(spec, value) {
  if (typeof value !== 'string' || !value.includes('$')) return [{ cond: {}, value }];
  const names = [...new Set([...value.matchAll(/\$([a-z][A-Za-z0-9]*)/g)].map((m) => m[1]))];
  let combos = [{ cond: {}, value }];
  for (const n of names) {
    if (unsupported(spec, n)) return [];
    const p = spec.props?.[n];
    const vals = p?.type === 'enum' ? p.values : p?.type === 'boolean' ? [true, false] : null;
    if (!vals) throw new Error(`${spec.id}: $${n} must be an enum or boolean prop.`);
    combos = combos.flatMap((c) => vals.map((x) => ({ cond: { ...c.cond, [n]: x }, value: c.value.split(`$${n}`).join(String(x)) })));
  }
  return combos;
}

function styleLine(spec, part, prop, value) {
  if (isTokenRef(value)) {
    const p = value.slice(1, -1);
    // A combination without a token (e.g. tone without a value → {color.fg.null}) means "no value", as in CSS.
    if (!TOKENS.has(p)) return /\.null(\.|$)/.test(p) ? null : (() => { throw new Error(`${spec.id}: token ${value} does not exist.`); })();
    return `s.${part}.set(${J(prop)}, t[${J(p)}], ${J(p)});`;
  }
  return `s.${part}.set(${J(prop)}, ${J(value)}, ${J(String(value))});`;
}

function styleBlock(spec, partsStyle, indent) {
  const lines = [];
  for (const [part, style] of Object.entries(partsStyle ?? {})) {
    if (!spec.anatomy?.[part]) throw new Error(`${spec.id}: visuals reference an unknown part ${part}.`);
    for (const [prop, raw] of Object.entries(style)) {
      for (const { cond, value } of expand(spec, raw)) {
        const body = styleLine(spec, part, prop, value);
        if (!body) continue;
        lines.push(Object.keys(cond).length ? `if (${condExpr(spec, cond)}) ${body}` : body);
      }
    }
  }
  return lines.map((l) => indent + l);
}

export function componentContract(spec) {
  const N = spec.name;
  const lc = camel([N]);
  const props = rnProps(spec);
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interaction = states.filter(([, s]) => s.from).map(([n]) => n);
  const defaults = Object.fromEntries(props.filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
  const parts = Object.keys(spec.anatomy ?? {});
  const repeated = Object.entries(spec.anatomy ?? {}).filter(([, a]) => a.repeat).map(([k]) => k);

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\n`;
  s += `import type { ReactNode } from 'react';\n`;
  const hasAdapters = Object.keys(spec.adapters ?? {}).length > 0;
  s += `import { resolveContract, ${repeated.length ? 'resolveItemState, ' : ''}${hasAdapters ? 'useAdapters, ' : ''}inspect, PartStyle, type InspectProps, type MorphicalTokens, type StateDef, type PointerType, type IconName } from '../runtime';\n\n`;
  s += `export const ${lc}Meta = {\n  id: ${J(spec.id)},\n  name: ${J(N)},\n  version: ${J(spec.version)},\n  inputHash: ${J(inputHash(spec.id))},\n} as const;\n\n`;

  s += `export interface ${N}Props {\n`;
  for (const [k, p] of props) {
    if (p.description) s += `  /** ${p.description.replace(/\s+/g, ' ').replace(/\*\//g, '* /').trim()} */\n`;
    s += `  ${k}${p.required ? '' : '?'}: ${propTs(p)};\n`;
  }
  for (const [k, e] of Object.entries(spec.events ?? {})) {
    const pl = Object.entries(e.payload ?? {}).map(([n, t]) => `${n}: ${payloadType(PAYLOAD_TS, t, ' | null', 'unknown')}`).join('; ');
    if (e.description) s += `  /** ${e.description.replace(/\s+/g, ' ').trim()} */\n`;
    s += `  ${k}?: (${pl ? `event: { ${pl} }` : ''}) => void;\n`;
  }
  s += `  /** Root report of a composing component (runtime inspect). */\n  mfInspect?: InspectProps;\n}\n\n`;

  s += `export const ${lc}Defaults = ${J(defaults)} as const;\n\n`;
  s += `export const ${lc}Events = ${J(Object.keys(spec.events ?? {}))} as const;\n\n`;
  s += `export type ${N}Part = ${parts.map(J).join(' | ')};\n\n`;
  s += `export const ${lc}Parents: Record<string, string> = ${J(Object.fromEntries(Object.entries(spec.anatomy ?? {}).filter(([p]) => p !== 'root').map(([p, d]) => [p, d.parent ?? 'root'])))};\n\n`;
  s += `export const ${lc}States: readonly StateDef[] = ${J(states.map(([name, d]) => ({ name, priority: d.priority, ...(d.from ? { from: d.from } : {}), ...(d.when ? { when: d.when } : {}), suppresses: d.suppresses ?? [] })))};\n\n`;
  s += `/** Interaction states the component provides (from behaviors or primitives). */\n`;
  s += `export type ${N}Interaction = Partial<Record<${interaction.map(J).join(' | ') || 'never'}, boolean>>;\n\n`;
  s += `/** Props with filled-in defaults and active states after suppression. */\n`;
  s += `export function use${N}Contract(props: ${N}Props, interaction: ${N}Interaction = {}) {\n`;
  s += `  return resolveContract(props, ${lc}Defaults, ${lc}States, interaction);\n}\n\n`;
  if (repeated.length) {
    s += `/** States of one item of a repeated part (${repeated.join(', ')}): component props + item props, item interaction. */\n`;
    s += `export function ${lc}ItemState(props: ${N}Props & Record<string, unknown>, interaction: ${N}Interaction = {}) {\n`;
    s += `  return resolveItemState(props, ${lc}Defaults, ${lc}States, interaction);\n}\n\n`;
  }

  s += `/** Style of every part from the spec's visual section for the given props and active states (states of an item for a repeated part). */\n`;
  s += `export function ${lc}Style(props: ${N}Props, states: readonly string[], t: MorphicalTokens): Record<${N}Part, PartStyle> {\n`;
  s += `  const p = { ...${lc}Defaults, ...Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) } as unknown as ${N}Props & Record<string, unknown>;\n`;
  s += `  const has = (x: string) => states.includes(x);\n`;
  s += `  void p; void has;\n`;
  s += `  const s = { ${parts.map((x) => `${J(x)}: new PartStyle()`).join(', ')} };\n`;
  const body = [...styleBlock(spec, spec.visual?.base, '  ')];
  for (const v of spec.visual?.variants ?? []) {
    if (Object.keys(v.when ?? {}).some((k) => unsupported(spec, k))) continue;
    body.push(`  if (${condExpr(spec, v.when)}) {`, ...styleBlock(spec, v.parts, '    '), '  }');
  }
  for (const [n] of states) {
    if (!spec.visual?.states?.[n]) continue;
    body.push(`  if (has(${J(n)})) {`, ...styleBlock(spec, spec.visual.states[n], '    '), '  }');
  }
  s += body.join('\n') + (body.length ? '\n' : '');
  s += `  return s;\n}\n\n`;
  s += `/**\n * Part report for the conformance harness (testID mf.${N}[.part], states, style tokens). override = root report of a\n * composing component; tag = the item's own testID (fixture identity), the part then goes to mfPart.\n */\n`;
  s += `export const ${lc}Inspect = (part: ${N}Part, states: readonly string[], style?: PartStyle, override?: InspectProps, tag?: string) =>\n`;
  s += `  inspect(${J(N)}, part, states, style, part === 'root' ? override : undefined, tag);\n`;
  if (hasAdapters) {
    s += `\n${adaptersTs(spec, 'ReactNode', 'readonly { uri: string; name: string; size: number; type: string }[]')}\n`;
    s += `/** Adapter implementations the project plugged in (MorphicalAdapters); a missing one means the fallback. */\n`;
    s += `export const use${N}Adapters = () => useAdapters<${N}Adapters>(${J(N)});\n`;
  }
  return s;
}

// --- conformance (Jest + React Native Testing Library) --------------------------------

function targetExpr(spec, t) {
  if (!t || t === 'root') return 'undefined';
  if (spec.anatomy?.[t]) return J({ part: t });
  if (spec.fixture?.parts?.[t]) return J({ fixture: t });
  throw new Error(`${spec.id}: unknown target ${t}.`);
}

function stepCode(spec, st) {
  const T = targetExpr(spec, st.target);
  const debt = (reason) => ({ status: 'untranslated', reason });
  const code = (c) => ({ code: c });
  if (st.do) {
    switch (st.do) {
      case 'render': return {};
      case 'press': return code(`await h.press(${T}, ${J(st.pointer ?? 'touch')});`);
      case 'longPress': return code(`await h.longPress(${T}, ${J(st.pointer ?? 'touch')});`);
      case 'hover': return code(`await h.hover(${T}, ${J(st.pointer ?? 'mouse')});`);
      case 'unhover': return code(`await h.unhover(${T});`);
      case 'pointerDown': return code(`await h.pointer('down', ${T}, ${J(st.pointer ?? 'mouse')});`);
      case 'pointerUp': return code(`await h.pointer('up', ${T}, ${J(st.pointer ?? 'mouse')});`);
      case 'pointerLeave': return code(`await h.pointer('leave', ${T}, ${J(st.pointer ?? 'mouse')});`);
      case 'pointerCancel': return code(`await h.pointer('cancel', ${T}, ${J(st.pointer ?? 'mouse')});`);
      case 'pressOutside': return code(`await h.pressOutside(${J(st.pointer ?? 'touch')});`);
      case 'setProps': return code(`await h.setProps(${J(st.props)});`);
      case 'wait': return code(`await h.wait(${st.ms});`);
      case 'unmount': return code(`await h.unmountComponent();`);
      // The harness's test picker (the filePicker adapter) returns the named test files, then the target is pressed.
      case 'paste': return code(`await h.paste(${T}, ${J(st.text)});`);
      case 'chooseFiles': return code(`await h.chooseFiles(${T}, ${J(st.files)});`);
      default: return debt(`step ${st.do} has no React Native translation yet`);
    }
  }
  switch (st.expect) {
    case 'event': return code(`await h.expectEvent(${J(st.name)}, ${st.times ?? 'undefined'}, ${st.with ? J(st.with) : 'undefined'});`);
    case 'role': {
      const m = semantic(PLATFORM(), 'roles', st.value);
      return m.status === 'ok' ? code(`await h.expectRole(${T}, ${J([].concat(m.value))});`) : m;
    }
    case 'accessibleName': return code(`await h.expectName(${T}, ${J(st.value)});`);
    case 'attribute': {
      const m = semantic(PLATFORM(), 'states', st.name);
      return m.status === 'ok' ? code(`await h.expectSemantic(${T}, ${J([].concat(m.value)[0])}, ${J(st.value ?? null)});`) : m;
    }
    case 'present': return code(`await h.expectPresent(${T}, ${st.value === false ? 'false' : 'true'});`);
    case 'visible': return code(`await h.expectVisible(${T}, ${st.value === false ? 'false' : 'true'});`);
    case 'state':
      if (!('active' in st)) return debt('non-boolean state has no translation yet');
      return code(`await h.expectState(${T}, ${J(st.name)}, ${st.active ? 'true' : 'false'});`);
    case 'style': {
      const v = isTokenRef(st.value) ? st.value.slice(1, -1) : String(st.value);
      if (isTokenRef(st.value) && !TOKENS.has(v)) throw new Error(`${spec.id}: token ${st.value} does not exist.`);
      return code(`await h.expectStyle(${T}, ${J(st.property)}, ${J(v)});`);
    }
    case 'announced': return code(`await h.expectAnnounced(${J(st.text)}, ${J(st.politeness ?? 'polite')}${st.value === false ? ', false' : ''});`);
    default: return debt(`expectation ${st.expect} has no React Native translation`);
  }
}

const LABEL = { na: 'N/A', untestable: 'untestable', untranslated: 'untranslated (debt)' };

export function componentTests(spec, hasFixture, stats = emptyStats(), results = []) {
  const N = spec.name;
  const lc = camel([N]);
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\n`;
  s += `import { mount } from '../harness';\n`;
  s += `import { ${N} } from '../../src/components/${N}';\n`;
  s += `import { ${lc}Events, ${lc}Parents } from '../../src/generated/${N}.contract';\n`;
  if (hasFixture) s += `import fixture from '../../src/fixtures/${N}.fixture';\n`;
  s += `\nconst component = { Component: ${N}, name: ${J(N)}, events: ${lc}Events, parents: ${lc}Parents${hasFixture ? ', fixture' : ''} };\n\n`;
  s += `describe(${J(`${spec.id} ${N}`)}, () => {\n`;
  for (const sc of spec.conformance ?? []) {
    const r = buildScenario(PLATFORM(), spec, sc, (st) => stepCode(spec, st));
    stats[r.status]++;
    results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes(TARGET)) continue;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `  test.skip(${J(`${sc.id}: ${sc.title} (${LABEL[r.status]}: ${r.reason})`)}, () => {});\n`;
      continue;
    }
    const given = Object.fromEntries(Object.entries(sc.given ?? {}).filter(([k]) => !unsupported(spec, k)));
    s += `  test(${J(`${sc.id}: ${sc.title}`)}, async () => {\n`;
    const picker = sc.steps.some((st) => st.do === 'chooseFiles');
    const adapters = sc.adapters || picker ? `, ${J({ [spec.name]: sc.adapters ?? [] })}` : '';
    s += `    const h = await mount(component, ${J(given)}${adapters}${picker ? ', { filePicker: true }' : ''});\n`;
    s += r.steps.map((x) => `    ${x.code ?? `// ${LABEL[x.status]}: ${x.note}`}`).join('\n') + '\n';
    s += `    h.structure();\n    await h.unmount();\n  });\n`;
  }
  return s + `});\n`;
}

// --- implementations (LLM) and hashes ----------------------------------------

export const LLM_DIRS = [['src/components', /\.tsx?$/], ['src/behaviors', /\.tsx?$/], ['src/fixtures', /\.tsx$/]];
export function llmFiles() {
  const out = [];
  for (const [d, re] of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => re.test(x))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${f}: missing @morphical-generated header.`);
      out.push({ dir: d, file: `${d}/${f}`, id: m[1], name: m[2], hash: m[4] });
    }
  }
  return out;
}

export function generateReactNative() {
  const written = [writeFile(`${PKG}/src/generated/tokens.ts`, tokensTs()), writeFile(`${PKG}/src/generated/icons.ts`, iconsTs())];
  const files = llmFiles();
  const impl = new Map(files.filter((x) => x.dir === 'src/components').map((x) => [x.id, x]));
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  fs.rmSync(path.join(CTX.outRoot, PKG, 'test/conformance'), { recursive: true, force: true });
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue;
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.contract.ts`, componentContract(spec)));
    written.push(...writeDataModules(PKG, spec.name));
    if (!impl.has(id)) { report.missing.push(id); continue; }
    report.ok.push(id);
    if (!(spec.conformance ?? []).some((sc) => !(sc.platforms?.exclude ?? []).includes(TARGET))) continue;
    const hasFixture = fs.existsSync(path.join(CTX.outRoot, PKG, `src/fixtures/${spec.name}.fixture.tsx`));
    if (spec.fixture && !hasFixture) throw new Error(`${id}: the spec has a fixture, missing ${PKG}/src/fixtures/${spec.name}.fixture.tsx.`);
    const cs = emptyStats();
    conformance[id] = { stats: cs, ready: false, scenarios: [] };
    written.push(writeFile(`${PKG}/test/conformance/${id}.${spec.name}.test.tsx`, componentTests(spec, hasFixture, cs, conformance[id].scenarios)));
    conformance[id].ready = readyForDone(cs);
    for (const k of Object.keys(stats)) stats[k] += cs[k];
  }
  for (const f of files) {
    const hash = inputHash(f.id);
    if (f.hash === hash) continue;
    report.stale.push(`${f.file} ${f.id} (${f.hash} → ${hash})`);
    report.ok = report.ok.filter((x) => x !== f.id);
  }
  const names = [...impl.values()].map((i) => i.name).sort();
  let idx = `// ${GENERATED_HEADER('src/components')}\n`;
  for (const n of names) idx += `export * from './components/${n}';\n`;
  written.push(writeFile(`${PKG}/src/index.ts`, idx));
  written.push(writeFile(`${CTX.conformanceDir}/${TARGET}.json`, JSON.stringify({ target: TARGET, stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}
