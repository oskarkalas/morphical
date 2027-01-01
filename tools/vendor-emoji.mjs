#!/usr/bin/env node
// Refreshes core/data/emoji.json (EmojiPicker, SEL-21) from emojibase-data, which is not a dependency:
// download https://cdn.jsdelivr.net/npm/emojibase-data@<version>/en/data.json and pass it: node tools/vendor-emoji.mjs <data.json> <version>.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';

const [file, version] = process.argv.slice(2);
if (!file || !version) {
  console.error('usage: node tools/vendor-emoji.mjs <path to en/data.json of emojibase-data> <its version>');
  process.exit(1);
}
// Newer emoji show as an empty box on systems a few years old.
const MAX_VERSION = 15;
// Groups of Unicode; 2 are the components (skin tones, hair), which are no emoji of their own.
const CATEGORIES = [['smileys', [0]], ['people', [1]], ['nature', [3]], ['food', [4]], ['travel', [5]], ['activities', [6]], ['objects', [7, 8]], ['flags', [9]]];
const all = JSON.parse(fs.readFileSync(file, 'utf8')).filter((e) => e.version <= MAX_VERSION).sort((a, b) => a.order - b.order);
const categories = CATEGORIES.map(([id, groups]) => ({
  id,
  emoji: all.filter((e) => groups.includes(e.group)).map((e) => {
    // One tone for the whole emoji: of two people the variant in which both have it.
    const tones = [1, 2, 3, 4, 5].map((t) => (e.skins ?? []).find((s) => s.version <= MAX_VERSION && [].concat(s.tone).every((x) => x === t))?.emoji);
    const words = (e.tags ?? []).filter((t) => !e.label.toLowerCase().split(/\W+/).includes(t.toLowerCase()));
    return [e.emoji, e.label, words.join(' '), ...(tones.every(Boolean) ? [tones.join(' ')] : [])];
  }),
}));
const rows = categories.map(({ id, emoji }) => `    { "id": "${id}", "emoji": [\n${emoji.map((e) => `      ${JSON.stringify(e)}`).join(',\n')}\n    ] }`);
fs.writeFileSync(path.join(ROOT, 'core/data/emoji.json'), `{
  "about": "Emoji by category up to version ${MAX_VERSION}: the emoji, its English name, key words that are not in the name and, where it has them, the five skin tones from light to dark. Used by EmojiPicker (SEL-21). Regenerate with tools/vendor-emoji.mjs.",
  "source": "emojibase-data ${version} (MIT License, Copyright Miles Johnson), from Unicode data",
  "categories": [
${rows.join(',\n')}
  ]
}
`);
console.log(`core/data/emoji.json: ${categories.map((c) => `${c.id} ${c.emoji.length}`).join(', ')}`);
