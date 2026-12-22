// Tests for brief 2-06: the session summary by level, read from the source of js/practice.js
// and style.css (as test/home-levels.test.mjs does). Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const practice = read('../js/practice.js');
const css = read('../style.css');

// Source with whole-line and trailing comments removed, and adjacent string pieces joined.
const code = practice.split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/\s\/\/\s.*$/, '')).join('\n');
const joined = code.replace(/(['"`])\s*\+\s*\n?\s*\1/g, '');

const importsFrom = (src, file) =>
  [...src.matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]\\./${file}['"]`, 'g'))].map(m => m[1]).join(',');

test('practice.js imports levelChanges, formLabel (progress) and lookedUpNote, topLevel (session)', () => {
  const p = importsFrom(code, 'progress.js'), s = importsFrom(code, 'session.js');
  for (const n of ['levelChanges', 'formLabel']) assert.match(p, new RegExp(`\\b${n}\\b`), `${n} not imported from progress.js`);
  for (const n of ['lookedUpNote', 'topLevel']) assert.match(s, new RegExp(`\\b${n}\\b`), `${n} not imported from session.js`);
  for (const n of ['levelChanges(', 'lookedUpNote(', 'formLabel(', 'topLevel(']) assert.ok(code.includes(n), `${n} not called`);
  assert.match(code, /\bLEVELS\b/);
});

test('the summary table has a Level header and no Progress header', () => {
  assert.match(code, /el\('th',\s*\{[^}]*\},\s*'Level'\)/);
  assert.doesNotMatch(code, /el\('th',\s*\{[^}]*\},\s*'Progress'\)/);
});

test('the old mastery code is gone from practice.js', () => {
  for (const w of ['missedThisSession', 'cellStatus', 'streak reset', 'mastered-tag', 'reset-tag']) {
    assert.ok(!code.includes(w), `practice.js still has ${w}`);
  }
  assert.doesNotMatch(code, /\b(isMastered|groupMastered|MASTERY_)/);
});

test('the explanatory line under the headline is the new text word for word', () => {
  assert.ok(joined.includes(
    'Levels: Meet makes a form Met; a first-try Recall or Echo, In a phrase; a first-try Transfer, On its own. ' +
    'Answers you looked up are not counted. Progress is saved after every answer.'));
  assert.ok(!joined.includes('Mastery counts'));
});

test('no quoted learner-facing text in practice.js says mastery, mastered or streak', () => {
  const strings = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|`([^`]*)`/g)].map(m => m[1] ?? m[2]);
  for (const s of strings) assert.doesNotMatch(s, /mastery|mastered|streak/i, `text still says: ${s}`);
});

test('Discriminate taps carry the lookedUp flag', () => {
  assert.match(code, /taps\.push\(\{[^}]*\blookedUp\b[^}]*\}\)/);
});

test('the Discriminate column shows "(+N looked up)" from the lookedUp bucket', () => {
  assert.match(joined, /looked up\)/);
  assert.match(joined, /\+\$\{[^}]*\}\s*looked up\)|\(\+['"`]?\s*\+|\(\+/);
  assert.match(code, /\blookedUp\b[^\n]*\.total|\.total[^\n]*\blookedUp\b|const \{[^}]*lookedUp[^}]*\} = t\b/);
});

test('the looked-up note for typed steps is built by lookedUpNote from a per-attempt list (#40)', () => {
  // each attempt's flag is remembered in order: pushed to a list, not added once to a Set
  assert.doesNotMatch(code, /lookedUp\[step\.key\]\.add\(/);
  assert.match(code, /\.push\(\s*peeked\s*\)|\.push\([^)]*peeked[^)]*\)/);
  assert.match(code, /lookedUpNote\(/);
  // the old fixed tag text is no longer the only thing shown
  assert.doesNotMatch(code, /,\s*'looked up'\s*\);\s*\n\s*(const|function)\s+lookedUpTag|const lookedUpTag = \(\) =>[^\n]*'looked up'\)/);
});

test('each Level cell has a title from formLabel with topLevel, and tags for changes', () => {
  assert.match(code, /formLabel\([^)]*top[^)]*\)|formLabel\(/);
  assert.match(code, /levelChanges\(\s*[\w.()]+,\s*[\w.()]+\s*\)/);
});

test('level-change tags: good news and warnings are separate classes, in code and in css', () => {
  const classes = [...code.matchAll(/class:\s*['"`]([^'"`]*(?:level|change)[^'"`]*)['"`]/gi)].map(m => m[1]);
  assert.ok(classes.length >= 2 || /good|warn/.test(code), 'no separate classes found for the level tags');
  assert.match(code, /↑|startsWith|good/);
  assert.match(code, /warn|bad|down|slip/i);
  assert.match(css, /\.(level|change|lvchg|lv-?tag)[\w-]*(good|up|gain|ok)[\w-]*|\.[\w-]*(good|up|gain)[\w-]*tag/i, 'no css for the good-news tag');
  assert.match(css, /\.(level|change|lvchg|lv-?tag)[\w-]*(warn|down|drop|slip|bad)[\w-]*|\.[\w-]*(warn|down|drop|slip)[\w-]*tag/i, 'no css for the warning tag');
});

test('style.css: .reset-tag, --sq-learning and --sq-mastered are gone; .mastered-tag stays', () => {
  assert.doesNotMatch(css, /\.reset-tag/);
  assert.doesNotMatch(css, /--sq-learning/);
  assert.doesNotMatch(css, /--sq-mastered/);
  assert.match(css, /\.mastered-tag/);
});

// Brief p-02: Level sits right after Form, may wrap, and "(+N looked up)" follows a real space.

test('p-02: the summary header lists Level right after Form and before the step columns', () => {
  const form = code.indexOf("el('th', { scope: 'col' }, 'Form')");
  const level = code.search(/el\('th',\s*\{[^}]*\},\s*'Level'\)/);
  const steps = code.indexOf('columns.map(([name])');
  assert.ok(form > -1 && level > -1 && steps > -1, 'header pieces not found');
  assert.ok(form < level && level < steps, 'Level header is not between Form and the step columns');
  const afterSteps = code.slice(steps, code.indexOf('el(\'tbody\'', steps));
  assert.doesNotMatch(afterSteps, /'Level'/, 'a Level header still comes after the step columns');
});

test('p-02: in each body row the Level cell comes after the Form cell and before the step cells', () => {
  const form = code.indexOf('el(\'b\', {}, cell.form)');
  const level = code.indexOf('levelCell(cell)', form);
  const steps = code.indexOf('columns.map(([, key]) => status(key, i))');
  assert.ok(form > -1 && level > -1 && steps > -1, 'row pieces not found');
  assert.ok(form < level && level < steps, 'levelCell(cell) is not between the Form cell and the step cells');
});

test('p-02: the Level cell has class level, keeps its title, and holds the name in a lv-name span before the tags', () => {
  const start = code.indexOf('const levelCell');
  const cellCode = code.slice(start, code.indexOf('const rows', start));
  assert.match(cellCode, /el\('td',\s*\{[^}]*class:\s*'level'[^}]*\}/);
  assert.match(cellCode, /title:\s*formLabel\(/);
  assert.match(cellCode, /el\('span',\s*\{\s*class:\s*'lv-name'\s*\},\s*LEVELS\[rec\.level\]\s*\)\s*,\s*\.\.\.tags/);
});

test('p-02: css lets the Level cell wrap but keeps the level name on one line', () => {
  assert.match(css, /table\.summary td\.level\s*\{[^}]*white-space:\s*normal/);
  assert.match(css, /\.lv-name\s*\{[^}]*white-space:\s*nowrap/);
  // the other cells stay nowrap
  assert.match(css, /table\.summary th,\s*table\.summary td\s*\{[^}]*white-space:\s*nowrap/);
});

test('p-02: "(+N looked up)" is preceded by its own space, present only with the tag, and the tag text has none', () => {
  assert.ok(joined.includes('`(+${looked.total} looked up)`'), 'tag text changed or has a leading space');
  assert.match(joined, /looked\.total\s*\?\s*\[\s*' ',\s*el\('span',\s*\{\s*class:\s*'looked-tag'\s*\}/);
  assert.match(joined, /\]\s*:\s*null/);
});

// Brief p-02, rework round 1: a browser only breaks a line at a space, so each change tag
// needs its own ' ' text child before it.

test('p-02: in the Level cell every change tag is preceded by a separate space child', () => {
  const start = code.indexOf('const levelCell');
  const cellCode = code.slice(start, code.indexOf('const rows', start));
  assert.ok(start > -1, 'levelCell not found');
  assert.match(cellCode, /const tags\s*=\s*levelChanges\([^\n]*\.map\(\s*\w+\s*=>\s*\[\s*' ',\s*el\('span'/,
    'tags are not built as [\' \', el(\'span\', ...)] pairs');
});
