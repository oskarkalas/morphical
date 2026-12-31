// The icon set (FND-13): the catalog of abstract names (core/icons/catalog.yaml), the default drawings (core/icons/default.json)
// and the project's own SVG files (<project>/morphical/icons/, docs/icons.md). Shared by the generators and the project check.
//
//   parseSvg(text)                    a project's SVG file as elements Icon can draw on every target
//   loadProjectIcons(dir)             the project's folder: drawings, names of its own, problems
//   resolveIconSet({ dir, set, … })   every name with its drawing: the project's, otherwise the default one
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../core/icons');
export const VIEW_BOX = '0 0 24 24';
export const NAME = /^[a-z][A-Za-z0-9]*$/;
export const iconCatalog = () => YAML.parse(fs.readFileSync(path.join(CORE, 'catalog.yaml'), 'utf8'));
export const defaultDrawings = () => JSON.parse(fs.readFileSync(path.join(CORE, 'default.json'), 'utf8')).icons;

// --- SVG ----------------------------------------------------------------

const GEOMETRY = {
  path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], polyline: ['points'], polygon: ['points'],
};
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'fill-rule', 'clip-rule', 'fill-opacity', 'stroke-opacity'];
const KEYWORDS = { 'stroke-linecap': /^(butt|round|square)$/, 'stroke-linejoin': /^(miter|round|bevel)$/, 'fill-rule': /^(nonzero|evenodd)$/, 'clip-rule': /^(nonzero|evenodd)$/ };
const NUMBERS = /^[-+0-9.,eE\s]*$/;
// Nothing to draw: contents are skipped. clipPath only repeats the frame in exports from design tools.
const SKIPPED = new Set(['title', 'desc', 'metadata', 'defs', 'clipPath', 'sodipodi:namedview']);

const attributes = (src) => {
  const out = {};
  for (const m of src.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1]] = (m[2] ?? m[3]).trim();
  // style="fill:none" (Illustrator, Inkscape) is the same as the attributes and wins over them
  for (const d of (out.style ?? '').split(';')) { const i = d.indexOf(':'); if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  delete out.style;
  return out;
};

/**
 * An SVG file as { viewBox, nodes, notes }. nodes are [tag, attributes]; painting is made explicit where it differs from the way
 * Icon draws (no fill, a round stroke in the text color as wide as icon.strokeWidth). Throws when it cannot be one-color line art.
 */
export function parseSvg(text) {
  const src = text.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/gi, '');
  const stack = [], nodes = [], notes = [], colors = new Set();
  let viewBox, skip = null, at = 0;
  const problem = (m) => { throw new Error(m); };
  for (const m of src.matchAll(/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    if (/[<>]/.test(src.slice(at, m.index))) problem('it is not a well-formed SVG');
    at = m.index + m[0].length;
    const [, close, tag, raw, self] = m;
    if (skip) { if (tag === skip.tag) skip.depth += close ? -1 : self ? 0 : 1; if (!skip.depth) skip = null; continue; }
    if (close) { stack.pop(); continue; }
    if (SKIPPED.has(tag)) { if (!self) skip = { tag, depth: 1 }; continue; }
    const a = attributes(raw);
    if (tag === 'svg') {
      if (stack.length) problem('it has an <svg> inside another one');
      viewBox = a.viewBox?.split(/[\s,]+/).join(' ') ?? (parseFloat(a.width) && parseFloat(a.height) ? `0 0 ${parseFloat(a.width)} ${parseFloat(a.height)}` : null);
      if (!viewBox || !/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/.test(viewBox)) problem('it has no viewBox');
    } else if (!viewBox) problem('it does not start with <svg>');
    else if (tag !== 'g' && !GEOMETRY[tag]) problem(`<${tag}> is not supported (use ${Object.keys(GEOMETRY).join(', ')}, or the iconArtwork adapter)`);
    if (a.class) problem('it is styled by classes, export it with attributes');
    if (a.mask || a.filter) problem(`it uses a ${a.mask ? 'mask' : 'filter'}`);
    if (a['clip-path'] && tag !== 'svg') notes.push('clipping is left out');
    const own = Object.fromEntries(PAINT.filter((k) => a[k] !== undefined && a[k] !== 'inherit').map((k) => [k, a[k]]));
    const up = stack.at(-1) ?? { paint: {}, transform: '', opacity: 1 };
    const state = {
      paint: { ...up.paint, ...own },
      transform: [up.transform, tag === 'svg' ? '' : a.transform ?? ''].filter(Boolean).join(' '),
      opacity: up.opacity * (a.opacity === undefined ? 1 : Number(a.opacity)),
    };
    if (tag === 'svg' || tag === 'g') { if (!self) stack.push(state); continue; }
    if (!self) stack.push(state);

    const p = state.paint, node = {};
    const fill = p.fill ?? 'black', stroke = p.stroke ?? 'none';
    if ((fill === 'none' || fill === 'transparent') && (stroke === 'none' || stroke === 'transparent')) continue; // a frame around the drawing
    for (const c of [fill, stroke]) {
      if (/^url\(/.test(c)) problem('it has a gradient or a pattern, an icon has one color');
      if (!['none', 'transparent', 'currentColor'].includes(c)) colors.add(c.toLowerCase().replace(/^#([\da-f])([\da-f])([\da-f])$/, '#$1$1$2$2$3$3').replace(/^#000000$/, 'black'));
    }
    for (const k of GEOMETRY[tag]) {
      if (a[k] === undefined) continue;
      if (k !== 'd' && !NUMBERS.test(a[k].replace(/px$/, ''))) problem(`${k}="${a[k]}" is not a number`);
      if (k === 'd' && !/^[MmLlHhVvCcSsQqTtAaZz0-9.,eE\s+-]*$/.test(a[k])) problem('a path has unknown commands');
      node[k] = k === 'd' ? a[k].replace(/\s+/g, ' ') : a[k].replace(/px$/, '').replace(/\s+/g, ' ');
    }
    if (!['none', 'transparent'].includes(fill)) node.fill = 'currentColor';
    if (['none', 'transparent'].includes(stroke)) node.stroke = 'none';
    else {
      // Without a width of its own the stroke is as wide as in the default set; only a 24 × 24 drawing has the same units.
      const width = p['stroke-width'] ?? (viewBox.endsWith(' 24 24') ? undefined : '1');
      if (width !== undefined) node['stroke-width'] = width.replace(/px$/, '');
      node['stroke-linecap'] = p['stroke-linecap'] ?? 'butt';
      node['stroke-linejoin'] = p['stroke-linejoin'] ?? 'miter';
      for (const k of ['stroke-miterlimit', 'stroke-dasharray', 'stroke-opacity']) if (p[k] !== undefined) node[k] = p[k];
    }
    for (const k of ['fill-rule', 'clip-rule', 'fill-opacity']) if (p[k] !== undefined && node.fill) node[k] = p[k];
    if (state.opacity !== 1) node.opacity = String(state.opacity);
    if (state.transform) { if (!/^[a-zA-Z0-9(),.\s+-]*$/.test(state.transform)) problem('it has an unknown transform'); node.transform = state.transform; }
    for (const [k, v] of Object.entries(node)) {
      if (KEYWORDS[k] && !KEYWORDS[k].test(v)) problem(`${k}="${v}" is not valid`);
      if (['stroke-width', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-opacity', 'fill-opacity', 'opacity'].includes(k) && !NUMBERS.test(v)) problem(`${k}="${v}" is not a number`);
    }
    nodes.push([tag, node]);
  }
  if (/[<>]/.test(src.slice(at)) || !viewBox) problem('it is not a well-formed SVG');
  if (colors.size > 1) problem(`it has ${colors.size} colors (${[...colors].join(', ')}), an icon has one; draw it through the iconArtwork adapter`);
  if (!nodes.length) problem('it draws nothing');
  const [fixed] = colors;
  if (fixed && fixed !== 'black') notes.push(`its color ${fixed} is replaced by the color of the text around`);
  const [, , w, h] = viewBox.split(' ').map(Number);
  if (w !== h) notes.push(`it is not square (${w} × ${h}), it is centered`);
  return { viewBox, nodes, notes: [...new Set(notes)] };
}

// --- project ------------------------------------------------------------

const camel = (s) => s.replace(/[-_\s]+([A-Za-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase());

/**
 * The project's folder: <name>.svg (close.svg, chevron-down.svg or chevronDown.svg) and an optional icons.yaml with, by name,
 * file (another file name), mirror (it points along the text) and adapter: true (drawn only by the iconArtwork adapter).
 */
export function loadProjectIcons(dir, catalog = iconCatalog()) {
  const icons = {}, errors = [], warnings = [];
  if (!dir || !fs.existsSync(dir)) return { icons, errors, warnings };
  const files = fs.readdirSync(dir).filter((f) => /\.svg$/i.test(f)).sort();
  let config = {};
  const configPath = path.join(dir, 'icons.yaml');
  if (fs.existsSync(configPath)) {
    try { config = YAML.parse(fs.readFileSync(configPath, 'utf8')) ?? {}; } catch (e) { errors.push(`icons/icons.yaml: ${e.message.split('\n')[0]}`); }
    if (typeof config !== 'object' || Array.isArray(config)) { errors.push('icons/icons.yaml: expected icon names with their settings'); config = {}; }
  }
  const claimed = new Map(); // file → names that ask for it
  for (const [name, c] of Object.entries(config)) {
    if (!NAME.test(name)) errors.push(`icons/icons.yaml: ${name} is not a name (camelCase letters and digits)`);
    const unknown = Object.keys(c ?? {}).filter((k) => !['file', 'mirror', 'adapter', 'meaning'].includes(k));
    if (unknown.length) errors.push(`icons/icons.yaml: ${name}: unknown ${unknown.join(', ')} (file, mirror, adapter, meaning)`);
    if (c?.file) {
      const f = /\.svg$/i.test(c.file) ? c.file : `${c.file}.svg`;
      if (!files.includes(f)) errors.push(`icons/icons.yaml: ${name}: icons/${f} does not exist`);
      else claimed.set(f, [...(claimed.get(f) ?? []), name]);
    }
  }
  const add = (name, file) => {
    if (icons[name]?.file) { errors.push(`icons/${file}: ${name} already has icons/${icons[name].file}`); return; }
    const mirror = config[name]?.mirror ?? catalog[name]?.mirror ?? false;
    try {
      const { notes, ...drawing } = parseSvg(fs.readFileSync(path.join(dir, file), 'utf8'));
      icons[name] = { ...drawing, mirror, file };
      for (const n of notes) warnings.push(`icons/${file}: ${n}`);
    } catch (e) { errors.push(`icons/${file}: ${e.message}`); }
  };
  for (const f of files) {
    if (claimed.has(f)) { for (const n of claimed.get(f)) if (NAME.test(n)) add(n, f); continue; }
    const name = camel(f.replace(/\.svg$/i, ''));
    if (!NAME.test(name)) errors.push(`icons/${f}: the name of an icon starts with a letter and has only letters and digits`);
    else add(name, f);
  }
  for (const [name, c] of Object.entries(config)) {
    if (icons[name] || !NAME.test(name) || c?.file) continue;
    if (c?.adapter) icons[name] = { adapter: true, mirror: c.mirror ?? catalog[name]?.mirror ?? false };
    else if (catalog[name] && c?.mirror !== undefined) icons[name] = { mirror: c.mirror };
    else errors.push(`icons/icons.yaml: ${name} has no drawing: add icons/${name}.svg, or adapter: true when the iconArtwork adapter draws it`);
  }
  return { icons, errors, warnings };
}

/**
 * Every icon by name: { viewBox, nodes, mirror, origin } with origin default, project or adapter (nodes null).
 * set project = nothing is filled in from the default set for the icons that `ids` (the project's components) draw.
 */
export function resolveIconSet({ dir = null, set = 'morphical', ids = null } = {}) {
  const catalog = iconCatalog(), drawings = defaultDrawings();
  const own = loadProjectIcons(dir, catalog);
  const { errors, warnings } = own;
  if (!['morphical', 'lucide', 'project'].includes(set)) warnings.push(`seed.yaml: icons.set ${set} is unknown (morphical = the default set with your icons over it, project = only yours), the default set is used`);
  const icons = {}, missing = [];
  for (const [name, c] of Object.entries(catalog)) {
    const p = own.icons[name];
    const mirror = p?.mirror ?? c.mirror ?? false;
    if (p?.nodes) icons[name] = { viewBox: p.viewBox, nodes: p.nodes, mirror, origin: 'project', file: p.file };
    else if (p?.adapter) icons[name] = { viewBox: VIEW_BOX, nodes: null, mirror, origin: 'adapter' };
    else {
      icons[name] = { viewBox: VIEW_BOX, nodes: drawings[name], mirror, origin: 'default' };
      if (set === 'project' && (c.usedBy ?? []).some((id) => !ids || ids.has(id))) missing.push(name);
    }
  }
  for (const [name, p] of Object.entries(own.icons)) if (!catalog[name]) icons[name] = { viewBox: p.viewBox ?? VIEW_BOX, nodes: p.nodes ?? null, mirror: p.mirror, origin: p.nodes ? 'project' : 'adapter', added: true, file: p.file };
  if (missing.length) errors.push(`icons.set is project, but these icons have no drawing in ${dir ? 'icons/' : 'the project'}: ${missing.join(', ')}`);
  return { icons, catalog, errors, warnings, missing };
}
