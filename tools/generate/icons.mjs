// Icons for the generators: the icon set (tools/icon-set.mjs) as TypeScript, SVG and path data. Which set: CTX.iconsDir (the
// project's own drawings) and CTX.iconSet, both set by configure(); the core has the default set only.
import { CTX, GENERATED_HEADER } from './lib.mjs';
import { resolveIconSet } from '../icon-set.mjs';

/** Every icon by name, a problem in the project's icons is an error. */
export function iconSet() {
  const r = resolveIconSet({ dir: CTX.iconsDir ?? null, set: CTX.iconSet });
  if (r.errors.length) throw new Error(`Icons:\n  ${r.errors.join('\n  ')}`);
  return r.icons;
}
/** The default set by name (Compose is paused and has only this one). */
export const defaultIcons = () => resolveIconSet().icons;

const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** src/generated/icons.ts of React, Angular and React Native. attributes: dom (stroke-width) or props (strokeWidth). */
export function iconsTs(attributes) {
  const icons = iconSet(), J = JSON.stringify;
  const key = (k) => (attributes === 'props' ? camel(k) : k);
  const rows = Object.entries(icons).map(([name, i]) => `  ${name}: ${i.nodes
    ? `{ viewBox: ${J(i.viewBox)}, ${i.mirror ? 'mirror: true, ' : ''}nodes: ${J(i.nodes.map(([t, a]) => [t, Object.fromEntries(Object.entries(a).map(([k, v]) => [key(k), v]))]))} }`
    : `{ viewBox: ${J(i.viewBox)}, ${i.mirror ? 'mirror: true, ' : ''}nodes: null }`},`);
  return `// ${GENERATED_HEADER('the icon set (core/icons, morphical/icons in a project)')}

/** An element of a drawing. Without its own paint it has no fill and a round stroke in the current color, icon.strokeWidth wide. */
export type IconNode = readonly [tag: 'path' | 'circle' | 'line' | 'rect' | 'polyline' | 'polygon' | 'ellipse', attributes: Readonly<Record<string, string>>];
export interface IconDrawing {
  readonly viewBox: string;
  /** Points along the text: mirrored in right-to-left text. */
  readonly mirror?: true;
  /** null = drawn only by the iconArtwork adapter. */
  readonly nodes: readonly IconNode[] | null;
}

/** Names of the icons: the catalog and the project's own. */
export type IconName =
${Object.keys(icons).map((n) => `  | ${J(n)}`).join('\n')};

export const ICON_SET: Readonly<Record<IconName, IconDrawing>> = {
${rows.join('\n')}
};
`;
}

/** React Native before Icon 0.4.0 read only the elements: an Icon generated from an older manifest keeps working. */
export const legacyIconsTs = `
/** The elements by name, for an Icon generated before 0.4.0 (24 × 24 drawings only). */
export const MORPHICAL_ICONS: Record<string, IconNode[]> = Object.fromEntries(Object.entries(ICON_SET).map(([name, icon]) => [name, [...(icon.nodes ?? [])]]));
`;

const attrs = (a) => Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ');
/** The elements of a drawing as SVG source. */
export const svgNodes = (icon) => icon.nodes.map(([t, a]) => `<${t} ${attrs(a)}/>`).join('');

// Element as SVG path data (for platforms that only support paths: Compose ImageVector).
export function nodePath([tag, a]) {
  switch (tag) {
    case 'path': return a.d;
    case 'line': return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
    case 'circle': { const r = Number(a.r), cx = Number(a.cx), cy = Number(a.cy); return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`; }
    case 'ellipse': { const rx = Number(a.rx), ry = Number(a.ry), cx = Number(a.cx), cy = Number(a.cy); return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`; }
    case 'polyline':
    case 'polygon': {
      const p = String(a.points).trim().split(/[\s,]+/);
      let d = `M${p[0]} ${p[1]}`;
      for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
      return tag === 'polygon' ? `${d}Z` : d;
    }
    case 'rect': {
      const x = Number(a.x ?? 0), y = Number(a.y ?? 0), w = Number(a.width), h = Number(a.height);
      const rx = Math.min(Number(a.rx ?? a.ry ?? 0), w / 2), ry = Math.min(Number(a.ry ?? a.rx ?? 0), h / 2);
      if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      return `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}`
        + `h${-(w - 2 * rx)}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}v${-(h - 2 * ry)}a${rx} ${ry} 0 0 1 ${rx} ${-ry}Z`;
    }
    default: throw new Error(`Icon element ${tag} has no conversion to a path.`);
  }
}
