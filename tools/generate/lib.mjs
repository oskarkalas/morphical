// Shared generator functions: loading spec and tokens, naming, input hashes.
import { addressFormatsTs, emojiTs, iconWordsTs } from './glyph-data.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
export const BRAND = 'default';
// Token modes to generate. The core has all three, a project follows `modes` in its seed (configure).
// Live binding: modules that import MODES see the value set in configure().
export let MODES = ['light', 'dark', 'highContrast'];
// Contract version between the generator and generated components (data-state, classes, contract.ts).
// A contract change invalidates the hashes of all components.
export const CONTRACT_VERSION = '0.3.0';

export const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));

// Which Morphical produced something: the git commit in a checkout, the package version when installed (node_modules).
export const PACKAGE = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
export function morphicalSource() {
  if (fs.existsSync(path.join(ROOT, '.git'))) {
    try {
      return execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {}
  }
  return `v${PACKAGE.version}`;
}

// Where the generator reads from and writes to. Defaults = Morphical core (this repository). A project (D9) switches them
// through configure(): the project's local manifests, profiles and tokens, output into the project (tools/project.mjs generate).
export const CTX = {
  specDirs: [path.join(ROOT, 'core/components'), path.join(ROOT, 'core/behaviors')],
  platformsDir: path.join(ROOT, 'core/platforms'),
  tokensDir: path.join(ROOT, 'build/tokens', BRAND),
  seedPath: path.join(ROOT, 'brand/seed.yaml'), // the brand name on the Figma cover
  iconsDir: null, // the project's own icons (morphical/icons), the core has the default set only
  iconSet: 'morphical', // seed icons.set
  outRoot: ROOT,
  contractVersion: CONTRACT_VERSION,
  pkg: { react: 'packages/react', swiftui: 'packages/swiftui', compose: 'packages/compose/morphical', 'react-native': 'packages/react-native', angular: 'packages/angular' },
  conformanceDir: 'build/conformance',
};
export function configure(o) {
  Object.assign(CTX, o);
  if (o.modes) MODES = o.modes;
  specCache = undefined;
  platformCache = undefined;
}

export function writeFile(rel, content) {
  const p = path.join(CTX.outRoot, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
  return rel;
}

// --- spec ---------------------------------------------------------------

let specCache;
export function loadSpecs() {
  if (specCache) return specCache;
  specCache = new Map();
  for (const dir of CTX.specDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
      const abs = path.join(dir, f);
      const file = abs.startsWith(ROOT + path.sep) ? path.relative(ROOT, abs) : abs;
      const raw = fs.readFileSync(abs, 'utf8');
      const spec = YAML.parse(raw);
      specCache.set(spec.id, { spec, file, raw });
    }
  }
  return specCache;
}

export function getSpec(id) {
  const s = loadSpecs().get(id);
  if (!s) throw new Error(`Spec ${id} does not exist.`);
  return s.spec;
}

// Interface of a spec (D12): what dependents rely on. Names, types, defaults and values of props/options, events, parts
// with their role and composition, states with their conditions, the accessibility role, adapters and invariants.
// Descriptions, rationale, change rules, visual, platform hints, fixture and scenarios are not part of it: a change there
// makes the spec's own implementation stale, not the components built on it.
const NON_INTERFACE = new Set(['description', 'rationale', 'change', 'title', 'implementations']);
const strip = (v) => Array.isArray(v) ? v.map(strip)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !NON_INTERFACE.has(k)).map(([k, x]) => [k, strip(x)]))
  : v;
export function interfaceOf(spec) {
  const pick = (keys) => Object.fromEntries(keys.filter((k) => spec[k] !== undefined).map((k) => [k, strip(spec[k])]));
  if (String(spec.id).startsWith('BHV-')) return pick(['id', 'options', 'state', 'events', 'rules']);
  return { ...pick(['id', 'kind', 'props', 'events', 'anatomy', 'states', 'adapters', 'invariants']), a11yRole: spec.a11y?.role ?? null };
}
const sha16 = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
export const interfaceHash = (spec) => sha16(JSON.stringify(interfaceOf(spec)));

// Component input hash: its own spec + the interface of each direct dependency + contract version (D12).
// A dependency's interface change makes its dependents stale, a change inside it (look, scenarios, descriptions) does not.
// Dependencies without spec (FND-*) are tokens, the template generates them and the hash does not include them.
export function inputHash(id) {
  return hashInputs(loadSpecs(), id, CTX.contractVersion);
}

// The same computation over any spec set (Map id → { spec, raw }), e.g. over a project's local manifests (D9).
export function hashInputs(specs, id, contractVersion) {
  const own = specs.get(id);
  if (!own) throw new Error(`Spec ${id} does not exist.`);
  const h = crypto.createHash('sha256').update(`contract:${contractVersion}\n${id}\n${own.raw}\n`);
  for (const d of [...new Set(own.spec.dependsOn ?? [])].sort()) if (specs.has(d)) h.update(`${d}:${interfaceHash(specs.get(d).spec)}\n`);
  return h.digest('hex').slice(0, 16);
}

// Dependents of a spec (reverse dependsOn), transitively: the set a change can reach (impact set, D12).
export function dependentsOf(specs, id) {
  const out = new Set(), queue = [id];
  while (queue.length) { const x = queue.shift(); for (const [k, v] of specs) if ((v.spec.dependsOn ?? []).includes(x) && !out.has(k)) { out.add(k); queue.push(k); } }
  return out;
}

// --- tokens -------------------------------------------------------------

export function loadTokens(mode) {
  const p = path.join(CTX.tokensDir, `${mode}.json`);
  if (!fs.existsSync(p)) throw new Error(`Missing ${p}, derive the tokens first (npm run tokens).`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// Flat token list [{ path: ['color','bg','default'], type, value }].
export function flattenTokens(tree) {
  const out = [];
  const walk = (node, p) => {
    if (node && typeof node === 'object' && '$value' in node) {
      out.push({ path: p, type: node.$type, value: node.$value });
      return;
    }
    for (const k of Object.keys(node)) if (!k.startsWith('$')) walk(node[k], [...p, k]);
  };
  walk(tree, []);
  return out;
}

export function tokenIndex(mode) {
  return new Map(flattenTokens(loadTokens(mode)).map((t) => [t.path.join('.'), t]));
}

// --- naming -------------------------------------------------------------

export const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[._\s]+/g, '-').toLowerCase();
export const camel = (parts) =>
  parts
    .map((p, i) => {
      const s = String(p).replace(/[^A-Za-z0-9]/g, '');
      return i === 0 ? s.charAt(0).toLowerCase() + s.slice(1) : s.charAt(0).toUpperCase() + s.slice(1);
    })
    .join('');
export const pascal = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Token CSS variable: color.intent.primary.solid.bg → --mf-color-intent-primary-solid-bg
export const cssVar = (tokenPath, suffix) =>
  `--mf-${tokenPath.map((p) => kebab(String(p))).join('-')}${suffix ? '-' + suffix : ''}`;

// Contract classes: root .mf-Button, part .mf-Button__label
export const rootClass = (spec) => `mf-${spec.name}`;
export const partClass = (spec, part) => (part === 'root' ? rootClass(spec) : `mf-${spec.name}__${part}`);
// Props data attribute: fullWidth → data-full-width
export const dataAttr = (prop) => `data-${kebab(prop)}`;

export const GENERATED_HEADER = (what) =>
  `Generated from ${what} (tools/generate). Do not edit by hand, changes go through spec or tokens (D3).`;

// --- platform profiles (D8) -----------------------------------------------
// core/platforms/<id>.yaml: platform capabilities, test tool limits and translation of abstract semantics.
// The result of a step and of a scenario is one of: ok, na (does not apply on the platform), untestable (the tool cannot verify it),
// untranslated (translation missing = debt). na and untestable count as met for ☑, untranslated blocks ☑.

let platformCache;
export function loadPlatforms() {
  if (platformCache) return platformCache;
  const dir = CTX.platformsDir;
  platformCache = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort()) {
    const p = readYaml(path.join(dir, f));
    platformCache.set(p.id, p);
  }
  return platformCache;
}
export const loadCapabilities = () => readYaml(path.join(CTX.platformsDir, '_capabilities.yaml'));
export function getPlatform(id) {
  const p = loadPlatforms().get(id);
  if (!p) throw new Error(`Platform profile ${id} does not exist (${path.join(CTX.platformsDir, id + '.yaml')}).`);
  return p;
}

// Capabilities a step requires (per _capabilities.yaml).
export function stepRequires(st) {
  const out = [...(st.requires ?? [])];
  for (const [cap, c] of Object.entries(loadCapabilities())) {
    if (st.do && (c.actions ?? []).includes(st.do)) out.push(cap);
    else if (st.expect && (c.expectations ?? []).includes(st.expect)) out.push(cap);
    // The pointer type counts only when the step names it; a press without pointer is a generic activation (mouse, touch, …).
    else if (st.do && st.pointer && (c.pointers ?? []).includes(st.pointer)) out.push(cap);
  }
  return [...new Set(out)];
}

// Step against the target's capabilities: { status: 'ok' } | { status: 'na'|'untestable', reason }.
export function stepCapability(platform, st) {
  for (const cap of stepRequires(st)) {
    const raw = platform.capabilities?.[cap] ?? 'supported';
    const c = typeof raw === 'string' ? { support: raw } : raw;
    const why = c.reason ?? `${cap}: ${c.support}`;
    if (c.support !== 'supported') return { status: 'na', reason: `${platform.name}: ${why}` };
    if (c.testable === false) return { status: 'untestable', reason: `${platform.name}: ${why}` };
  }
  return { status: 'ok' };
}

// Translation of an abstract role or state: { status: 'ok', value } | { status: 'na'|'untestable'|'untranslated', reason }.
export function semantic(platform, kind, name) {
  const m = platform.semantics?.[kind]?.[name];
  if (m == null) return { status: 'untranslated', reason: `${kind === 'roles' ? 'role' : 'state'} ${name} has no translation in profile ${platform.id}` };
  if (typeof m === 'object' && !Array.isArray(m)) return m.na ? { status: 'na', reason: m.na } : { status: 'untestable', reason: m.untestable };
  return { status: 'ok', value: m };
}

const RANK = { ok: 0, na: 1, untestable: 2, untranslated: 3 };
// Builds a scenario for a target. translate(st) returns { code } | { status, reason } (status na/untestable/untranslated)
// | {} (step without code, e.g. render). Result: { status, reason?, steps: [{ code } | { note, status }] }.
//   status: full | partial (only N/A or untestable expectations dropped out) | debt (runs, but some expectation
//   is untranslated) | na | untestable | untranslated (the scenario does not run).
export function buildScenario(platform, spec, sc, translate) {
  if ((sc.platforms?.exclude ?? []).includes(platform.id))
    return { status: 'na', reason: sc.platforms.reason ?? `Scenario does not apply on ${platform.id} (platforms.exclude).`, steps: [] };
  const unsup = platform.id in (spec.platforms ?? {}) ? spec.platforms[platform.id].unsupportedProps ?? [] : [];
  const used = [sc.given ?? {}, ...sc.steps.filter((st) => st.do === 'setProps').map((st) => st.props ?? {})];
  const bad = [...new Set(used.flatMap((p) => Object.keys(p)).filter((k) => unsup.includes(k)))];
  if (bad.length) return { status: 'na', reason: `${platform.name} does not support prop ${bad.join(', ')} (platforms.${platform.id}.unsupportedProps).`, steps: [] };
  if (sc.adapters?.length) {
    // Plugging in test adapters is a capability of the target's harness (_capabilities.yaml: adapters).
    const cap = stepCapability(platform, { requires: ['adapters'] });
    if (cap.status !== 'ok') return { status: cap.status, reason: cap.reason, steps: [] };
  }
  const steps = [];
  let action = null; // worst action that cannot be performed
  let worstExpect = 'ok';
  let checks = 0;
  const pressed = new Set(); // press targets, until the keyboard drives focus (conventions.pressFocus)
  for (const st of sc.steps) {
    const cap = stepCapability(platform, st);
    const pressFocus = platform.conventions?.pressFocus;
    const r = cap.status !== 'ok' ? cap
      : st.expect === 'focused' && st.value !== false && pressed.has(st.target ?? 'root') && pressFocus ? { status: 'na', reason: pressFocus.na }
      : translate(st);
    if (['press', 'pointerDown', 'longPress'].includes(st.do)) pressed.add(st.target ?? 'root');
    else if (['focus', 'tab', 'keyDown', 'type'].includes(st.do)) pressed.clear();
    const status = r.status ?? 'ok';
    if (st.do) {
      if (status !== 'ok') {
        // An action that cannot be performed: the scenario does not run. N/A wins (the scenario does not apply on the platform at all).
        if (!action || (status === 'na' && action.status !== 'na') || (action.status !== 'na' && RANK[status] < RANK[action.status])) action = { status, reason: r.reason };
      } else if (r.code) steps.push({ code: r.code });
      continue;
    }
    if (status !== 'ok') {
      steps.push({ note: `${st.expect}${st.name ? ' ' + st.name : ''}${st.expect === 'role' ? ' ' + st.value : ''}: ${r.reason}`, status });
      if (RANK[status] > RANK[worstExpect]) worstExpect = status;
    } else if (r.code) { steps.push({ code: r.code }); checks++; }
  }
  if (action) return { status: action.status, reason: action.reason, steps };
  if (!checks) {
    const st = steps.filter((s) => s.note).reduce((w, s) => (RANK[s.status] > RANK[w] ? s.status : w), 'na');
    return { status: st, reason: 'No expectation of the scenario runs on the target.', steps };
  }
  return { status: worstExpect === 'untranslated' ? 'debt' : worstExpect === 'ok' ? 'full' : 'partial', steps };
}

export const emptyStats = () => ({ full: 0, partial: 0, debt: 0, na: 0, untestable: 0, untranslated: 0 });
// A component is ready for ☑ on a target when no scenario has debt or is untranslated (D8).
export const readyForDone = (stats) => stats.debt === 0 && stats.untranslated === 0;
export const statsLine = (s) =>
  `${s.full} full, ${s.partial} partial, ${s.debt} debt, ${s.na} N/A, ${s.untestable} untestable, ${s.untranslated} untranslated`;

/** Type of an event payload value on a target: a trailing ? (string?) = the value can be empty (null). */
export const payloadType = (map, t, nullSuffix, fallback) =>
  (t.endsWith('?') ? `${map[t.slice(0, -1)] ?? fallback}${nullSuffix}` : map[t] ?? fallback);

// --- adapters (D13) ------------------------------------------------------------

/**
 * TypeScript interface of a component's adapters (D13) for the web and React Native contracts. nodeType is the
 * platform's type for returns: node (ReactNode, an Angular component Type); filesType for returns: files (picked files, a
 * promise: pickers are asynchronous). Every adapter is optional: without an implementation the component uses the
 * fallback from the spec.
 */
export function adaptersTs(spec, nodeType, filesType = 'readonly File[]') {
  const entries = Object.entries(spec.adapters ?? {});
  if (!entries.length) return '';
  const param = (d) => (d.type === 'enum' ? d.values.map((v) => JSON.stringify(v)).join(' | ') : d.type === 'icon' ? 'IconName'
    : d.type === 'list' ? `readonly ${['integer', 'number'].includes(d.items) ? 'number' : 'string'}[]`
    : d.type === 'integer' ? 'number' : ['string', 'number', 'boolean'].includes(d.type) ? d.type : 'unknown');
  const ret = (r) => (r === 'node' ? nodeType : r === 'files' ? `Promise<${filesType}>`
    : ['string', 'number', 'boolean', 'void'].includes(r) ? r : 'unknown');
  const doc = (t) => t.trim().replace(/\*\//g, '* /').replace(/\s*\n\s*/g, ' ');
  let s = `/** Adapters (D13): extension points the project fills with its own code (runtime: MorphicalAdapters). */\n`;
  s += `export interface ${spec.name}Adapters {\n`;
  for (const [n, a] of entries) {
    s += `  /** ${doc(a.description)}${a.fallback ? ` Without it: ${doc(a.fallback)}` : ''} */\n`;
    const ps = Object.entries(a.params ?? {}).map(([k, d]) => `${k}: ${param(d)}`).join('; ');
    s += `  ${n}?: (${ps ? `params: { ${ps} }` : ''}) => ${a.async ? `Promise<${ret(a.returns ?? 'void')}>` : ret(a.returns ?? 'void')};\n`;
  }
  return s + `}\n`;
}

const ILLUSTRATION_COLORS = ['primary', 'secondary', 'accent', 'neutral', 'surface', 'outline'];
const ILLUSTRATION_TAGS = { path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], rect: ['x', 'y', 'width', 'height'] };
/** The basic illustration set, checked: only known shapes and only names of color.illustration.*, never a color. */
export function illustrations() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'core/illustrations/basic.json'), 'utf8'));
  for (const [name, elements] of Object.entries(data.illustrations)) {
    for (const [tag, a] of elements) {
      const need = ILLUSTRATION_TAGS[tag];
      if (!need || need.some((k) => a[k] == null)) throw new Error(`core/illustrations/basic.json ${name}: ${tag} is not a complete known shape`);
      for (const k of ['fill', 'stroke']) if (a[k] != null && !ILLUSTRATION_COLORS.includes(a[k])) throw new Error(`core/illustrations/basic.json ${name}: ${k} "${a[k]}" is not in color.illustration.*`);
    }
  }
  return data;
}
function writeIllustrations(pkg) {
  const { viewBox, strokeWidth, illustrations: set } = illustrations();
  return writeFile(`${pkg}/src/generated/illustrations.ts`, `// ${GENERATED_HEADER('core/illustrations/basic.json')}

/** Name of a token under color.illustration. */
export type IllustrationColor = ${ILLUSTRATION_COLORS.map((c) => `'${c}'`).join(' | ')};
export interface IllustrationPaint {
  fill?: IllustrationColor;
  stroke?: IllustrationColor;
  /** Width of the stroke, ILLUSTRATION_STROKE without it. Caps and joins are round. */
  strokeWidth?: number;
}
export type IllustrationElement =
  | readonly ['path', IllustrationPaint & { d: string }]
  | readonly ['circle', IllustrationPaint & { cx: number; cy: number; r: number }]
  | readonly ['ellipse', IllustrationPaint & { cx: number; cy: number; rx: number; ry: number }]
  | readonly ['rect', IllustrationPaint & { x: number; y: number; width: number; height: number; rx?: number }];

/** Side of the square the drawings are in. */
export const ILLUSTRATION_VIEW_BOX = ${viewBox};
export const ILLUSTRATION_STROKE = ${strokeWidth};

/** The basic set by name, elements from back to front. */
export const ILLUSTRATIONS: Readonly<Record<string, readonly IllustrationElement[]>> = {
${Object.entries(set).map(([k, els]) => `  ${k}: [\n${els.map((e) => `    ${JSON.stringify(e)},`).join('\n')}\n  ],`).join('\n')}
};
`);
}

function writeTimeZones(pkg) {
  const { source, zones, aliases } = JSON.parse(fs.readFileSync(path.join(ROOT, 'core/data/time-zones.json'), 'utf8'));
  return writeFile(`${pkg}/src/generated/timeZones.ts`, `// ${GENERATED_HEADER('core/data/time-zones.json')}
// Source: ${source}

/** IANA identifiers of the zones to offer, by the alphabet. */
export const TIME_ZONES: readonly string[] = [
${zones.map((z) => `  '${z}',`).join('\n')}
];

/** Older names and the zone each of them means now. */
export const TIME_ZONE_ALIASES: Readonly<Record<string, string>> = {
${Object.entries(aliases).map(([a, z]) => `  '${a}': '${z}',`).join('\n')}
};
`);
}

/** Shared data as a module next to a component's contract: the calling codes of PhoneInput (FRM-14), the zones of TimeZoneSelect (DTM-11), the basic set of Illustration (MED-08), the emoji, the words of icons and the address formats (glyph-data.mjs). */
export function writeDataModules(pkg, specName) {
  if (specName === 'Illustration') return [writeIllustrations(pkg)];
  if (specName === 'TimeZoneSelect') return [writeTimeZones(pkg)];
  if (specName === 'EmojiPicker') return [writeFile(`${pkg}/src/generated/emoji.ts`, emojiTs())];
  if (specName === 'IconPicker') return [writeFile(`${pkg}/src/generated/iconWords.ts`, iconWordsTs())];
  if (specName === 'AddressInput') return [writeFile(`${pkg}/src/generated/addressFormats.ts`, addressFormatsTs())];
  if (specName !== 'PhoneInput') return [];
  const { source, countries } = JSON.parse(fs.readFileSync(path.join(ROOT, 'core/data/calling-codes.json'), 'utf8'));
  const rows = Object.entries(countries).map(([c, v]) => `  ${c}: { ${Object.entries(v).map(([k, x]) => `${k}: ${typeof x === 'string' ? `'${x}'` : x}`).join(', ')} },`);
  return [writeFile(`${pkg}/src/generated/callingCodes.ts`, `// ${GENERATED_HEADER('core/data/calling-codes.json')}
// Source: ${source}

export interface CallingCode {
  /** Calling code without the plus. Several countries can share one (+1, +7). */
  code: string;
  /** National prefix dropped in the international format (0 in 07911). */
  trunk?: string;
  /** Digits of a whole national number, where one can start with the trunk digit (8 in +7). */
  length?: number;
}

/** By ISO 3166-1 alpha-2 country. */
export const CALLING_CODES: Readonly<Record<string, CallingCode>> = {
${rows.join('\n')}
};

const CODES = new Set(Object.values(CALLING_CODES).map((c) => c.code));

/** The calling code an international number (digits without the plus) starts with, undefined while it is not complete. */
export const callingCodeOf = (digits: string): string | undefined => [1, 2, 3].map((n) => digits.slice(0, n)).find((c) => CODES.has(c));

/** National digits without the trunk prefix, also while the prefix itself is being typed. */
export function withoutTrunk(country: string, digits: string): string {
  const { trunk, length } = CALLING_CODES[country] ?? {};
  if (!trunk || (length && digits.length <= length)) return digits;
  if (trunk.startsWith(digits)) return '';
  return digits.startsWith(trunk) ? digits.slice(trunk.length) : digits;
}
`)];
}
