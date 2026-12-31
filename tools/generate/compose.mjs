// Spec and tokens → deterministic parts of the Compose target (Android, D1):
//   - generated/MorphicalTokens.kt         tokens: an interface and an object for each mode
//   - generated/MorphicalIcons.kt          lucide icons as ImageVector (the same set as web and Figma)
//   - generated/Morphical<Name>Contract.kt props, states, style from visual, slots, events, inspector
//   - conformance/generated/<ID>_<Name>Test.kt  conformance scenarios as Compose UI tests (Robolectric)
// The component (components/<Name>.kt) and fixture (conformance/fixtures/<Name>Fixture.kt) are written by an LLM from the spec
// and the contract. This script checks their input hash.
import fs from 'node:fs';
import path from 'node:path';
import {
  CTX, MODES, loadSpecs, inputHash, tokenIndex, flattenTokens, loadTokens, camel, pascal, writeFile, GENERATED_HEADER,
  getPlatform, semantic, buildScenario, emptyStats, readyForDone,
  payloadType,
} from './lib.mjs';
import { defaultIcons, nodePath } from './icons.mjs';

// Gradle module (default packages/compose/morphical, in a project <into>/morphical). In a project it is imported only after configure().
const PKG = CTX.pkg.compose;
const MAIN = `${PKG}/src/main/kotlin/dev/morphical`;
const TEST = `${PKG}/src/test/kotlin/dev/morphical/conformance`;
const TOKENS = tokenIndex('light');
const HEADER_RE = /@(?:morphical|morfical)-generated\s+(\S+)\s+(\S+)\s+(\S+)\s+inputs:([0-9a-f]+)/;
const PLATFORM = () => getPlatform('compose');

const KOTLIN_KEYWORDS = new Set([
  'as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null', 'object',
  'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while',
]);
// Identifier (props, parts, enum cases = values from the spec): a keyword or a leading digit goes in backticks.
const ident = (s) => {
  const n = camel([String(s)]);
  return KOTLIN_KEYWORDS.has(n) || /^[0-9]/.test(n) ? `\`${n}\`` : n;
};
// Enum value exactly as in the spec (Part, State, prop values), so that name matches the spec.
const enumCase = (s) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) && !KOTLIN_KEYWORDS.has(s) ? s : `\`${s}\``);
const typeName = (s) => pascal(camel([String(s)]));
const str = (s) => JSON.stringify(String(s)).replace(/\$/g, '\\$');
export const contractName = (spec) => `Morphical${spec.name}Contract`;
export const componentName = (spec) => `Morphical${spec.name}`;

// --- tokens -----------------------------------------------------------------

const KOTLIN_TYPES = {
  color: 'Color', dimension: 'Dp', duration: 'Int', number: 'Float', fontWeight: 'FontWeight', string: 'String',
  fontFamily: 'List<String>', cubicBezier: 'MorphicalBezier', typography: 'MorphicalTypography', focusRing: 'MorphicalFocusRing',
  shadow: 'MorphicalShadow', transition: 'MorphicalTransitionToken',
};
const f = (n) => `${Number.isInteger(n) ? n : n}f`;
const dp = (d) => `${d.value}.dp`;
const ms = (d) => String(Math.round(d.unit === 's' ? d.value * 1000 : d.value));
const color = (hex) => `Color(0x${(hex.length === 9 ? hex.slice(7, 9) : 'FF')}${hex.slice(1, 7)})`.toUpperCase().replace('COLOR(0X', 'Color(0x');
const bezier = (b) => `MorphicalBezier(${b.map(f).join(', ')})`;
const list = (l) => `listOf(${l.map((x) => str(x)).join(', ')})`;

function kotlinValue(t) {
  const v = t.value;
  switch (t.type) {
    case 'color': return color(v);
    case 'dimension': return dp(v);
    case 'duration': return ms(v);
    case 'number': return f(v);
    case 'fontWeight': return `FontWeight(${v})`;
    case 'string': return str(v);
    case 'fontFamily': return list(v);
    case 'cubicBezier': return bezier(v);
    case 'typography':
      return `MorphicalTypography(${list(v.fontFamily)}, ${f(v.fontSize.value)}, FontWeight(${v.fontWeight}), ${f(v.lineHeight)}, ${f(v.letterSpacing.value)})`;
    case 'focusRing': return `MorphicalFocusRing(${color(v.color)}, ${dp(v.width)}, ${dp(v.offset)})`;
    case 'shadow': return `MorphicalShadow(${color(v.color)}, ${dp(v.offsetX)}, ${dp(v.offsetY)}, ${dp(v.blur)}, ${dp(v.spread)})`;
    case 'transition': return `MorphicalTransitionToken(${ms(v.duration)}, ${ms(v.delay)}, ${bezier(v.timingFunction)})`;
    default: throw new Error(`Unknown token type ${t.type}.`);
  }
}
export const kotlinName = (p) => {
  const n = camel(p);
  return /^[0-9]/.test(n) ? `_${n}` : n;
};

export function tokensKotlin() {
  const byMode = Object.fromEntries(MODES.map((m) => [m, flattenTokens(loadTokens(m))]));
  const light = byMode.light;
  const names = light.map((t) => kotlinName(t.path));
  if (new Set(names).size !== names.length) throw new Error('Token name collision in Kotlin.');
  // Interface + object per mode: a data class with 300+ parameters would hit the JVM limit (255 method parameters).
  let s = `// ${GENERATED_HEADER('build/tokens')}\npackage dev.morphical\n\n`;
  s += `import androidx.compose.ui.graphics.Color\nimport androidx.compose.ui.text.font.FontWeight\nimport androidx.compose.ui.unit.Dp\nimport androidx.compose.ui.unit.dp\n\n`;
  s += `enum class MorphicalMode { ${MODES.join(', ')};\n    val tokens: MorphicalTokens get() = when (this) {\n`;
  for (const m of MODES) s += `        ${m} -> MorphicalTokens${pascal(m)}\n`;
  s += `    }\n}\n\ninterface MorphicalTokens {\n`;
  for (const [i, t] of light.entries()) s += `    val ${names[i]}: ${KOTLIN_TYPES[t.type]}\n`;
  s += `}\n`;
  for (const m of MODES) {
    s += `\nobject MorphicalTokens${pascal(m)} : MorphicalTokens {\n`;
    s += byMode[m].map((t, i) => `    override val ${names[i]}: ${KOTLIN_TYPES[t.type]} = ${kotlinValue(t)}`).join('\n');
    s += `\n}\n`;
  }
  return s;
}

// Icons: lucide paths (viewBox 24, stroke from the icon.strokeWidth token) as ImageVector.
export function iconsKotlin() {
  const ICONS = defaultIcons();
  const stroke = TOKENS.get('icon.strokeWidth')?.value ?? 2;
  let s = `// ${GENERATED_HEADER('the default icon set (core/icons)')}\npackage dev.morphical\n\n`;
  s += `import androidx.compose.ui.graphics.Color\nimport androidx.compose.ui.graphics.SolidColor\nimport androidx.compose.ui.graphics.StrokeCap\n`;
  s += `import androidx.compose.ui.graphics.StrokeJoin\nimport androidx.compose.ui.graphics.vector.ImageVector\nimport androidx.compose.ui.graphics.vector.PathParser\nimport androidx.compose.ui.unit.dp\n\n`;
  s += `/** Icons by abstract name (Icon.name). Icon supplies the color (tint), the stroke comes from the icon.strokeWidth token. */\nobject MorphicalIcons {\n`;
  s += `    val names: Set<String> = setOf(${Object.keys(ICONS).map((k) => str(k)).join(', ')})\n\n`;
  s += `    private val cache = mutableMapOf<String, ImageVector>()\n\n`;
  s += `    fun vector(name: String): ImageVector? = cache[name] ?: paths[name]?.let { d -> build(name, d).also { cache[name] = it } }\n\n`;
  s += `    private fun build(name: String, d: List<String>): ImageVector {\n`;
  s += `        val b = ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f)\n`;
  s += `        for (p in d) b.addPath(PathParser().parsePathString(p).toNodes(), stroke = SolidColor(Color.Black), strokeLineWidth = ${stroke}f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round)\n`;
  s += `        return b.build()\n    }\n\n`;
  s += `    private val paths: Map<String, List<String>> = mapOf(\n`;
  s += Object.entries(ICONS).map(([k, icon]) => `        ${str(k)} to listOf(${icon.nodes.map((n) => str(nodePath(n))).join(', ')})`).join(',\n');
  s += `,\n    )\n}\n`;
  return s;
}

// --- props --------------------------------------------------------------------

function propType(k, p) {
  switch (p.type) {
    case 'enum': return typeName(k);
    case 'boolean': return 'Boolean';
    case 'string': case 'icon': case 'key': return 'String';
    case 'number': return 'Double';
    case 'integer': return 'Int';
    case 'list': return p.items === 'integer' ? 'List<Int>' : p.items === 'number' ? 'List<Double>' : 'List<String>';
    default: return null; // node is a slot
  }
}
const isOptional = (p) => !p.required && (!('default' in p) || p.default === null);
const literal = (spec, k, p, v, qualified = false) => {
  if (v === null) return 'null';
  if (p.type === 'enum') return `${qualified ? `${contractName(spec)}.` : ''}${typeName(k)}.${enumCase(v)}`;
  if (p.type === 'boolean') return v ? 'true' : 'false';
  if (p.type === 'number') return Number.isInteger(v) ? `${v}.0` : String(v);
  if (p.type === 'integer') return String(v);
  if (p.type === 'list') return `listOf(${v.map((x) => (p.items === 'integer' ? String(x) : p.items === 'number' ? (Number.isInteger(x) ? `${x}.0` : String(x)) : str(x))).join(', ')})`;
  return str(v);
};
const unsupported = (spec, k) => (spec.platforms?.compose?.unsupportedProps ?? []).includes(k);
const composeProps = (spec) => Object.entries(spec.props ?? {}).filter(([k]) => !unsupported(spec, k));
const valueProps = (spec) => composeProps(spec).filter(([k, p]) => propType(k, p));
const slotProps = (spec) => composeProps(spec).filter(([k, p]) => !propType(k, p));

function condExpr(spec, cond = {}, { statesVar = 'states' } = {}) {
  const parts = [];
  for (const [k, c] of Object.entries(cond)) {
    if (k === '$state') {
      parts.push(`(${[].concat(c).map((s) => `${statesVar}.contains(State.${enumCase(s)})`).join(' || ')})`);
      continue;
    }
    const p = spec.props?.[k];
    if (!p) throw new Error(`${spec.id}: a condition references an unknown prop ${k}.`);
    const acc = `p.${ident(k)}`;
    if (c && typeof c === 'object' && 'in' in c) parts.push(`(${c.in.map((x) => `${acc} == ${literal(spec, k, p, x)}`).join(' || ')})`);
    else if (c && typeof c === 'object' && 'not' in c) parts.push(`${acc} != ${literal(spec, k, p, c.not)}`);
    else parts.push(`${acc} == ${literal(spec, k, p, c)}`);
  }
  return parts.length ? parts.join(' && ') : 'true';
}

// --- style ------------------------------------------------------------------------

const isTokenRef = (v) => typeof v === 'string' && /^\{[^}]+\}$/.test(v);

function styleAssign(spec, prop, value) {
  const tok = isTokenRef(value);
  let expr;
  if (tok) {
    const p = value.slice(1, -1);
    if (!TOKENS.has(p)) throw new Error(`${spec.id}: token ${value} does not exist.`);
    expr = `t.${kotlinName(p.split('.'))}`;
  }
  const length = () => (value === 'fill' ? 'MorphicalLength.Fill' : value === 'hug' ? 'MorphicalLength.Hug' : tok ? `MorphicalLength.Fixed(${expr})` : null);
  let v;
  switch (prop) {
    case 'background': case 'borderColor': v = tok ? expr : value === 'none' ? 'Color.Transparent' : null; break;
    case 'foreground': v = tok ? expr : 'null'; break;
    case 'borderWidth': case 'radius': case 'paddingX': case 'paddingY': case 'gap': v = tok ? expr : '0.dp'; break;
    case 'width': case 'height': v = length(); break;
    case 'minWidth': case 'minHeight': case 'iconSize': v = tok ? expr : null; break;
    case 'maxWidth': case 'distance': v = tok ? expr : 'null'; break;
    case 'opacity': v = tok ? expr : '1f'; break;
    case 'shadow': case 'focusRing': case 'transition': v = tok ? expr : 'null'; break;
    case 'typography': v = tok ? expr : null; break;
    case 'textDecoration': case 'textAlign': v = str(value); break;
    case 'direction': v = value === 'vertical' ? 'MorphicalAxis.vertical' : 'MorphicalAxis.horizontal'; break;
    case 'align': case 'justify': v = `MorphicalAlign.${value}`; break;
    case 'wrap': v = value === 'wrap' ? 'true' : 'false'; break;
    default: throw new Error(`${spec.id}: property ${prop} has no Compose mapping.`);
  }
  if (v == null) throw new Error(`${spec.id}: ${prop}: ${value} has no Compose mapping.`);
  const record = tok ? value.slice(1, -1) : String(value);
  return `${ident(prop)} = ${v}; tokens[${str(prop)}] = ${str(record)}`;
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

function styleBlock(spec, partsStyle, indent) {
  const lines = [];
  for (const [part, style] of Object.entries(partsStyle ?? {})) {
    if (!spec.anatomy?.[part]) throw new Error(`${spec.id}: visuals reference an unknown part ${part}.`);
    for (const [prop, raw] of Object.entries(style)) {
      for (const { cond, value } of expand(spec, raw)) {
        const body = `s.${ident(part)}.apply { ${styleAssign(spec, prop, value)} }`;
        lines.push(Object.keys(cond).length ? `if (${condExpr(spec, cond)}) ${body}` : body);
      }
    }
  }
  return lines.map((l) => indent + l);
}

// --- contract ---------------------------------------------------------------------

const PAYLOAD_KOTLIN = { boolean: 'Boolean', string: 'String', number: 'Double', integer: 'Int', pointerType: 'MorphicalPointerType', key: 'String', value: 'String', files: 'List<android.net.Uri>' };

export function componentContract(spec) {
  const C = contractName(spec);
  const props = valueProps(spec);
  const slots = slotProps(spec);
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interaction = states.filter(([, s]) => s.from).map(([n]) => n);
  const parts = Object.keys(spec.anatomy ?? {});
  const events = Object.entries(spec.events ?? {});
  const i4 = '    ';

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\n@file:Suppress("unused", "UNUSED_PARAMETER", "EnumEntryName", "ClassName", "LocalVariableName", "RedundantSuppression")\npackage dev.morphical\n\n`;
  s += `import androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.graphics.Color\nimport androidx.compose.ui.unit.dp\n\n`;
  s += `object ${C} {\n`;
  s += `${i4}const val ID = ${str(spec.id)}\n${i4}const val NAME = ${str(spec.name)}\n${i4}const val VERSION = ${str(spec.version)}\n${i4}const val INPUT_HASH = ${str(inputHash(spec.id))}\n\n`;
  s += `${i4}enum class Part { ${parts.map(enumCase).join(', ')} }\n\n`;
  for (const [k, p] of props.filter(([, p]) => p.type === 'enum')) s += `${i4}enum class ${typeName(k)} { ${p.values.map(enumCase).join(', ')} }\n\n`;

  s += props.length ? `${i4}data class Props(\n` : `${i4}class Props(\n`;
  for (const [k, p] of props) {
    const t = `${propType(k, p)}${isOptional(p) ? '?' : ''}`;
    const def = p.required ? '' : ` = ${'default' in p ? literal(spec, k, p, p.default) : 'null'}`;
    if (p.description) s += `${i4}${i4}/** ${p.description.replace(/\s+/g, ' ').replace(/\*\//g, '* /').trim()} */\n`;
    s += `${i4}${i4}val ${ident(k)}: ${t}${def},\n`;
  }
  s += `${i4})\n\n`;

  s += `${i4}class Slots(\n`;
  for (const [k, p] of slots) s += `${i4}${i4}val ${ident(k)}: (@Composable () -> Unit)${p.required ? '' : '? = null'},\n`;
  s += `${i4})\n\n`;
  for (const [k, e] of events) {
    const pl = Object.entries(e.payload ?? {});
    if (!pl.length) continue;
    s += `${i4}data class ${typeName(k)}Event(${pl.map(([n, t]) => `val ${ident(n)}: ${payloadType(PAYLOAD_KOTLIN, t, '?', 'String')}`).join(', ')})\n\n`;
  }
  const evType = ([k, e]) => (Object.keys(e.payload ?? {}).length ? `((${typeName(k)}Event) -> Unit)?` : `(() -> Unit)?`);
  s += `${i4}class Events(\n`;
  for (const ev of events) s += `${i4}${i4}val ${ident(ev[0])}: ${evType(ev)} = null,\n`;
  s += `${i4})\n\n`;

  s += `${i4}enum class State { ${states.length ? states.map(([n]) => enumCase(n)).join(', ') : 'none'} }\n\n`;
  s += `${i4}${interaction.length ? 'data ' : ''}class Interaction(${interaction.map((n) => `val ${ident(n)}: Boolean = false`).join(', ')})\n\n`;
  s += `${i4}/** Active states after suppression, sorted by priority. */\n`;
  s += `${i4}fun states(p: Props, i: Interaction = Interaction()): List<State> {\n`;
  if (!states.length) s += `${i4}${i4}return emptyList()\n`;
  else {
    s += `${i4}${i4}val active = mutableListOf<State>()\n`;
    for (const [n, d] of states) {
      const expr = d.from ? `i.${ident(n)}` : condExpr(spec, d.when, { statesVar: 'active' });
      s += `${i4}${i4}if (${expr}) active.add(State.${enumCase(n)})\n`;
    }
    for (const [n, d] of states.filter(([, d]) => d.suppresses?.length)) {
      s += `${i4}${i4}if (active.contains(State.${enumCase(n)})) active.removeAll(listOf(${d.suppresses.map((x) => `State.${enumCase(x)}`).join(', ')}))\n`;
    }
    s += `${i4}${i4}return active\n`;
  }
  s += `${i4}}\n\n`;

  s += `${i4}class Style {\n`;
  for (const p of parts) s += `${i4}${i4}val ${ident(p)} = MorphicalPartStyle()\n`;
  s += `${i4}${i4}operator fun get(part: Part): MorphicalPartStyle = when (part) {\n`;
  for (const p of parts) s += `${i4}${i4}${i4}Part.${enumCase(p)} -> ${ident(p)}\n`;
  s += `${i4}${i4}}\n${i4}}\n\n`;
  s += `${i4}fun style(p: Props, states: List<State>, t: MorphicalTokens): Style {\n${i4}${i4}val s = Style()\n`;
  const body = [...styleBlock(spec, spec.visual?.base, `${i4}${i4}`)];
  for (const v of spec.visual?.variants ?? []) {
    if (Object.keys(v.when ?? {}).some((k) => unsupported(spec, k))) continue;
    body.push(`${i4}${i4}if (${condExpr(spec, v.when)}) {`, ...styleBlock(spec, v.parts, `${i4}${i4}${i4}`), `${i4}${i4}}`);
  }
  for (const [n] of states) {
    if (!spec.visual?.states?.[n]) continue;
    body.push(`${i4}${i4}if (states.contains(State.${enumCase(n)})) {`, ...styleBlock(spec, spec.visual.states[n], `${i4}${i4}${i4}`), `${i4}${i4}}`);
  }
  s += body.join('\n') + (body.length ? '\n' : '');
  s += `${i4}${i4}return s\n${i4}}\n\n`;
  s += `${i4}/**\n${i4} * Part report for the conformance harness: test tag mf.${spec.name}[.part], states and style tokens. tag = the item's own test tag\n`;
  s += `${i4} * (identity from the fixture), the part is then reported with the MorphicalPartKey key.\n${i4} */\n`;
  s += `${i4}fun inspect(part: Part, states: List<State>, style: MorphicalPartStyle, identify: Boolean = true, tag: String? = null): Modifier =\n`;
  s += `${i4}${i4}Modifier.morphicalInspect(NAME, part.name, states.map { it.name }, style.tokens, identify, tag)\n}\n`;
  return s;
}

// --- conformance (Compose UI test on Robolectric) ------------------------------------

function target(spec, t) {
  if (!t || t === 'root') return 'Target.Root';
  if (spec.anatomy?.[t]) return `Target.Part(${str(t)})`;
  if (spec.fixture?.parts?.[t]) return `Target.Fixture(${str(t)})`;
  throw new Error(`${spec.id}: unknown target ${t}.`);
}
const KEYS = {
  Enter: 'Key.Enter', Space: 'Key.Spacebar', ' ': 'Key.Spacebar', Escape: 'Key.Escape', Tab: 'Key.Tab', ArrowDown: 'Key.DirectionDown',
  ArrowUp: 'Key.DirectionUp', ArrowLeft: 'Key.DirectionLeft', ArrowRight: 'Key.DirectionRight', Home: 'Key.MoveHome', End: 'Key.MoveEnd',
  PageDown: 'Key.PageDown', PageUp: 'Key.PageUp', Backspace: 'Key.Backspace', Delete: 'Key.Delete',
};
const ktMap = (o) => `mapOf(${Object.entries(o ?? {}).map(([k, v]) => `${str(k)} to ${str(v)}`).join(', ')})`;
const pointerArg = (st, def) => `Pointer.${st.pointer ?? def}`;

// Props override: { loading: true } → { it.copy(loading = true) }; an unsupported prop excludes the scenario earlier (buildScenario).
function propsCopy(spec, props) {
  return `{ it.copy(${Object.entries(props).map(([k, v]) => {
    const p = spec.props[k];
    if (p.type === 'node') throw new Error(`${spec.id}: Compose does not support setProps of slot ${k} yet.`);
    return `${ident(k)} = ${literal(spec, k, p, v, true)}`;
  }).join(', ')}) }`;
}

function stepKotlin(spec, st) {
  const T = target(spec, st.target);
  const debt = (reason) => ({ status: 'untranslated', reason });
  if (st.do) {
    switch (st.do) {
      case 'render': return {};
      case 'press':
        if (st.pointer === 'pen') return { status: 'untestable', reason: 'Compose UI test cannot simulate pen input (only touch and mouse).' };
        return { code: `h.press(${T}, ${pointerArg(st, 'touch')})` };
      case 'focus': return { code: `h.focus(${T})` };
      case 'blur': return { code: 'h.blur()' };
      case 'tab': return { code: `h.tab(shift = ${st.modifiers?.includes('shift') ? 'true' : 'false'})` };
      case 'keyDown': return KEYS[st.key] ? { code: `h.key(${KEYS[st.key]})` } : debt(`key ${st.key} has no translation`);
      case 'type': return { code: `h.type(${str(st.text)})` };
      case 'hover': return { code: `h.hover(${T})` };
      case 'unhover': return { code: `h.unhover(${T})` };
      case 'pointerDown': return { code: `h.pointerDown(${T}, ${pointerArg(st, 'mouse')})` };
      case 'pointerUp': return { code: `h.pointerUp(${T})` };
      case 'pointerLeave': return { code: `h.pointerLeave(${T})` };
      case 'setProps': return { code: `h.setProps ${propsCopy(spec, st.props)}` };
      case 'wait': return { code: `h.wait(${st.ms})` };
      case 'resize': return { code: `h.resize(${str(st.width)})` };
      default: return debt(`step ${st.do} has no Compose translation yet`);
    }
  }
  switch (st.expect) {
    case 'event': return { code: `h.expectEvent(${str(st.name)}, ${st.times ?? 'null'}${st.with ? `, ${ktMap(st.with)}` : ''})` };
    case 'role': {
      const m = semantic(PLATFORM(), 'roles', st.value);
      return m.status === 'ok' ? { code: `h.expectRole(${T}, listOf(${[].concat(m.value).map((x) => str(x)).join(', ')}))` } : m;
    }
    case 'accessibleName': return { code: `h.expectName(${T}, ${str(st.value)})` };
    case 'focused': return { code: `h.expectFocused(${T}, ${st.value === false ? 'false' : 'true'})` };
    case 'attribute': {
      const m = semantic(PLATFORM(), 'states', st.name);
      return m.status === 'ok' ? { code: `h.expectSemantic(${T}, ${str([].concat(m.value)[0])}, ${st.value == null ? 'null' : str(st.value)})` } : m;
    }
    case 'present': return { code: `h.expectPresent(${T}, ${st.value === false ? 'false' : 'true'})` };
    case 'visible': return { code: `h.expectVisible(${T}, ${st.value === false ? 'false' : 'true'})` };
    case 'state':
      if (!('active' in st)) return debt('non-boolean state has no translation yet');
      return { code: `h.expectState(${T}, ${str(st.name)}, ${st.active ? 'true' : 'false'})` };
    case 'style': {
      const v = isTokenRef(st.value) ? st.value.slice(1, -1) : String(st.value);
      if (isTokenRef(st.value) && !TOKENS.has(v)) throw new Error(`${spec.id}: token ${st.value} does not exist.`);
      return { code: `h.expectStyle(${T}, ${str(st.property)}, ${str(v)})` };
    }
    case 'geometry': return { code: `h.expectGeometry(${T}, ${str(st.relation)}, ${st.of === 'viewport' ? 'null' : target(spec, st.of)})` };
    case 'announced': return { code: `h.expectAnnounced(${str(st.text)}, ${str(st.politeness ?? 'polite')})` };
    default: return debt(`expectation ${st.expect} has no Compose translation`);
  }
}

const SKIP_LABEL = { na: 'N/A', untestable: 'Untestable', untranslated: 'Untranslated (debt)' };
const NOTE_LABEL = { na: 'N/A', untestable: 'untestable', untranslated: 'untranslated (debt)' };

// Scenario props as Kotlin: values into Props, slots (node) from the fixture.
function propsLiteral(spec, given) {
  const C = contractName(spec);
  const vals = Object.entries(given).filter(([k]) => propType(k, spec.props[k]));
  return `${C}.Props(${vals.map(([k, v]) => `${ident(k)} = ${literal(spec, k, spec.props[k], v, true)}`).join(', ')})`;
}
function slotsLiteral(spec, given, F) {
  const C = contractName(spec);
  const slots = slotProps(spec).filter(([k]) => k in given);
  return `${C}.Slots(${slots.map(([k]) => `${ident(k)} = { ${F}.part(${str(given[k])}) }`).join(', ')})`;
}
function eventsLiteral(spec) {
  const C = contractName(spec);
  const ev = Object.entries(spec.events ?? {});
  return `${C}.Events(${ev.map(([k, e]) => {
    const pl = Object.keys(e.payload ?? {});
    return pl.length
      ? `${ident(k)} = { e -> rec.record(${str(k)}, mapOf(${pl.map((n) => `${str(n)} to e.${ident(n)}.toString()`).join(', ')})) }`
      : `${ident(k)} = { rec.record(${str(k)}) }`;
  }).join(', ')})`;
}

export function componentTests(spec, fixture, stats, results) {
  const C = contractName(spec);
  const cls = `${spec.id.replace('-', '')}${spec.name}Test`;
  const F = fixture ? `${spec.name}Fixture` : 'NoFixture';
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\n`;
  s += `@file:Suppress("RedundantSuppression", "UNUSED_VARIABLE", "ClassName")\npackage dev.morphical.conformance.generated\n\n`;
  s += `import androidx.compose.ui.input.key.Key\nimport androidx.compose.ui.test.junit4.createComposeRule\nimport dev.morphical.*\nimport dev.morphical.conformance.*\nimport dev.morphical.conformance.Target\n`;
  if (fixture) s += `import dev.morphical.conformance.fixtures.${F}\n`;
  s += `import org.junit.Assume.assumeTrue\nimport org.junit.Rule\nimport org.junit.Test\nimport org.junit.runner.RunWith\nimport org.robolectric.RobolectricTestRunner\n\n`;
  s += `@RunWith(RobolectricTestRunner::class)\nclass ${cls} {\n    @get:Rule val rule = createComposeRule()\n\n`;
  s += `    private fun mount(props: ${C}.Props, slots: (MorphicalFixture) -> ${C}.Slots = { ${C}.Slots(${slotProps(spec).filter(([, p]) => p.required).map(([k]) => `${ident(k)} = {}`).join(', ')}) }) =\n`;
  s += `        Harness(rule, ${C}.NAME, props, ${F}) { p, rec -> ${componentName(spec)}(p, slots(${F}), ${eventsLiteral(spec)}) }\n\n`;
  for (const sc of spec.conformance ?? []) {
    const r = buildScenario(PLATFORM(), spec, sc, (st) => stepKotlin(spec, st));
    stats[r.status]++;
    results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${NOTE_LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes('compose')) continue;
    s += `    /** ${sc.title.replace(/\*\//g, '* /')} */\n    @Test fun ${camel(sc.id.split('-'))}() {\n`;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `        assumeTrue(${str(`${SKIP_LABEL[r.status]}: ${r.reason}`)}, false)\n    }\n\n`;
      continue;
    }
    const given = sc.given ?? {};
    const hasSlots = slotProps(spec).some(([k]) => k in given);
    s += `        val h = mount(${propsLiteral(spec, given)}${hasSlots ? `, { _ -> ${slotsLiteral(spec, given, F)} }` : ''})\n`;
    for (const x of r.steps) {
      if (x.code) s += `        ${x.code}\n`;
      if (x.note) s += `        // ${NOTE_LABEL[x.status]}: ${x.note}\n`;
    }
    s += `        h.structure(${ktMap(Object.fromEntries(Object.entries(spec.anatomy ?? {}).filter(([k, a]) => k !== 'root' && a.parent !== 'none').map(([k, a]) => [k, a.parent ?? 'root'])))})\n`;
    s += `    }\n\n`;
  }
  s += `}\n`;
  return s;
}

// --- implementations (LLM) and hashes --------------------------------------------------------

const LLM_DIRS = ['src/main/kotlin/dev/morphical/components', 'src/main/kotlin/dev/morphical/behaviors', 'src/test/kotlin/dev/morphical/conformance/fixtures'];
export function composeLlmFiles() {
  const out = [];
  for (const d of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((x) => x.endsWith('.kt'))) {
      const m = fs.readFileSync(path.join(dir, file), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${file}: missing @morphical-generated header.`);
      out.push({ dir: d, file, id: m[1], name: m[2], hash: m[4] });
    }
  }
  return out;
}

export function generateCompose() {
  const written = [writeFile(`${MAIN}/generated/MorphicalTokens.kt`, tokensKotlin()), writeFile(`${MAIN}/generated/MorphicalIcons.kt`, iconsKotlin())];
  const files = composeLlmFiles();
  const impl = new Map(files.filter((x) => x.dir === LLM_DIRS[0]).map((x) => [x.id, x]));
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  fs.rmSync(path.join(CTX.outRoot, TEST, 'generated'), { recursive: true, force: true });
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue;
    written.push(writeFile(`${MAIN}/generated/${contractName(spec)}.kt`, componentContract(spec)));
    if (!impl.has(id)) { report.missing.push(id); continue; }
    report.ok.push(id);
    if (!(spec.conformance ?? []).some((sc) => !(sc.platforms?.exclude ?? []).includes('compose'))) continue;
    const fixture = fs.existsSync(path.join(CTX.outRoot, TEST, `fixtures/${spec.name}Fixture.kt`));
    if (spec.fixture && !fixture) throw new Error(`${id}: the spec has a fixture, missing ${TEST}/fixtures/${spec.name}Fixture.kt.`);
    const cs = emptyStats();
    conformance[id] = { stats: cs, ready: false, scenarios: [] };
    written.push(writeFile(`${TEST}/generated/${id.replace('-', '')}_${spec.name}Test.kt`, componentTests(spec, fixture, cs, conformance[id].scenarios)));
    conformance[id].ready = readyForDone(cs);
    for (const k of Object.keys(stats)) stats[k] += cs[k];
  }
  for (const x of files) {
    const hash = inputHash(x.id);
    if (x.hash === hash) continue;
    report.stale.push(`${x.dir}/${x.file} ${x.id} (${x.hash} → ${hash})`);
    report.ok = report.ok.filter((y) => y !== x.id);
  }
  written.push(writeFile(`${CTX.conformanceDir}/compose.json`, JSON.stringify({ target: 'compose', stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}
