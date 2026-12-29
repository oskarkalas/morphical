// Spec → deterministic parts of the SwiftUI target (D1):
//   - Sources/Morphical/Generated/Morphical<Name>Contract.swift  props (Decodable), states, style from visual, slots, events
//   - Conformance/Host/Generated/Registry.swift                 host: component id → view from JSON props
//   - Conformance/UITests/Generated/<ID>_<Name>Tests.swift      conformance scenarios as XCUITest
// The component (Sources/Morphical/Components/<Name>.swift) and fixture (Conformance/Host/Fixtures/<Name>Fixture.swift)
// are written by an LLM from the spec and the contract. This script checks their input hash.
import fs from 'node:fs';
import path from 'node:path';
import { CTX, loadSpecs, inputHash, tokenIndex, camel, pascal, writeFile, GENERATED_HEADER, getPlatform, semantic, buildScenario, emptyStats, readyForDone, payloadType } from './lib.mjs';
import { swiftName } from './tokens.mjs';

// Swift Package root (default packages/swiftui, in a project per --into). In a project it is imported only after configure().
const PKG = CTX.pkg.swiftui;
const TOKENS = tokenIndex('light');
const HEADER_RE = /@(?:morphical|morfical)-generated\s+(\S+)\s+(\S+)\s+(\S+)\s+inputs:([0-9a-f]+)/;

const SWIFT_KEYWORDS = new Set([
  'associatedtype', 'class', 'deinit', 'enum', 'extension', 'fileprivate', 'func', 'import', 'init', 'inout', 'internal',
  'let', 'open', 'operator', 'private', 'protocol', 'public', 'rethrows', 'static', 'struct', 'subscript', 'typealias',
  'var', 'break', 'case', 'continue', 'default', 'defer', 'do', 'else', 'fallthrough', 'for', 'guard', 'if', 'in',
  'repeat', 'return', 'switch', 'where', 'while', 'as', 'catch', 'false', 'is', 'nil', 'super', 'self', 'Self', 'throw',
  'throws', 'true', 'try', 'Type', 'Protocol',
]);
// Identifier (name of a prop, part, enum case); a keyword goes in backticks.
const ident = (s) => {
  let n = camel([String(s)]);
  if (/^[0-9]/.test(n)) n = `_${n}`;
  return SWIFT_KEYWORDS.has(n) ? `\`${n}\`` : n;
};
// Type (prop enums): names Swift does not allow for member types get the Kind suffix (type → TypeKind).
const typeName = (s) => {
  const n = pascal(camel([String(s)]));
  return ['Type', 'Protocol', 'Self', 'Any'].includes(n) ? `${n}Kind` : n;
};
const str = (s) => JSON.stringify(String(s));
export const contractName = (spec) => `Morphical${spec.name}Contract`;
export const componentName = (spec) => `Morphical${spec.name}`;

// --- props ----------------------------------------------------------------

function propType(k, p) {
  switch (p.type) {
    case 'enum': return typeName(k);
    case 'boolean': return 'Bool';
    case 'string': case 'icon': case 'key': return 'String';
    case 'number': return 'Double';
    case 'integer': return 'Int';
    case 'list': return p.items === 'integer' ? '[Int]' : p.items === 'number' ? '[Double]' : '[String]';
    default: return null; // node is a slot
  }
}
const isOptional = (p) => !p.required && (!('default' in p) || p.default === null);
const literal = (k, p, v) => {
  if (v === null) return 'nil';
  if (p.type === 'enum') return `.${ident(v)}`;
  if (p.type === 'boolean') return v ? 'true' : 'false';
  if (p.type === 'number' || p.type === 'integer') return String(v);
  if (p.type === 'list') return `[${v.map((x) => (['integer', 'number'].includes(p.items) ? String(x) : str(x))).join(', ')}]`;
  return str(v);
};
// Props supported on SwiftUI (without platforms.swiftui.unsupportedProps): values and slots (node).
const swiftProps = (spec) => {
  const no = new Set(spec.platforms?.swiftui?.unsupportedProps ?? []);
  return Object.entries(spec.props ?? {}).filter(([k]) => !no.has(k));
};
const unsupported = (spec, k) => (spec.platforms?.swiftui?.unsupportedProps ?? []).includes(k);
const valueProps = (spec) => swiftProps(spec).filter(([k, p]) => propType(k, p));
const slotProps = (spec) => swiftProps(spec).filter(([k, p]) => !propType(k, p));

// --- conditions -----------------------------------------------------------

// statesVar: variable with the list of states ($state); in states() these are the states active before suppression.
function condExpr(spec, cond = {}, { statesVar = 'states', scope = 'p' } = {}) {
  const parts = [];
  for (const [k, c] of Object.entries(cond)) {
    if (k === '$state') {
      parts.push(`(${[].concat(c).map((s) => `${statesVar}.contains(.${ident(s)})`).join(' || ')})`);
      continue;
    }
    const p = spec.props?.[k];
    if (!p) throw new Error(`${spec.id}: a condition references an unknown prop ${k}.`);
    const acc = `${scope}.${ident(k)}`;
    if (c && typeof c === 'object' && 'in' in c) parts.push(`(${c.in.map((x) => `${acc} == ${literal(k, p, x)}`).join(' || ')})`);
    else if (c && typeof c === 'object' && 'not' in c) parts.push(`${acc} != ${literal(k, p, c.not)}`);
    else parts.push(`${acc} == ${literal(k, p, c)}`);
  }
  return parts.length ? parts.join(' && ') : 'true';
}

// --- style ------------------------------------------------------------------

const isTokenRef = (v) => typeof v === 'string' && /^\{[^}]+\}$/.test(v);
const ALIGN = { start: '.start', center: '.center', end: '.end', stretch: '.stretch', baseline: '.baseline', between: '.between' };

// Spec property + value → [[MorphicalPartStyle field, Swift expression]] and a record in tokens.
function styleAssign(spec, prop, value) {
  const tok = isTokenRef(value);
  let expr;
  if (tok) {
    const p = value.slice(1, -1);
    if (!TOKENS.has(p)) throw new Error(`${spec.id}: token ${value} does not exist.`);
    expr = `t.${swiftName(p.split('.'))}`;
  }
  const length = () => (value === 'fill' ? '.fill' : value === 'hug' ? '.hug' : tok ? `.fixed(${expr})` : null);
  let v;
  switch (prop) {
    case 'background': case 'borderColor': v = tok ? expr : value === 'none' ? 'Color.clear' : null; break;
    case 'foreground': v = tok ? expr : 'nil'; break;
    case 'borderWidth': case 'radius': case 'paddingX': case 'paddingY': case 'gap': v = tok ? expr : '0'; break;
    case 'width': case 'height': v = length(); break;
    case 'minWidth': case 'minHeight': case 'iconSize': v = tok ? expr : null; break;
    case 'maxWidth': case 'distance': v = tok ? expr : 'nil'; break;
    case 'opacity': v = tok ? expr : '1'; break;
    case 'shadow': case 'focusRing': case 'transition': v = tok ? expr : 'nil'; break;
    case 'typography': v = tok ? expr : null; break;
    case 'textDecoration': case 'textAlign': v = str(value); break;
    case 'direction': v = value === 'vertical' ? '.vertical' : '.horizontal'; break;
    case 'align': case 'justify': v = ALIGN[value]; break;
    case 'wrap': v = value === 'wrap' ? 'true' : 'false'; break;
    default: throw new Error(`${spec.id}: property ${prop} has no SwiftUI mapping.`);
  }
  if (v == null) throw new Error(`${spec.id}: ${prop}: ${value} has no SwiftUI mapping.`);
  const record = tok ? value.slice(1, -1) : String(value);
  return [`${ident(prop)} = ${v}`, `tokens[${str(prop)}] = ${str(record)}`];
}

// Expands $prop in a value: [{ cond: {prop: val}, value }].
function expand(spec, value) {
  if (typeof value !== 'string' || !value.includes('$')) return [{ cond: {}, value }];
  const names = [...new Set([...value.matchAll(/\$([a-z][A-Za-z0-9]*)/g)].map((m) => m[1]))];
  let combos = [{ cond: {}, value }];
  for (const n of names) {
    // A prop unsupported on SwiftUI: a property that depends on it is not generated.
    if (unsupported(spec, n)) return [];
    const p = spec.props?.[n];
    const vals = p?.type === 'enum' ? p.values : p?.type === 'boolean' ? [true, false] : null;
    if (!vals) throw new Error(`${spec.id}: $${n} must be an enum or boolean prop.`);
    combos = combos.flatMap((c) => vals.map((x) => ({ cond: { ...c.cond, [n]: x }, value: c.value.split(`$${n}`).join(String(x)) })));
  }
  return combos;
}

function styleBlock(spec, partsStyle, indent) {
  const lines = [];
  for (const [part, style] of Object.entries(partsStyle ?? {})) {
    if (!spec.anatomy?.[part]) throw new Error(`${spec.id}: visuals reference an unknown part ${part}.`);
    for (const [prop, raw] of Object.entries(style)) {
      for (const { cond, value } of expand(spec, raw)) {
        const [a, b] = styleAssign(spec, prop, value);
        const body = `s.${ident(part)}.${a}; s.${ident(part)}.${b}`;
        lines.push(Object.keys(cond).length ? `if ${condExpr(spec, cond)} { ${body} }` : body);
      }
    }
  }
  return lines.map((l) => indent + l);
}

// --- contract ---------------------------------------------------------------

const PAYLOAD_SWIFT = { boolean: 'Bool', string: 'String', number: 'Double', integer: 'Int', pointerType: 'MorphicalPointerType', key: 'String', value: 'String', files: '[URL]' };

export function componentContract(spec) {
  const C = contractName(spec);
  const props = valueProps(spec);
  const slots = slotProps(spec);
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interaction = states.filter(([, s]) => s.from).map(([n]) => n);
  const parts = Object.keys(spec.anatomy ?? {});
  const events = Object.entries(spec.events ?? {});

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\nimport SwiftUI\n\n`;
  s += `public enum ${C} {\n`;
  s += `    public static let id = ${str(spec.id)}\n    public static let name = ${str(spec.name)}\n`;
  s += `    public static let version = ${str(spec.version)}\n    public static let inputHash = ${str(inputHash(spec.id))}\n\n`;
  s += `    public enum Part: String, CaseIterable, Sendable { ${parts.map((p) => `case ${ident(p)}`).join('; ')} }\n\n`;

  for (const [k, p] of props.filter(([, p]) => p.type === 'enum')) {
    s += `    public enum ${typeName(k)}: String, CaseIterable, Sendable, Codable {\n`;
    s += p.values.map((v) => `        case ${ident(v)} = ${str(v)}`).join('\n') + '\n    }\n\n';
  }

  // Props: values that state and style depend on. Decodable with defaults (conformance host).
  s += `    public struct Props: Sendable, Equatable, Decodable {\n`;
  for (const [k, p] of props) {
    if (p.description) s += `        /// ${p.description.replace(/\s+/g, ' ').trim()}\n`;
    s += `        public var ${ident(k)}: ${propType(k, p)}${isOptional(p) ? '?' : ''}\n`;
  }
  const initArgs = props.map(([k, p]) => {
    const t = `${propType(k, p)}${isOptional(p) ? '?' : ''}`;
    const def = p.required ? '' : ` = ${'default' in p ? literal(k, p, p.default) : 'nil'}`;
    return `${ident(k)}: ${t}${def}`;
  });
  s += `\n        public init(${initArgs.join(', ')}) {\n`;
  s += props.map(([k]) => `            self.${ident(k)} = ${ident(k)}\n`).join('');
  s += `        }\n\n`;
  s += `        public init(from decoder: Decoder) throws {\n`;
  s += props.length ? `            let c = try decoder.container(keyedBy: MorphicalCodingKey.self)\n` : `            _ = decoder\n`;
  for (const [k, p] of props) {
    const t = propType(k, p);
    const key = `MorphicalCodingKey(${str(k)})`;
    if (p.required) s += `            ${ident(k)} = try c.decode(${t}.self, forKey: ${key})\n`;
    else if (isOptional(p)) s += `            ${ident(k)} = try c.decodeIfPresent(${t}.self, forKey: ${key})\n`;
    else s += `            ${ident(k)} = try c.decodeIfPresent(${t}.self, forKey: ${key}) ?? ${literal(k, p, p.default)}\n`;
  }
  s += `        }\n    }\n\n`;

  // Slots (node props) and events.
  s += `    public struct Slots {\n`;
  for (const [k, p] of slots) s += `        public var ${ident(k)}: AnyView${p.required ? '' : '?'}\n`;
  s += `        public init(${slots.map(([k, p]) => `${ident(k)}: AnyView${p.required ? '' : '? = nil'}`).join(', ')}) {\n`;
  s += slots.map(([k]) => `            self.${ident(k)} = ${ident(k)}\n`).join('');
  s += `        }\n    }\n\n`;
  for (const [k, e] of events) {
    const pl = Object.entries(e.payload ?? {});
    if (!pl.length) continue;
    s += `    public struct ${typeName(k)}Event: Sendable, Encodable {\n`;
    for (const [n, t] of pl) s += `        public var ${ident(n)}: ${payloadType(PAYLOAD_SWIFT, t, '?', 'String')}\n`;
    s += `        public init(${pl.map(([n, t]) => `${ident(n)}: ${payloadType(PAYLOAD_SWIFT, t, '?', 'String')}`).join(', ')}) {\n`;
    s += pl.map(([n]) => `            self.${ident(n)} = ${ident(n)}\n`).join('');
    s += `        }\n    }\n\n`;
  }
  const evType = ([k, e]) => (Object.keys(e.payload ?? {}).length ? `((${typeName(k)}Event) -> Void)?` : `(() -> Void)?`);
  s += `    public struct Events {\n`;
  for (const ev of events) s += `        public var ${ident(ev[0])}: ${evType(ev)}\n`;
  s += `        public init(${events.map((ev) => `${ident(ev[0])}: ${evType(ev)} = nil`).join(', ')}) {\n`;
  s += events.map(([k]) => `            self.${ident(k)} = ${ident(k)}\n`).join('');
  s += `        }\n    }\n\n`;

  // States: interaction from the component, conditions on props, suppression by priority.
  s += `    public enum State: String, CaseIterable, Sendable { ${states.length ? states.map(([n]) => `case ${ident(n)}`).join('; ') : 'case none'} }\n\n`;
  s += `    public struct Interaction: Sendable, Equatable {\n`;
  for (const n of interaction) s += `        public var ${ident(n)}: Bool\n`;
  s += `        public init(${interaction.map((n) => `${ident(n)}: Bool = false`).join(', ')}) {\n`;
  s += interaction.map((n) => `            self.${ident(n)} = ${ident(n)}\n`).join('');
  s += `        }\n    }\n\n`;
  s += `    /// Active states after suppression, sorted by priority.\n`;
  s += `    public static func states(_ p: Props, _ i: Interaction = Interaction()) -> [State] {\n`;
  if (!states.length) s += `        _ = (p, i)\n        return []\n`;
  else {
    s += `        _ = (p, i)\n        var active: [State] = []\n`;
    for (const [n, d] of states) {
      const expr = d.from ? `i.${ident(n)}` : condExpr(spec, d.when, { statesVar: 'active' });
      s += `        if ${expr} { active.append(.${ident(n)}) }\n`;
    }
    const sup = states.filter(([, d]) => d.suppresses?.length);
    for (const [n, d] of sup) {
      s += `        if active.contains(.${ident(n)}) { active.removeAll { [${d.suppresses.map((x) => `.${ident(x)}`).join(', ')}].contains($0) } }\n`;
    }
    s += `        return active\n`;
  }
  s += `    }\n\n`;

  // Style: base → variants → states by priority (later overrides earlier, like CSS layers).
  s += `    public struct Style: Sendable {\n`;
  for (const p of parts) s += `        public var ${ident(p)} = MorphicalPartStyle()\n`;
  s += `        public init() {}\n\n        public subscript(part: Part) -> MorphicalPartStyle {\n            switch part {\n`;
  for (const p of parts) s += `            case .${ident(p)}: return ${ident(p)}\n`;
  s += `            }\n        }\n    }\n\n`;
  s += `    public static func style(_ p: Props, _ states: [State], _ t: MorphicalTokens) -> Style {\n`;
  s += `        _ = (p, states, t)\n        var s = Style()\n`;
  const body = [];
  body.push(...styleBlock(spec, spec.visual?.base, '        '));
  for (const v of spec.visual?.variants ?? []) {
    if (Object.keys(v.when ?? {}).some((k) => unsupported(spec, k))) continue;
    body.push(`        if ${condExpr(spec, v.when)} {`);
    body.push(...styleBlock(spec, v.parts, '            '));
    body.push('        }');
  }
  for (const [n] of states) {
    if (!spec.visual?.states?.[n]) continue;
    body.push(`        if states.contains(.${ident(n)}) {`);
    body.push(...styleBlock(spec, spec.visual.states[n], '            '));
    body.push('        }');
  }
  s += body.join('\n') + (body.length ? '\n' : '');
  s += `        return s\n    }\n\n`;

  s += `    /// Part report for the inspector and identifier for XCUITest (mf.${spec.name}[.part]).\n`;
  s += `    public static func inspect(_ part: Part, _ states: [State], _ style: MorphicalPartStyle, identify: Bool = true, item: String? = nil) -> MorphicalInspect {\n`;
  s += `        MorphicalInspect(component: name, part: part.rawValue, states: states.map(\\.rawValue), tokens: style.tokens, identify: identify, item: item)\n`;
  s += `    }\n}\n`;
  return s;
}

// --- conformance (XCUITest) ---------------------------------------------------

// iOS capabilities, XCUITest limits and translation of roles and states are in the profile core/platforms/swiftui.yaml (D8).
const PLATFORM = () => getPlatform('swiftui');

function target(spec, t) {
  if (!t || t === 'root') return '.root';
  if (spec.anatomy?.[t]) return `.part(${str(t)})`;
  if (spec.fixture?.parts?.[t]) return `.fixture(${str(t)})`;
  throw new Error(`${spec.id}: unknown target ${t}.`);
}
const swiftJson = (o) => `#"${JSON.stringify(o)}"#`;

// Step translation: { code } | {} (no code) | { status: na|untestable|untranslated, reason }.
// The profile already handles capabilities (keyboard, pointer, announcements) in buildScenario, only feasible steps get here.
function stepSwift(spec, st) {
  const T = target(spec, st.target);
  const isFixture = T.startsWith('.fixture');
  const debt = (reason) => ({ status: 'untranslated', reason });
  if (st.do) {
    switch (st.do) {
      case 'render': return {};
      case 'press': return { code: `h.press(${T})` };
      case 'setProps': return { code: `h.setProps(${swiftJson(st.props)})` };
      case 'wait': return { code: `h.wait(${st.ms})` };
      default: return debt(`step ${st.do} has no SwiftUI translation yet`);
    }
  }
  switch (st.expect) {
    case 'event':
      return { code: `h.expectEvent(${str(st.name)}, times: ${st.times ?? 'nil'}${st.with ? `, with: ${swiftJson(st.with)}` : ''})` };
    case 'role': {
      const m = semantic(PLATFORM(), 'roles', st.value);
      if (m.status !== 'ok') return m;
      return { code: `h.expectRole(${T}, [${[].concat(m.value).map((r) => `.${r}`).join(', ')}])` };
    }
    case 'accessibleName': return { code: `h.expectName(${T}, ${str(st.value)})` };
    case 'attribute': {
      const m = semantic(PLATFORM(), 'states', st.name);
      if (m.status !== 'ok') return m;
      return { code: `h.expectAttribute(${T}, ${str(st.name)}, ${st.value == null ? 'nil' : str(st.value)})` };
    }
    case 'present': return { code: `h.expectPresent(${T}, ${st.value === false ? 'false' : 'true'})` };
    case 'state':
      // A fixture part is a collection item (tab, option): the component reports its state under the item identifier (item).
      if (!('active' in st)) return debt('non-boolean state has no translation yet');
      return { code: `h.expectState(${T}, ${str(st.name)}, ${st.active ? 'true' : 'false'})` };
    case 'style': {
      if (isFixture) return debt('the inspector does not report the style of a fixture part');
      const v = isTokenRef(st.value) ? st.value.slice(1, -1) : String(st.value);
      if (isTokenRef(st.value) && !TOKENS.has(v)) throw new Error(`${spec.id}: token ${st.value} does not exist.`);
      return { code: `h.expectStyle(${T}, ${str(st.property)}, ${str(v)})` };
    }
    case 'visible': return { code: `h.expectVisible(${T}, ${st.value === false ? 'false' : 'true'})` };
    case 'geometry': return debt('position has no translation yet');
    default: return debt(`expectation ${st.expect} has no SwiftUI translation`);
  }
}

const SKIP_LABEL = { na: 'N/A', untestable: 'Untestable', untranslated: 'Untranslated (debt)' };
const NOTE_LABEL = { na: 'N/A', untestable: 'untestable', untranslated: 'untranslated (debt)' };

export function componentTests(spec, stats, results) {
  const cls = `${spec.id.replace('-', '')}${spec.name}Tests`;
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\nimport XCTest\n\n`;
  s += `final class ${cls}: XCTestCase {\n`;
  for (const sc of spec.conformance ?? []) {
    const r = buildScenario(PLATFORM(), spec, sc, (st) => stepSwift(spec, st));
    stats[r.status]++;
    if (results) results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${NOTE_LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes('swiftui')) continue;
    s += `    /// ${sc.title}\n    func test_${camel(sc.id.split('-'))}() throws {\n`;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `        throw XCTSkip(${str(`${SKIP_LABEL[r.status]}: ${r.reason}`)})\n    }\n\n`;
      continue;
    }
    s += `        let h = try Harness(component: ${str(spec.id)}, name: ${str(spec.name)}, given: ${swiftJson(sc.given ?? {})})\n`;
    for (const x of r.steps) {
      if (x.code) s += `        ${x.code}\n`;
      if (x.note) s += `        // ${NOTE_LABEL[x.status]}: ${x.note}\n`;
    }
    s += `    }\n\n`;
  }
  s += `}\n`;
  return s;
}

// --- host ---------------------------------------------------------------------

function registry(implemented) {
  let s = `// ${GENERATED_HEADER('component specs with an implementation')}\nimport SwiftUI\nimport Morphical\n\n`;
  s += `/// Component view from JSON props (given + setProps), slots from the fixture, events into the recorder.\n`;
  s += `@MainActor func makeComponent(_ id: String, json: Data, recorder: Recorder) throws -> AnyView {\n`;
  s += `    let given = (try JSONSerialization.jsonObject(with: json)) as? [String: Any] ?? [:]\n`;
  s += `    _ = given\n    switch id {\n`;
  for (const { spec, fixture } of implemented) {
    const C = contractName(spec);
    const F = fixture ? `${spec.name}Fixture.self` : 'NoFixture.self';
    s += `    case ${str(spec.id)}:\n`;
    s += `        let props = try JSONDecoder().decode(${C}.Props.self, from: json)\n`;
    const slots = slotProps(spec);
    s += `        let slots = ${C}.Slots(${slots.map(([k, p]) => `${ident(k)}: slot(given[${str(k)}], ${F})${p.required ? ' ?? AnyView(EmptyView())' : ''}`).join(', ')})\n`;
    const events = Object.entries(spec.events ?? {});
    s += `        let events = ${C}.Events(${events
      .map(([k, e]) => (Object.keys(e.payload ?? {}).length ? `${ident(k)}: { recorder.record(${str(k)}, $0) }` : `${ident(k)}: { recorder.record(${str(k)}) }`))
      .join(', ')})\n`;
    s += `        return ${F}.scene(AnyView(${componentName(spec)}(props: props, slots: slots, events: events)))\n`;
  }
  s += `    default:\n        throw HostError.unknownComponent(id)\n    }\n}\n`;
  return s;
}

// --- implementations (LLM) and hashes ------------------------------------------

const LLM_DIRS = ['Sources/Morphical/Components', 'Conformance/Host/Fixtures', 'Sources/Morphical/Behaviors'];
export function swiftLlmFiles() {
  const out = [];
  for (const d of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.swift'))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${f}: missing @morphical-generated header.`);
      out.push({ dir: d, file: f, id: m[1], name: m[2], hash: m[4] });
    }
  }
  return out;
}

export function generateSwift() {
  const written = [];
  const files = swiftLlmFiles();
  const impl = new Map(files.filter((f) => f.dir === LLM_DIRS[0]).map((f) => [f.id, f]));
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  const implemented = [];
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue;
    written.push(writeFile(`${PKG}/Sources/Morphical/Generated/${contractName(spec)}.swift`, componentContract(spec)));
    if (!impl.has(id)) { report.missing.push(id); continue; }
    report.ok.push(id);
    // No scenario for SwiftUI (Slot is a modifier on SwiftUI): no registry, fixture or tests.
    if (!(spec.conformance ?? []).some((sc) => !(sc.platforms?.exclude ?? []).includes('swiftui'))) continue;
    const fixture = fs.existsSync(path.join(CTX.outRoot, PKG, `Conformance/Host/Fixtures/${spec.name}Fixture.swift`));
    if (spec.fixture && !fixture) throw new Error(`${id}: the spec has a fixture, missing ${PKG}/Conformance/Host/Fixtures/${spec.name}Fixture.swift.`);
    implemented.push({ spec, fixture });
    const cs = emptyStats();
    written.push(writeFile(`${PKG}/Conformance/UITests/Generated/${id.replace('-', '')}_${spec.name}Tests.swift`, componentTests(spec, cs, (conformance[id] = { stats: cs, ready: false, scenarios: [] }).scenarios)));
    for (const k of Object.keys(stats)) stats[k] += cs[k];
    conformance[id].ready = readyForDone(cs);
  }
  written.push(writeFile(`${PKG}/Conformance/Host/Generated/Registry.swift`, registry(implemented)));
  for (const f of files) {
    const hash = inputHash(f.id);
    if (f.hash === hash) continue;
    report.stale.push(`${f.dir}/${f.file} ${f.id} (${f.hash} → ${hash})`);
    report.ok = report.ok.filter((x) => x !== f.id);
  }
  written.push(writeFile(`${CTX.conformanceDir}/swiftui.json`, JSON.stringify({ target: 'swiftui', stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}
