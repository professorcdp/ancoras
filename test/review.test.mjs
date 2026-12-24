// Tests for review/review-core.js (decision 0016). Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  isStale, isAnswered, formatLine, formatAnswers, parseAnswers, splitEcho, applyAnswer,
} from '../review/review-core.js';
import * as core from '../review/review-core.js'; // the t-02 functions are reached through this, so a missing one fails its own test

const data = JSON.parse(readFileSync(new URL('../anchors.json', import.meta.url), 'utf8'));
const byId = id => data.anchors.find(a => a.id === id);

test('parse: verdicts, fields, header and blank lines', () => {
  const { answers, errors } = parseAnswers([
    'ÂNCORAS REVIEW — 2026-10-26 — 3 answers', '',
    'vir-pres-tu-1 OK',
    'poder-pps-tu-1 CHANGE | pt: Não pudeste vir ontem? | en: Couldn\'t you come? | note: mais natural',
    'ser-pps-ele-1 FORM | note: aqui diria «foi ele»',
  ].join('\n'));
  assert.deepEqual(errors, []);
  assert.deepEqual(answers, [
    { id: 'vir-pres-tu-1', verdict: 'OK' },
    { id: 'poder-pps-tu-1', verdict: 'CHANGE', pt: 'Não pudeste vir ontem?', en: 'Couldn\'t you come?', note: 'mais natural' },
    { id: 'ser-pps-ele-1', verdict: 'FORM', note: 'aqui diria «foi ele»' },
  ]);
});

test('parse: a "|" inside a field stays in the text; accents survive (incl. decomposed)', () => {
  const { answers, errors } = parseAnswers('dar-pres-eu-1 CHANGE | pt: Dou-te a minha palavra | ou não | note: a | b é igual\r\n');
  assert.deepEqual(errors, []);
  assert.equal(answers[0].pt, 'Dou-te a minha palavra | ou não');
  assert.equal(answers[0].note, 'a | b é igual');
  const decomposed = parseAnswers('x-1 FORM | note: pôde');
  assert.equal(decomposed.answers[0].note, 'pôde');
});

test('parse: bad lines, unknown verdicts and repeats are reported, not applied', () => {
  const { answers, errors } = parseAnswers('vir-pres-tu-1 MAYBE\njust some text\nvir-pres-eu-1 OK | colour: red\nvir-pres-ele-1 OK\nvir-pres-ele-1 FORM');
  assert.deepEqual(answers.map(a => a.id), ['vir-pres-ele-1']);
  assert.equal(errors.length, 4);
  assert.match(errors[3].reason, /answered twice/);
});

test('format → parse round-trips; prefilled fields left alone are not sent', () => {
  const a = byId('poder-pps-tu-1');
  const untouched = { verdict: 'CHANGE', pt: a.pt, en: a.en, note: '', givenOn: a.pt };
  assert.equal(formatLine(a, untouched), 'poder-pps-tu-1 CHANGE');
  const edited = { verdict: 'CHANGE', pt: 'Ontem  não\npudeste vir?', en: a.en, note: 'ordem | ritmo', givenOn: a.pt };
  const line = formatLine(a, edited);
  assert.equal(line, 'poder-pps-tu-1 CHANGE | pt: Ontem não pudeste vir? | note: ordem | ritmo');
  assert.deepEqual(parseAnswers(line).answers[0], { id: 'poder-pps-tu-1', verdict: 'CHANGE', pt: 'Ontem não pudeste vir?', note: 'ordem | ritmo' });
});

test('stale rule: an answer given on different Portuguese is "Updated" and never copied', () => {
  const a = byId('vir-pres-tu-1');
  const fresh = { verdict: 'OK', givenOn: a.pt };
  const stale = { verdict: 'OK', givenOn: 'De onde vens? — Venho de Lisboa.' };
  assert.equal(isStale(fresh, a), false);
  assert.equal(isStale(stale, a), true);
  assert.equal(isAnswered(stale, a), false);
  assert.equal(isAnswered({ verdict: null, givenOn: a.pt, note: 'só nota' }, a), false); // no verdict
  const text = formatAnswers(data.anchors, { 'vir-pres-tu-1': stale, 'vir-pres-eu-1': { verdict: 'OK', givenOn: byId('vir-pres-eu-1').pt } }, '2026-10-26');
  assert.deepEqual(text.split('\n'), ['ÂNCORAS REVIEW — 2026-10-26 — 1 answer', 'vir-pres-eu-1 OK']);
});

test('apply OK: clears needs_native_check only', () => {
  // The real data is fully reviewed now, so build an unchecked input here.
  const a = { ...byId('poder-pres-tu-1'), needs_native_check: true };
  const r = applyAnswer(a, { id: a.id, verdict: 'OK' });
  assert.equal(r.status, 'applied');
  assert.deepEqual(r.anchor, { ...a, needs_native_check: false });
  assert.equal(a.needs_native_check, true); // input unchanged
});

test('apply CHANGE: new pt and en; skipped if a target form is gone', () => {
  const a = { ...byId('poder-pps-tu-1'), needs_native_check: true }; // target: pudeste
  const ok = applyAnswer(a, { id: a.id, verdict: 'CHANGE', pt: 'Ontem não pudeste vir?', en: 'Couldn\'t you come yesterday?' });
  assert.equal(ok.status, 'applied');
  assert.equal(ok.anchor.pt, 'Ontem não pudeste vir?');
  assert.equal(ok.anchor.en, 'Couldn\'t you come yesterday?');
  assert.equal(ok.anchor.needs_native_check, false);
  const gone = applyAnswer(a, { id: a.id, verdict: 'CHANGE', pt: 'Não conseguiste vir ontem?' });
  assert.equal(gone.status, 'skipped');
  assert.match(gone.reason, /"pudeste" no longer/);
  const accent = applyAnswer(a, { id: a.id, verdict: 'CHANGE', pt: 'Não pudeste vir?'.replace('pudeste', 'púdeste') });
  assert.equal(accent.status, 'skipped'); // accents count: the form must stay exactly as it is
});

test('apply CHANGE on an echo pair: re-split into turns; needs both turns', () => {
  const a = byId('vir-pres-tu-1'); // De onde vens? — Venho do Porto.
  const r = applyAnswer(a, { id: a.id, verdict: 'CHANGE', pt: 'De onde é que vens? — Venho do Porto.' });
  assert.equal(r.status, 'applied');
  assert.deepEqual(r.anchor.turns, ['De onde é que vens?', 'Venho do Porto.']);
  assert.equal(r.anchor.pt, 'De onde é que vens? — Venho do Porto.');
  const one = applyAnswer(a, { id: a.id, verdict: 'CHANGE', pt: 'De onde vens? Venho do Porto.' });
  assert.equal(one.status, 'skipped');
  assert.match(one.reason, /question — answer/);
  assert.deepEqual(splitEcho('A? — B.'), ['A?', 'B.']);
  assert.equal(splitEcho('A? — B. — C.'), null);
});

test('apply FORM and unknown ids: nothing changes', () => {
  const a = byId('ser-pps-ele-1');
  assert.equal(applyAnswer(a, { id: a.id, verdict: 'FORM', note: 'x' }).status, 'flagged');
  assert.equal(applyAnswer(undefined, { id: 'nope-1', verdict: 'OK' }).status, 'skipped');
});

// ---- Slice t-02: Transfer sentences on the review page (#13) ----

const anchorWith = (transfer, over = {}) => ({
  id: 'vir-pres-eu-1', kind: 'formula', pt: 'Já venho!', en: 'Be right back!', established: true,
  needs_native_check: false, targets: [{ verb: 'vir', tense: 'pres', person: 'eu', form: 'venho' }], transfer, ...over,
});
const clone = x => JSON.parse(JSON.stringify(x));

test('reviewItems: each anchor is followed by its listed Transfer entries, numbered from 1, in file order', () => {
  const a = anchorWith([{ pt: 'Venho tarde.', en: 'I come late.', needs_native_check: true }, { pt: 'Venho cedo.', en: 'I come early.' }]);
  const b = anchorWith([], { id: 'vir-pres-eu-2' });
  const items = core.reviewItems([a, b]);
  assert.equal(items.length, 4);
  assert.equal(items[0], a); // the same object, unchanged
  assert.equal(items[3], b);
  assert.deepEqual(items[1], {
    id: 'vir-pres-eu-1-t1', kind: 'transfer', pt: 'Venho tarde.', en: 'I come late.', needs_native_check: true,
    established: false, targets: a.targets,
  });
  assert.deepEqual(items[2], {
    id: 'vir-pres-eu-1-t2', kind: 'transfer', pt: 'Venho cedo.', en: 'I come early.', needs_native_check: false,
    established: false, targets: a.targets,
  });
});

test('reviewItems: a plain-string entry or a malformed entry is not listed but still counts toward the position', () => {
  const a = anchorWith(['Venho já.', { pt: 'Venho tarde.', en: 'x', needs_native_check: true }, { pt: '   ', en: 'blank' }, null, 7, { en: 'no pt' }, { pt: 'Venho cedo.', en: 'y', needs_native_check: true }]);
  const ids = core.reviewItems([a]).map(i => i.id);
  assert.deepEqual(ids, ['vir-pres-eu-1', 'vir-pres-eu-1-t2', 'vir-pres-eu-1-t7']);
});

test('reviewItems: needs_native_check follows truthiness; en is empty text when it is not a string', () => {
  const a = anchorWith([{ pt: 'Venho a.', en: 5, needs_native_check: 1 }, { pt: 'Venho b.', needs_native_check: 'yes' }, { pt: 'Venho c.', en: 'c', needs_native_check: 0 }, { pt: 'Venho d.', en: 'd' }]);
  const [, t1, t2, t3, t4] = core.reviewItems([a]);
  assert.equal(t1.en, ''); assert.equal(t1.needs_native_check, true);
  assert.equal(t2.en, ''); assert.equal(t2.needs_native_check, true);
  assert.equal(t3.needs_native_check, false);
  assert.equal(t4.needs_native_check, false);
});

test('reviewItems: targets are only those whose form is in the sentence (two targets, one form present)', () => {
  const a = anchorWith([{ pt: 'Tu vens cedo.', en: 'You come early.', needs_native_check: true }], {
    id: 'vir-pres-tu-1', targets: [{ verb: 'vir', tense: 'pres', person: 'tu', form: 'vens' }, { verb: 'vir', tense: 'pres', person: 'eu', form: 'venho' }],
  });
  const t = core.reviewItems([a])[1];
  assert.deepEqual(t.targets, [{ verb: 'vir', tense: 'pres', person: 'tu', form: 'vens' }]);
  const none = core.reviewItems([anchorWith([{ pt: 'Chego cedo.', en: 'x', needs_native_check: true }])])[1];
  assert.deepEqual(none.targets, []);
});

test('reviewItems: junk in the list, a missing or bad transfer, or a non-list input never throws and never changes the input', () => {
  const good = anchorWith([{ pt: 'Venho tarde.', en: 'x', needs_native_check: true }]);
  const noTransfer = anchorWith(undefined, { id: 'a-2' }); delete noTransfer.transfer;
  const badTransfer = anchorWith('oops', { id: 'a-3' });
  const objTransfer = anchorWith({ pt: 'Venho.' }, { id: 'a-4' });
  const input = [null, 'text', 4, good, [], noTransfer, badTransfer, objTransfer, undefined];
  const before = clone(input);
  const items = core.reviewItems(input);
  assert.deepEqual(items.map(i => i.id), ['vir-pres-eu-1', 'vir-pres-eu-1-t1', 'a-2', 'a-3', 'a-4']);
  assert.deepEqual(clone(input), before);
  for (const bad of [undefined, null, 'x', 5, {}, { length: 2 }]) assert.deepEqual(core.reviewItems(bad), []);
  assert.deepEqual(core.reviewItems([]), []);
});

test('round trip: answers on Transfer items travel with their ids; a stale one is not sent', () => {
  const a = anchorWith([{ pt: 'Venho tarde.', en: 'I come late.', needs_native_check: true }, { pt: 'Venho cedo.', en: 'I come early.', needs_native_check: true }]);
  const items = core.reviewItems([a]);
  const [, t1, t2] = items;
  const answers = {
    [a.id]: { verdict: 'OK', givenOn: a.pt },
    [t1.id]: { verdict: 'CHANGE', pt: 'Venho sempre tarde.', en: 'I always come late.', note: '', givenOn: t1.pt },
    [t2.id]: { verdict: 'OK', givenOn: 'Venho muito cedo.' }, // given on other Portuguese: stale
  };
  const text = formatAnswers(items, answers, '2026-12-24');
  assert.deepEqual(text.split('\n'), [
    'ÂNCORAS REVIEW — 2026-12-24 — 2 answers',
    'vir-pres-eu-1 OK',
    'vir-pres-eu-1-t1 CHANGE | pt: Venho sempre tarde. | en: I always come late.',
  ]);
  const { answers: parsed, errors } = parseAnswers(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(parsed.map(p => p.id), ['vir-pres-eu-1', 'vir-pres-eu-1-t1']);
  assert.equal(parsed[1].pt, 'Venho sempre tarde.');
});

const ta = (over = {}) => anchorWith([
  'Venho já.',
  { pt: 'Venho tarde.', en: 'I come late.', needs_native_check: true, extra: 'keep me' },
  { pt: 'Venho cedo.', en: 'I come early.', needs_native_check: true },
], { needs_native_check: true, ...over });

test('applyToAnchors OK on a Transfer id: clears only that entry\'s flag, adds no fields, leaves the rest alone', () => {
  const list = [anchorWith([], { id: 'zz-1' }), ta()];
  const before = clone(list);
  const r = core.applyToAnchors(list, { id: 'vir-pres-eu-1-t2', verdict: 'OK' });
  assert.equal(r.status, 'applied');
  assert.equal(r.index, 1);
  const expected = clone(list[1]);
  expected.transfer[1] = { pt: 'Venho tarde.', en: 'I come late.', needs_native_check: false, extra: 'keep me' };
  assert.deepEqual(r.anchor, expected);
  assert.equal(r.anchor.needs_native_check, true); // the anchor's own flag is not touched
  assert.deepEqual(Object.keys(r.anchor.transfer[1]).sort(), ['en', 'extra', 'needs_native_check', 'pt']);
  assert.deepEqual(list, before); // input unchanged
  assert.equal(list[1].transfer[1].needs_native_check, true);
});

test('applyToAnchors CHANGE on a Transfer id: new pt (and en if given), flag cleared, nothing else touched', () => {
  const list = [ta()];
  const before = clone(list);
  const r = core.applyToAnchors(list, { id: 'vir-pres-eu-1-t3', verdict: 'CHANGE', pt: 'Venho muito cedo.', en: 'I come very early.' });
  assert.equal(r.status, 'applied');
  assert.equal(r.index, 0);
  assert.deepEqual(r.anchor.transfer[2], { pt: 'Venho muito cedo.', en: 'I come very early.', needs_native_check: false });
  assert.deepEqual(r.anchor.transfer[0], 'Venho já.');
  assert.deepEqual(r.anchor.transfer[1], list[0].transfer[1]);
  assert.equal(r.anchor.pt, 'Já venho!');
  assert.equal(r.anchor.kind, 'formula');
  const ptOnly = core.applyToAnchors(list, { id: 'vir-pres-eu-1-t3', verdict: 'CHANGE', pt: 'Venho mais cedo.' });
  assert.deepEqual(ptOnly.anchor.transfer[2], { pt: 'Venho mais cedo.', en: 'I come early.', needs_native_check: false });
  assert.deepEqual(list, before);
});

test('applyToAnchors CHANGE that loses the target form is skipped; FORM is flagged; neither has an anchor', () => {
  const list = [ta()];
  const lost = core.applyToAnchors(list, { id: 'vir-pres-eu-1-t2', verdict: 'CHANGE', pt: 'Chego tarde.' });
  assert.equal(lost.status, 'skipped');
  assert.match(lost.reason, /"venho" no longer/);
  assert.equal('anchor' in lost, false);
  const form = core.applyToAnchors(list, { id: 'vir-pres-eu-1-t2', verdict: 'FORM', note: 'diria outra forma' });
  assert.equal(form.status, 'flagged');
  assert.match(form.reason, /diria outra forma/);
  assert.equal('anchor' in form, false);
});

test('applyToAnchors with an anchor id gives what applyAnswer gives, plus the index', () => {
  const list = [anchorWith([], { id: 'zz-1', targets: [] }), ta()];
  const answer = { id: 'vir-pres-eu-1', verdict: 'OK' };
  const r = core.applyToAnchors(list, answer);
  assert.deepEqual(r, { ...applyAnswer(list[1], answer), index: 1 });
  assert.equal(r.status, 'applied');
  assert.equal(r.anchor.needs_native_check, false);
  const ch = { id: 'vir-pres-eu-1', verdict: 'CHANGE', pt: 'Já chego!' };
  const skipped = core.applyToAnchors(list, ch);
  assert.deepEqual(skipped, applyAnswer(list[1], ch));
  assert.equal(skipped.status, 'skipped');
  assert.equal('index' in skipped, false);
  assert.equal(core.applyToAnchors(list, { id: 'vir-pres-eu-1', verdict: 'FORM' }).status, 'flagged');
});

test('applyToAnchors: an unknown id, a position out of range, or an unlisted entry is skipped as unknown', () => {
  const list = [ta()];
  const before = clone(list);
  for (const id of ['nope-9', 'vir-pres-eu-1-t4', 'vir-pres-eu-1-t0', 'vir-pres-eu-1-t1' /* a plain string */, 'vir-pres-eu-1-t', 'zz-1-t2']) {
    const r = core.applyToAnchors(list, { id, verdict: 'OK' });
    assert.deepEqual(r, { status: 'skipped', reason: `unknown anchor id "${id}"` }, id);
  }
  assert.deepEqual(core.applyToAnchors([], { id: 'x-1', verdict: 'OK' }).status, 'skipped');
  assert.deepEqual(list, before);
});

test('reviewProgress: with nothing marked CHECK it counts everything', () => {
  const items = [anchorWith([], { id: 'a-1' }), anchorWith([], { id: 'a-2' }), anchorWith([], { id: 'a-3' }), anchorWith([], { id: 'a-4' })];
  const answers = { 'a-1': { verdict: 'OK', givenOn: items[0].pt }, 'a-2': { verdict: 'OK', givenOn: 'stale' } };
  assert.deepEqual(core.reviewProgress(items, answers), { text: '1 of 4 answered', fraction: 0.25 });
  assert.deepEqual(core.reviewProgress([], {}), { text: '0 of 0 answered', fraction: 0 });
  assert.deepEqual(core.reviewProgress(items, undefined), { text: '0 of 4 answered', fraction: 0 });
});

test('reviewProgress: with CHECK items it counts those first and the total in brackets', () => {
  const items = [
    anchorWith([], { id: 'a-1' }),
    anchorWith([], { id: 'a-2', needs_native_check: true }),
    anchorWith([], { id: 'a-3', needs_native_check: true }),
    anchorWith([], { id: 'a-4', needs_native_check: true }),
  ];
  const answers = {
    'a-1': { verdict: 'OK', givenOn: items[0].pt },
    'a-2': { verdict: 'FORM', givenOn: items[1].pt },
    'a-3': { verdict: null, givenOn: items[2].pt },
  };
  const r = core.reviewProgress(items, answers);
  assert.equal(r.text, '1 of 3 marked CHECK answered (2 of 4 in all)');
  assert.equal(r.fraction, 1 / 3);
});

test('defaultFilter: "check" when any item is marked CHECK, else "all"', () => {
  assert.equal(core.defaultFilter([anchorWith([], { id: 'a-1' }), anchorWith([], { id: 'a-2', needs_native_check: true })]), 'check');
  assert.equal(core.defaultFilter([anchorWith([], { id: 'a-1' }), anchorWith([], { id: 'a-2', needs_native_check: 'yes' })]), 'all'); // only true counts
  assert.equal(core.defaultFilter([anchorWith([], { id: 'a-1' })]), 'all');
  assert.equal(core.defaultFilter([]), 'all');
});

const squash = f => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\s+/g, ' ');

test('review.js builds its cards from reviewItems, opens on defaultFilter, shows reviewProgress, and labels extra sentences', () => {
  const src = squash('../review/review.js');
  assert.match(src, /import \{[^}]*\breviewItems\b[^}]*\} from '\.\/review-core\.js'/);
  assert.match(src, /import \{[^}]*\breviewProgress\b[^}]*\} from '\.\/review-core\.js'/);
  assert.match(src, /import \{[^}]*\bdefaultFilter\b[^}]*\} from '\.\/review-core\.js'/);
  assert.match(src, /reviewItems\(/);
  assert.match(src, /defaultFilter\(/);
  assert.match(src, /reviewProgress\(/);
  assert.match(src, /extra sentence/);
  assert.doesNotMatch(src, /of \$\{anchors\.length\} answered/); // the old progress text is gone
});

test('the review page intro has the new sentence and not the old one', () => {
  const html = squash('../review/index.html');
  assert.ok(html.includes("Cards marked CHECK are the ones that still need your answer; the others have already been checked."));
  assert.ok(!html.includes('matter most'));
  assert.ok(!html.includes("'set phrase' ones should be fine"));
});
