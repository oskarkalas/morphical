// Spec and tokens → deterministic parts of the Angular target (a stack on the web, same DOM contract as React):
//   - src/generated/tokens.css              the same token CSS as React (tokens.mjs)
//   - src/generated/<Name>.css              the same component CSS as React (componentCss in react.mjs)
//   - src/generated/<Name>.contract.ts      metadata, prop types, defaults, states and an abstract directive <Name>Contract
//                                           with the signal inputs and outputs of the spec and the resolved contract
//   - test/conformance/<ID>.<Name>.test.ts  conformance scenarios as Vitest tests (browser mode, the same harness API as React)
//   - src/index.ts                          package index
// The component (src/components/<Name>.ts, optional <Name>.css), behaviors (src/behaviors) and fixtures
// (src/fixtures/<Name>.fixture.ts) are written by an LLM from the spec and the contract. This script checks their input hash.
import fs from 'node:fs';
import path from 'node:path';
import {
  CTX, loadSpecs, inputHash, camel, kebab, partClass, writeFile, writeDataModules, GENERATED_HEADER,
  getPlatform, buildScenario, emptyStats, readyForDone, adaptersTs, payloadType } from './lib.mjs';
import { iconsTs } from './icons.mjs';
import { componentCss, visualProps, stepCode, LABEL, HEADER_RE } from './react.mjs';
import { tokensCss } from './tokens.mjs';
import { idiomValues } from './idioms.mjs';

export const TARGET = 'angular';
const PKG = CTX.pkg[TARGET];
// Roles and states are translated through the angular profile (the same WAI-ARIA values as react.yaml, D8).
const PLATFORM = () => getPlatform(TARGET);
const J = (v) => JSON.stringify(v);

// --- contract (TS) --------------------------------------------------------

const PAYLOAD_TS = { boolean: 'boolean', string: 'string', number: 'number', integer: 'number', pointerType: 'PointerType', key: 'string', value: 'unknown', files: 'readonly File[]' };

function propTsBase(p) {
  switch (p.type) {
    case 'enum': return p.values.map(J).join(' | ');
    case 'boolean': return 'boolean';
    case 'string': return 'string';
    case 'number': case 'integer': return 'number';
    case 'list': return `readonly ${['integer', 'number'].includes(p.items) ? 'number' : 'string'}[]`;
    case 'node': return 'MfContent';
    case 'icon': return p.required ? 'IconName' : 'IconName | null';
    default: return 'unknown';
  }
}
// Default null or nullable: the prop can be explicitly empty (the same types as the React contract).
const propTs = (p) => ((p.default === null || p.nullable) && p.type !== 'icon' ? `${propTsBase(p)} | null` : propTsBase(p));

// children is projected content (ng-content), every other prop is a signal input (a node prop only with the
// template-input or both idiom).
const allInputs = (spec) => Object.entries(spec.props ?? {}).filter(([k]) => k !== 'children');
const namedContentOf = (spec) => allInputs(spec).filter(([, p]) => p.type === 'node');
// Spec event onPress → output press (Angular outputs have no on prefix; onOpenChange → openChange, the model() pair of open).
export const outputName = (e) => (/^on[A-Z]/.test(e) ? e.charAt(2).toLowerCase() + e.slice(3) : e);
const pascalOf = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Idioms in effect for a component (profile chosen ?? default, the component's platforms.angular.idioms override).
export const idiomsOf = (spec) => idiomValues(PLATFORM(), spec);
// Component selector per the selector idiom: element mf-text-field, attribute [mfTextField].
export const selectorOf = (spec, sel = idiomsOf(spec).selector) =>
  sel.kind === 'attribute' ? `[${sel.prefix}${spec.name}]` : `${sel.prefix}-${kebab(spec.name)}`;
// Marker attribute of named content (content-projection): footer → [mfFooter]. Always the mf prefix, like the runtime
// directives: ng-content select is a literal in the component template, so it cannot follow the selector prefix.
export const slotSelectorOf = (spec, prop) => `[mf${pascalOf(prop)}]`;

// Controllable props (BHV-02) and the API they get: model() (single-value payload only) or input + output.
function controllablesOf(spec, mode) {
  return allInputs(spec).filter(([, p]) => p.controllable).map(([k, p]) => {
    const ev = p.controllable.changeEvent;
    const payload = Object.keys(spec.events?.[ev]?.payload ?? {});
    const model = mode === 'model' && payload.length === 1;
    return { prop: k, p, event: ev, payloadKey: payload.includes(k) ? k : payload[0], payload, model, output: model ? `${k}Change` : outputName(ev) };
  });
}

// Signal input with the spec default. A boolean or number with a concrete default takes attribute values too
// (<mf-text truncate>); without a default, unset stays undefined (no transform, booleanAttribute would turn it into false).
function inputDecl(p) {
  const t = propTs(p);
  const transform = p.type === 'boolean' && typeof p.default === 'boolean' ? 'booleanAttribute'
    : ['number', 'integer'].includes(p.type) && typeof p.default === 'number' ? 'numberAttribute' : null;
  if (p.required) return transform ? `input.required<${t}, unknown>({ transform: ${transform} })` : `input.required<${t}>()`;
  if ('default' in p) return transform ? `input<${t}, unknown>(${J(p.default)}, { transform: ${transform} })` : `input<${t}>(${J(p.default)})`;
  return `input<${t}>()`;
}

const RESERVED = new Set(['contract', 'interaction', 'classes', 'class', 'hostAttributes', 'ownValues']);

export function componentContract(spec) {
  const N = spec.name;
  const lc = camel([N]);
  const idioms = idiomsOf(spec);
  const forward = idioms.hostAttributes === 'forward';
  const projection = idioms.namedContent !== 'template-input'; // content-projection or both: marker attributes
  const contentInputs = idioms.namedContent !== 'content-projection'; // template-input or both: MfContent inputs
  const named = namedContentOf(spec).map(([k]) => k);
  const inputs = allInputs(spec).filter(([k, p]) => p.type !== 'node' || contentInputs);
  const ctrl = controllablesOf(spec, idioms.controllableValues);
  const ctrlOf = new Map(ctrl.map((c) => [c.prop, c]));
  const modelEvents = new Set(ctrl.filter((c) => c.model).map((c) => c.event));
  const events = Object.entries(spec.events ?? {});
  const outputOf = (e) => ctrl.find((c) => c.model && c.event === e)?.output ?? outputName(e);
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interactionStates = states.filter(([, s]) => s.from).map(([n]) => n);
  const defaults = Object.fromEntries(inputs.filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
  const dataProps = visualProps(spec);
  const members = [...inputs.map(([k]) => k), ...events.map(([e]) => outputOf(e)), ...named.map((k) => `${k}Content`), ...ctrl.map((c) => `${c.prop}Control`)];
  for (const m of members) if (RESERVED.has(m)) throw new Error(`${spec.id}: ${m} collides with a member of ${N}Contract (Angular).`);
  if (new Set(members).size !== members.length) throw new Error(`${spec.id}: an output name collides with an input (Angular).`);
  const hasRepeat = Object.values(spec.anatomy ?? {}).some((a) => a.repeat);
  const ng = ['Directive', 'computed', 'signal'];
  if (inputs.length || forward) ng.push('input');
  if (events.some(([e]) => !modelEvents.has(e))) ng.push('output');
  if (ctrl.some((c) => c.model)) ng.push('model');
  if (named.length) ng.push('type Signal');
  if (inputs.some(([, p]) => inputDecl(p).includes('booleanAttribute'))) ng.push('booleanAttribute');
  if (inputs.some(([, p]) => inputDecl(p).includes('numberAttribute'))) ng.push('numberAttribute');
  const adapters = Object.entries(spec.adapters ?? {});
  if (adapters.some(([, a]) => a.returns === 'node')) ng.push('type Type');
  const rt = ['resolveContract', ...(hasRepeat ? ['resolveItemState'] : []), ...(forward ? ['cx', 'forwardHostAttributes'] : []),
    ...(ctrl.some((c) => c.model) ? ['modelControl'] : []), ...(ctrl.some((c) => !c.model) ? ['outputControl'] : []),
    ...(adapters.length ? ['injectAdapters'] : []), 'type StateDef', 'type PointerType', 'type IconName', 'type MfContent', 'type MfIdioms'];
  const desc = (d) => d.trim().replace(/\*\//g, '* /').replace(/\s*\n\s*/g, ' ');

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\n`;
  s += `// Idioms: ${Object.entries(idioms).map(([k, v]) => `${k} ${typeof v === 'string' ? v : Object.values(v).join(' ')}`).join(', ')}.\n`;
  s += `import { ${ng.sort((a, b) => a.replace('type ', '').localeCompare(b.replace('type ', ''))).join(', ')} } from '@angular/core';\n`;
  s += `import { ${rt.join(', ')} } from '../runtime';\n\n`;
  s += `export const ${lc}Meta = {\n  id: ${J(spec.id)},\n  name: ${J(N)},\n  version: ${J(spec.version)},\n  inputHash: ${J(inputHash(spec.id))},\n} as const;\n\n`;
  s += `/** Idioms the contract was generated with (profile chosen ?? default, component override). */\n`;
  s += `export const ${lc}Idioms: MfIdioms = ${J(idioms)};\n\n`;
  s += `/** Selector of the component (idiom selector: ${idioms.selector.kind}, prefix ${idioms.selector.prefix}). */\n`;
  s += `export const ${lc}Selector = ${J(selectorOf(spec, idioms.selector))};\n\n`;

  s += `/** Inputs of the component (spec props without children, which are projected with ng-content${contentInputs ? '' : ', and without named content, which is projected too'}). */\n`;
  s += `export interface ${N}Props {\n`;
  for (const [k, p] of inputs) {
    if (p.description) s += `  /** ${desc(p.description)} */\n`;
    s += `  ${k}${p.required ? '' : '?'}: ${propTs(p)};\n`;
  }
  s += `}\n\n`;
  s += `export const ${lc}Defaults = ${J(defaults)} as const;\n\n`;
  s += `/** Input names (the harness sets them with setInput; children${contentInputs ? '' : ' and named content'} are projected). */\n`;
  s += `export const ${lc}Inputs = ${J(inputs.map(([k]) => k))} as const;\n\n`;
  s += `export const ${lc}Events = ${J(events.map(([e]) => e))} as const;\n\n`;
  s += `/** Spec event → Angular output. */\n`;
  s += `export const ${lc}Outputs: Record<string, string> = ${J(Object.fromEntries(events.map(([e]) => [e, outputOf(e)])))};\n\n`;
  s += `/** Spec events emitted by a model() output with the bare value: event → payload key (the harness wraps the value). */\n`;
  s += `export const ${lc}Models: Record<string, string> = ${J(Object.fromEntries(ctrl.filter((c) => c.model).map((c) => [c.event, c.payloadKey])))};\n\n`;
  s += `/** Named content (node props other than children) → marker attribute of its ng-content slot. */\n`;
  s += `export const ${lc}Slots: Record<string, string> = ${J(Object.fromEntries(named.map((k) => [k, slotSelectorOf(spec, k)])))};\n\n`;
  s += `export const ${lc}Classes = ${JSON.stringify(Object.fromEntries(Object.keys(spec.anatomy ?? {}).map((p) => [p, partClass(spec, p)])), null, 2)} as const;\n\n`;
  s += `export const ${lc}Parents: Record<string, string> = ${JSON.stringify(Object.fromEntries(Object.entries(spec.anatomy ?? {}).filter(([p]) => p !== 'root').map(([p, d]) => [p, d.parent ?? 'root'])), null, 2)};\n\n`;
  s += `export const ${lc}States: readonly StateDef[] = ${JSON.stringify(
    states.map(([name, d]) => ({ name, priority: d.priority, ...(d.from ? { from: d.from } : {}), ...(d.when ? { when: d.when } : {}), suppresses: d.suppresses ?? [] })),
    null,
    2,
  )};\n\n`;
  s += `/** Props with a data attribute on root (the visuals depend on them). */\n`;
  s += `export const ${lc}DataProps = ${J(dataProps)} as const;\n\n`;
  s += `/** Interaction states the component provides (from behaviors or primitives). */\n`;
  s += `export type ${N}Interaction = Partial<Record<${interactionStates.map(J).join(' | ') || 'never'}, boolean>>;\n\n`;
  if (projection) {
    for (const k of named) {
      s += `/** Marks projected content for ${k}: <div ${slotSelectorOf(spec, k).slice(1, -1)}>…</div> inside the component. */\n`;
      s += `@Directive({ selector: ${J(slotSelectorOf(spec, k))} })\nexport class ${N}${pascalOf(k)}Slot {}\n\n`;
    }
  }

  s += `/**\n * Inputs and outputs of ${spec.id} ${N} as signals. The component extends this directive, renders the root element with\n`;
  s += ` * \`[class]="contract().rootClass"\` and \`[mfAttrs]="contract().rootAttributes"\`, and sets \`interaction\` from its behaviors.\n */\n`;
  s += `@Directive()\nexport abstract class ${N}Contract {\n`;
  for (const [k, p] of inputs) {
    if (p.description) s += `  /** ${desc(p.description)} */\n`;
    const c = ctrlOf.get(k);
    s += `  readonly ${k} = ${c?.model ? `model<${propTs(p)} | undefined>(undefined)` : inputDecl(p)};\n`;
  }
  for (const [e, d] of events) {
    if (modelEvents.has(e)) continue;
    const pl = Object.entries(d.payload ?? {}).map(([n, t]) => `${n}: ${payloadType(PAYLOAD_TS, t, ' | null', 'unknown')}`).join('; ');
    if (d.description) s += `  /** ${d.description} */\n`;
    s += `  readonly ${outputName(e)} = output<${pl ? `{ ${pl} }` : 'void'}>();\n`;
  }
  if (forward) {
    s += `  /** Classes given on the host (idiom hostAttributes: forward), merged with the contract classes on the root. */\n`;
    s += `  readonly class = input<string>();\n`;
    s += `  /** id, aria-* and data-* attributes given on the host, moved to the root (idiom hostAttributes: forward). */\n`;
    s += `  protected readonly hostAttributes = forwardHostAttributes();\n`;
  }
  for (const c of ctrl) {
    s += `  /** Controllable ${c.prop} (BHV-02) for the controllableState behavior: the bound value and emit(next) without a local write. */\n`;
    s += c.model
      ? `  protected readonly ${c.prop}Control = modelControl(this.${c.prop});\n`
      : `  protected readonly ${c.prop}Control = outputControl(this.${c.prop}, this.${c.output}, (v) => ({ ${c.payloadKey ?? 'value'}: v }));\n`;
  }
  for (const k of named) {
    s += `  /** Content of ${k} given as an input (null when ${contentInputs ? 'unset' : 'projected only'}); projected content goes to <ng-content select="${slotSelectorOf(spec, k)}" />. */\n`;
    s += contentInputs
      ? `  protected readonly ${k}Content: Signal<MfContent | null> = computed(() => this.${k}() ?? null);\n`
      : `  protected readonly ${k}Content: Signal<MfContent | null> = signal(null);\n`;
  }
  s += `  /** Interaction states from the component's behaviors (hover, pressed, focusVisible, …). */\n`;
  s += `  protected readonly interaction = signal<${N}Interaction>({});\n`;
  s += `  protected readonly classes = ${lc}Classes;\n`;
  s += `  /** Values the component owns and that replace the inputs in the contract (e.g. the displayed controllable value). */\n`;
  s += `  protected ownValues(): Partial<${N}Props> {\n    return {};\n  }\n`;
  s += `  /** Props with filled-in defaults, active states after suppression, attributes and class for root. */\n`;
  s += `  protected readonly contract = computed(() => {\n`;
  s += `    const c = resolveContract<${N}Props, typeof ${lc}Defaults>({ ${inputs.map(([k]) => `${k}: this.${k}()`).join(', ')}${inputs.length ? ', ' : ''}...this.ownValues() }, ${lc}Defaults, ${lc}States, ${lc}DataProps, this.interaction());\n`;
  s += forward
    ? `    return { ...c, rootClass: cx(${lc}Classes.root, this.class()), rootAttributes: { ...this.hostAttributes(), ...c.dataAttributes } };\n`
    : `    return { ...c, rootClass: ${lc}Classes.root as string, rootAttributes: c.dataAttributes };\n`;
  s += `  });\n}\n`;
  const repeated = Object.entries(spec.anatomy ?? {}).filter(([, a]) => a.repeat).map(([k]) => k);
  if (repeated.length) {
    s += `\n/** States of one item of a repeated part (${repeated.join(', ')}): component props + item props, item interaction. */\n`;
    s += `export function ${lc}ItemState(props: ${N}Props, interaction: ${N}Interaction = {}) {\n`;
    s += `  return resolveItemState(props, ${lc}Defaults, ${lc}States, interaction);\n}\n`;
  }
  if (adapters.length) {
    // A node return is a standalone component rendered with NgComponentOutlet, the params as its inputs.
    s += `\n${adaptersTs(spec, 'Type<unknown> | null')}\n`;
    s += `/** Adapter implementations the project provided (provideMorphicalAdapters); a missing one means the fallback. Call in an injection context. */\n`;
    s += `export const inject${N}Adapters = () => injectAdapters<${N}Adapters>(${J(N)});\n`;
  }
  return s;
}

// --- tests ------------------------------------------------------------

export function componentTests(spec, hasFixture, stats = emptyStats(), results = []) {
  const N = spec.name;
  const lc = camel([N]);
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\n`;
  s += `import { describe, test } from 'vitest';\nimport { mount } from '../harness';\n`;
  s += `import { ${N} } from '../../src/components/${N}';\n`;
  s += `import { ${lc}Classes, ${lc}Events, ${lc}Inputs, ${lc}Models, ${lc}Outputs, ${lc}Parents, ${lc}Slots } from '../../src/generated/${N}.contract';\n`;
  if (hasFixture) s += `import fixture from '../../src/fixtures/${N}.fixture';\n`;
  s += `\nconst component = { Component: ${N}, classes: ${lc}Classes, events: ${lc}Events, inputs: ${lc}Inputs, outputs: ${lc}Outputs, models: ${lc}Models, slots: ${lc}Slots, parents: ${lc}Parents${hasFixture ? ', fixture' : ''} };\n\n`;
  s += `describe(${J(`${spec.id} ${N}`)}, () => {\n`;
  for (const sc of spec.conformance ?? []) {
    // Steps before render (resize, focus on a scene element) run before the component mounts: the scene is rendered
    // without it and the render step mounts it (as on React).
    const deferred = (sc.steps ?? []).findIndex((st) => st.do === 'render') > 0;
    const r = buildScenario(PLATFORM(), spec, sc, (st) => {
      if (deferred && st.do === 'render') return { code: 'await h.render();' };
      const c = stepCode(spec, st, PLATFORM());
      return typeof c === 'string' ? { code: c } : c ?? {};
    });
    stats[r.status]++;
    results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes(TARGET)) continue;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `  test.skip(${J(`${sc.id}: ${sc.title} (${LABEL[r.status]}: ${r.reason})`)}, () => {});\n`;
      continue;
    }
    const steps = r.steps.map((x) => (x.code ? x.code : `// ${LABEL[x.status]}: ${x.note}`));
    s += `  test(${J(`${sc.id}: ${sc.title}`)}, async () => {\n`;
    const mountArgs = [J(sc.given ?? {}), ...(sc.adapters || deferred ? [J(sc.adapters ? { [spec.name]: sc.adapters } : {})] : []), ...(deferred ? ['{ deferred: true }'] : [])];
    s += `    const h = await mount(component, ${mountArgs.join(', ')});\n`;
    s += steps.map((l) => `    ${l}`).join('\n') + '\n';
    s += `    h.structure();\n    await h.unmount();\n  });\n`;
  }
  s += `});\n`;
  return s;
}

// --- implementations (LLM) and hashes ----------------------------------------

// All LLM files with a header (components and their CSS, behaviors, fixtures): each must have a current hash.
const LLM_DIRS = [['src/components', /\.(ts|css)$/], ['src/behaviors', /\.ts$/], ['src/fixtures', /\.ts$/]];
export function llmFiles() {
  const out = [];
  for (const [d, re] of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => re.test(f))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${f}: missing @morphical-generated header.`);
      out.push({ dir: d, file: `${d}/${f}`, id: m[1], name: m[2], hash: m[4], ts: f.endsWith('.ts') });
    }
  }
  return out;
}

export function generateAngular() {
  const written = [writeFile(`${PKG}/src/generated/tokens.css`, tokensCss()), writeFile(`${PKG}/src/generated/icons.ts`, iconsTs('dom'))];
  const files = llmFiles();
  const impl = new Map(files.filter((x) => x.dir === 'src/components' && x.ts).map((x) => [x.id, x]));
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  fs.rmSync(path.join(CTX.outRoot, PKG, 'test/conformance'), { recursive: true, force: true });
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue; // behaviors have no output of their own, components use them
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.css`, componentCss(spec)));
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.contract.ts`, componentContract(spec)));
    written.push(...writeDataModules(PKG, spec.name));
    if (!impl.has(id)) { report.missing.push(id); continue; }
    report.ok.push(id);
    const hasFixture = fs.existsSync(path.join(CTX.outRoot, PKG, `src/fixtures/${spec.name}.fixture.ts`));
    if (spec.fixture && !hasFixture) throw new Error(`${id}: the spec has a fixture, missing ${PKG}/src/fixtures/${spec.name}.fixture.ts.`);
    const cs = emptyStats();
    conformance[id] = { stats: cs, ready: false, scenarios: [] };
    written.push(writeFile(`${PKG}/test/conformance/${id}.${spec.name}.test.ts`, componentTests(spec, hasFixture, cs, conformance[id].scenarios)));
    conformance[id].ready = readyForDone(cs);
    for (const k of Object.keys(stats)) stats[k] += cs[k];
  }
  // Stale LLM files: hash in the header ≠ current input hash (a component in ok moves to stale).
  for (const f of files) {
    const hash = inputHash(f.id);
    if (f.hash === hash) continue;
    report.stale.push(`${f.file} ${f.id} (${f.hash} → ${hash})`);
    report.ok = report.ok.filter((x) => x !== f.id);
  }
  // Package index: only components with an implementation.
  const names = [...impl.values()].map((i) => i.name).sort();
  let idx = `// ${GENERATED_HEADER('src/components')}\n`;
  for (const n of names) idx += `export * from './components/${n}';\n`;
  // Marker directives of named content (namedContent content-projection or both) live in the contracts.
  for (const n of names) {
    const spec = [...loadSpecs().values()].map((x) => x.spec).find((x) => x.name === n);
    if (!spec || idiomsOf(spec).namedContent === 'template-input') continue;
    const slots = namedContentOf(spec).map(([k]) => `${n}${pascalOf(k)}Slot`);
    if (slots.length) idx += `export { ${slots.join(', ')} } from './generated/${n}.contract';\n`;
  }
  written.push(writeFile(`${PKG}/src/index.ts`, idx));
  written.push(writeFile(`${CTX.conformanceDir}/${TARGET}.json`, JSON.stringify({ target: TARGET, stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}
