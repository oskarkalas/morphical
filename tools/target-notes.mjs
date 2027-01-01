#!/usr/bin/env node
// Prints the notes of docs/targets/<target>-notes.md that concern the given components: those that name the component (by ID or
// name) anywhere, and those whose heading names a behavior or component it depends on (--direct leaves the dependencies out).
// Usage: node tools/target-notes.mjs <ID|Name>… [--target react,angular,react-native] [--direct]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadSpecs } from './generate/lib.mjs';

const file = (target) => path.join(ROOT, 'docs/targets', `${target}-notes.md`);
export const noteTargets = () => fs.readdirSync(path.join(ROOT, 'docs/targets')).filter((f) => f.endsWith('-notes.md')).map((f) => f.replace('-notes.md', ''));

// Splits a document into notes: a top-level bullet with its nested lines, or a paragraph. A bullet that is only a heading
// ("**Marketing (F2):**") gives each of its nested bullets as a note of its own.
export function splitNotes(text) {
  const notes = [];
  const push = (lines) => {
    while (lines.length && !lines.at(-1).trim()) lines.pop();
    if (!lines.length) return;
    if (/^- \*\*[^*]+\*\*$/.test(lines[0]) && lines[1]?.startsWith('  - ')) {
      let cur = [];
      for (const l of lines.slice(1)) {
        if (l.startsWith('  - ') && cur.length) { notes.push(cur.join('\n')); cur = []; }
        cur.push(l.replace(/^ {2}/, ''));
      }
      if (cur.length) notes.push(cur.join('\n'));
      return;
    }
    notes.push(lines.join('\n'));
  };
  let cur = [];
  for (const line of text.slice(text.indexOf('\n\n', text.indexOf('Every note is one')) + 2).split('\n')) {
    const starts = line.startsWith('- ') || (line && !line.startsWith(' ') && cur.at(-1) === '');
    if (starts && cur.length) { push(cur); cur = []; }
    cur.push(line);
  }
  push(cur);
  return notes.filter((n) => !/^\*\*[A-Z]\d+\.\*\*$/.test(n)); // a phase label alone
}

const word = (w) => new RegExp(`(^|[^A-Za-z0-9-])${w}(?![A-Za-z0-9-])`);
// The heading of a note: its bold lead, otherwise its first sentence.
const heading = (note) => note.match(/^-?\s*\*\*([^*]{5,}?)\*\*/)?.[1] ?? note.replace(/^\*\*[A-Z]\d+\.\*\*\s*/, '').split(/[.:;]\s/)[0];

export function notesFor(target, ids, { direct = false } = {}) {
  const specs = loadSpecs();
  const all = [...specs.values()].map(({ spec }) => spec);
  const wanted = ids.map((x) => {
    const spec = all.find((s) => s.id === x || s.name.toLowerCase() === x.toLowerCase());
    if (!spec) throw new Error(`Unknown component ${x}.`);
    return spec;
  });
  const deps = direct ? [] : [...new Set(wanted.flatMap((s) => s.dependsOn ?? []))].map((id) => specs.get(id)?.spec).filter((s) => s && !wanted.includes(s));
  const any = (list, text) => list.some((s) => word(s.id).test(text) || word(s.name).test(text));
  return splitNotes(fs.readFileSync(file(target), 'utf8')).filter((n) => any(wanted, n) || any(deps, heading(n)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--target');
  const targets = at >= 0 ? (args.splice(at, 2)[1] ?? '').split(',') : noteTargets();
  const direct = args.includes('--direct');
  const ids = args.filter((a) => !a.startsWith('--'));
  const unknown = targets.filter((t) => !noteTargets().includes(t));
  if (!ids.length || unknown.length) {
    console.error(`${unknown.length ? `No notes for ${unknown.join(', ')}. ` : ''}Usage: npm run notes -- <ID|Name>… [--target ${noteTargets().join(',')}] [--direct]`);
    process.exit(1);
  }
  try {
    for (const t of targets) console.log(`# ${t}\n\n${notesFor(t, ids, { direct }).join('\n') || '(no notes)'}\n`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
