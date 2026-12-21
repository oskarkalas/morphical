#!/usr/bin/env node
// Export of component manifests to the OpenUI specification format (openui.yaml / openui.json, https://openuispec.org,
// draft-01): one file that describes the library's components and their props for tools that read that format.
//
//   node tools/openui.mjs [project folder] [ID…] [--out <file>] [--name <name>] [--version <version>]
//
// With a project folder that has morphical/components (D9) it reads the project's local manifests, otherwise the core.
// The format only knows components with a description, an optional package and example, and props (type, description,
// default, enum, required), so the export is lossy: anatomy, states, variants, accessibility, invariants, visual and
// conformance stay only in the manifests. Events become props of type function (on…). Output: openui.yaml in the project
// folder (core: build/openui/openui.yaml); an --out ending in .json writes JSON. The file is generated: it is overwritten.
// YAML is written in 1.1 style, so values like off, on, yes and no stay strings for YAML 1.1 parsers too.

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { ROOT, configure, loadSpecs } from './generate/lib.mjs';

const argv = process.argv.slice(2);
if (argv[0] === 'openui') argv.shift(); // called through bin/morphical.mjs
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const VALUE_FLAGS = new Set(['--out', '--name', '--version']);
const positional = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { if (VALUE_FLAGS.has(argv[i])) i++; continue; }
  positional.push(argv[i]);
}
const here = (p) => path.resolve(process.env.INIT_CWD ?? process.cwd(), p);
const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };
const isDir = (p) => { try { return fs.statSync(here(p)).isDirectory(); } catch { return false; } };
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return undefined; } };

// Source: the project's local set when it has one, otherwise the core.
const projectArg = positional[0] && isDir(positional[0]) ? positional[0] : undefined;
const ids = projectArg ? positional.slice(1) : positional;
const projectRoot = here(projectArg ?? '.');
const local = path.join(projectRoot, 'morphical', 'components');
const fromProject = fs.existsSync(local);
if (projectArg && !fromProject) die(`${path.join(projectArg, 'morphical/components')} does not exist (run export first)`);
if (fromProject) configure({ specDirs: [local] });
else configure({ specDirs: [path.join(ROOT, 'core/components')] });

const corePkg = readJson(path.join(ROOT, 'package.json'));
const projectPkg = fromProject ? readJson(path.join(projectRoot, 'package.json')) : undefined;
const name = opt('name') ?? (fromProject ? projectPkg?.name ?? path.basename(projectRoot) : 'Morphical');
const version = opt('version') ?? (fromProject ? projectPkg?.version ?? '0.0.0' : corePkg.version);
const out = opt('out') ? here(opt('out')) : fromProject ? path.join(projectRoot, 'openui.yaml') : path.join(ROOT, 'build/openui/openui.yaml');
// The format requires the file name openui.yaml or openui.json (at the repository root or the site's base path).
if (!/^openui\.(ya?ml|json)$/.test(path.basename(out))) console.warn(`! OpenUI expects the file name openui.yaml or openui.json, not ${path.basename(out)}`);

const specs = loadSpecs();
for (const id of ids) if (!specs.has(id)) die(`unknown component ${id}`);
const selected = [...specs.values()].map((s) => s.spec).filter((s) => !ids.length || ids.includes(s.id));

// Morphical prop type → OpenUI prop type. OpenUI does not restrict type names; node and function follow the
// convention of component libraries described in it (React-style children and callbacks).
const TYPES = { string: 'string', boolean: 'boolean', number: 'number', integer: 'number', enum: 'string', list: 'array', node: 'node', icon: 'string' };

function prop(p) {
  const o = { type: TYPES[p.type] ?? p.type };
  const desc = [p.description?.trim(), p.type === 'icon' ? 'Icon name from the Morphical icon set.' : undefined, p.type === 'integer' ? 'Integer.' : undefined].filter(Boolean).join(' ');
  if (desc) o.description = desc;
  if (p.type === 'enum' && p.values) o.enum = [...p.values];
  if (p.type === 'list') o.items = { type: ['integer', 'number'].includes(p.items) ? 'number' : 'string' };
  if (p.default !== undefined && p.default !== null) o.default = p.default;
  if (p.required) o.required = true;
  return o;
}

function event(e) {
  const payload = Object.entries(e.payload ?? {}).map(([k, t]) => `${k}: ${t}`).join(', ');
  const desc = [e.description?.trim(), payload ? `Payload: { ${payload} }.` : undefined].filter(Boolean).join(' ');
  return { type: 'function', ...(desc ? { description: desc } : {}) };
}

// Example: the component with its required props, in JSX-like form (the format's examples use it).
function example(s) {
  const attrs = [];
  let children;
  for (const [k, p] of Object.entries(s.props ?? {})) {
    if (!p.required) continue;
    if (k === 'children') { children = '…'; continue; }
    if (p.type === 'string' || p.type === 'icon') attrs.push(`${k}="${p.type === 'icon' ? 'check' : k[0].toUpperCase() + k.slice(1)}"`);
    else if (p.type === 'enum') attrs.push(`${k}="${p.values?.[0] ?? ''}"`);
    else if (p.type === 'boolean') attrs.push(`${k}={true}`);
    else if (p.type === 'number' || p.type === 'integer') attrs.push(`${k}={0}`);
    else attrs.push(`${k}={…}`);
  }
  const open = [s.name, ...attrs].join(' ');
  return children ? `<${open}>${children}</${s.name}>` : `<${open} />`;
}

const components = {};
for (const s of selected.sort((a, b) => a.name.localeCompare(b.name))) {
  const props = {};
  for (const [k, p] of Object.entries(s.props ?? {})) props[k] = prop(p);
  for (const [k, e] of Object.entries(s.events ?? {})) props[k] = event(e);
  components[s.name] = {
    ...(projectPkg?.name ? { package: projectPkg.name } : {}),
    description: `${s.summary.trim()} (Morphical ${s.id} ${s.version})`,
    example: example(s),
    props,
  };
}

const doc = {
  name,
  version,
  description: `${fromProject ? 'UI components' : 'Morphical reference components'} exported from Morphical manifests. The full contract `
    + `(anatomy, states, accessibility, invariants, conformance scenarios) is in the manifests in ${fromProject ? 'morphical/components' : 'core/components of the Morphical repository'}.`,
  components,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, out.endsWith('.json') ? `${JSON.stringify(doc, null, 2)}\n` : YAML.stringify(doc, { lineWidth: 0, version: '1.1' }));
console.log(`openui → ${path.relative(process.cwd(), out)}  (${Object.keys(components).length} components, ${fromProject ? 'project manifests' : 'core'})`);
