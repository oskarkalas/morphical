#!/usr/bin/env node
// Writes the default drawings core/icons/default.json for the names in core/icons/catalog.yaml from lucide-react (a dev
// dependency of this repository only): npm run icons:vendor.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';
import { iconCatalog } from './icon-set.mjs';

const pkg = path.join(ROOT, 'node_modules/lucide-react');
function drawing(file) {
  // lucide has outlines only: <name>-filled is the same outline filled with the icon color (Rating, SEL-15).
  if (file.endsWith('-filled')) return drawing(file.slice(0, -'-filled'.length)).map(([t, a]) => [t, { ...a, fill: 'currentColor' }]);
  const src = fs.readFileSync(path.join(pkg, 'dist/esm/icons', `${file}.mjs`), 'utf8');
  const m = src.match(/const __iconData = (\{[\s\S]*?\n\});/);
  if (!m) throw new Error(`Icon ${file} has no readable data in lucide-react.`);
  return Function(`return ${m[1]}`)().node.map(([t, { key, ...a }]) => [t, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, String(v)]))]);
}
const out = {
  about: 'The default icon set of Morphical (FND-13): drawings by abstract name, 24 × 24, no fill, round strokes. Taken from lucide, regenerate with npm run icons:vendor. A project replaces them in morphical/icons/.',
  source: `lucide-react ${JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')).version}`,
  license: fs.readFileSync(path.join(pkg, 'LICENSE'), 'utf8').trim(),
  icons: Object.fromEntries(Object.entries(iconCatalog()).map(([name, c]) => [name, drawing(c.source)])),
};
fs.writeFileSync(path.join(ROOT, 'core/icons/default.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`core/icons/default.json: ${Object.keys(out.icons).length} icons from ${out.source}`);
