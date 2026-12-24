// Tests for js/validate.js. Run with: node --test
// Each test starts from a tiny valid sample, breaks one thing, and checks that
// the expected problem is reported.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, formatProblem, containsForm } from '../js/validate.js';

const SAMPLE = {
  version: 1,
  language: 'pt-PT',
  persons: ['eu', 'ele'],
  person_notes: {},
  tenses: { pres: 'Presente', pps: 'Pretérito perfeito simples' },
  verbs: {
    vir: {
      gloss: 'to come', confusion_set: ['ver'], pps_pattern: 'irregular',
      forms: { pres: { eu: 'venho', ele: 'vem' }, pps: { eu: 'vim', ele: 'veio' } },
    },
    ver: {
      gloss: 'to see', confusion_set: ['vir'], pps_pattern: 'irregular',
      forms: { pres: { eu: 'vejo', ele: 'vê' }, pps: { eu: 'vi', ele: 'viu' } },
    },
  },
  rules: [],
  anchors: [
    {
      id: 'vir-pps-eu-1', kind: 'contrast', pt: 'Vim, vi e venci.', en: 'I came, I saw, I conquered.',
      established: true, needs_native_check: false, transfer: [],
      targets: [
        { verb: 'vir', tense: 'pps', person: 'eu', form: 'vim' },
        { verb: 'ver', tense: 'pps', person: 'eu', form: 'vi' },
      ],
    },
    {
      id: 'vir-pres-ele-1', kind: 'echo', pt: 'Quem vem? — Venho eu.', en: "Who's coming? — I am.",
      turns: ['Quem vem?', 'Venho eu.'], established: false, needs_native_check: true, transfer: [],
      targets: [
        { verb: 'vir', tense: 'pres', person: 'ele', form: 'vem' },
        { verb: 'vir', tense: 'pres', person: 'eu', form: 'venho' },
      ],
    },
    {
      id: 'vir-pps-ele-1', kind: 'sentence', pt: 'Ele veio ontem.', en: 'He came yesterday.',
      established: false, needs_native_check: true, transfer: [],
      targets: [{ verb: 'vir', tense: 'pps', person: 'ele', form: 'veio' }],
    },
    {
      id: 'ver-pres-eu-1', kind: 'formula', pt: 'Vejo que sim.', en: 'I see so.',
      established: true, needs_native_check: false, transfer: [],
      targets: [{ verb: 'ver', tense: 'pres', person: 'eu', form: 'vejo' }],
    },
  ],
  uncovered_cells: ['ver.pres.ele', 'ver.pps.ele'],
};

const sample = () => structuredClone(SAMPLE);
const anchor = (d, id) => d.anchors.find(a => a.id === id);

// Validate `data` and assert that some problem matches `ref` and `msg` (regexes).
function expectProblem(data, ref, msg) {
  const { problems } = validate(data);
  const lines = problems.map(formatProblem);
  assert.ok(
    problems.some(p => ref.test(p.ref) && msg.test(p.msg)),
    `expected a problem matching ${ref} / ${msg}, got:\n  ${lines.join('\n  ') || '(none)'}`
  );
  return problems;
}

test('the sample is valid', () => {
  const { problems, stats } = validate(sample());
  assert.deepEqual(problems.map(formatProblem), []);
  assert.deepEqual(stats, { verbs: 2, anchors: 4, cells: 8, covered: 6 });
});

test('the real anchors.json passes', () => {
  const data = JSON.parse(readFileSync(new URL('../anchors.json', import.meta.url), 'utf8'));
  const { problems } = validate(data);
  assert.deepEqual(problems.map(formatProblem), []);
});

test('target form missing from pt', () => {
  const d = sample();
  anchor(d, 'vir-pps-ele-1').pt = 'Ele chegou ontem.';
  expectProblem(d, /^anchor vir-pps-ele-1$/, /"veio".*not found in pt/);
});

test('form matching: case-insensitive, whole word, accents significant', () => {
  assert.equal(containsForm('Vim, vi e venci.', 'vim'), true);
  assert.equal(containsForm('Vim!', 'vi'), false);
  assert.equal(containsForm('Vi-o ontem.', 'vi'), true);
  assert.equal(containsForm('Ele pôde.', 'pode'), false);
});

test('duplicate anchor id', () => {
  const d = sample();
  anchor(d, 'vir-pps-ele-1').id = 'ver-pres-eu-1';
  expectProblem(d, /^anchor ver-pres-eu-1$/, /duplicate id/);
});

test('one-sided confusion set', () => {
  const d = sample();
  d.verbs.ver.confusion_set = [];
  expectProblem(d, /^verb vir$/, /lists "ver", but ver does not list vir/);
});

test('target form differs from the paradigm', () => {
  const d = sample();
  d.verbs.vir.forms.pps.ele = 'veiu';
  expectProblem(d, /^anchor vir-pps-ele-1$/, /form "veio" differs from verbs form "veiu"/);
});

test('cell listed as uncovered but actually covered', () => {
  const d = sample();
  d.uncovered_cells.push('vir.pps.ele');
  expectProblem(d, /^uncovered_cells vir\.pps\.ele$/, /is covered by vir-pps-ele-1/);
});

test('cell neither covered nor listed as uncovered', () => {
  const d = sample();
  d.uncovered_cells = ['ver.pres.ele'];
  expectProblem(d, /^cell ver\.pps\.ele$/, /no anchor and is not listed/);
});

test('echo anchor with bad turns', () => {
  const d = sample();
  anchor(d, 'vir-pres-ele-1').turns = ['Quem vem?'];
  expectProblem(d, /^anchor vir-pres-ele-1$/, /two non-empty strings/);
});

test('echo anchor whose pt matches its turns passes', () => {
  const d = sample();
  const echo = anchor(d, 'vir-pres-ele-1');
  assert.equal(echo.pt, echo.turns.join(' — '));
  assert.deepEqual(validate(d).problems.filter(p => /turns joined/.test(p.msg)), []);
});

test('echo anchor whose pt differs from its turns', () => {
  const d = sample();
  anchor(d, 'vir-pres-ele-1').pt = 'Quem vem? - Venho eu.'; // hyphen instead of the em dash
  expectProblem(d, /^anchor vir-pres-ele-1$/, /pt does not equal its turns joined with ' — '/);
});

test('unknown anchor kind', () => {
  const d = sample();
  anchor(d, 'ver-pres-eu-1').kind = 'proverb';
  expectProblem(d, /^anchor ver-pres-eu-1$/, /unknown kind "proverb"/);
});

test('null target is reported, not a crash', () => {
  const d = sample();
  anchor(d, 'vir-pps-eu-1').targets.splice(1, 0, null);
  expectProblem(d, /^anchor vir-pps-eu-1$/, /target #2 is not an object/);
});

test('null anchor is reported, not a crash', () => {
  const d = sample();
  d.anchors.splice(2, 0, null);
  expectProblem(d, /^anchor #3$/, /is not an object/);
});

test('null verb is reported, not a crash', () => {
  const d = sample();
  d.verbs.ver = null;
  expectProblem(d, /^verb ver$/, /is not an object/);
});

test('wrong-shaped top-level fields are reported, not a crash', () => {
  for (const bad of [null, [], 'text']) {
    const d = sample();
    d.verbs = bad;
    d.anchors = bad;
    expectProblem(d, /^file$/, /"verbs" is not an object/);
  }
  assert.ok(validate(null).problems.length);
});

// ---- t-01: the validator checks each anchor's `transfer` (#13) ----

// Put `transfer` on the anchor and return the messages about it ("transfer ..."), as "ref: msg".
function transferProblems(transfer, id = 'vir-pps-ele-1', edit = () => {}) {
  const d = sample();
  const a = anchor(d, id);
  if (transfer === undefined) delete a.transfer; else a.transfer = transfer;
  edit(a);
  return validate(d).problems.filter(p => /transfer/.test(p.msg)).map(p => `${p.ref}: ${p.msg}`);
}
const REF = 'anchor vir-pps-ele-1';

test('transfer: valid entries, an empty list and a missing transfer give no problem', () => {
  assert.deepEqual(transferProblems(['Ele veio cedo.']), []);
  assert.deepEqual(transferProblems([{ pt: 'Ele veio cedo.', en: 'He came early.' }]), []);
  assert.deepEqual(transferProblems([{ pt: 'Ele veio cedo.', en: 'He came early.', needs_native_check: true }]), []);
  assert.deepEqual(transferProblems([{ pt: 'Ele veio cedo.', en: 'He came early.', needs_native_check: false }]), []);
  assert.deepEqual(transferProblems([]), []);
  assert.deepEqual(transferProblems(undefined), []);
  assert.deepEqual(validate(sample()).problems, []);
});

test('transfer: a transfer that is not a list is reported', () => {
  for (const bad of ['Ele veio.', { pt: 'Ele veio.' }, 5]) {
    assert.deepEqual(transferProblems(bad), [`${REF}: "transfer" is not a list`], JSON.stringify(bad));
  }
});

test('transfer: an entry that is neither a string nor an object is reported with its position', () => {
  assert.deepEqual(transferProblems([{ pt: 'Ele veio.', en: 'x' }, 7]), [`${REF}: transfer #2 is not a string or an object`]);
  assert.deepEqual(transferProblems([null]), [`${REF}: transfer #1 is not a string or an object`]);
  assert.deepEqual(transferProblems([['Ele veio.']]), [`${REF}: transfer #1 is not a string or an object`]);
});

test('transfer: a blank string, or an object with a missing, non-string or blank pt, has no pt', () => {
  assert.deepEqual(transferProblems(['']), [`${REF}: transfer #1 has no pt`]);
  assert.deepEqual(transferProblems(['Ele veio.', '   ']), [`${REF}: transfer #2 has no pt`]);
  assert.deepEqual(transferProblems([{ en: 'He came.' }]), [`${REF}: transfer #1 has no pt`]);
  assert.deepEqual(transferProblems([{ pt: 3, en: 'He came.' }]), [`${REF}: transfer #1 has no pt`]);
  assert.deepEqual(transferProblems([{ pt: ' ', en: 'He came.' }]), [`${REF}: transfer #1 has no pt`]);
});

test('transfer: an object with a missing, non-string or blank en has no en; a string entry is not reported for it', () => {
  assert.deepEqual(transferProblems([{ pt: 'Ele veio.' }]), [`${REF}: transfer #1 has no en`]);
  assert.deepEqual(transferProblems([{ pt: 'Ele veio.', en: 4 }]), [`${REF}: transfer #1 has no en`]);
  assert.deepEqual(transferProblems(['Ele veio.', { pt: 'Ele veio.', en: '  ' }]), [`${REF}: transfer #2 has no en`]);
  assert.deepEqual(transferProblems(['Ele veio.']), []);
});

test('transfer: needs_native_check that is not true or false is reported; true and false are not', () => {
  for (const bad of ['true', 1, 0, null, 'no']) {
    assert.deepEqual(
      transferProblems([{ pt: 'Ele veio.', en: 'He came.', needs_native_check: bad }]),
      [`${REF}: transfer #1 needs_native_check is not true or false`], JSON.stringify(bad));
  }
  assert.deepEqual(transferProblems([{ pt: 'Ele veio.', en: 'He came.', needs_native_check: true }]), []);
  assert.deepEqual(transferProblems([{ pt: 'Ele veio.', en: 'He came.', needs_native_check: false }]), []);
});

test('transfer: Portuguese without any of the anchor\'s target forms is reported with the sentence', () => {
  assert.deepEqual(transferProblems(['Ele chegou cedo.']),
    [`${REF}: transfer #1 "Ele chegou cedo." contains none of the anchor's target forms`]);
  assert.deepEqual(transferProblems([{ pt: 'Ele chegou cedo.', en: 'He arrived early.' }, 'Ele veio.', 'Nada.']),
    [`${REF}: transfer #1 "Ele chegou cedo." contains none of the anchor's target forms`,
     `${REF}: transfer #3 "Nada." contains none of the anchor's target forms`]);
});

test('transfer: the form check follows containsForm (capital counts; inside a longer word or without the accent does not)', () => {
  assert.deepEqual(transferProblems(['Veio tarde.']), []);                       // capitalized form counts
  assert.equal(transferProblems(['Ele reveio tarde.']).length, 1);              // inside a longer word
  assert.equal(transferProblems(['Ele veios tarde.']).length, 1);
  // accent: the form is "vê" in ver-pres-ele? use an anchor whose form has an accent
  const accented = transferProblems(['Eu ve isso.'], 'ver-pres-eu-1', a => { a.targets[0].form = 'vê'; });
  assert.deepEqual(accented, [`anchor ver-pres-eu-1: transfer #1 "Eu ve isso." contains none of the anchor's target forms`]);
  assert.deepEqual(transferProblems(['Eu vê isso.'], 'ver-pres-eu-1', a => { a.targets[0].form = 'vê'; }), []);
});

test('transfer: in an anchor with two targets, either form is enough', () => {
  const only = pt => transferProblems([pt], 'vir-pps-eu-1');   // targets: vim, vi
  assert.deepEqual(only('Eu vim cedo.'), []);
  assert.deepEqual(only('Eu vi isso.'), []);
  assert.deepEqual(only('Eu fui cedo.'),
    [`anchor vir-pps-eu-1: transfer #1 "Eu fui cedo." contains none of the anchor's target forms`]);
});

test('transfer: one entry with several problems gets each reported', () => {
  assert.deepEqual(
    transferProblems([{ pt: 'Ele chegou.', needs_native_check: 'x' }]).sort(),
    [`${REF}: transfer #1 has no en`,
     `${REF}: transfer #1 needs_native_check is not true or false`,
     `${REF}: transfer #1 "Ele chegou." contains none of the anchor's target forms`].sort(),
  );
});

test('transfer: the form check is skipped without Portuguese, or without a usable target form', () => {
  assert.deepEqual(transferProblems(['']), [`${REF}: transfer #1 has no pt`]);          // no "contains none" as well
  assert.deepEqual(transferProblems(['Ele chegou.'], 'vir-pps-ele-1', a => { a.targets[0].form = ''; }), []);
  assert.deepEqual(transferProblems(['Ele chegou.'], 'vir-pps-ele-1', a => { a.targets[0].form = 5; }), []);
});

test('transfer: an anchor whose targets is missing or not a list still gets the other transfer checks', () => {
  for (const targets of [undefined, 'veio', null]) {
    const got = transferProblems(['Ele chegou.', 5, { pt: 'Ele veio.' }], 'vir-pps-ele-1', a => {
      if (targets === undefined) delete a.targets; else a.targets = targets;
    });
    assert.ok(got.includes(`${REF}: transfer #2 is not a string or an object`), JSON.stringify(targets));
    assert.ok(got.includes(`${REF}: transfer #3 has no en`), JSON.stringify(targets));
    assert.ok(!got.some(m => /contains none/.test(m)), JSON.stringify(targets));
  }
  const notList = transferProblems('x', 'vir-pps-ele-1', a => { delete a.targets; });
  assert.deepEqual(notList, [`${REF}: "transfer" is not a list`]);
});

test('transfer: malformed entries never make validate throw', () => {
  const junk = [null, undefined, 0, NaN, [], [[]], {}, { pt: null }, { pt: [], en: {} }, () => 1, Symbol.iterator.toString()];
  assert.doesNotThrow(() => transferProblems(junk));
  assert.doesNotThrow(() => transferProblems(junk, 'vir-pps-eu-1', a => { a.targets = [null, 3, { form: null }]; }));
  assert.doesNotThrow(() => transferProblems(junk, 'vir-pps-eu-1', a => { delete a.targets; }));
  for (const bad of [null, 0, 'x', {}, [null]]) assert.doesNotThrow(() => transferProblems(bad));
});
