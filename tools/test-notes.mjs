// Tests of `npm run notes` (tools/target-notes.mjs). Run: npm run test:notes
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';
import { noteTargets, notesFor, splitNotes } from './target-notes.mjs';

test('every notes file has a platform document and splits into notes without losing text', () => {
  assert.deepEqual(noteTargets().sort(), ['angular', 'react', 'react-native']);
  for (const t of noteTargets()) {
    assert.ok(fs.existsSync(path.join(ROOT, 'docs/targets', `${t}.md`)));
    const text = fs.readFileSync(path.join(ROOT, 'docs/targets', `${t}-notes.md`), 'utf8');
    const notes = splitNotes(text);
    assert.ok(notes.length > 30, `${t}: ${notes.length} notes`);
    const joined = notes.join('\n');
    const body = text.split('\n').slice(10).filter((l) => l.trim());
    const lost = body.filter((l) => !joined.includes(l.trim()) && !/^(- )?\*\*[^*]+\*\*$/.test(l));
    assert.deepEqual(lost, [], `${t}: lines outside every note`);
  }
});

test('a component gets its own notes and those of its dependencies, found by ID or name', () => {
  const byName = notesFor('react', ['Tour']);
  assert.deepEqual(byName, notesFor('react', ['OVL-12']));
  assert.ok(byName.some((n) => n.includes('TourTarget')));
  assert.ok(byName.some((n) => n.includes('Positioning (BHV-04')), 'a behavior it depends on');
  const direct = notesFor('react', ['Tour'], { direct: true });
  assert.ok(direct.length < byName.length);
  assert.ok(direct.every((n) => /Tour|OVL-12/.test(n)));
});

test('a name matches as a whole word and an unknown one fails', () => {
  assert.ok(notesFor('react', ['Menu'], { direct: true }).every((n) => /(^|[^A-Za-z])Menu(?![A-Za-z])|OVL-04/.test(n)));
  assert.throws(() => notesFor('react', ['Nothing']), /Unknown component/);
});
