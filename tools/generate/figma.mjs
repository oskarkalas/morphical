// Figma target (D5, role 2): Plugin API scripts (build/figma/*.js) from specs and tokens.
// A script runs through the Figma MCP (use_figma) and is idempotent: it looks up collections, variables, styles and components
// by name and updates them, it duplicates nothing. Nothing is edited by hand in Figma (D3).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CTX, MODES, loadTokens, loadSpecs, inputHash, cssVar, writeFile, GENERATED_HEADER, illustrations } from './lib.mjs';
import { iconSet, svgNodes } from './icons.mjs';
import { VIEW_BOX } from '../icon-set.mjs';
import YAML from 'yaml';
import { MARK } from '../badge/mark.mjs';
import { LABEL, PLATFORMS, THEMES } from '../badge/badge.mjs';
import { swiftName } from './tokens.mjs';


// Code names of a variable (WEB, iOS) from its name: the same rules as cssVar and swiftName. The functions are also inlined into the script.
const COLS = ['Primitives', 'Theme', 'Dimension'];
function splitSuffix(name) {
  const p = name.split('/');
  if (p[0] === 'focus' && p.length === 4) return [p.slice(0, 3), p[3], true];
  if (p[0] === 'shadow' && p.length === 3) return [p.slice(0, 2), p[2], false];
  return [p, null, false];
}
function webOf(name) {
  const [p, suffix, keep] = splitSuffix(name);
  const parts = keep ? [...p, suffix] : p;
  return 'var(--mf-' + parts.map((x) => x.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[._\s]+/g, '-').toLowerCase()).join('-') + ')';
}
function iosOf(name) {
  const [p, suffix] = splitSuffix(name);
  let n = p.map((x, i) => { const s = x.replace(/[^A-Za-z0-9]/g, ''); return i === 0 ? s.charAt(0).toLowerCase() + s.slice(1) : s.charAt(0).toUpperCase() + s.slice(1); }).join('');
  if (/^[0-9]/.test(n)) n = '_' + n;
  return 'tokens.' + n + (suffix ? '.' + suffix : '');
}

const MODE_NAMES = { light: 'Light', dark: 'Dark', highContrast: 'High contrast' };

// Token tree including the alias ($extensions.dev.morphical.alias), which flattenTokens drops.
function walkTokens(tree) {
  const out = [];
  const walk = (node, p) => {
    if (node && typeof node === 'object' && '$value' in node) {
      const alias = node.$extensions?.['dev.morphical']?.alias;
      out.push({ path: p, type: node.$type, value: node.$value, alias: alias ? alias.slice(1, -1).split('.') : null });
      return;
    }
    for (const k of Object.keys(node)) if (!k.startsWith('$')) walk(node[k], [...p, k]);
  };
  walk(tree, []);
  return out;
}

const isPrimitive = (p) => p[0] === 'color' && ['palette', 'white', 'black', 'transparent'].includes(p[1]);
const varName = (p, suffix) => [...p, ...(suffix ? [suffix] : [])].join('/');

// Variable scope (where Figma offers it). Primitives are hidden ([]).
function scopesOf(p, suffix) {
  if (isPrimitive(p)) return [];
  const last = p[p.length - 1];
  if (p[0] === 'color') {
    if (p[1] === 'fg' || last === 'fg') return ['TEXT_FILL', 'SHAPE_FILL'];
    if (p[1] === 'border' || last === 'border') return ['STROKE_COLOR'];
    return ['FRAME_FILL', 'SHAPE_FILL'];
  }
  if (p[0] === 'focus') return suffix === 'color' ? ['STROKE_COLOR', 'EFFECT_COLOR'] : ['STROKE_FLOAT'];
  if (p[0] === 'shadow') return suffix === 'color' ? ['EFFECT_COLOR'] : ['EFFECT_FLOAT'];
  if (p[0] === 'space') return ['GAP'];
  if (p[0] === 'size') return ['WIDTH_HEIGHT'];
  if (p[0] === 'radius') return ['CORNER_RADIUS'];
  if (p[0] === 'border') return ['STROKE_FLOAT'];
  if (p[0] === 'opacity') return ['OPACITY'];
  if (p[0] === 'typography' && p[1] === 'size') return ['FONT_SIZE'];
  if (p[0] === 'typography' && p[1] === 'weight') return ['FONT_WEIGHT'];
  if (p[0] === 'typography' && p[1] === 'family') return ['FONT_FAMILY'];
  return [];
}

const px = (d) => (typeof d === 'object' ? d.value : d);

/** Variables with values per mode. A value is a number, string, hex or "@name" (alias). */
export function figmaVariables() {
  const byMode = Object.fromEntries(MODES.map((m) => [m, walkTokens(loadTokens(m))]));
  const out = [];
  byMode.light.forEach((t, i) => {
    const per = MODES.map((m) => byMode[m][i]);
    const modal = per.some((x) => JSON.stringify(x.value) !== JSON.stringify(t.value) || JSON.stringify(x.alias) !== JSON.stringify(t.alias));
    const collection = isPrimitive(t.path) ? 'Primitives' : modal || ['color', 'focus', 'border', 'opacity', 'shadow'].includes(t.path[0]) ? 'Theme' : 'Dimension';
    const add = (suffix, type, pick, web) => {
      // Figma reads a variable bound to opacity as a percentage (0–100), the token is 0–1.
      const pct = t.path[0] === 'opacity' ? (v) => (typeof v === 'number' ? Math.round(v * 1000) / 10 : v) : (v) => v;
      const values = per.map((x) => (x.alias && !suffix ? `@${varName(x.alias)}` : pct(pick(x.value))));
      out.push({ collection, name: varName(t.path, suffix), type, scopes: scopesOf(t.path, suffix), web: `var(${web})`, ios: `tokens.${swiftName(t.path)}${suffix ? '.' + suffix : ''}`, values: collection === 'Theme' ? values : [values[0]] });
    };
    switch (t.type) {
      case 'color': add(null, 'COLOR', (v) => v, cssVar(t.path)); break;
      case 'dimension': add(null, 'FLOAT', px, cssVar(t.path)); break;
      case 'number': case 'fontWeight': add(null, 'FLOAT', (v) => v, cssVar(t.path)); break;
      case 'fontFamily': add(null, 'STRING', (v) => v[0], cssVar(t.path)); break;
      case 'string': add(null, 'STRING', (v) => v, cssVar(t.path)); break;
      case 'focusRing':
        add('color', 'COLOR', (v) => v.color, cssVar(t.path, 'color'));
        add('width', 'FLOAT', (v) => px(v.width), cssVar(t.path, 'width'));
        add('offset', 'FLOAT', (v) => px(v.offset), cssVar(t.path, 'offset'));
        break;
      case 'shadow':
        for (const [s, k] of [['color', 'color'], ['x', 'offsetX'], ['y', 'offsetY'], ['blur', 'blur'], ['spread', 'spread']])
          add(s, s === 'color' ? 'COLOR' : 'FLOAT', (v) => (s === 'color' ? v[k] : px(v[k])), cssVar(t.path));
        break;
      default: break; // typography → text styles, motion → no counterpart in Figma
    }
  });
  return out;
}

/** Text styles from composite typography tokens. */
export function figmaTextStyles() {
  return walkTokens(loadTokens('light'))
    .filter((t) => t.type === 'typography')
    .map((t) => ({
      name: t.path.slice(1).join('/'),
      family: t.value.fontFamily[0],
      size: px(t.value.fontSize),
      weight: t.value.fontWeight,
      lineHeight: t.value.lineHeight,
      letterSpacing: px(t.value.letterSpacing),
      web: `var(${cssVar(t.path, 'font-size')})`,
    }));
}

const TOKENS_RUNTIME = String.raw`
const hex = (h) => { const n = h.replace('#', ''); const c = (i) => parseInt(n.slice(i, i + 2), 16) / 255;
  return { r: c(0), g: c(2), b: c(4), a: n.length > 6 ? c(6) : 1 }; };
const WEIGHT = { 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold' };
const cols = {};
const existing = await figma.variables.getLocalVariableCollectionsAsync();
for (const [name, modes] of Object.entries(COLLECTIONS)) {
  let c = existing.find((x) => x.name === name) || figma.variables.createVariableCollection(name);
  modes.forEach((m, i) => { if (c.modes[i]) { if (c.modes[i].name !== m) c.renameMode(c.modes[i].modeId, m); } else c.addMode(m); });
  cols[name] = c;
}
const all = await figma.variables.getLocalVariablesAsync();
const byName = {};
for (const v of all) byName[v.variableCollectionId + '|' + v.name] = v;
const vars = {};
let created = 0;
const TYPES = { C: 'COLOR', F: 'FLOAT', S: 'STRING' };
for (const [ci, name, t, si] of VARS) {
  const c = cols[COLS[ci]];
  const type = TYPES[t];
  let v = byName[c.id + '|' + name];
  if (v && v.resolvedType !== type) { v.remove(); v = null; }
  if (!v) { v = figma.variables.createVariable(name, c, type); created++; }
  v.scopes = JSON.parse(SCOPES[si]);
  v.setVariableCodeSyntax('WEB', webOf(name));
  v.setVariableCodeSyntax('iOS', iosOf(name));
  vars[name] = v;
}
for (const [ci, name, t, , values] of VARS) {
  const c = cols[COLS[ci]];
  const type = TYPES[t];
  values.forEach((val, i) => {
    const modeId = c.modes[i].modeId;
    let x = val;
    if (typeof val === 'string' && val.startsWith('@')) x = { type: 'VARIABLE_ALIAS', id: vars[val.slice(1)].id };
    else if (type === 'COLOR') x = hex(val);
    vars[name].setValueForMode(modeId, x);
  });
}
const textStyles = await figma.getLocalTextStylesAsync();
const fallbacks = [];
for (const s of TEXT) {
  // Font from the token; when Figma does not have it, Inter as a fallback (reported in the result).
  let font = { family: s.family, style: WEIGHT[s.weight] };
  try { await figma.loadFontAsync(font); } catch (e) { fallbacks.push(s.name + ': ' + s.family); font = { family: 'Inter', style: WEIGHT[s.weight] }; await figma.loadFontAsync(font); }
  const st = textStyles.find((x) => x.name === s.name) || figma.createTextStyle();
  st.name = s.name;
  st.fontName = font;
  st.fontSize = s.size;
  st.lineHeight = { unit: 'PERCENT', value: Math.round(s.lineHeight * 1000) / 10 };
  st.letterSpacing = { unit: 'PIXELS', value: s.letterSpacing };
  st.description = 'Token typography.' + s.name.replace(/\//g, '.') + ' (' + s.web + ')';
}
const effectStyles = await figma.getLocalEffectStylesAsync();
for (const name of SHADOWS) {
  const st = effectStyles.find((x) => x.name === name) || figma.createEffectStyle();
  st.name = name;
  let e = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.1 }, offset: { x: 0, y: 0 }, radius: 0, spread: 0, visible: true, blendMode: 'NORMAL' };
  e = figma.variables.setBoundVariableForEffect(e, 'color', vars[name + '/color']);
  e = figma.variables.setBoundVariableForEffect(e, 'offsetX', vars[name + '/x']);
  e = figma.variables.setBoundVariableForEffect(e, 'offsetY', vars[name + '/y']);
  e = figma.variables.setBoundVariableForEffect(e, 'radius', vars[name + '/blur']);
  e = figma.variables.setBoundVariableForEffect(e, 'spread', vars[name + '/spread']);
  st.effects = [e];
}
return {
  collections: Object.fromEntries(Object.entries(cols).map(([k, c]) => [k, { id: c.id, modes: c.modes.map((m) => m.name), vars: c.variableIds.length }])),
  variables: VARS.length, created, textStyles: TEXT.length, effectStyles: SHADOWS.length, fallbacks,
};
`;

export function figmaTokensScript() {
  const vars = figmaVariables();
  const shadows = [...new Set(vars.filter((v) => v.name.startsWith('shadow/')).map((v) => v.name.split('/').slice(0, 2).join('/')))];
  const collections = { Primitives: ['Value'], Theme: MODES.map((m) => MODE_NAMES[m]), Dimension: ['Value'] };
  const scopeSets = [...new Set(vars.map((v) => JSON.stringify(v.scopes)))];
  // The script derives code names from the variable name; check that the derivation matches the token generator.
  for (const v of vars) if (webOf(v.name) !== v.web || iosOf(v.name) !== v.ios) throw new Error(`Figma: code name of ${v.name} does not match (${webOf(v.name)} / ${iosOf(v.name)}).`);
  return `// ${GENERATED_HEADER('tokens → Figma variables, text and effect styles')}\n` +
    `const COLLECTIONS = ${JSON.stringify(collections)};\n` +
    `const COLS = ${JSON.stringify(COLS)};\n${splitSuffix}\n${webOf}\n${iosOf}\n` +
    `const SCOPES = ${JSON.stringify(scopeSets)};\n` +
    `const VARS = [\n${vars.map((v) => JSON.stringify([COLS.indexOf(v.collection), v.name, v.type[0], scopeSets.indexOf(JSON.stringify(v.scopes)), v.values])).join(',\n')}\n];\n` +
    `const TEXT = ${JSON.stringify(figmaTextStyles())};\n` +
    `const SHADOWS = ${JSON.stringify(shadows)};\n` + TOKENS_RUNTIME;
}

// Reverse import of tokens: compares variables and text styles in Figma with token values, changes nothing.
const TOKENS_IMPORT_RUNTIME = String.raw`
const mfHex = (c, a) => '#' + [c.r, c.g, c.b, ...(a !== undefined && a < 1 ? [a] : [])].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const mfNum = (x) => Math.round(x * 100) / 100;
/** Variables and text styles in Figma against token values (VARS, TEXT from the tokens script). */
async function mfImportTokens() {
  const cols = {};
  for (const c of await figma.variables.getLocalVariableCollectionsAsync()) cols[c.name] = c;
  const all = await figma.variables.getLocalVariablesAsync();
  const byKey = new Map(all.map((v) => [v.variableCollectionId + '|' + v.name, v]));
  const byId = new Map(all.map((v) => [v.id, v]));
  const res = { diffs: [], missing: [], extra: [], text: [] };
  const known = new Set();
  const norm = (x) => (typeof x === 'number' ? mfNum(x) : typeof x === 'string' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(x) ? x.toUpperCase().replace(/^(#[0-9A-F]{6})FF$/, '$1') : x);
  for (const [ci, name, , , values] of VARS) {
    const c = cols[COLS[ci]];
    const v = c && byKey.get(c.id + '|' + name);
    known.add(name);
    if (!v) { res.missing.push(name); continue; }
    values.forEach((want, i) => {
      const mode = c.modes[i];
      let have = v.valuesByMode[mode.modeId];
      if (have && typeof have === 'object' && have.type === 'VARIABLE_ALIAS') have = '@' + (byId.get(have.id) ? byId.get(have.id).name : have.id);
      else if (have && typeof have === 'object' && 'r' in have) have = mfHex(have, have.a);
      if (norm(have) !== norm(want)) res.diffs.push({ name, collection: COLS[ci], mode: mode.name, tokens: want, figma: norm(have) });
    });
  }
  for (const v of all) if (COLS.some((n) => cols[n] && cols[n].id === v.variableCollectionId) && !known.has(v.name)) res.extra.push(v.name);
  const styles = await figma.getLocalTextStylesAsync();
  const WEIGHT = { 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold' };
  for (const t of TEXT) {
    const s = styles.find((x) => x.name === t.name);
    if (!s) { res.text.push({ name: t.name, prop: 'style', tokens: 'yes', figma: 'missing' }); continue; }
    const lh = s.lineHeight.unit === 'PERCENT' ? mfNum(s.lineHeight.value / 100) : s.lineHeight.unit === 'PIXELS' ? mfNum(s.lineHeight.value / s.fontSize) : 'auto';
    const cmp = [['size', t.size, s.fontSize], ['weight', WEIGHT[t.weight], s.fontName.style], ['lineHeight', mfNum(t.lineHeight), lh], ['letterSpacing', t.letterSpacing, s.letterSpacing.value]];
    for (const [p, want, have] of cmp) if (norm(want) !== norm(have)) res.text.push({ name: t.name, prop: p, tokens: want, figma: norm(have) });
  }
  return res;
}

return await mfImportTokens();
`;

export function figmaTokensImportScript() {
  const vars = figmaVariables();
  return `// ${GENERATED_HEADER('Figma → tokens: comparison of variables and text styles (read only)')}\n` +
    `const COLS = ${JSON.stringify(COLS)};\n` +
    `const VARS = [\n${vars.map((v) => JSON.stringify([COLS.indexOf(v.collection), v.name, v.type[0], 0, v.values])).join(',\n')}\n];\n` +
    `const TEXT = ${JSON.stringify(figmaTextStyles())};\n` + TOKENS_IMPORT_RUNTIME;
}

export async function generateFigma() {
  const tokens = writeFile('build/figma/tokens.js', figmaTokensScript());
  const tokensImport = writeFile('build/figma/import/tokens.js', figmaTokensImportScript());
  const cover = writeFile('build/figma/cover.js', figmaCoverScript());
  const { written, report } = await generateFigmaComponents();
  return { written: [tokens, tokensImport, cover, ...written], report };
}

// --- cover -----------------------------------------------------------------------------------------------------------

// The library's cover: a "Cover" page, first in the file, with one 1920 × 960 frame (Figma's thumbnail size) that the
// script sets as the file thumbnail. The library name from the seed, under it the Morphical butterfly in Figma colors
// and "Built with Morphical": the badge's platform theme for figma (docs/brand.md), at cover size. Fixed colors, not
// the project's tokens, so the attribution looks the same in every library. Rebuilt in place on every run.
export function figmaCoverScript() {
  const seed = YAML.parse(fs.readFileSync(CTX.seedPath, 'utf8'));
  const theme = THEMES.platform.colors;
  const stops = PLATFORMS.figma.color.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  const mark = `<svg width="${MARK.width}" height="${MARK.height}" viewBox="0 0 ${MARK.width} ${MARK.height}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs><path d="${MARK.d}" fill="url(#g)"/></svg>`;
  const families = seed.typography?.fontFamily ?? {};
  const titleFont = (families.display ?? families.sans ?? ['Inter'])[0];
  const cover = { title: seed.brand?.name ?? 'Component library', titleFont, subtitle: 'Component library', label: LABEL, bg: theme.bg, fg: theme.fg, mark, markHeight: 120 };
  return `// ${GENERATED_HEADER('Figma: cover page and file thumbnail')}\nconst COVER = ${JSON.stringify(cover)};\n${COVER_RUNTIME}`;
}

const COVER_RUNTIME = String.raw`
const W = 1920, H = 960;
const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
for (const style of ['Regular', 'Semi Bold', 'Bold']) await figma.loadFontAsync({ family: 'Inter', style });
// The title in the brand's display typeface when Figma has it, Inter otherwise.
let titleFont = { family: COVER.titleFont, style: 'Bold' };
try { await figma.loadFontAsync(titleFont); } catch { titleFont = { family: 'Inter', style: 'Bold' }; }

let page = figma.root.children.find((p) => p.name === 'Cover');
if (!page) { page = figma.createPage(); page.name = 'Cover'; }
if (figma.root.children[0] !== page) figma.root.insertChild(0, page);
await page.loadAsync();
for (const n of page.children.filter((n) => n.name === 'Cover')) n.remove();

const frame = figma.createFrame();
page.appendChild(frame);
frame.name = 'Cover';
frame.resize(W, H);
frame.fills = [{ type: 'SOLID', color: rgb(COVER.bg) }];
frame.layoutMode = 'VERTICAL';
frame.primaryAxisSizingMode = 'FIXED';
frame.counterAxisSizingMode = 'FIXED';
frame.primaryAxisAlignItems = 'CENTER';
frame.counterAxisAlignItems = 'CENTER';
frame.itemSpacing = 0;

function text(chars, size, font, opacity = 1) {
  const t = figma.createText();
  t.fontName = typeof font === 'string' ? { family: 'Inter', style: font } : font;
  t.characters = chars;
  t.fontSize = size;
  t.fills = [{ type: 'SOLID', color: rgb(COVER.fg), opacity }];
  t.textAlignHorizontal = 'CENTER';
  frame.appendChild(t);
  return t;
}
const gap = (h) => { const s = figma.createFrame(); s.name = 'Gap'; s.fills = []; s.resize(1, h); frame.appendChild(s); };

const title = text(COVER.title, 144, titleFont);
title.name = 'Title';
title.letterSpacing = { unit: 'PERCENT', value: -2 };
gap(16);
text(COVER.subtitle, 40, 'Regular', 0.64).name = 'Subtitle';
gap(120);
const mark = figma.createNodeFromSvg(COVER.mark);
mark.name = 'Morphical mark';
mark.fills = [];
mark.rescale(COVER.markHeight / mark.height);
frame.appendChild(mark);
gap(28);
const label = text(COVER.label, 36, 'Regular', 0.88);
label.name = 'Built with Morphical';
const at = COVER.label.indexOf('Morphical');
label.setRangeFontName(at, COVER.label.length, { family: 'Inter', style: 'Semi Bold' });
label.hyperlink = { type: 'URL', value: 'https://morphical.io/?ref=badge' };

// File thumbnail. The Figma MCP host (use_figma) refuses this API; without a thumbnail set by hand, Figma draws the
// thumbnail from the first page, which is this cover. Otherwise: right-click the frame → Set as thumbnail.
let thumbnail = false;
try { await figma.setFileThumbnailNodeAsync(frame); thumbnail = true; } catch { /* not supported by this host */ }
return { page: page.id, frame: frame.id, created: [frame.id, title.id, mark.id, label.id], thumbnail, title: COVER.title, titleFont: titleFont.family };
`;

// --- components ------------------------------------------------------------------------------------------------------


const FIGMA_PKG = 'packages/figma';
const HEADER_RE = /@(?:morphical|morfical)-generated\s+(\S+)\s+(\S+)\s+(\S+)\s+inputs:(\S+)/;
const PAGE = 'Components';

// Scripts in dependency order (instances reference sets built earlier). One script = one page section.
export const FIGMA_GROUPS = [
  { file: '1-zaklad', section: 'Foundation', foundation: true, ids: ['PRI-15', 'FBK-08', 'PRI-07', 'PRI-10', 'TYP-04', 'FRM-03', 'FRM-04', 'OVL-06'] },
  { file: '2-akce', section: 'Actions', ids: ['ACT-01', 'ACT-02', 'ACT-09', 'TYP-05'] },
  { file: '3-formulare', section: 'Forms', ids: ['SEL-01', 'FRM-02', 'FRM-06', 'SEL-08', 'SEL-05'] },
  { file: '4-navigace-data', section: 'Navigation and data', ids: ['NAV-05', 'DAT-06', 'DAT-14'] },
  { file: '5-overlaye', section: 'Feedback and overlays', ids: ['FBK-01', 'OVL-01', 'OVL-02', 'OVL-07'] },
  // Phase 1 groups are appended after the MVP ones, so building them leaves groups 1–5 (and their instances) untouched.
  { file: '6-states-layout', section: 'States and layout', ids: ['FBK-02', 'FBK-11', 'FBK-12', 'LAY-03'] },
  { file: '7-navigation', section: 'Navigation and actions', ids: ['ACT-10', 'NAV-18', 'NAV-16', 'NAV-10', 'NAV-08', 'NAV-07'] },
  { file: '8-form-inputs', section: 'Form inputs', ids: ['FRM-10', 'FRM-22'] },
  // D2–D4 components. Sets instanced by later ones come first (ToggleButton before ToggleGroup, Tag before RemovableChip).
  { file: '9-text-status', section: 'Text and status', ids: ['TYP-06', 'TYP-07', 'TYP-09', 'DAT-08', 'DAT-03', 'FBK-14', 'FBK-05', 'FBK-09', 'MED-12'] },
  { file: '10-media-toggles', section: 'Media and toggles', ids: ['PRI-16', 'DAT-01', 'ACT-03', 'ACT-04', 'ACT-05'] },
  { file: '11-chips-selection', section: 'Chips and selection', ids: ['SEL-04', 'SEL-11', 'DAT-04', 'DAT-05', 'SEL-10'] },
  { file: '12-groups', section: 'Groups and text area', ids: ['FRM-05', 'SEL-02', 'SEL-03', 'FRM-08'] },
  { file: '13-field-variants', section: 'Field variants', ids: ['SEL-06', 'FRM-07', 'FRM-09'] },
  { file: '14-search-slider', section: 'Search and slider', ids: ['FRM-11', 'SEL-13'] },
  // D7 components.
  { file: '15-menus-trails', section: 'Menus and trails', ids: ['NAV-06', 'ACT-07'] },
  // D7–D10 components. AppShell instances Drawer (group 16) and the bars and PageHeader built before it in group 19.
  { file: '16-overlays-notices', section: 'Overlays and notices', ids: ['OVL-04', 'OVL-08', 'OVL-09', 'FBK-03'] },
  { file: '17-data-lists', section: 'Data and lists', ids: ['DAT-13', 'DAT-07', 'DAT-15', 'SEL-09'] },
  { file: '18-dates', section: 'Dates', ids: ['DTM-01', 'DTM-03', 'DTM-05'] },
  { file: '19-app-bars', section: 'App bars', ids: ['NAV-01', 'NAV-02', 'NAV-04'] },
  { file: '20-app-pages', section: 'App pages', ids: ['NAV-20', 'LAY-02', 'LAY-01'] },
  // E1 components. Figure instances Image (group 10).
  { file: '21-quotes-meters', section: 'Quotes, meters and figures', ids: ['TYP-08', 'TYP-10', 'FBK-06', 'FBK-07', 'VIZ-08', 'MED-10'] },
  // E2 components. SortableListItem uses Icon/grip (icons.js adds it to an older library), VirtualList ListItem (group 17).
  { file: '22-panes-lists', section: 'Panes and long lists', ids: ['LAY-04', 'DAT-21', 'DAT-20'] },
  // E3 components. ActionBar instances Toolbar, so it comes after it.
  { file: '23-action-bars', section: 'Split actions and bars', ids: ['ACT-06', 'ACT-08', 'ACT-11', 'ACT-12', 'ACT-14'] },
  { file: '24-results-loading', section: 'Results and loading', ids: ['FBK-04', 'FBK-10', 'FBK-13', 'FBK-17', 'SYS-04'] },
  // E4 components. TagsInput and MultiSelect instance RemovableChip (group 11), InlineEdit uses Icon/pencil (icons.js adds it to an older library).
  { file: '25-codes-amounts', section: 'Codes, phones and amounts', ids: ['FRM-12', 'FRM-13', 'FRM-14', 'FRM-15'] },
  { file: '26-tags-edits', section: 'Tags, edits and images', ids: ['FRM-16', 'SEL-07', 'FRM-18', 'FRM-23'] },
  // E5 components. Rating uses Icon/star and Icon/starFilled (icons.js), ContextMenu MenuItem (group 16), Lightbox Image (group 10).
  { file: '27-choices-ratings', section: 'Choices, ranges and ratings', ids: ['SEL-12', 'SEL-14', 'SEL-15', 'SEL-19'] },
  { file: '28-previews-sheets', section: 'Previews, sheets and lightbox', ids: ['OVL-03', 'OVL-05', 'OVL-10', 'OVL-11'] },
  // E6 components. TimePicker uses Icon/clock (icons.js) and TimeField of group 29, both pickers DateField, DatePicker (group 18) and Option.
  { file: '29-ranges-times', section: 'Ranges, times and months', ids: ['DTM-02', 'DTM-04', 'DTM-09'] },
  { file: '30-range-time-pickers', section: 'Range and time pickers', ids: ['DTM-07', 'DTM-06', 'DTM-08'] },
  // E7 components. Footer instances LinkList and Logo (group 9), NavigationMenu NavItem, Wizard Stepper (group 7), CommandPalette Kbd (group 9).
  { file: '31-site-navigation', section: 'Site navigation', ids: ['NAV-14', 'NAV-19', 'LAY-08', 'NAV-11'] },
  { file: '32-rail-wizard-commands', section: 'Rail, wizard and commands', ids: ['NAV-03', 'NAV-09', 'NAV-17'] },
  // E8 components. Prose instances List (group 9), Stat Sparkline (group 21), the others Avatar (group 10), Button and CopyButton.
  { file: '33-prose-code-stats', section: 'Prose, code and metrics', ids: ['TYP-12', 'DAT-17', 'DAT-09'] },
  { file: '34-people-activity', section: 'People, activity and trees', ids: ['DAT-02', 'COM-08', 'DAT-10', 'DAT-11', 'DAT-12'] },
  // E9 components. DataGrid instances Checkbox, IconButton and Pagination, FilterBar SearchInput, FilterChip and MenuButton, MasterDetail ListItem and BackButton.
  { file: '35-records', section: 'Records', ids: ['DAT-16', 'DAT-24', 'LAY-05'] },
  // E10 components. The charts draw the frame of ChartContainer themselves (with: its contract and builder travel along, nothing of it is
  // built again) and instance ChartLegend. Carousel uses Icon/pause (icons.js), ImageGallery Image (group 10).
  { file: '36-chart-parts', section: 'Chart parts', ids: ['VIZ-09', 'VIZ-10', 'VIZ-01'] },
  { file: '37-charts', section: 'Charts', ids: ['VIZ-02', 'VIZ-03', 'VIZ-04', 'VIZ-05'], with: ['VIZ-01'] },
  { file: '38-media', section: 'Illustrations, galleries and carousels', ids: ['MED-08', 'MED-03', 'MED-04'], illustrations: true },
  // E11 components and patterns. PromptInput and ResponseFeedback use new icons (icons.js), StreamingMessage instances Prose and ResponseFeedback. The
  // patterns are composed of instances: their words are overrides, their own texts properties.
  { file: '39-ai', section: 'AI conversation', ids: ['AIX-03', 'AIX-07', 'AIX-02', 'AIX-01'] },
  { file: '40-sign-in', section: 'Signing in', ids: ['PAT-01', 'PAT-02', 'PAT-03'] },
  { file: '41-forms-errors', section: 'Record forms, errors and confirmation', ids: ['PAT-14', 'PAT-20', 'PAT-09', 'PAT-05'] },
  { file: '42-record-pages', section: 'Record pages', ids: ['PAT-07', 'PAT-08'] },
  // F1 components. New icons share, wifiOff (icons.js); Animation instances Illustration/success (group 38), DurationInput the field parts of DateField.
  { file: '43-embeds-frames', section: 'Embeds, codes and frames', ids: ['MED-05', 'MED-06', 'MED-09', 'LAY-10'] },
  { file: '44-short-forms-sharing', section: 'Short forms, sharing and durations', ids: ['TYP-16', 'ACT-13', 'DTM-10'] },
  { file: '45-hints-presence', section: 'Hints, presence and full window', ids: ['COM-04', 'FBK-16', 'OVL-13', 'OVL-14'] },
  { file: '46-prices-calls', section: 'Link buttons, prices and announcements', ids: ['ACT-15', 'MKT-10', 'MKT-11', 'MKT-14'] },
  { file: '47-marketing-bands', section: 'Marketing sections', ids: ['MKT-01', 'MKT-02', 'MKT-06', 'MKT-08'] },
  { file: '48-customers-questions', section: 'Customers and questions', ids: ['MKT-04', 'MKT-05', 'MKT-07'] },
  // F3 components (TimeZoneSelect is a Combobox and has no set). TreeSelect instances TreeView (group 34), CartItem Icon/trash and MiniCart Icon/cart (icons.js),
  // MiniCart CartItem, PricingTable SegmentedControl (group 12) and Price (group 46).
  { file: '49-hierarchies-transfer', section: 'Hierarchies and transfer lists', ids: ['SEL-16', 'SEL-17', 'SEL-18'] },
  { file: '50-products-cart', section: 'Products and cart', ids: ['MKT-09', 'MKT-12', 'MKT-15'] },
  { file: '51-pricing-consent', section: 'Pricing and consent', ids: ['MKT-03', 'MKT-13'] },
  // F4 components: compositions of fields from the earlier groups (SearchInput, TextField, NativeSelect, Slider, ColorSwatchItem, Tab, Option).
  { file: '52-pickers', section: 'Pickers of colors, emoji and icons', ids: ['SEL-20', 'SEL-21', 'SEL-22'] },
  { file: '53-mentions-addresses', section: 'Mentions and addresses', ids: ['FRM-17', 'FRM-25'] },
  { file: '54-signatures-cropping', section: 'Signatures and cropping', ids: ['FRM-24', 'MED-11'] },
  // F5 components. Menubar instances MenuItem (group 16), MegaMenu the button of NavigationMenu (group 31); NotificationCenter needs Icon/bell (icons.js).
  { file: '55-menus-guides', section: 'Menu bars, tours and notifications', ids: ['NAV-13', 'NAV-12', 'OVL-12', 'FBK-15'] },
  { file: '56-code-data', section: 'Code and data viewers', ids: ['DAT-19', 'DAT-18'] },
  { file: '57-panels-structures', section: 'Properties, structures and comparison', ids: ['DAT-23', 'DAT-25', 'DAT-26'] },
  // F6 components. New icons bellOff, smile and tool (icons.js). MessageList instances MessageBubble and TypingIndicator (group 45), CommentThread Composer,
  // ToolCallView JSONViewer (group 56).
  { file: '58-messages', section: 'Messages and presence', ids: ['COM-07', 'COM-06', 'COM-01', 'COM-02'] },
  { file: '59-conversations', section: 'Conversations and comments', ids: ['COM-09', 'COM-03', 'COM-05'] },
  { file: '60-ai-sources', section: 'AI sources, reasoning and waiting', ids: ['AIX-04', 'AIX-10', 'AIX-05', 'AIX-09'] },
  { file: '61-ai-tools-models', section: 'AI tools and models', ids: ['AIX-06', 'AIX-08'] },
];


const figmaOn = (sc) => {
  const p = sc.platforms;
  if (!p) return true;
  if (p.only) return p.only.includes('figma');
  return !(p.exclude ?? []).includes('figma');
};

/** Contract for the script: only what the runtime layer needs (no descriptions, no scenarios for other targets). */
function figmaContract(spec) {
  const props = {};
  for (const [k, p] of Object.entries(spec.props ?? {})) {
    props[k] = { type: p.type, ...(p.values ? { values: p.values } : {}), ...('default' in p ? { default: p.default } : {}) };
  }
  const anatomy = {};
  for (const [k, a] of Object.entries(spec.anatomy ?? {})) anatomy[k] = { role: a.role, ...(a.presentWhen ? { presentWhen: a.presentWhen } : {}), ...(a.parent ? { parent: a.parent } : {}) };
  const states = {};
  for (const [k, s] of Object.entries(spec.states ?? {})) states[k] = { priority: s.priority, ...(s.from ? { from: s.from } : {}), ...(s.when ? { when: s.when } : {}), ...(s.suppresses ? { suppresses: s.suppresses } : {}) };
  const figmaScenarios = (spec.conformance ?? []).filter(figmaOn).map((sc) => ({
    id: sc.id, given: sc.given ?? {}, steps: sc.steps.filter((st) => st.expect === 'style' || st.expect === 'present'),
  })).filter((sc) => sc.steps.length);
  const description = (spec.description ?? '').split(/(?<=\.)\s/)[0].replace(/\s+/g, ' ').trim();
  return { id: spec.id, name: spec.name, version: spec.version, description, anatomy, props, states, visual: spec.visual ?? {}, variants: spec.variants ?? null, figma: spec.platforms?.figma ?? {}, figmaScenarios };
}

export function figmaLlmFiles() {
  const dir = path.join(ROOT, FIGMA_PKG, 'components');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = src.match(HEADER_RE);
    if (!m) throw new Error(`${FIGMA_PKG}/components/${f}: missing @morphical-generated header.`);
    return { file: f, id: m[1], name: m[2], hash: m[4], src };
  });
}

async function minify(code) {
  const { minifySync } = await import('rolldown/experimental');
  const out = minifySync('figma.js', code, { compress: false, mangle: { toplevel: false } });
  if (out.errors?.length) throw new Error(`Figma: minification failed: ${out.errors[0].message}`);
  return out.code;
}

/** Icons for the Figma runtime: SVG elements by name, with the viewBox when it is not 24 × 24. */
function figmaIcons() {
  const icons = {}, own = [];
  for (const [name, i] of Object.entries(iconSet())) {
    if (!i.nodes) continue; // drawn by code only (the iconArtwork adapter)
    icons[name] = i.viewBox === VIEW_BOX ? svgNodes(i) : [svgNodes(i), i.viewBox];
    if (i.origin === 'project') own.push(name);
  }
  return { icons, own };
}

/** build/figma/icons.js: adds the icons the library does not have and redraws the project's own, everything else stays. */
export async function generateFigmaIcons(rel = 'build/figma/icons.js') {
  const src = fs.readFileSync(path.join(ROOT, FIGMA_PKG, 'runtime.js'), 'utf8');
  const fn = (name) => src.match(new RegExp(`^(?:async )?function ${name}\\([\\s\\S]*?^}`, 'm'))[0];
  const runtime = await minify([src.match(/^const MF = .*$/m)[0], ...['mfInit', 'mfVar', 'mfColor', 'mfSection', 'mfRemove'].map(fn), src.match(/^const mfSolid = .*$/m)[0],
    ...['mfGlyph', 'mfIcon', 'mfRedraw', 'mfAddIcons'].map(fn)].join('\n'));
  const { icons, own } = figmaIcons();
  const script = `// ${GENERATED_HEADER('Figma: icons missing in the library, and the project\'s own drawings')}\n${runtime}\n` +
    `await mfInit(${JSON.stringify(PAGE)});\nreturn await mfAddIcons(${JSON.stringify(icons)}, ${JSON.stringify(FIGMA_GROUPS.find((g) => g.foundation).section)}, ${JSON.stringify(own)});\n`;
  if (script.length > 50000) throw new Error(`Figma: ${rel} has ${script.length} characters, the use_figma limit is 50,000 (simplify the drawings in icons/).`);
  return { file: writeFile(rel, script), added: Object.keys(icons).length, own };
}

export async function generateFigmaComponents() {
  const specs = loadSpecs();
  const files = new Map(figmaLlmFiles().map((f) => [f.id, f]));
  const report = { ok: [], stale: [], missing: [], scenarios: 0 };
  const written = [];
  // Scripts are pasted whole into use_figma, so each carries only the runtime sections it runs.
  const runtimeSrc = fs.readFileSync(path.join(ROOT, FIGMA_PKG, 'runtime.js'), 'utf8');
  const cut = (marker, end) => {
    const from = runtimeSrc.indexOf(`// --- ${marker}`);
    const to = end ? runtimeSrc.indexOf(`// --- ${end}`) : runtimeSrc.length;
    if (from < 0 || to < 0) throw new Error(`Figma: runtime.js has no section "${from < 0 ? marker : end}".`);
    return runtimeSrc.slice(from, to);
  };
  const iconsSrc = cut('library foundation', 'reverse import');
  const importSrc = cut('reverse import');
  const coreSrc = runtimeSrc.slice(0, runtimeSrc.indexOf(iconsSrc));
  const runtime = await minify(coreSrc);
  const iconsRuntime = await minify(iconsSrc);
  const importRuntime = await minify(importSrc);
  const allIcons = figmaIcons().icons;
  written.push((await generateFigmaIcons()).file);
  for (const g of FIGMA_GROUPS) {
    const contracts = {};
    let builders = '';
    for (const id of g.ids) {
      const spec = specs.get(id).spec;
      const f = files.get(id);
      if (!f) { report.missing.push(id); continue; }
      (f.hash === inputHash(id) ? report.ok : report.stale).push(id);
      contracts[id] = figmaContract(spec);
      report.scenarios += contracts[id].figmaScenarios.length;
      builders += f.src.replace(/^\/\/.*$/gm, '') + '\n';
    }
    const ids = Object.keys(contracts);
    for (const id of g.with ?? []) {
      if (!files.has(id)) continue;
      // Only what a style needs (mfStyle with the default props): the component itself is not built here.
      const { props, visual } = figmaContract(specs.get(id).spec);
      contracts[id] = { props: Object.fromEntries(Object.entries(props).filter(([, d]) => d.type === 'enum')), states: {}, visual: { base: visual.base, variants: visual.variants } };
      builders += files.get(id).src.replace(/^\/\/.*$/gm, '') + '\n';
    }
    const icons = g.foundation ? allIcons : null;
    const main = `await mfInit(${JSON.stringify(PAGE)});\nconst out = [];\n` +
      (icons ? `out.push(mfIcons(ICONS, ${JSON.stringify(g.section)}));\n` : '') +
      `for (const id of ${JSON.stringify(ids)}) out.push(mfBuild(SPECS[id], BUILDERS[id], ${JSON.stringify(g.section)}));\nmfTidy(${JSON.stringify(g.section)});\nreturn out;\n`;
    const body = await minify(`const SPECS = ${JSON.stringify(contracts)};\nconst BUILDERS = {};\n${g.illustrations ? `const ILLUSTRATIONS = ${JSON.stringify(illustrations())};\n` : ''}${builders}`);
    const script = `// ${GENERATED_HEADER(`Figma: section ${g.section} (${ids.join(', ')})`)}\n${runtime}\n${icons ? `${iconsRuntime}\n` : ''}${icons ? `const ICONS = ${JSON.stringify(icons)};\n` : ''}${body}\n${main}`;
    if (script.length > 50000) throw new Error(`Figma: script ${g.file} has ${script.length} characters, the use_figma limit is 50,000 (split the group).`);
    written.push(writeFile(`build/figma/${g.file}.js`, script));
    // Reverse import of a group: the same data and builders, a comparison instead of a build (changes nothing, deletes virtual variants).
    const imp = `// ${GENERATED_HEADER(`Figma → project: comparison of section ${g.section} (${ids.join(', ')}), read only`)}\n${runtime}\n${importRuntime}\n${body}\n` +
      `await mfInit(${JSON.stringify(PAGE)});\nreturn ${JSON.stringify(ids)}.map((id) => mfImport(SPECS[id], BUILDERS[id]));\n`;
    if (imp.length > 50000) throw new Error(`Figma: script import/${g.file} has ${imp.length} characters, the use_figma limit is 50,000.`);
    written.push(writeFile(`build/figma/import/${g.file}.js`, imp));
  }
  return { written, report };
}
