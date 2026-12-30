// Icons: abstract name (as in Icon for React and SwiftUI) → file in the lucide set. Shared by Figma and Compose.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

export const ICONS = {
  check: 'check', close: 'x', chevronDown: 'chevron-down', chevronUp: 'chevron-up', chevronLeft: 'chevron-left',
  chevronRight: 'chevron-right', externalLink: 'external-link', info: 'info', alertCircle: 'circle-exclamation-point',
  alertTriangle: 'triangle-exclamation-point', checkCircle: 'circle-check', minus: 'minus', plus: 'plus', search: 'search', eye: 'eye', eyeOff: 'eye-off', copy: 'copy', inbox: 'inbox', upload: 'upload', file: 'file', ellipsis: 'ellipsis', calendar: 'calendar', menu: 'menu', grip: 'grip-vertical', pencil: 'pencil',
  star: 'star', starFilled: 'star-filled', clock: 'clock', trendingUp: 'trending-up', trendingDown: 'trending-down', play: 'play', pause: 'pause',
  send: 'send', stop: 'square-filled', paperclip: 'paperclip', thumbsUp: 'thumbs-up', thumbsDown: 'thumbs-down', refresh: 'refresh-cw',
  share: 'share-2', link: 'link', mail: 'mail', wifiOff: 'wifi-off', maximize: 'maximize-2',
};

// Icon elements: [[tag, attributes]], tags path, circle, line, rect, polyline, polygon, ellipse (viewBox 24×24, stroke 2, round caps). Read from the vendored
// core/icons/lucide.json (an installed Morphical has no lucide-react); npm run icons:vendor refreshes it from lucide-react.
const VENDORED = path.join(ROOT, 'core/icons/lucide.json');
let vendored;
export function lucideNodes(file) {
  if (!process.env.MORPHICAL_ICONS_FROM_PACKAGE && fs.existsSync(VENDORED)) {
    vendored ??= JSON.parse(fs.readFileSync(VENDORED, 'utf8')).icons;
    if (vendored[file]) return vendored[file];
    throw new Error(`Icon ${file} is not in core/icons/lucide.json (npm run icons:vendor).`);
  }
  return lucidePackageNodes(file);
}
function lucidePackageNodes(file) {
  // lucide has outlines only: <name>-filled is the same outline filled with the icon color (Rating, SEL-15).
  if (file.endsWith('-filled')) return lucidePackageNodes(file.slice(0, -'-filled'.length)).map(([t, a]) => [t, { ...a, fill: 'currentColor' }]);
  const src = fs.readFileSync(path.join(ROOT, 'node_modules/lucide-react/dist/esm/icons', `${file}.mjs`), 'utf8');
  const m = src.match(/const __iconData = (\{[\s\S]*?\n\});/);
  if (!m) throw new Error(`Icon ${file} has no readable data in lucide-react.`);
  return Function(`return ${m[1]}`)().node;
}

export function lucideSvg(file) {
  const attrs = (a) => Object.entries(a).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideNodes(file).map(([t, a]) => `<${t} ${attrs(a)}/>`).join('')}</svg>`;
}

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
