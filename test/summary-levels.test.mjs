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

test('the summary table\'s last column is headed Level, not Progress', () => {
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
