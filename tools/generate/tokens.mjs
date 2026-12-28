// Tokens → CSS custom properties (React) and Swift constants (SwiftUI). Deterministic template (D1).
import { MODES, flattenTokens, loadTokens, cssVar, camel, writeFile, GENERATED_HEADER } from './lib.mjs';

// --- CSS ----------------------------------------------------------------

const px = (d) => `${d.value}${d.unit}`;
const fontFamily = (list) => list.map((f) => (/[\s]/.test(f) ? `"${f}"` : f)).join(', ');
const bezier = (b) => `cubic-bezier(${b.join(', ')})`;

// Splits a token into CSS variables: [[name, value]]. Composite types have several variables with a suffix.
export function cssDecls(t) {
  const v = t.value;
  switch (t.type) {
    case 'color':
      return [[cssVar(t.path), v]];
    case 'dimension':
    case 'duration':
      return [[cssVar(t.path), px(v)]];
    case 'number':
    case 'fontWeight':
      return [[cssVar(t.path), String(v)]];
    case 'string':
      return [[cssVar(t.path), JSON.stringify(v)]];
    case 'fontFamily':
      return [[cssVar(t.path), fontFamily(v)]];
    case 'cubicBezier':
      return [[cssVar(t.path), bezier(v)]];
    case 'typography':
      return [
        [cssVar(t.path, 'font-family'), fontFamily(v.fontFamily)],
        [cssVar(t.path, 'font-size'), px(v.fontSize)],
        [cssVar(t.path, 'font-weight'), String(v.fontWeight)],
        [cssVar(t.path, 'line-height'), String(v.lineHeight)],
        [cssVar(t.path, 'letter-spacing'), px(v.letterSpacing)],
      ];
    case 'focusRing':
      return [
        [cssVar(t.path, 'color'), v.color],
        [cssVar(t.path, 'width'), px(v.width)],
        [cssVar(t.path, 'offset'), px(v.offset)],
      ];
    case 'shadow':
      return [[cssVar(t.path), `${px(v.offsetX)} ${px(v.offsetY)} ${px(v.blur)} ${px(v.spread)} ${v.color}`]];
    case 'transition':
      return [
        [cssVar(t.path, 'duration'), px(v.duration)],
        [cssVar(t.path, 'delay'), px(v.delay)],
        [cssVar(t.path, 'timing-function'), bezier(v.timingFunction)],
      ];
    default:
      throw new Error(`Unknown token type ${t.type} (${t.path.join('.')}).`);
  }
}

const block = (selector, tokens) =>
  `${selector} {\n${tokens.flatMap(cssDecls).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;

// Tokens a density replaces (SYS-08), for every density: [[token components read, token with the density's value]].
// density.<density>.control.<size>.height → size.control.<size>.height, .paddingX → space.control.<size>.paddingX.
export function densityTokens() {
  const out = {};
  for (const t of flattenTokens(loadTokens('light'))) {
    const [root, density, group, size, prop] = t.path;
    if (root !== 'density' || group !== 'control') continue;
    (out[density] ??= []).push([`${prop === 'height' ? 'size' : 'space'}.control.${size}.${prop}`, t.path.join('.')]);
  }
  return out;
}

export function tokensCss() {
  const byMode = Object.fromEntries(MODES.map((m) => [m, flattenTokens(loadTokens(m))]));
  const scheme = { light: 'light', dark: 'dark', highContrast: 'light' };
  let css = `/* ${GENERATED_HEADER('build/tokens')} */\n`;
  css += `@layer mf-reset, mf-base, mf-variants, mf-states;\n\n`;
  // :root has every token of the default mode, light. The data-theme attribute selects the mode (SYS-01 ThemeProvider)
  // and sets only the tokens that differ between modes, so a theme nested in a DensityProvider keeps its density.
  css += block(':root', byMode.light).replace('{\n', `{\n  color-scheme: light;\n`);
  const value = (m) => new Map(byMode[m].map((t) => [t.path.join('.'), JSON.stringify(t.value)]));
  const values = MODES.map(value);
  const varies = (t) => values.some((v) => v.get(t.path.join('.')) !== values[0].get(t.path.join('.')));
  for (const m of MODES) {
    css += '\n' + block(`[data-theme="${m}"]`, byMode[m].filter(varies)).replace('{\n', `{\n  color-scheme: ${scheme[m]};\n`);
  }
  // The data-density attribute puts the control sizes of another density in place (SYS-08 DensityProvider).
  for (const [density, pairs] of Object.entries(densityTokens())) {
    css += `\n[data-density="${density}"] {\n${pairs.map(([to, from]) => `  ${cssVar(to.split('.'))}: var(${cssVar(from.split('.'))});`).join('\n')}\n}\n`;
  }
  return css;
}

// --- Swift --------------------------------------------------------------

const SWIFT_TYPES = {
  color: 'Color',
  dimension: 'CGFloat',
  duration: 'Double',
  number: 'Double',
  fontWeight: 'Font.Weight',
  string: 'String',
  fontFamily: '[String]',
  cubicBezier: 'MorphicalBezier',
  typography: 'MorphicalTypography',
  focusRing: 'MorphicalFocusRing',
  shadow: 'MorphicalShadow',
  transition: 'MorphicalTransitionToken',
};

const num = (n) => (Number.isInteger(n) ? `${n}` : `${n}`);
const swiftWeight = (w) =>
  ({ 100: '.ultraLight', 200: '.thin', 300: '.light', 400: '.regular', 500: '.medium', 600: '.semibold', 700: '.bold', 800: '.heavy', 900: '.black' })[w] ??
  '.regular';
const swiftColor = (hex) => `Color(hex: 0x${hex.slice(1, 7)}, alpha: ${hex.length === 9 ? num(Math.round((parseInt(hex.slice(7), 16) / 255) * 1000) / 1000) : '1'})`;
const seconds = (d) => (d.unit === 'ms' ? num(d.value / 1000) : num(d.value));
const dim = (d) => num(d.value);

function swiftValue(t) {
  const v = t.value;
  switch (t.type) {
    case 'color': return swiftColor(v);
    case 'dimension': return dim(v);
    case 'duration': return seconds(v);
    case 'number': return num(v);
    case 'fontWeight': return swiftWeight(v);
    case 'string': return JSON.stringify(v);
    case 'fontFamily': return `[${v.map((f) => JSON.stringify(f)).join(', ')}]`;
    case 'cubicBezier': return `MorphicalBezier(${v.map(num).join(', ')})`;
    case 'typography':
      return `MorphicalTypography(fontFamily: [${v.fontFamily.map((f) => JSON.stringify(f)).join(', ')}], size: ${dim(v.fontSize)}, weight: ${swiftWeight(v.fontWeight)}, lineHeight: ${num(v.lineHeight)}, letterSpacing: ${dim(v.letterSpacing)})`;
    case 'focusRing':
      return `MorphicalFocusRing(color: ${swiftColor(v.color)}, width: ${dim(v.width)}, offset: ${dim(v.offset)})`;
    case 'shadow':
      return `MorphicalShadow(color: ${swiftColor(v.color)}, x: ${dim(v.offsetX)}, y: ${dim(v.offsetY)}, blur: ${dim(v.blur)}, spread: ${dim(v.spread)})`;
    case 'transition':
      return `MorphicalTransitionToken(duration: ${seconds(v.duration)}, delay: ${seconds(v.delay)}, curve: MorphicalBezier(${v.timingFunction.map(num).join(', ')}))`;
    default:
      throw new Error(`Unknown token type ${t.type}.`);
  }
}

// Swift identifier: color.palette.primary.50 → colorPalettePrimary50
export const swiftName = (p) => {
  const n = camel(p);
  return /^[0-9]/.test(n) ? `_${n}` : n;
};

export function tokensSwift() {
  const byMode = Object.fromEntries(MODES.map((m) => [m, flattenTokens(loadTokens(m))]));
  const light = byMode.light;
  for (const m of MODES) {
    const a = light.map((t) => t.path.join('.')).join('|');
    const b = byMode[m].map((t) => t.path.join('.')).join('|');
    if (a !== b) throw new Error(`Mode ${m} has a different token set than light.`);
  }
  const names = light.map((t) => swiftName(t.path));
  if (new Set(names).size !== names.length) throw new Error('Token name collision in Swift.');

  let s = `// ${GENERATED_HEADER('build/tokens')}\nimport SwiftUI\n\n`;
  s += `public enum MorphicalMode: String, CaseIterable, Sendable { ${MODES.map((m) => `case ${m}`).join('; ')} }\n\n`;
  s += `public struct MorphicalTokens: Sendable {\n`;
  for (const [i, t] of light.entries()) s += `  public let ${names[i]}: ${SWIFT_TYPES[t.type]}\n`;
  s += `\n  public static func forMode(_ mode: MorphicalMode) -> MorphicalTokens {\n    switch mode {\n`;
  for (const m of MODES) s += `    case .${m}: return .${m}\n`;
  s += `    }\n  }\n`;
  for (const m of MODES) {
    s += `\n  public static let ${m} = MorphicalTokens(\n`;
    s += byMode[m].map((t, i) => `    ${names[i]}: ${swiftValue(t)}`).join(',\n');
    s += `\n  )\n`;
  }
  s += `}\n`;
  return s;
}

export function generateTokens() {
  return [
    writeFile('packages/react/src/generated/tokens.css', tokensCss()),
    writeFile('packages/swiftui/Sources/Morphical/Generated/MorphicalTokens.swift', tokensSwift()),
  ];
}
