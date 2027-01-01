#!/usr/bin/env node
// Reference engine: seed + recipes → token set for each mode (D1: deterministic, no LLM).
//
//   node tools/derive-tokens.mjs [--seed brand/seed.yaml] [--recipes core/tokens/recipes.yaml]
//                                [--specs core/components] [--out build/tokens]
//
// Output: <out>/<brand>/<mode>.json (W3C DTCG structure: $type/$value, aliases in $extensions)
// Checks: contrast and the separation of neighboring series colors (recipes.checks), token references from component specs.
// Exit code 1 on a seed error, unresolved alias, contrast failure or missing token.

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
// Command line paths are relative to the current folder (use from a project, D9), defaults to the repository.
const arg = (k, def) => (args[k] ? path.resolve(args[k]) : path.join(ROOT, def));
const SEED = arg('seed', 'brand/seed.yaml');
const RECIPES = arg('recipes', 'core/tokens/recipes.yaml');
const SPECS = arg('specs', 'core/components');
const OUT = arg('out', 'build/tokens');
const MODE_KEYS = new Set(['light', 'dark', 'highContrast', 'default']);
const errors = [];
const isModeObj = (o) => o && typeof o === 'object' && !Array.isArray(o) && !('fn' in o) && Object.keys(o).length > 0 && Object.keys(o).every((k) => MODE_KEYS.has(k));
const isAlias = (s) => typeof s === 'string' && /^\{[A-Za-z$][\w$.-]*\}$/.test(s);   // not a JSON text in a scenario

// ── Colors: sRGB ↔ OKLCH, contrast ──────────────────────────────
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function parseHex(hex) {
  const h = hex.slice(1);
  const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}
const hex2 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0').toUpperCase();
const toHex = ({ r, g, b, a = 1 }) => `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a) : ''}`;
function hexToOklch(hex) {
  const { r, g, b } = parseHex(hex);
  const [R, G, B] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, Bb), H: (Math.atan2(Bb, A) * 180) / Math.PI };
}
function oklchToLinear({ L, C, H }) {
  const A = C * Math.cos((H * Math.PI) / 180), Bb = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * Bb) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * Bb) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * Bb) ** 3;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}
const inGamut = ({ r, g, b }) => [r, g, b].every((v) => v >= -1e-6 && v <= 1 + 1e-6);
function oklchToHex(c) {
  // Outside the sRGB gamut chroma is reduced (hue and lightness stay).
  let lo = 0, hi = c.C, lin = oklchToLinear(c);
  if (!inGamut(lin)) {
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; inGamut(oklchToLinear({ ...c, C: mid })) ? (lo = mid) : (hi = mid); }
    lin = oklchToLinear({ ...c, C: lo });
  }
  return toHex({ r: fromLin(lin.r), g: fromLin(lin.g), b: fromLin(lin.b) });
}
function composite(fgHex, bgHex) {
  const f = parseHex(fgHex), b = parseHex(bgHex);
  return toHex({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a) });
}
const luminance = (hex) => { const { r, g, b } = parseHex(hex); return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b); };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ── Loading and validating the seed ─────────────────────────────
const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
const seed = readYaml(SEED);
const recipes = readYaml(RECIPES);
{
  const ajv = new Ajv2020({ allErrors: true, useDefaults: true, strict: true, strictRequired: false, allowUnionTypes: true });
  const validate = ajv.compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'core/schema/seed.schema.json'), 'utf8')));
  if (!validate(seed)) {
    for (const e of validate.errors) console.error(`seed ${e.instancePath || '/'} ${e.message}`);
    process.exit(1);
  }
}
seed.color.info ??= seed.color.primary;
seed.color.accent ??= seed.color.primary;
// Heading font: without display the same as text (sans).
seed.typography.fontFamily.display ??= seed.typography.fontFamily.sans;
const getPath = (obj, p) => p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

// ── Palettes ────────────────────────────────────────────────────
const raw = new Map(); // path → { type, node, rule }
const warnings = [];
const { steps: STEPS, lightness: LT, chroma: CT } = recipes.palette;
const nearestStep = (L) => STEPS.slice(1, -1).reduce((a, s) => (Math.abs(LT[s] - L) < Math.abs(LT[a] - L) ? s : a));
function anchorOf(name, v) {
  const hex = (typeof v === 'string' ? v : v.value).slice(0, 7).toUpperCase();
  const lch = hexToOklch(hex);
  let step = typeof v === 'object' ? v.anchorStep : undefined;
  if (step === 'auto') step = nearestStep(lch.L);
  return { name, hex, ...lch, step };
}
function paletteOf(a) {
  // Without anchorStep: fixed lightness from the table. With anchorStep: lightness is remapped piecewise linearly so that
  // step anchorStep has the anchor's lightness and the ends (50, 950) stay. The mapping is monotonic,
  // so the order of steps does not break; checks guard the contrast.
  const L = { ...LT };
  if (a.step != null) {
    const [first, last] = [STEPS[0], STEPS.at(-1)];
    if (!(a.L < LT[first] && a.L > LT[last])) {
      errors.push(`color.${a.name}: lightness of ${a.hex} (L ${a.L.toFixed(3)}) is outside the palette range, anchorStep cannot be used`);
      return STEPS.map((s) => [s, oklchToHex({ L: LT[s], C: a.C * CT[s], H: a.H })]);
    }
    const Lk = LT[a.step], delta = a.L - Lk;
    for (const s of STEPS) {
      const w = s === a.step ? 1 : s < a.step ? (LT[first] - LT[s]) / (LT[first] - Lk) : (LT[s] - LT[last]) / (Lk - LT[last]);
      L[s] = LT[s] + delta * w;
    }
    const near = nearestStep(a.L);
    if (near !== a.step && Math.abs(delta) > 0.06) {
      warnings.push(`color.${a.name}: anchorStep ${a.step} shifts the palette lightness by ${delta.toFixed(3)}; the lightness of ${a.hex} best matches step ${near}`);
    }
  }
  const cNorm = a.step != null ? CT[a.step] : 1;
  return STEPS.map((s) => [s, s === a.step ? a.hex : oklchToHex({ L: L[s], C: (a.C * CT[s]) / cNorm, H: a.H })]);
}
const anchors = ['primary', 'danger', 'success', 'warning', 'info', 'accent'].map((n) => anchorOf(n, seed.color[n]));
const primary = anchors[0];
anchors.push(typeof seed.color.neutral === 'string'
  ? anchorOf('neutral', seed.color.neutral)
  : { name: 'neutral', hex: null, L: primary.L, C: seed.color.neutral?.chroma ?? 0.015, H: primary.H });
for (const a of anchors) {
  for (const [step, hex] of paletteOf(a)) raw.set(`color.palette.${a.name}.${step}`, { type: 'color', node: hex, rule: 'palette' });
}

// ── Applying rules ──────────────────────────────────────────────
function expandEach(each) {
  if (!each) return [{}];
  if (each === 'intents') return Object.entries(recipes.intents).map(([intent, palette]) => ({ intent, palette }));
  let out = [{}];
  for (const [k, vals] of Object.entries(each)) {
    const list = vals === '$intents' ? Object.keys(recipes.intents) : vals;
    out = out.flatMap((b) => list.map((v) => ({ ...b, [k]: v, ...(vals === '$intents' ? { palette: recipes.intents[v] } : {}) })));
  }
  return out;
}
const VAR = /\$([a-zA-Z][a-zA-Z0-9]*)/g;
function substStr(s, b) {
  const whole = s.match(/^\$([a-zA-Z][a-zA-Z0-9]*)$/);
  if (whole && whole[1] !== 'seed' && whole[1] in b) return b[whole[1]];
  const replaced = s.replace(VAR, (m, n) => (n !== 'seed' && n in b ? String(b[n]) : m));
  if (replaced.startsWith('$seed.')) {
    const v = getPath(seed, replaced.slice(6));
    if (v === undefined) errors.push(`seed: missing value ${replaced}`);
    return v;
  }
  return replaced;
}
function bind(node, b) {
  if (typeof node === 'string') return substStr(node, b);
  if (Array.isArray(node)) return node.map((n) => bind(n, b));
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, bind(v, b)]));
  return node;
}
recipes.rules.forEach((rule, i) => {
  for (const b of expandEach(rule.each)) {
    for (const [k, v] of Object.entries(rule.set)) raw.set(String(substStr(k, b)), { type: rule.type, node: bind(v, b), rule: i });
  }
});
for (const [p, v] of Object.entries(seed.overrides ?? {})) {
  const prev = raw.get(p);
  if (!prev) { errors.push(`overrides: token ${p} neexistuje`); continue; }
  // Overriding only some modes keeps the recipe value for the others.
  const node = v && typeof v === 'object'
    ? Object.fromEntries(seed.modes.map((m) => [m, v[m] ?? (isModeObj(prev.node) ? (prev.node[m] ?? prev.node.default) : prev.node)]))
    : v;
  raw.set(p, { type: prev.type, node, rule: 'override' });
}

// ── Evaluation per mode ─────────────────────────────────────────

function makeResolver(mode) {
  const memo = new Map();
  function lookup(p, stack) {
    if (raw.has(p)) return resolve(p, stack);
    const i = p.lastIndexOf('.'); // field of a composite token, e.g. focus.ring.default.color
    if (i > 0 && raw.has(p.slice(0, i))) {
      const v = resolve(p.slice(0, i), stack);
      if (v && typeof v === 'object' && p.slice(i + 1) in v) return v[p.slice(i + 1)];
    }
    throw new Error(`unresolved alias {${p}} (from ${stack.at(-1) ?? '?'})`);
  }
  function pickMode(node, p) {
    if (!isModeObj(node)) return node;
    if (mode in node) return node[mode];
    if ('default' in node) return node.default;
    throw new Error(`${p}: missing value for mode ${mode}`);
  }
  function evalNode(node, stack) {
    node = pickMode(node, stack.at(-1));
    if (isAlias(node)) return lookup(node.slice(1, -1), stack);
    if (Array.isArray(node)) return node.map((n) => evalNode(n, stack));
    if (node && typeof node === 'object') {
      if ('fn' in node) return callFn(node, stack);
      return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, evalNode(v, stack)]));
    }
    return node;
  }
  function callFn(node, stack) {
    const ev = (n) => evalNode(n, stack);
    switch (node.fn) {
      case 'choose': {
        let v = node.values;
        for (const key of [].concat(node.by)) {
          const k = ev(key);
          if (!v || !(k in v)) throw new Error(`choose: value ${k} is not in the table (${stack.at(-1)})`);
          v = v[k];
        }
        return ev(v);
      }
      case 'grid': return ev(node.units) * recipes.grid;
      case 'typeScale': return Math.round(seed.typography.baseSize * seed.typography.scaleRatio ** ev(node.step));
      case 'alpha': { const c = parseHex(ev(node.color)); return toHex({ ...c, a: ev(node.amount) }); }
      // A color at a given OKLCH lightness and chroma, with the hue of another color shifted by degrees (data-viz series).
      case 'oklch': { const h = hexToOklch(ev(node.hueFrom)).H + (ev(node.hueShift) ?? 0); return oklchToHex({ L: ev(node.lightness), C: ev(node.chroma), H: ((h % 360) + 360) % 360 }); }
      case 'pickContrast': {
        const bg = ev(node.bg), min = node.min ?? 4.5;
        const cands = node.candidates.map(ev);
        return cands.find((c) => contrast(c, bg) >= min) ?? cands.reduce((a, c) => (contrast(c, bg) > contrast(a, bg) ? c : a));
      }
      default: throw new Error(`unknown function ${node.fn}`);
    }
  }
  function resolve(p, stack = []) {
    if (memo.has(p)) return memo.get(p);
    if (stack.includes(p)) throw new Error(`alias cycle: ${[...stack, p].join(' → ')}`);
    const v = evalNode(raw.get(p).node, [...stack, p]);
    memo.set(p, v);
    return v;
  }
  return { resolve, evalNode: (n) => evalNode(n, ['<check>']) };
}

// ── Output format (DTCG) ────────────────────────────────────────
const DIM_FIELDS = new Set(['fontSize', 'letterSpacing', 'offsetX', 'offsetY', 'blur', 'spread', 'width', 'offset']);
const DUR_FIELDS = new Set(['duration', 'delay']);
const fmtField = (k, v) => (typeof v === 'number' && DIM_FIELDS.has(k) ? { value: v, unit: 'px' } : typeof v === 'number' && DUR_FIELDS.has(k) ? { value: v, unit: 'ms' } : v);
function fmt(type, v) {
  if (type === 'dimension') return { value: v, unit: 'px' };
  if (type === 'duration') return { value: v, unit: 'ms' };
  if (v && typeof v === 'object' && !Array.isArray(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fmtField(k, x)]));
  return v;
}
function setDeep(obj, p, val) {
  const keys = p.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k] ??= {};
  o[keys.at(-1)] = val;
}

// ── Checks ──────────────────────────────────────────────────────
const textMin = (mode) => (mode === 'highContrast' || seed.contrast === 'AAA' ? 7 : 4.5);
function checkContrast(mode, r) {
  const results = [];
  for (const c of recipes.checks?.contrast ?? []) {
    for (const b of expandEach(c.each)) {
      const fg = r.evalNode(bind(c.fg, b));
      const over = c.over ? r.evalNode(bind(c.over, b)) : null;
      for (const bgNode of c.bg) {
        let bg = r.evalNode(bind(bgNode, b));
        if (over) bg = composite(bg, over);
        else if (parseHex(bg).a < 1) bg = composite(bg, r.evalNode('{color.bg.default}'));
        const fgSolid = parseHex(fg).a < 1 ? composite(fg, bg) : fg;
        const min = c.level === 'text' ? textMin(mode) : 3;
        const ratio = contrast(fgSolid, bg);
        results.push({ fg: bind(c.fg, b), bg: bind(bgNode, b), ratio, min, ok: ratio >= min });
      }
    }
  }
  return results;
}
// Machado, Oliveira and Fernandes (2009), severity 1.0, applied to linear sRGB.
const DEFICIENCY = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
function oklabOf(hex, kind) {
  const c = parseHex(hex);
  let v = [toLin(c.r), toLin(c.g), toLin(c.b)];
  if (kind) v = DEFICIENCY[kind].map((row) => Math.min(1, Math.max(0, row[0] * v[0] + row[1] * v[1] + row[2] * v[2])));
  const [r, g, b] = v;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Neighboring colors of a sequence that are too close, for typical vision or with a simulated color vision deficiency. */
function checkSeparation(mode, r) {
  for (const c of recipes.checks?.separation ?? []) {
    const items = expandEach(c.each).map((b) => ({ ref: bind(c.tokens, b), hex: r.evalNode(bind(c.tokens, b)) }));
    for (let i = 1; i < items.length; i++) {
      for (const kind of [null, ...Object.keys(DEFICIENCY)]) {
        const [a, b] = [oklabOf(items[i - 1].hex, kind), oklabOf(items[i].hex, kind)];
        const distance = 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const min = kind ? c.deficient : c.typical;
        if (distance < min) warnings.push(`[${mode}] ${items[i - 1].ref} and ${items[i].ref} are close${kind ? ` with ${kind}` : ''}: ${distance.toFixed(1)} < ${min}`);
      }
    }
  }
}
function collectSpecRefs() {
  // References {…} from component specs; $prop expands over all values of the enum prop.
  if (!fs.existsSync(SPECS)) return [];
  const refs = [];
  for (const f of fs.readdirSync(SPECS).filter((n) => /\.ya?ml$/.test(n))) {
    const spec = readYaml(path.join(SPECS, f));
    const walk = (n) => {
      if (isAlias(n)) {
        let paths = [n.slice(1, -1)];
        for (const [, v] of n.matchAll(VAR)) {
          const vals = spec.props?.[v]?.values;
          if (!vals) { errors.push(`${f}: ${n} uses $${v}, but prop ${v} is not an enum`); return; }
          paths = paths.flatMap((p) => vals.map((x) => p.replace(`$${v}`, x)));
        }
        paths.forEach((p) => refs.push({ file: f, ref: n, path: p }));
      } else if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') Object.values(n).forEach(walk);
    };
    walk(spec);
  }
  return refs;
}

// ── Run ─────────────────────────────────────────────────────────
for (const [fnd, groups] of Object.entries(recipes.covers ?? {})) {
  for (const g of groups) {
    if (g === '$modes') continue;
    if (![...raw.keys()].some((p) => p === g || p.startsWith(`${g}.`))) errors.push(`covers: ${fnd} references group ${g}, which has no tokens`);
  }
}
const specRefs = collectSpecRefs();
const outDir = path.join(OUT, seed.brand.id);
fs.mkdirSync(outDir, { recursive: true });
const summary = [];
for (const mode of seed.modes) {
  const r = makeResolver(mode);
  const tree = {};
  let count = 0;
  for (const [p, entry] of raw) {
    try {
      const value = r.resolve(p);
      const node = pickModeForAlias(entry.node, mode);
      const token = { $type: entry.type, $value: fmt(entry.type, value) };
      if (isAlias(node)) token.$extensions = { 'dev.morphical': { alias: node } };
      setDeep(tree, p, token);
      count++;
    } catch (e) { errors.push(`[${mode}] ${e.message}`); }
  }
  fs.writeFileSync(path.join(outDir, `${mode}.json`), JSON.stringify(tree, null, 2) + '\n');

  const contrastResults = (() => { try { return checkContrast(mode, r); } catch (e) { errors.push(`[${mode}] contrast: ${e.message}`); return []; } })();
  const failed = contrastResults.filter((x) => !x.ok);
  failed.forEach((x) => errors.push(`[${mode}] contrast ${x.ratio.toFixed(2)} < ${x.min}: ${x.fg} on ${x.bg}`));

  try { checkSeparation(mode, r); } catch (e) { errors.push(`[${mode}] separation: ${e.message}`); }

  const missing = specRefs.filter((x) => { try { r.evalNode(`{${x.path}}`); return false; } catch { return true; } });
  missing.forEach((x) => errors.push(`[${mode}] ${x.file}: token ${x.path} (from ${x.ref}) does not exist`));

  const worst = contrastResults.reduce((a, x) => (!a || x.ratio / x.min < a.ratio / a.min ? x : a), null);
  summary.push(`${mode.padEnd(13)} ${String(count).padStart(4)} tokens · contrast ${contrastResults.length - failed.length}/${contrastResults.length} OK` +
    (worst ? ` (tightest ${worst.ratio.toFixed(2)}/${worst.min}: ${worst.fg} on ${worst.bg})` : '') +
    ` · spec references ${specRefs.length - missing.length}/${specRefs.length}`);
}
function pickModeForAlias(node, mode) {
  return isModeObj(node) ? (node[mode] ?? node.default) : node;
}

console.log(`brand ${seed.brand.id} → ${path.relative(process.cwd(), outDir)}/`);
summary.forEach((s) => console.log('  ' + s));
warnings.forEach((w) => console.warn('  ⚠ ' + w));
if (errors.length) {
  console.error(`\n${errors.length} errors:`);
  [...new Set(errors)].forEach((e) => console.error('  ✗ ' + e));
  process.exit(1);
}
console.log('OK');
