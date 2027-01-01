// Spec → deterministic parts of the React target (D1):
//   - <Name>.css          visuals from the visual section (base → variants → states) over token CSS variables
//   - <Name>.contract.ts  prop types, defaults, states, classes and data attributes
//   - <ID>.test.tsx       conformance scenarios translated into tests (Vitest, browser mode)
// The component logic (src/components/<Name>.tsx) is written by an LLM from the spec and the contract. This script only
// checks that its header matches the current input hash.
import fs from 'node:fs';
import path from 'node:path';
import {
  CTX, loadSpecs, getSpec, inputHash, tokenIndex, cssVar, kebab, camel, pascal,
  rootClass, partClass, dataAttr, writeFile, writeDataModules, GENERATED_HEADER,
  getPlatform, semantic, buildScenario, emptyStats, readyForDone, adaptersTs, payloadType } from './lib.mjs';
import { iconsTs } from './icons.mjs';

// Translation of abstract roles and states to WAI-ARIA is in the profile core/platforms/react.yaml (D8).
const PLATFORM = () => getPlatform('react');

// Package root (default packages/react, in a project per --into). In a project the module is imported only after configure().
const PKG = CTX.pkg.react;
const TOKENS = tokenIndex('light');

// --- style values --------------------------------------------------------

const isTokenRef = (v) => typeof v === 'string' && /^\{[^}]+\}$/.test(v);
const tokenPath = (ref) => ref.slice(1, -1).split('.');

function tokenOf(ref) {
  const t = TOKENS.get(ref.slice(1, -1));
  if (!t) throw new Error(`Token ${ref} does not exist.`);
  return t;
}

const FLEX = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch', baseline: 'baseline', between: 'space-between' };

// Spec property + value (token or keyword, already without $prop) → CSS declarations [[property, value]].
// forTest: declarations for comparison in a test (none for foreground = inherited color).
export function styleDecls(prop, value, { forTest = false } = {}) {
  const v = (suffix) => `var(${cssVar(tokenPath(value), suffix)})`;
  const tok = isTokenRef(value);
  const simple = (cssProp) => (tok ? [[cssProp, v()]] : value === 'none' ? [[cssProp, 'none']] : [[cssProp, value]]);
  switch (prop) {
    case 'background':
      return tok ? [['background-color', v()]] : value === 'none' ? [['background-color', 'transparent']] : [];
    case 'foreground':
      return tok ? [['color', v()]] : forTest ? [['color', 'inherit']] : [];
    case 'borderColor':
      return tok ? [['border-color', v()]] : [['border-color', 'transparent']];
    case 'borderWidth':
      return tok ? [['border-style', 'solid'], ['border-width', v()]] : [['border-width', '0']];
    case 'radius':
      return tok ? [['border-radius', v()]] : [['border-radius', '0']];
    case 'paddingX':
      return tok ? [['padding-inline', v()]] : [['padding-inline', '0']];
    case 'paddingY':
      return tok ? [['padding-block', v()]] : [['padding-block', '0']];
    case 'gap':
      return tok ? [['gap', v()]] : [['gap', forTest ? 'normal' : '0']];
    case 'width':
      if (value === 'fill') return [['inline-size', '100%']];
      if (value === 'hug') return [['inline-size', 'fit-content']];
      return simple('inline-size');
    case 'height':
      if (value === 'fill') return [['block-size', '100%']];
      if (value === 'hug') return [['block-size', 'auto']];
      return simple('block-size');
    case 'minWidth':
      return tok ? [['min-inline-size', v()]] : [];
    case 'minHeight':
      return tok ? [['min-block-size', v()]] : [];
    case 'maxWidth':
      return tok ? [['max-inline-size', v()]] : value === 'none' ? [['max-inline-size', 'none']] : [];
    case 'iconSize':
      return tok ? [['inline-size', v()], ['block-size', v()], ['flex-shrink', '0']] : [];
    case 'opacity':
      return tok ? [['opacity', v()]] : [['opacity', '1']];
    case 'shadow':
      return tok ? [['box-shadow', v()]] : [['box-shadow', 'none']];
    case 'focusRing':
      return tok
        ? [['outline-style', 'solid'], ['outline-color', v('color')], ['outline-width', v('width')], ['outline-offset', v('offset')]]
        : [['outline-style', 'none']];
    case 'typography':
      if (!tok) return [];
      return ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing'].map((p) => [p, v(p)]);
    case 'transition':
      if (!tok) return [['transition', 'none']];
      if (forTest) return [];
      return [
        ['transition-property', 'background-color, color, border-color, opacity, box-shadow, outline-color'],
        ['transition-duration', v('duration')],
        ['transition-delay', v('delay')],
        ['transition-timing-function', v('timing-function')],
      ];
    case 'distance':
      // Offset for transition presets (translate in the component CSS), not a layout property.
      return tok ? [['--mf-motion-distance', v()]] : [];
    case 'textDecoration':
      return [['text-decoration-line', value]];
    case 'textAlign':
      return [['text-align', value]];
    case 'direction':
      return [['flex-direction', value === 'vertical' ? 'column' : 'row']];
    case 'align':
      return [['align-items', FLEX[value]]];
    case 'justify':
      return [['justify-content', FLEX[value]]];
    case 'wrap':
      return [['flex-wrap', value]];
    default:
      throw new Error(`Property ${prop} has no CSS mapping.`);
  }
}

// --- conditions and $prop -------------------------------------------------

const attrSel = (prop, val) => `[${dataAttr(prop)}="${val}"]`;
const stateSel = (s) => `[data-state~="${s}"]`;

function condSelector(cond = {}) {
  let sel = '';
  for (const [k, c] of Object.entries(cond)) {
    if (k === '$state') {
      const list = [].concat(c);
      sel += list.length === 1 ? stateSel(list[0]) : `:is(${list.map(stateSel).join(', ')})`;
    } else if (c && typeof c === 'object' && 'in' in c) {
      sel += `:is(${c.in.map((x) => (x === null ? `:not([${dataAttr(k)}])` : attrSel(k, x))).join(', ')})`;
    } else if (c && typeof c === 'object' && 'not' in c) {
      sel += c.not === null ? `[${dataAttr(k)}]` : `:not(${attrSel(k, c.not)})`;
    } else {
      sel += c === null ? `:not([${dataAttr(k)}])` : attrSel(k, c);
    }
  }
  return sel;
}

// Props the visuals refer to (conditions or $prop): they get a data attribute.
export function visualProps(spec) {
  const out = new Set();
  const scan = (o) => {
    if (typeof o === 'string') for (const m of o.matchAll(/\$([a-z][A-Za-z0-9]*)/g)) out.add(m[1]);
    else if (Array.isArray(o)) o.forEach(scan);
    else if (o && typeof o === 'object') Object.values(o).forEach(scan);
  };
  scan(spec.visual?.base);
  scan(spec.visual?.states);
  for (const v of spec.visual?.variants ?? []) {
    scan(v.parts);
    for (const k of Object.keys(v.when ?? {})) if (k !== '$state') out.add(k);
  }
  // Part presence conditions: an attribute only for enum and boolean (for node and string it would carry no meaning).
  for (const k of Object.keys(spec.anatomy ?? {})) {
    for (const c of Object.keys(spec.anatomy[k].presentWhen ?? {})) {
      if (c !== '$state' && ['enum', 'boolean'].includes(spec.props?.[c]?.type)) out.add(c);
    }
  }
  return [...out].filter((p) => spec.props?.[p]).sort();
}

// Expands $prop in a value into all combinations of prop values: [{ attrs: {prop: val}, value }].
function expand(spec, value) {
  if (typeof value !== 'string' || !value.includes('$')) return [{ attrs: {}, value }];
  const names = [...new Set([...value.matchAll(/\$([a-z][A-Za-z0-9]*)/g)].map((m) => m[1]))];
  let combos = [{ attrs: {}, value }];
  for (const n of names) {
    const p = spec.props?.[n];
    if (!p) throw new Error(`${spec.id}: $${n} is not a prop.`);
    const vals = p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : null;
    if (!vals) throw new Error(`${spec.id}: $${n} must be an enum or boolean.`);
    combos = combos.flatMap((c) =>
      vals.map((x) => ({ attrs: { ...c.attrs, [n]: x }, value: c.value.split(`$${n}`).join(String(x)) })),
    );
  }
  return combos;
}

// --- CSS --------------------------------------------------------------

// A part that composes a component rendered in a portal (depends on BHV-03 or BHV-04) is not a descendant of root:
// the selector is the composed component's class + the part class (higher specificity than the composed component's own style).
function portaledPart(spec, part) {
  const id = spec.anatomy[part].composes;
  if (!id || part === 'root') return null;
  const s = loadSpecs().get(id)?.spec;
  const deps = s?.dependsOn ?? [];
  return deps.includes('BHV-03') || deps.includes('BHV-04') ? rootClass(s) : null;
}

// A part inside a part that is itself in a portal (DateRangePicker panel in its popover) or in a control beside the root (ModelSelector
// chevron in its trigger) is not a descendant of root either: the class of that ancestor; null when the part is under root.
function portalAncestor(spec, part) {
  for (let p = spec.anatomy[part].parent, guard = 0; p && p !== 'root' && spec.anatomy[p] && guard < 20; guard++) {
    if (spec.anatomy[p].parent === 'none' && (portaledPart(spec, p) || (spec.anatomy[p].role === 'control' && spec.anatomy[p].composes))) return partClass(spec, p);
    p = spec.anatomy[p].parent;
  }
  return null;
}

// A part outside the root that composes nothing (Tour scrim, Menu submenu): the implementation decides where it lies in the
// DOM, so its own class is the selector, doubled to keep the specificity of a part under the root.
const standalonePart = (spec, part) => part !== 'root' && spec.anatomy[part].parent === 'none' && !spec.anatomy[part].composes;

// A repeated part (repeat) or the nearest repeated ancestor of a part through anatomy.parent; null outside repeats.
function repeatedItem(spec, part) {
  for (let p = part, guard = 0; p && p !== 'root' && guard < 20; guard++) {
    const a = spec.anatomy?.[p];
    if (!a) return null;
    if (a.repeat) return p;
    p = a.parent;
  }
  return null;
}

// partSel: state selector that belongs on the item instead of root for a repeated part (repeat) and its descendants.
function rulesFor(spec, partsStyle, baseSel, partSel = '') {
  const rules = new Map(); // selector → declarations
  for (const [part, style] of Object.entries(partsStyle ?? {})) {
    if (!spec.anatomy?.[part]) throw new Error(`${spec.id}: visuals reference an unknown part ${part}.`);
    for (const [prop, raw] of Object.entries(style)) {
      for (const { attrs, value } of expand(spec, raw)) {
        if (isTokenRef(value)) tokenOf(value);
        const decls = styleDecls(prop, value);
        if (!decls.length) continue;
        // The repeated part itself or its nearest repeated ancestor (anatomy.parent): item states go on that item.
        const item = partSel ? repeatedItem(spec, part) : null;
        const onItem = !!item;
        const portaled = portaledPart(spec, part);
        if (portaled) {
          if (baseSel || Object.keys(attrs).length) throw new Error(`${spec.id}: part ${part} is in a portal, its style must not depend on props or root state.`);
          const sel = `.${portaled}.${partClass(spec, part)}`;
          if (!rules.has(sel)) rules.set(sel, []);
          rules.get(sel).push(...decls);
          continue;
        }
        if (standalonePart(spec, part)) {
          if (baseSel || Object.keys(attrs).length) throw new Error(`${spec.id}: part ${part} lies outside the root, its style must not depend on props or root state.`);
          const sel = `.${partClass(spec, part)}.${partClass(spec, part)}`;
          if (!rules.has(sel)) rules.set(sel, []);
          rules.get(sel).push(...decls);
          continue;
        }
        // Inside a portaled part the root is out of reach: the implementation puts the root's state and data attributes on the part itself.
        const outside = !onItem && portalAncestor(spec, part);
        if (outside) {
          const sel = `.${outside} .${partClass(spec, part)}${baseSel}${Object.entries(attrs).map(([k, x]) => attrSel(k, x)).join('')}`;
          if (!rules.has(sel)) rules.set(sel, []);
          rules.get(sel).push(...decls);
          continue;
        }
        // An item in the panel (Cascader option) is under the portaled part, not under the root.
        const rootSel = `.${(onItem && portalAncestor(spec, part)) || rootClass(spec)}${onItem ? '' : baseSel}${Object.entries(attrs).map(([k, x]) => attrSel(k, x)).join('')}`;
        const sel = part === 'root' ? rootSel
          : !onItem ? `${rootSel} .${partClass(spec, part)}`
          : item === part ? `${rootSel} .${partClass(spec, part)}${partSel}`
          : `${rootSel} .${partClass(spec, item)}${partSel} .${partClass(spec, part)}`;
        if (!rules.has(sel)) rules.set(sel, []);
        rules.get(sel).push(...decls);
      }
    }
  }
  return rules;
}

const printRules = (rules) =>
  [...rules].map(([sel, decls]) => `  ${sel} {\n${decls.map(([k, v]) => `    ${k}: ${v};`).join('\n')}\n  }`).join('\n');

// Default layout by part role: control and container with children are flex containers.
function layoutRules(spec) {
  const base = spec.visual?.base ?? {};
  const rules = new Map();
  for (const [part, a] of Object.entries(spec.anatomy ?? {})) {
    const style = base[part] ?? {};
    const isFlex = ['gap', 'direction', 'align', 'justify', 'wrap'].some((k) => k in style);
    const sel = part === 'root' ? `.${rootClass(spec)}` : standalonePart(spec, part) ? `.${partClass(spec, part)}.${partClass(spec, part)}` : `.${portalAncestor(spec, part) ?? rootClass(spec)} .${partClass(spec, part)}`;
    const decls = [];
    if (a.role === 'control' && part === 'root') {
      decls.push(['display', 'inline-flex'], ['align-items', 'center'], ['justify-content', 'center'], ['box-sizing', 'border-box']);
    } else if (isFlex) {
      decls.push(['display', a.role === 'container' ? 'flex' : 'inline-flex'], ['align-items', 'center'], ['box-sizing', 'border-box']);
    }
    if (a.role === 'text') decls.push(['min-inline-size', '0']);
    // Icon and indicator have a fixed size (iconSize), even when the root is an inline element.
    if ((a.role === 'icon' || a.role === 'indicator') && part === 'root') decls.push(['display', 'inline-block'], ['vertical-align', 'middle'], ['flex-shrink', '0']);
    if (decls.length) rules.set(sel, decls);
  }
  return rules;
}

const RESET_BUTTON = [
  ['appearance', 'none'], ['margin', '0'], ['padding', '0'], ['border', '0 solid transparent'],
  ['background', 'none'], ['font', 'inherit'], ['color', 'inherit'], ['text-align', 'inherit'],
  ['text-decoration', 'none'], ['cursor', 'pointer'], ['outline', 'none'],
];

// A part with the control role that draws its own button (an item of Menu, the trigger of Collapsible) loses the native look too.
// The rule matches only when the implementation renders a button. The native outline goes only where the spec draws a focus
// ring, and the native centering of the text stays.
const PART_COMPOSES_BUTTON = new Set([undefined, 'PRI-12']);
function partResets(spec, reset) {
  for (const [part, a] of Object.entries(spec.anatomy ?? {})) {
    if (part === 'root' || a.role !== 'control' || !PART_COMPOSES_BUTTON.has(a.composes)) continue;
    const ring = Object.values(spec.visual?.states ?? {}).some((st) => st[part]?.focusRing);
    reset.set(`:where(button).${partClass(spec, part)}`, RESET_BUTTON.filter(([k]) => k !== 'text-align' && (k !== 'outline' || ring)));
  }
}

export function componentCss(spec) {
  const out = [`/* ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)} */`];
  const el = spec.platforms?.react?.element;
  const reset = new Map();
  if (el === 'button' || el === 'a') reset.set(`.${rootClass(spec)}`, RESET_BUTTON);
  partResets(spec, reset);
  if (reset.size) out.push(`@layer mf-reset {\n${printRules(reset)}\n}`);

  // Layout by role and visuals from base; the same selector is merged (visuals after layout).
  const base = layoutRules(spec);
  for (const [s, d] of rulesFor(spec, spec.visual?.base, '')) base.set(s, [...(base.get(s) ?? []), ...d]);
  if (base.size) out.push(`@layer mf-base {\n${printRules(base)}\n}`);

  const variants = (spec.visual?.variants ?? []).map((v) => printRules(rulesFor(spec, v.parts, condSelector(v.when)))).filter(Boolean);
  if (variants.length) out.push(`@layer mf-variants {\n${variants.join('\n')}\n}`);

  // States by ascending priority: a state with higher priority comes later and wins at equal specificity.
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const st = states
    .filter(([name]) => spec.visual?.states?.[name])
    .map(([name]) => printRules(rulesFor(spec, spec.visual.states[name], stateSel(name), stateSel(name))));
  if (st.length) out.push(`@layer mf-states {\n${st.join('\n')}\n}`);
  return out.join('\n\n') + '\n';
}

// --- contract (TS) --------------------------------------------------------

const PAYLOAD_TS = { boolean: 'boolean', string: 'string', number: 'number', integer: 'number', pointerType: 'PointerType', key: 'string', value: 'unknown', files: 'readonly File[]' };

function propTs(p) {
  // Default null or nullable: the prop can be explicitly empty.
  if ((p.default === null || p.nullable) && p.type !== 'icon') return `${propTsBase(p)} | null`;
  return propTsBase(p);
}

function propTsBase(p) {
  switch (p.type) {
    case 'enum': return p.values.map((v) => JSON.stringify(v)).join(' | ');
    case 'boolean': return 'boolean';
    case 'string': return 'string';
    case 'number': case 'integer': return 'number';
    case 'list': return `readonly ${['integer', 'number'].includes(p.items) ? 'number' : 'string'}[]`;
    case 'node': return 'ReactNode';
    case 'icon': return p.required ? 'IconName' : 'IconName | null';
    default: return 'unknown';
  }
}

export function componentContract(spec) {
  const N = spec.name;
  const lc = camel([N]);
  const props = spec.props ?? {};
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interactionStates = states.filter(([, s]) => s.from).map(([n]) => n);
  const defaults = Object.fromEntries(Object.entries(props).filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
  const dataProps = visualProps(spec);

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\n`;
  s += `import type { ReactNode } from 'react';\n`;
  const hasRepeat = Object.values(spec.anatomy ?? {}).some((a) => a.repeat);
  const hasAdapters = Object.keys(spec.adapters ?? {}).length > 0;
  s += `import { resolveContract, ${hasRepeat ? 'resolveItemState, ' : ''}${hasAdapters ? 'useAdapters, ' : ''}type StateDef, type PointerType, type IconName } from '../runtime';\n\n`;
  s += `export const ${lc}Meta = {\n  id: ${JSON.stringify(spec.id)},\n  name: ${JSON.stringify(N)},\n  version: ${JSON.stringify(spec.version)},\n  inputHash: ${JSON.stringify(inputHash(spec.id))},\n} as const;\n\n`;

  s += `export interface ${N}Props {\n`;
  for (const [k, p] of Object.entries(props)) {
    if (p.description) s += `  /** ${p.description.replace(/\*\//g, '* /')} */\n`;
    s += `  ${k}${p.required ? '' : '?'}: ${propTs(p)};\n`;
  }
  for (const [k, e] of Object.entries(spec.events ?? {})) {
    const pl = Object.entries(e.payload ?? {}).map(([n, t]) => `${n}: ${payloadType(PAYLOAD_TS, t, ' | null', 'unknown')}`).join('; ');
    if (e.description) s += `  /** ${e.description} */\n`;
    s += `  ${k}?: (${pl ? `event: { ${pl} }` : ''}) => void;\n`;
  }
  s += `  className?: string;\n}\n\n`;

  s += `export const ${lc}Defaults = ${JSON.stringify(defaults, null, 2)} as const;\n\n`;
  s += `export const ${lc}Events = ${JSON.stringify(Object.keys(spec.events ?? {}))} as const;\n\n`;
  s += `export const ${lc}Classes = ${JSON.stringify(Object.fromEntries(Object.keys(spec.anatomy ?? {}).map((p) => [p, partClass(spec, p)])), null, 2)} as const;\n\n`;
  // Part tree (anatomy.parent, default root; none = outside root). After a scenario the harness verifies the nesting in the DOM.
  s += `export const ${lc}Parents: Record<string, string> = ${JSON.stringify(Object.fromEntries(Object.entries(spec.anatomy ?? {}).filter(([p]) => p !== 'root').map(([p, d]) => [p, d.parent ?? 'root'])), null, 2)};\n\n`;
  s += `export const ${lc}States: readonly StateDef[] = ${JSON.stringify(
    states.map(([name, d]) => ({ name, priority: d.priority, ...(d.from ? { from: d.from } : {}), ...(d.when ? { when: d.when } : {}), suppresses: d.suppresses ?? [] })),
    null,
    2,
  )};\n\n`;
  s += `/** Props with a data attribute on root (the visuals depend on them). */\n`;
  s += `export const ${lc}DataProps = ${JSON.stringify(dataProps)} as const;\n\n`;
  s += `/** Interaction states the component provides (from behaviors or primitives). */\n`;
  s += `export type ${N}Interaction = Partial<Record<${interactionStates.map((x) => JSON.stringify(x)).join(' | ') || 'never'}, boolean>>;\n\n`;
  s += `/** Props with filled-in defaults, active states after suppression and attributes for root. */\n`;
  s += `export function use${N}Contract(props: ${N}Props, interaction: ${N}Interaction = {}) {\n`;
  s += `  return resolveContract(props, ${lc}Defaults, ${lc}States, ${lc}DataProps, interaction);\n}\n`;
  const repeated = Object.entries(spec.anatomy ?? {}).filter(([, a]) => a.repeat).map(([k]) => k);
  if (repeated.length) {
    s += `\n/** States of one item of a repeated part (${repeated.join(', ')}): component props + item props, item interaction. */\n`;
    s += `export function ${lc}ItemState(props: ${N}Props, interaction: ${N}Interaction = {}) {\n`;
    s += `  return resolveItemState(props, ${lc}Defaults, ${lc}States, interaction);\n}\n`;
  }
  if (hasAdapters) {
    s += `\n${adaptersTs(spec, 'ReactNode')}\n`;
    s += `/** Adapter implementations the project plugged in (MorphicalAdapters); a missing one means the fallback. */\n`;
    s += `export const use${N}Adapters = () => useAdapters<${N}Adapters>(${JSON.stringify(N)});\n`;
  }
  return s;
}

// --- tests ------------------------------------------------------------

export function targetExpr(spec, t) {
  if (!t) return 'undefined';
  if (spec.anatomy?.[t]) return JSON.stringify({ part: t });
  if (spec.fixture?.parts?.[t]) return JSON.stringify({ fixture: t });
  throw new Error(`${spec.id}: unknown target ${t}.`);
}

function expectedStyle(prop, value) {
  if (isTokenRef(value)) tokenOf(value);
  return styleDecls(prop, value, { forTest: true });
}

// Scenario step → harness call. Shared with Angular (tools/generate/angular.mjs): same harness API and DOM contract,
// roles and states translated through the given web profile.
export function stepCode(spec, st, platform = PLATFORM()) {
  const T = targetExpr(spec, st.target);
  if (st.do) {
    switch (st.do) {
      case 'render': return null;
      case 'press': return `await h.press(${T}, ${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'longPress': return `await h.longPress(${T}, ${JSON.stringify(st.pointer ?? 'touch')});`;
      case 'secondaryPress': return `await h.secondaryPress(${T});`;
      case 'focus': return `await h.focus(${T});`;
      case 'blur': return `await h.blur();`;
      case 'tab': return `await h.tab(${st.modifiers?.includes('shift') ? 'true' : ''});`;
      case 'keyDown': return `await h.key(${JSON.stringify(st.key)}${st.modifiers?.length ? `, ${JSON.stringify(st.modifiers)}` : ''});`;
      case 'type': return `await h.type(${JSON.stringify(st.text)});`;
      case 'paste': return `await h.paste(${T}, ${JSON.stringify(st.text)});`;
      case 'hover': return `await h.hover(${T}, ${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'unhover': return `await h.unhover(${T});`;
      case 'pointerDown': return `await h.pointer('down', ${T}, ${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'pointerUp': return `await h.pointer('up', ${T}, ${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'pointerLeave': return `await h.pointer('leave', ${T}, ${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'pressOutside': return `await h.pressOutside(${JSON.stringify(st.pointer ?? 'mouse')});`;
      case 'setProps': return `await h.setProps(${JSON.stringify(st.props)});`;
      case 'wait': return `await h.wait(${st.ms});`;
      case 'resize': return `await h.resize(${JSON.stringify(st.width)});`;
      case 'unmount': return `await h.unmountComponent();`;
      case 'scroll': return `await h.scroll(${T}, ${JSON.stringify(st.to)});`;
      case 'drop': return `await h.drop(${T}, ${JSON.stringify(st.files)});`;
      case 'chooseFiles': return `await h.chooseFiles(${T}, ${JSON.stringify(st.files)});`;
      case 'drag': return `await h.drag(${T}, ${st.onto ? `{ onto: ${targetExpr(spec, st.onto)} }` : JSON.stringify({ toward: st.toward })}, ${JSON.stringify(st.pointer ?? 'mouse')}, ${JSON.stringify(st.release ?? 'drop')});`;
      default: throw new Error(`${spec.id}: action ${st.do} has no React translation yet.`);
    }
  }
  switch (st.expect) {
    case 'event': return `await h.expectEvent(${JSON.stringify(st.name)}, ${st.times ?? 'undefined'}, ${st.with ? JSON.stringify(st.with) : 'undefined'});`;
    case 'role': {
      const m = semantic(platform, 'roles', st.value);
      return m.status === 'ok' ? `await h.expectRole(${T}, ${JSON.stringify(m.value)});` : m;
    }
    case 'accessibleName': return `await h.expectName(${T}, ${JSON.stringify(st.value)});`;
    case 'focused': return `await h.expectFocused(${T}, ${st.value === false ? 'false' : 'true'});`;
    case 'attribute': {
      const m = semantic(platform, 'states', st.name);
      return m.status === 'ok' ? `await h.expectAttribute(${T}, ${JSON.stringify(m.value)}, ${JSON.stringify(st.value ?? null)});` : m;
    }
    case 'present': return `await h.expectPresent(${T}, ${st.value === false ? 'false' : 'true'});`;
    case 'visible': return `await h.expectVisible(${T}, ${st.value === false ? 'false' : 'true'});`;
    case 'state': return `await h.expectState(${T}, ${JSON.stringify(st.name)}, ${'active' in st ? st.active : JSON.stringify(st.value)});`;
    case 'style': return `await h.expectStyle(${T}, ${JSON.stringify(expectedStyle(st.property, st.value))});`;
    case 'geometry': return `await h.expectGeometry(${T}, ${JSON.stringify(st.relation)}, ${st.of === 'viewport' ? JSON.stringify('viewport') : targetExpr(spec, st.of)});`;
    case 'announced': return `await h.expectAnnounced(${JSON.stringify(st.text)}, ${JSON.stringify(st.politeness ?? 'polite')}${st.value === false ? ', false' : ''});`;
    default: throw new Error(`${spec.id}: expectation ${st.expect} has no React translation yet.`);
  }
}

export const LABEL = { na: 'N/A', untestable: 'untestable', untranslated: 'untranslated (debt)' };

export function componentTests(spec, hasFixture, stats = emptyStats(), results = []) {
  const N = spec.name;
  const lc = camel([N]);
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\n`;
  s += `import { describe, test } from 'vitest';\nimport { mount } from '../harness';\n`;
  s += `import { ${N} } from '../../src/components/${N}';\n`;
  s += `import { ${lc}Classes, ${lc}Events, ${lc}Parents } from '../../src/generated/${N}.contract';\n`;
  if (hasFixture) s += `import fixture from '../../src/fixtures/${N}.fixture';\n`;
  s += `\nconst component = { Component: ${N}, classes: ${lc}Classes, events: ${lc}Events, parents: ${lc}Parents${hasFixture ? ', fixture' : ''} };\n\n`;
  s += `describe(${JSON.stringify(`${spec.id} ${N}`)}, () => {\n`;
  for (const sc of spec.conformance ?? []) {
    // Steps before render (resize, focus on a scene element) run before the component mounts: the scene is rendered
    // without it and the render step mounts it.
    const deferred = (sc.steps ?? []).findIndex((st) => st.do === 'render') > 0;
    const r = buildScenario(PLATFORM(), spec, sc, (st) => {
      if (deferred && st.do === 'render') return { code: 'await h.render();' };
      const c = stepCode(spec, st);
      return typeof c === 'string' ? { code: c } : c ?? {};
    });
    stats[r.status]++;
    results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes('react')) continue;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `  test.skip(${JSON.stringify(`${sc.id}: ${sc.title} (${LABEL[r.status]}: ${r.reason})`)}, () => {});\n`;
      continue;
    }
    const steps = r.steps.map((x) => (x.code ? x.code : `// ${LABEL[x.status]}: ${x.note}`));
    s += `  test(${JSON.stringify(`${sc.id}: ${sc.title}`)}, async () => {\n`;
    const mountArgs = [JSON.stringify(sc.given ?? {}), ...(sc.adapters || deferred ? [JSON.stringify(sc.adapters ? { [spec.name]: sc.adapters } : {})] : []), ...(deferred ? ['{ deferred: true }'] : [])];
    s += `    const h = await mount(component, ${mountArgs.join(', ')});\n`;
    s += steps.map((l) => `    ${l}`).join('\n') + '\n';
    s += `    h.structure();\n    await h.unmount();\n  });\n`;
  }
  s += `});\n`;
  return s;
}

// --- implementations (LLM) and hashes ----------------------------------------

export const HEADER_RE = /@(?:morphical|morfical)-generated\s+(\S+)\s+(\S+)\s+(\S+)\s+inputs:([0-9a-f]+)/;

export function implementations() {
  const dir = path.join(CTX.outRoot, PKG, 'src/components');
  const out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
    const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
    if (!m) throw new Error(`${PKG}/src/components/${f}: missing @morphical-generated header.`);
    out.set(m[1], { file: f, name: m[2], version: m[3], hash: m[4] });
  }
  return out;
}

// All LLM files with a header (components, their CSS, behavior hooks, fixtures): each must have a current hash.
const LLM_DIRS = [['src/components', /\.(tsx|css)$/], ['src/behaviors', /\.tsx?$/], ['src/fixtures', /\.tsx$/]];
export function llmFiles() {
  const out = [];
  for (const [d, re] of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => re.test(f))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${f}: missing @morphical-generated header.`);
      out.push({ file: `${d}/${f}`, id: m[1], hash: m[4] });
    }
  }
  return out;
}

export function generateReact() {
  const written = [writeFile(`${PKG}/src/generated/icons.ts`, iconsTs('props'))];
  const impl = implementations();
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue; // behaviors have no output of their own, components use them
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.css`, componentCss(spec)));
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.contract.ts`, componentContract(spec)));
    written.push(...writeDataModules(PKG, spec.name));
    const i = impl.get(id);
    if (!i) { report.missing.push(id); continue; }
    report.ok.push(id);
    const hasFixture = fs.existsSync(path.join(CTX.outRoot, PKG, `src/fixtures/${spec.name}.fixture.tsx`));
    if (spec.fixture && !hasFixture) throw new Error(`${id}: the spec has a fixture, missing ${PKG}/src/fixtures/${spec.name}.fixture.tsx.`);
    const cs = emptyStats();
    conformance[id] = { stats: cs, ready: false, scenarios: [] };
    written.push(writeFile(`${PKG}/test/conformance/${id}.${spec.name}.test.tsx`, componentTests(spec, hasFixture, cs, conformance[id].scenarios)));
    conformance[id].ready = readyForDone(cs);
    for (const k of Object.keys(stats)) stats[k] += cs[k];
  }
  // Stale LLM files: hash in the header ≠ current input hash (a component in ok moves to stale).
  for (const f of llmFiles()) {
    const hash = inputHash(f.id);
    if (f.hash === hash) continue;
    report.stale.push(`${f.file} ${f.id} (${f.hash} → ${hash})`);
    report.ok = report.ok.filter((x) => x !== f.id);
  }
  // Package index: only components with an implementation.
  const names = [...impl.values()].map((i) => i.name).sort();
  let idx = `// ${GENERATED_HEADER('src/components')}\nimport './generated/tokens.css';\n`;
  for (const n of names) idx += `export * from './components/${n}';\n`;
  written.push(writeFile(`${PKG}/src/index.ts`, idx));
  written.push(writeFile(`${CTX.conformanceDir}/react.json`, JSON.stringify({ target: 'react', stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}

export { getSpec, kebab, pascal };
