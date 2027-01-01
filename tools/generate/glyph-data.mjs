// Data of the pickers and of AddressInput as TypeScript modules for React, Angular and React Native: src/generated/emoji.ts (SEL-21),
// iconWords.ts (SEL-22) and addressFormats.ts (FRM-25).
import fs from 'node:fs';
import path from 'node:path';
import { GENERATED_HEADER, ROOT } from './lib.mjs';
import { iconSet } from './icons.mjs';
import { iconCatalog } from '../icon-set.mjs';

const J = JSON.stringify;
const data = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'core/data', name), 'utf8'));

export function emojiTs() {
  const { source, categories } = data('emoji.json');
  return `// ${GENERATED_HEADER('core/data/emoji.json')}
// Source: ${source}

/** The emoji, its English name, key words that are not in the name, and the five skin tones (light to dark, separated by spaces) where it has them. */
export type EmojiRow = readonly [emoji: string, name: string, words: string, tones?: string];
export type EmojiCategoryId = ${categories.map((c) => J(c.id)).join(' | ')};

/** By category, in the order of Unicode. */
export const EMOJI: ReadonlyArray<{ readonly id: EmojiCategoryId; readonly emoji: readonly EmojiRow[] }> = [
${categories.map((c) => `  { id: ${J(c.id)}, emoji: [\n${c.emoji.map((e) => `    ${J(e)},`).join('\n')}\n  ] },`).join('\n')}
];
`;
}

/** "trendingUp" → "Trending up" */
const words = (name) => { const t = name.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase(); return t[0].toUpperCase() + t.slice(1); };

export function iconWordsTs() {
  const catalog = iconCatalog();
  return `// ${GENERATED_HEADER('core/icons/catalog.yaml')}
import type { IconName } from './icons';

/** English name of every icon and the meaning it is also found by (an icon of the project has only its name). */
export const ICON_WORDS: Readonly<Record<IconName, readonly [name: string, meaning: string]>> = {
${Object.keys(iconSet()).map((n) => `  ${n}: [${J(words(n))}, ${J(catalog[n]?.meaning ?? '')}],`).join('\n')}
};
`;
}

export function addressFormatsTs() {
  const { source, countries } = data('address-formats.json');
  return `// ${GENERATED_HEADER('core/data/address-formats.json')}
// Source: ${source}

export type AddressPart = 'street' | 'city' | 'region' | 'postalCode';
export interface AddressFormat {
  /** The used parts in the order in which they are written. */
  readonly order: readonly AddressPart[];
  readonly needed: readonly AddressPart[];
  /** What the country calls its city, region and postal code; not given = city, province, postal code. */
  readonly city?: string;
  readonly region?: string;
  readonly postalCode?: string;
}

/** By ISO 3166-1 alpha-2 country. */
export const ADDRESS_FORMATS: Readonly<Record<string, AddressFormat>> = {
${Object.entries(countries).map(([c, f]) => `  ${c}: ${J(f)},`).join('\n')}
};
`;
}
