// Tests for js/session.js. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaultSelection, restoreSelection, presets, buildCells, pickMeetAnchor, pickTransfer,
  pickEchoAnchor, formsIn, targetsIn, describeCells, splitOnForm, orderCells, requeue, summarize,
  planPhases, runPhases, decideLeave, discriminateItemsFor, interleave, DISCRIMINATE_ITEMS,
  tallyDiscriminate, screenCount, startBlocker, formsFocus,
} from '../js/session.js';
import * as session from '../js/session.js';   // for sessionVerbsOf, so a missing export fails one test, not the file
import { prepareCells } from '../js/session.js';

const data = JSON.parse(readFileSync(new URL('../anchors.json', import.meta.url), 'utf8'));

// Seeded random numbers so shuffles are repeatable.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('presets come from confusion sets', () => {
  assert.deepEqual(presets(data), [['vir', 'ver'], ['ir', 'ser'], ['ter', 'estar'], ['pôr', 'poder']]);
});

test('default selection: no verbs, every tense, person and step', () => {
  assert.deepEqual(defaultSelection(data), {
    verbs: [], tenses: ['pres', 'pps'], persons: ['eu', 'tu', 'ele', 'nós', 'eles'],
    steps: ['meet', 'recall', 'echo', 'discriminate', 'transfer'],
  });
});

test('restoreSelection keeps known values and falls back on bad input', () => {
  const fallback = defaultSelection(data);
  for (const bad of [null, 'x', 42, []]) assert.deepEqual(restoreSelection(data, bad), fallback);
  assert.deepEqual(
    restoreSelection(data, { verbs: ['ver', 'nope', 'vir'], tenses: ['pps'], persons: 'eu' }),
    { verbs: ['vir', 'ver'], tenses: ['pps'], persons: fallback.persons, steps: fallback.steps },
  );
});

test('restoreSelection: a selection saved before #18 (or with bad steps) gets all steps', () => {
  const all = ['meet', 'recall', 'echo', 'discriminate', 'transfer'];
  const saved = { verbs: ['vir'], tenses: ['pres'], persons: ['eu'] };
  assert.deepEqual(restoreSelection(data, saved).steps, all);              // no steps key yet
  assert.deepEqual(restoreSelection(data, { ...saved, steps: 'meet' }).steps, all);
  assert.deepEqual(restoreSelection(data, { ...saved, steps: ['transfer', 'bogus', 'meet'] }).steps,
    ['meet', 'transfer']);                                                  // known ones, in order
  assert.deepEqual(restoreSelection(data, { ...saved, steps: [] }).steps, []); // none ticked stays none
});

test('buildCells: vir+ver is 20 cells, nothing uncovered', () => {
  const { cells, skipped } = buildCells(data, { ...defaultSelection(data), verbs: ['vir', 'ver'] });
  assert.equal(cells.length, 20);
  assert.equal(skipped, 0);
});

test('buildCells skips uncovered cells and counts them', () => {
  // Since #8 the real data covers every cell, so take poder's four newest anchors away.
  const removed = ['poder-pres-tu-1', 'poder-pres-nós-1', 'poder-pres-eles-1', 'poder-pps-tu-1'];
  const thinned = { ...data, anchors: data.anchors.filter(a => !removed.includes(a.id)) };
  const { cells, skipped } = buildCells(thinned, { ...defaultSelection(data), verbs: ['poder'] });
  assert.equal(cells.length + skipped, 10);
  assert.equal(skipped, 4);
  assert.ok(!cells.some(c => c.key === 'poder.pres.tu'));
});

test('real data: every cell is covered, nothing is skipped (#8)', () => {
  const { cells, skipped } = buildCells(data, { ...defaultSelection(data), verbs: Object.keys(data.verbs) });
  assert.equal(skipped, 0);
  assert.equal(cells.length, 142);
  assert.equal(buildCells(data, { ...defaultSelection(data), verbs: ['saber'] }).cells.length, 10);
});

test('buildCells: haver only has ele', () => {
  const { cells } = buildCells(data, { ...defaultSelection(data), verbs: ['haver'] });
  assert.deepEqual(cells.map(c => c.key), ['haver.pres.ele', 'haver.pps.ele']);
});

test('pickMeetAnchor prefers an established anchor, else the first', () => {
  const a = { id: 'a', established: false }, b = { id: 'b', established: true };
  assert.equal(pickMeetAnchor([a, b]), b);
  assert.equal(pickMeetAnchor([a, { id: 'c', established: false }]), a);
});

test('pickTransfer: other anchor, then transfer list, then bare', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [] };
  const other = { id: 'o', pt: 'Ontem vim de comboio.', en: 'Yesterday I came by train.' };
  const cell = { form: 'vim', anchors: [meet, other] };
  assert.deepEqual(pickTransfer(cell, meet), { source: 'anchor', pt: other.pt, en: other.en, id: 'o' });

  const withList = { ...meet, transfer: ['Não sei.', { pt: 'Vim sozinho.', en: 'I came alone.' }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [withList] }, withList),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });

  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet] }, meet), { source: 'bare' });
});

test('splitOnForm blanks whole words only, any case', () => {
  assert.deepEqual(splitOnForm('Vim, vi e venci.', 'vi'), ['Vim, ', { form: 'vi' }, ' e venci.']);
  assert.deepEqual(splitOnForm('Vim, vi e venci.', 'vim'), [{ form: 'Vim' }, ', vi e venci.']);
});

test('orderCells: no cell or verb twice in a row when avoidable', () => {
  const { cells } = buildCells(data, { ...defaultSelection(data), verbs: ['vir', 'ver'] });
  for (let seed = 1; seed <= 50; seed++) {
    const order = orderCells(cells, rng(seed));
    assert.equal(order.length, cells.length);
    for (let i = 1; i < order.length; i++) assert.notEqual(order[i].verb, order[i - 1].verb);
    // The next list can avoid starting with the cell (and verb) just shown.
    const next = orderCells(cells, rng(seed + 1000), order.at(-1));
    assert.notEqual(next[0].key, order.at(-1).key);
  }
});

test('orderCells avoids the same cell even when the verb must repeat', () => {
  const cells = [{ key: 'a', verb: 'v' }, { key: 'b', verb: 'v' }];
  for (let seed = 1; seed <= 20; seed++) {
    assert.notEqual(orderCells(cells, rng(seed), cells[0])[0].key, 'a');
  }
});

test('requeue: a first miss goes to the back once; retries never requeue', () => {
  const item = { cell: { key: 'x' }, attempt: 1 };
  const rest = [{ cell: { key: 'y' }, attempt: 1 }];
  assert.deepEqual(requeue(rest, item, 'correct'), rest);
  assert.deepEqual(requeue(rest, item, 'wrong'), [...rest, { cell: { key: 'x' }, attempt: 2 }]);
  assert.deepEqual(requeue(rest, item, 'almost'), [...rest, { cell: { key: 'x' }, attempt: 2 }]);
  assert.deepEqual(requeue(rest, { ...item, attempt: 2 }, 'wrong'), rest);
});

test('summarize: first try, on retry, missed, almost', () => {
  const cells = ['a', 'b', 'c', 'd'].map(key => ({ key }));
  const results = new Map([
    ['a', ['correct']], ['b', ['almost', 'correct']], ['c', ['wrong', 'wrong']], ['d', ['wrong', 'almost']],
  ]);
  assert.deepEqual(summarize(cells, results).map(r => [r.cell.key, r.status, r.almost]), [
    ['a', 'first', false], ['b', 'retry', true], ['c', 'missed', false], ['d', 'missed', true],
  ]);
});

const allCells = () => buildCells(data, { ...defaultSelection(data), verbs: Object.keys(data.verbs) }).cells;
const cellByKey = key => allCells().find(c => c.key === key);
const echoFor = key => {
  const cell = cellByKey(key);
  return pickEchoAnchor(cell, pickMeetAnchor(cell.anchors))?.id;
};

test('pickEchoAnchor: the answer turn decides, not the id', () => {
  assert.equal(echoFor('vir.pres.eu'), 'vir-pres-tu-1');   // "… — Venho do Porto."
  assert.equal(echoFor('ver.pps.nós'), 'ver-pps-eles-1');  // "Viram o jogo? — Vimos."
  assert.equal(echoFor('vir.pres.tu'), undefined);         // vens is only in the question
  assert.equal(echoFor('vir.pres.nós'), undefined);        // vimos (vir) isn't in an echo answer
});

test('pickEchoAnchor: 13 cells get an Echo item (decision 0006)', () => {
  const keys = allCells().filter(c => pickEchoAnchor(c, pickMeetAnchor(c.anchors))).map(c => c.key);
  assert.deepEqual(keys.sort(), [
    'estar.pps.eu', 'fazer.pps.ele', 'fazer.pps.eu', 'pôr.pps.eu', 'ser.pps.ele', 'ser.pps.eu',
    'ser.pres.eles', 'trazer.pps.eu', 'ver.pps.eu', 'ver.pps.nós', 'vir.pps.eles', 'vir.pps.eu',
    'vir.pres.eu',
  ].sort());
});

test('pickEchoAnchor prefers the Meet anchor when it qualifies', () => {
  const a = { id: 'a', kind: 'echo', turns: ['Quem foi?', 'Fui eu.'] };
  const b = { id: 'b', kind: 'echo', turns: ['Foste?', 'Fui.'] };
  const cell = { form: 'fui', anchors: [a, b] };
  assert.equal(pickEchoAnchor(cell, b), b);
  assert.equal(pickEchoAnchor(cell, { id: 'x', kind: 'formula' }), a);
  assert.equal(pickEchoAnchor({ form: 'fui', anchors: [{ id: 'c', kind: 'sentence', pt: 'Fui.' }] }), undefined);
});

test('formsIn: only the targets that appear in the given turn', () => {
  const echo = data.anchors.find(a => a.id === 'ser-pps-tu-1'); // Foste tu? — Não fui eu, foi ele.
  assert.deepEqual(formsIn(echo, echo.turns[1]).sort(), ['foi', 'fui']);
  assert.deepEqual(formsIn(echo, echo.turns[0]), ['foste']);
});

test('targetsIn: one target per cell, only those in the text', () => {
  const echo = data.anchors.find(a => a.id === 'trazer-pps-tu-1'); // Trouxeste …? — Trouxe.
  assert.deepEqual(targetsIn(echo, echo.turns[1]).map(t => `${t.verb}.${t.tense}.${t.person}`), ['trazer.pps.eu']);
});

test('describeCells names every graded cell, the session cell first', () => {
  const c = (verb, tense, person) => ({ verb, tense, person });
  const anchor = id => data.anchors.find(a => a.id === id);
  assert.equal(describeCells([], c('vir', 'pps', 'eu')), 'eu · vir · PPS');
  assert.equal(describeCells(anchor('vir-pres-tu-1').targets, c('vir', 'pres', 'tu')), 'tu + eu · vir · present');
  assert.equal(describeCells(anchor('vir-pps-eu-1').targets, c('ver', 'pps', 'eu')), 'eu · ver + vir · PPS');
  assert.equal(describeCells([c('vir', 'pres', 'eu'), c('ver', 'pps', 'tu')], c('vir', 'pres', 'eu')),
    'eu · vir · present + tu · ver · PPS');
});

// Phase plan (decisions 0005, 0007, 0008).
const names = phases => phases.map(p => `${p.name}:${p.cells.length}`);

test('planPhases: full order, empty phases left out', () => {
  const a = { key: 'a', echo: {}, discriminate: [1, 2] };
  const b = { key: 'b' };
  assert.deepEqual(names(planPhases([a, b])),
    ['meet:2', 'recall:2', 'echo:1', 'discriminate:1', 'transfer:2']);
  assert.deepEqual(names(planPhases([b])), ['meet:1', 'recall:1', 'transfer:1']);
  assert.deepEqual(planPhases([]), []);
});

test('planPhases on a real vir+ver session: Echo covers the 5 vir/ver echo cells', () => {
  const cells = buildCells(data, { ...defaultSelection(data), verbs: ['vir', 'ver'] }).cells
    .map(c => ({ ...c, echo: pickEchoAnchor(c, pickMeetAnchor(c.anchors)) }));
  assert.deepEqual(names(planPhases(cells)), ['meet:20', 'recall:20', 'echo:5', 'transfer:20']);
});

test('runPhases hands each phase the last cell of the one before, then calls done', () => {
  const phases = [{ name: 'meet', cells: ['m1', 'm2'] }, { name: 'recall', cells: ['r1'] }];
  const calls = [];
  let finished;
  runPhases(phases, (phase, prev, next) => { calls.push([phase.name, prev]); next(phase.cells.at(-1)); },
    last => { finished = last; }, 'start');
  assert.deepEqual(calls, [['meet', 'start'], ['recall', 'm2']]);
  assert.equal(finished, 'r1');
  runPhases([], () => assert.fail('no phases to run'), last => { finished = last; }, 'x');
  assert.equal(finished, 'x');
});

// Leaving a session (#15, #20).
test('decideLeave: an unfinished session asks first', () => {
  for (const via of ['back', 'end', 'title']) {
    assert.deepEqual(decideLeave({ via, inProgress: true }), { action: 'ask' });
  }
});

test('decideLeave: confirmed → leave; only Back has already popped the history entry', () => {
  assert.deepEqual(decideLeave({ via: 'back', inProgress: true, confirmed: true }), { action: 'leave', popHistory: false });
  assert.deepEqual(decideLeave({ via: 'end', inProgress: true, confirmed: true }), { action: 'leave', popHistory: true });
  assert.deepEqual(decideLeave({ via: 'title', inProgress: true, confirmed: true }), { action: 'leave', popHistory: true });
});

test('decideLeave: cancelled → stay; Back puts its entry back', () => {
  assert.deepEqual(decideLeave({ via: 'back', inProgress: true, confirmed: false }), { action: 'stay', restoreHistory: true });
  assert.deepEqual(decideLeave({ via: 'end', inProgress: true, confirmed: false }), { action: 'stay', restoreHistory: false });
});

test('decideLeave: from the summary, leave without asking', () => {
  assert.deepEqual(decideLeave({ via: 'back', inProgress: false }), { action: 'leave', popHistory: false });
  assert.deepEqual(decideLeave({ via: 'end', inProgress: false }), { action: 'leave', popHistory: true });
});

// Discriminate (decision 0008).
const cellsFor = verbs => buildCells(data, { ...defaultSelection(data), verbs }).cells;
const itemsFor = verbs => cellsFor(verbs).map(c => ({ cell: c, items: discriminateItemsFor(data, c, rng(7), verbs) }));

test('Discriminate: never a "which verb?" item for a form shared within the set', () => {
  // Derived independently: every form that appears in two verbs of one confusion set.
  const shared = new Set();
  for (const [v, info] of Object.entries(data.verbs)) {
    for (const w of info.confusion_set) {
      const mine = Object.values(info.forms).flatMap(Object.values);
      const theirs = Object.values(data.verbs[w].forms).flatMap(Object.values);
      for (const f of mine) if (theirs.includes(f)) shared.add(f);
    }
  }
  assert.ok(shared.has('vimos') && ['fui', 'foste', 'foi', 'fomos', 'foram'].every(f => shared.has(f)));
  for (const verbs of [['vir', 'ver'], ['ir', 'ser'], ['ter', 'estar'], ['pôr', 'poder']]) {
    for (const { items } of itemsFor(verbs)) {
      for (const it of items.filter(x => x.kind === 'verb')) assert.ok(!shared.has(it.form), it.form);
    }
  }
});

test('Discriminate: ir/ser PPS cells get no items (identical forms), present cells do', () => {
  for (const { cell, items } of itemsFor(['ir', 'ser'])) {
    if (cell.tense === 'pps') assert.deepEqual(items, [], cell.key);
    else assert.equal(items.length, DISCRIMINATE_ITEMS, cell.key);
  }
});

test('Discriminate: a ter+estar cell yields 5 items of both kinds, 2 options each', () => {
  for (const { cell, items } of itemsFor(['ter', 'estar'])) {
    assert.equal(items.length, 5, cell.key);
    assert.ok(items.every(it => it.options.length === 2), cell.key);
    assert.deepEqual([...new Set(items.map(it => it.kind))].sort(), ['form', 'verb'], cell.key);
  }
});

test('Discriminate: options always hold the right answer exactly once, no duplicates', () => {
  for (const verbs of [['vir', 'ver'], ['ir', 'ser'], ['ter', 'estar'], ['pôr', 'poder']]) {
    for (const { items } of itemsFor(verbs)) {
      for (const it of items) {
        assert.equal(it.options.filter(o => o === it.answer).length, 1, JSON.stringify(it));
        assert.equal(new Set(it.options).size, it.options.length, JSON.stringify(it));
      }
    }
  }
});

test('Discriminate: a "which verb?" item names the verb its form belongs to', () => {
  for (const { items } of itemsFor(['vir', 'ver'])) {
    for (const it of items.filter(x => x.kind === 'verb')) {
      assert.ok(Object.values(data.verbs[it.answer].forms).flatMap(Object.values).includes(it.form));
    }
  }
  const vimos = itemsFor(['vir', 'ver']).find(x => x.cell.key === 'vir.pres.nós').items;
  assert.ok(vimos.filter(x => x.kind === 'verb').every(x => x.form === 'vemos'));
});

test('Discriminate: verbs without a confusion set yield no items', () => {
  for (const verb of ['fazer', 'dizer', 'querer', 'saber', 'trazer', 'dar', 'haver']) {
    for (const { items } of itemsFor([verb])) assert.deepEqual(items, []);
  }
});

test('interleave: no cell twice in a row when avoidable, nothing lost', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const lists = cellsFor(['ter', 'estar']).slice(0, 6).map(c => discriminateItemsFor(data, c, rng(seed), ['ter', 'estar']));
    const out = interleave(lists, it => it.key, rng(seed), lists[0][0].key);
    assert.equal(out.length, lists.flat().length);
    assert.notEqual(out[0].key, lists[0][0].key);
    for (let i = 1; i < out.length; i++) assert.notEqual(out[i].key, out[i - 1].key);
  }
  assert.deepEqual(interleave([['a1', 'a2']], x => x[0]), ['a1', 'a2']); // one cell: repeats are unavoidable
});

// Which Discriminate items count toward a cell's mastery (#23).
const itemsOf = key => itemsFor(presets(data).find(p => p.includes(key.split('.')[0]))).find(x => x.cell.key === key).items;

test('Discriminate counts: ver.pps.nós has no scored "which verb?" items, its "which form?" items are scored', () => {
  const items = itemsOf('ver.pps.nós');
  assert.ok(items.length);
  assert.ok(items.filter(i => i.kind === 'verb').every(i => !i.counts && i.form === 'viemos'));
  const forms = items.filter(i => i.kind === 'form');
  assert.ok(forms.length && forms.every(i => i.counts));
});

test('Discriminate counts: under vir.pres.tu, "vens → vir" is scored and "vês → ver" is not', () => {
  const verbItems = itemsOf('vir.pres.tu').filter(i => i.kind === 'verb');
  const vens = verbItems.filter(i => i.form === 'vens');
  const ves = verbItems.filter(i => i.form === 'vês');
  assert.ok(vens.length && vens.every(i => i.counts && i.answer === 'vir'));
  assert.ok(ves.length && ves.every(i => !i.counts && i.answer === 'ver'));
});

test('Discriminate counts: every item says whether it counts, and own-form items always do', () => {
  for (const verbs of [['vir', 'ver'], ['ir', 'ser'], ['ter', 'estar'], ['pôr', 'poder']]) {
    for (const { cell, items } of itemsFor(verbs)) {
      for (const it of items) {
        assert.equal(typeof it.counts, 'boolean');
        assert.equal(it.counts, it.kind === 'form' || it.answer === cell.verb, JSON.stringify(it));
      }
    }
  }
});

test('tallyDiscriminate sums scored and practice taps per cell', () => {
  const taps = [
    { key: 'a', counts: true, right: true }, { key: 'a', counts: false, right: true },
    { key: 'a', counts: true, right: false }, { key: 'b', counts: false, right: false },
    { key: 'a', counts: false, right: true }, { key: 'a', counts: true, right: true },
  ];
  const t = tallyDiscriminate(taps);
  const none = { right: 0, total: 0 };
  assert.deepEqual(t.get('a'), { scored: { right: 2, total: 3 }, practice: { right: 2, total: 2 }, lookedUp: none });
  assert.deepEqual(t.get('b'), { scored: { right: 0, total: 0 }, practice: { right: 0, total: 1 }, lookedUp: none });
  assert.equal(tallyDiscriminate([]).size, 0);
});

// Choosing steps (#18, decision 0014).
test('planPhases leaves out switched-off steps like empty ones', () => {
  const a = { key: 'a', echo: {}, discriminate: [1, 2] };
  const b = { key: 'b' };
  assert.deepEqual(names(planPhases([a, b], ['echo', 'discriminate', 'transfer'])),
    ['echo:1', 'discriminate:1', 'transfer:2']);
  assert.deepEqual(names(planPhases([a, b], ['transfer', 'meet'])), ['meet:2', 'transfer:2']); // order fixed
  assert.deepEqual(names(planPhases([b], ['echo'])), []);           // on, but no cell has it
  assert.deepEqual(planPhases([a, b], []), []);
});

test('screenCount: per-step screens for a vir+ver session', () => {
  const cells = buildCells(data, { ...defaultSelection(data), verbs: ['vir', 'ver'] }).cells;
  assert.equal(screenCount(data, cells), 20 + 20 + 5 + 100 + 20);
  assert.equal(screenCount(data, cells, ['transfer']), 20);
  assert.equal(screenCount(data, cells, ['echo', 'discriminate']), 105);
  assert.equal(screenCount(data, cells, []), 0);
  const fazer = buildCells(data, { ...defaultSelection(data), verbs: ['fazer'] }).cells;
  assert.equal(screenCount(data, fazer, ['discriminate']), 0);       // no confusion set
});

test('startBlocker: Start is off for bad data, no cells, no steps, or ~0 screens (#34)', () => {
  const go = { ok: true, cells: 10, steps: 5, screens: 48 };
  assert.equal(startBlocker(go), null);
  assert.equal(startBlocker({ ...go, ok: false }).reason, 'data');
  assert.equal(startBlocker({ ...go, cells: 0, screens: 0 }).reason, 'no-cells');
  assert.equal(startBlocker({ ...go, steps: 0, screens: 0 }).reason, 'no-steps');
  const none = startBlocker({ ...go, screens: 0 });
  assert.equal(none.reason, 'no-screens');
  assert.match(none.message, /nothing to practice/);
  assert.equal(none.message, '(nothing to practice: none of these cells has the chosen steps — ' +
    'Echo needs a question-and-answer anchor, Discriminate both verbs of a confusable pair)');
});

test('~0 screens happens for real selections: Echo only for fazer, Discriminate only for dizer', () => {
  const sel = verbs => buildCells(data, { ...defaultSelection(data), verbs }).cells;
  assert.equal(screenCount(data, sel(['dizer']), ['discriminate']), 0);   // no confusion set
  const fazerPres = sel(['fazer']).filter(c => c.tense === 'pres');
  assert.equal(screenCount(data, fazerPres, ['echo']), 0);               // no echo pair in the present
  assert.ok(screenCount(data, sel(['fazer']), ['echo']) > 0);              // fazer-pps-tu-1 is an echo pair
});

// Forms panel (decisions 0015, 0018): only verbs that are in the session.
test('formsFocus: a ver-only session shows ver alone, the cell highlighted', () => {
  const f = formsFocus(data, [{ verb: 'ver', tense: 'pps', person: 'nós' }], { sessionVerbs: ['ver'] });
  assert.deepEqual(f.verbs, ['ver']);
  assert.deepEqual([...f.highlight], ['ver.pps.nós']);
});

test('formsFocus: with both verbs in the session, the cell\'s verb comes first, then its partner', () => {
  const f = formsFocus(data, [{ verb: 'ver', tense: 'pps', person: 'nós' }], { sessionVerbs: ['vir', 'ver'] });
  assert.deepEqual(f.verbs, ['ver', 'vir']);
  assert.deepEqual([...f.highlight], ['ver.pps.nós']);
});

test('formsFocus: a contrast anchor aimed at a verb outside the session adds no block and no highlight', () => {
  const vim = data.anchors.find(a => a.id === 'vir-pps-eu-1'); // Vim, vi e venci.
  const cells = [{ verb: 'vir', tense: 'pps', person: 'eu' }, ...vim.targets];
  const alone = formsFocus(data, cells, { sessionVerbs: ['vir'] });
  assert.deepEqual(alone.verbs, ['vir']);
  assert.deepEqual([...alone.highlight], ['vir.pps.eu']);
  const both = formsFocus(data, cells, { sessionVerbs: ['vir', 'ver'] });
  assert.deepEqual(both.verbs, ['vir', 'ver']);
  assert.deepEqual([...both.highlight].sort(), ['ver.pps.eu', 'vir.pps.eu']);
});

test('formsFocus: an echo pair whose targets are all in the session highlights every target cell', () => {
  const echo = data.anchors.find(a => a.id === 'vir-pres-tu-1'); // De onde vens? — Venho do Porto.
  const cells = [{ verb: 'vir', tense: 'pres', person: 'tu' }, ...echo.targets];
  const f = formsFocus(data, cells, { sessionVerbs: ['vir'] });
  assert.deepEqual(f.verbs, ['vir']);
  assert.deepEqual([...f.highlight].sort(), ['vir.pres.eu', 'vir.pres.tu']);
});

test('formsFocus: the summary of a vir + fazer session shows exactly those two, never ver', () => {
  const cells = buildCells(data, { ...defaultSelection(data), verbs: ['vir', 'fazer'] }).cells;
  assert.ok(cells.filter(c => c.verb === 'vir').length > 1 && cells.filter(c => c.verb === 'fazer').length > 1);
  const f = formsFocus(data, cells, { sessionVerbs: ['vir', 'fazer'] });
  assert.deepEqual(f.verbs, ['vir', 'fazer']);
  assert.ok(![...f.highlight].some(k => k.startsWith('ver.')));
});

test('formsFocus: leaving out sessionVerbs (or a non-array) never adds the partner', () => {
  for (const opts of [{ highlight: false }, { highlight: false, sessionVerbs: 'ir' }, { highlight: false, sessionVerbs: null }]) {
    const f = formsFocus(data, [{ verb: 'ir' }], opts);
    assert.deepEqual(f.verbs, ['ir']);
    assert.equal(f.highlight.size, 0);
  }
  const g = formsFocus(data, [{ verb: 'ver', tense: 'pps', person: 'nós' }]);
  assert.deepEqual(g.verbs, ['ver']);
});

test('formsFocus: the picker shows the row verb plus its partner only when the partner is ticked', () => {
  const opts = sessionVerbs => ({ highlight: false, sessionVerbs });
  const withPartner = formsFocus(data, [{ verb: 'ir' }], opts(['ir', 'ser', 'vir']));
  assert.deepEqual(withPartner.verbs, ['ir', 'ser']);
  assert.equal(withPartner.highlight.size, 0);
  assert.deepEqual(formsFocus(data, [{ verb: 'ir' }], opts(['ir', 'vir'])).verbs, ['ir']);
});

test('formsFocus: unknown verbs are ignored, empty input gives nothing, and an unknown sessionVerbs entry adds nothing', () => {
  assert.deepEqual(formsFocus(data, [{ verb: 'nope' }], { sessionVerbs: ['nope'] }).verbs, []);
  assert.deepEqual(formsFocus(data, []).verbs, []);
  assert.deepEqual(formsFocus(data, [], { sessionVerbs: ['vir'] }).verbs, []);
  assert.deepEqual(formsFocus(data, [{ verb: 'ir' }], { highlight: false, sessionVerbs: ['ir', 'nope'] }).verbs, ['ir']);
});

test('the practice screen hands formsFocus sessionVerbs: sessionVerbsOf(builtCells)', () => {
  const practice = readFileSync(new URL('../js/practice.js', import.meta.url), 'utf8');
  assert.match(practice, /formsFocus\([^;]*sessionVerbs:\s*sessionVerbsOf\(builtCells\)/s);
});

test('the picker\'s verb-row Forms button hands formsFocus a sessionVerbs option', () => {
  const picker = readFileSync(new URL('../js/picker.js', import.meta.url), 'utf8');
  assert.match(picker, /formsFocus\([^;]*sessionVerbs/s);
});

// Discriminate needs both verbs of a pair in the session (#45, decision 0017).
const virCells = () => cellsFor(['vir']);

test('sessionVerbsOf: distinct verbs in first-seen order; a non-array gives []', () => {
  assert.equal(typeof session.sessionVerbsOf, 'function');
  assert.deepEqual(session.sessionVerbsOf([{ verb: 'vir' }, { verb: 'ver' }, { verb: 'vir' }]), ['vir', 'ver']);
  assert.deepEqual(session.sessionVerbsOf(undefined), []);
  assert.deepEqual(session.sessionVerbsOf('vir'), []);
  assert.deepEqual(session.sessionVerbsOf([]), []);
});

test('Discriminate: with only vir in the session, no vir cell gets items; with vir+ver all do as before', () => {
  assert.equal(virCells().length, 10);
  for (const c of virCells()) {
    assert.deepEqual(discriminateItemsFor(data, c, rng(7), ['vir']), [], c.key);
    const both = discriminateItemsFor(data, c, rng(7), ['vir', 'ver']);
    assert.equal(both.length, DISCRIMINATE_ITEMS, c.key);
    assert.ok(both.every(it => it.options.length === 2), c.key);
  }
  const tu = virCells().find(c => c.key === 'vir.pres.tu');
  assert.equal(discriminateItemsFor(data, tu, rng(7), ['vir', 'ver']).length, 5);
});

test('Discriminate: a call that forgets the session verbs, or passes a non-array, gets no items', () => {
  for (const c of cellsFor(['vir', 'ver', 'ter', 'estar'])) {
    assert.deepEqual(discriminateItemsFor(data, c, rng(7)), [], c.key);
    assert.deepEqual(discriminateItemsFor(data, c, rng(7), undefined), [], c.key);
    assert.deepEqual(discriminateItemsFor(data, c, rng(7), 'vir,ver'), [], c.key);
    assert.deepEqual(discriminateItemsFor(data, c, rng(7), null), [], c.key);
  }
});

test('Discriminate: verbs from different pairs (vir and ir) do not trigger it', () => {
  for (const c of cellsFor(['vir', 'ir'])) {
    assert.deepEqual(discriminateItemsFor(data, c, rng(7), ['vir', 'ir']), [], c.key);
  }
});

test('Discriminate in a ter+estar+vir session: ter and estar cells get items, vir cells none', () => {
  const prepared = prepareCells(data, cellsFor(['ter', 'estar', 'vir']), rng(7));
  for (const c of prepared) {
    if (c.verb === 'vir') assert.deepEqual(c.discriminate, [], c.key);
    else assert.equal(c.discriminate.length, DISCRIMINATE_ITEMS, c.key);
  }
  assert.ok(prepared.some(c => c.verb === 'vir') && prepared.some(c => c.verb === 'estar'));
});

test('Discriminate: with a made-up set a:[b,c] and session a+b, nothing from c is ever shown', () => {
  const forms = (x, y) => ({ pres: { eu: x, tu: y } });
  const fake = { verbs: {
    a: { confusion_set: ['b', 'c'], forms: forms('aeu', 'atu') },
    b: { confusion_set: ['a', 'c'], forms: forms('beu', 'btu') },
    c: { confusion_set: ['a', 'b'], forms: forms('ceu', 'ctu') },
  } };
  const allowed = new Set(['a', 'b', 'aeu', 'atu', 'beu', 'btu']);
  let total = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (const person of ['eu', 'tu']) {
      const items = discriminateItemsFor(fake, { verb: 'a', tense: 'pres', person, key: 'a' }, rng(seed), ['a', 'b']);
      for (const it of items) {
        total++;
        assert.ok(it.options.every(o => allowed.has(o)), JSON.stringify(it));
        assert.ok(allowed.has(it.form) || it.form === undefined, JSON.stringify(it));
        assert.ok(allowed.has(it.answer), JSON.stringify(it));
      }
    }
  }
  assert.ok(total > 0, 'a and b together should still give items');
});

test('Discriminate: a session verb missing from the data does not make a pair', () => {
  const c = virCells()[0];
  assert.deepEqual(discriminateItemsFor(data, c, rng(7), ['vir', 'nope']), []);
});

test('screenCount: vir alone with only Discriminate is 0; vir+ver is still 100 Discriminate screens', () => {
  const vir = cellsFor(['vir']);
  assert.equal(screenCount(data, vir, ['discriminate']), 0);
  assert.equal(screenCount(data, cellsFor(['vir', 'ver']), ['discriminate']), 100);
  assert.equal(screenCount(data, cellsFor(['ter', 'estar', 'vir']), ['discriminate']), 100);
});

test('planPhases: a vir-only session has no discriminate phase, vir+ver has one', () => {
  const phaseNames = cells => planPhases(prepareCells(data, cells, rng(7))).map(p => p.name);
  assert.ok(!phaseNames(cellsFor(['vir'])).includes('discriminate'));
  assert.ok(phaseNames(cellsFor(['vir', 'ver'])).includes('discriminate'));
});

test('js/practice.js imports sessionVerbsOf and passes it to discriminateItemsFor', () => {
  const src = readFileSync(new URL('../js/practice.js', import.meta.url), 'utf8');
  assert.match(src, /import\s*\{[^}]*\bsessionVerbsOf\b[^}]*\}\s*from\s*'\.\/session\.js'/);
  const at = src.indexOf('discriminateItemsFor(data');
  assert.ok(at >= 0);
  const call = src.slice(at, src.indexOf(')', src.indexOf('sessionVerbsOf', at) + 1) + 1);
  assert.match(call, /^discriminateItemsFor\(data,\s*cell,\s*[^,]+,\s*[^)]*sessionVerbsOf\(/);
});

// ---- answerEvent and the practice.js glue (brief 2-02) ----

const cellOf = (form, key = 'vir.pps.eu') => ({ key, form });
const phraseOutcome = { result: 'wrong', missing: [], forms: [{ form: 'vim', grade: 'correct' }, { form: 'vi', grade: 'wrong' }] };

test('answerEvent for Transfer carries the outcome result, first try and look-up flag', () => {
  const e = session.answerEvent(cellOf('vim'), 'transfer', { result: 'almost' }, { firstAttempt: true, lookedUp: false });
  assert.deepEqual(e, { key: 'vir.pps.eu', step: 'transfer', result: 'almost', firstAttempt: true, lookedUp: false });
  const r = session.answerEvent(cellOf('vim'), 'transfer', { result: 'correct' }, { firstAttempt: false, lookedUp: true });
  assert.equal(r.firstAttempt, false);
  assert.equal(r.lookedUp, true);
});

for (const step of ['recall', 'echo']) {
  test(`answerEvent for ${step} takes the grade of the cell's own form in a two-form phrase`, () => {
    assert.equal(session.answerEvent(cellOf('vim'), step, phraseOutcome, { firstAttempt: true, lookedUp: false }).result, 'correct');
    assert.equal(session.answerEvent(cellOf('vi', 'vir.pps.ele'), step, phraseOutcome, { firstAttempt: true, lookedUp: false }).result, 'wrong');
    const e = session.answerEvent(cellOf('vi', 'vir.pps.ele'), step, phraseOutcome, { firstAttempt: false, lookedUp: true });
    assert.equal(e.step, step);
    assert.equal(e.key, 'vir.pps.ele');
    assert.equal(e.firstAttempt, false);
    assert.equal(e.lookedUp, true);
  });
}

test('answerEvent matches the form ignoring capitals and accent composition', () => {
  const out = { result: 'wrong', missing: [], forms: [{ form: 'Vim', grade: 'correct' }, { form: 'fo\u0301i'.normalize('NFD'), grade: 'almost' }] };
  assert.equal(session.answerEvent(cellOf('vim'), 'recall', out, { firstAttempt: true }).result, 'correct');
  assert.equal(session.answerEvent(cellOf('FOI'.toLowerCase().replace('foi', 'f\u00f3i')), 'recall', out, { firstAttempt: true }).result, 'almost');
});

test('answerEvent falls back to the whole result when no entry matches the cell form', () => {
  const out = { result: 'almost', missing: ['x'], forms: [{ form: 'vim', grade: 'correct' }] };
  assert.equal(session.answerEvent(cellOf('venho'), 'echo', out, { firstAttempt: true }).result, 'almost');
  assert.equal(session.answerEvent(cellOf('venho'), 'recall', { result: 'wrong', missing: [], forms: [] }, { firstAttempt: true }).result, 'wrong');
});

test('js/practice.js records a meet event in meet(), uses answerEvent, and no longer drops events before progress.record', () => {
  const src = readFileSync(new URL('../js/practice.js', import.meta.url), 'utf8');
  assert.match(src, /import\s*\{[^}]*\banswerEvent\b[^}]*\}\s*from\s*'\.\/session\.js'/);
  assert.match(src, /answerEvent\(\s*cell\s*,\s*step\.key\s*,\s*outcome\s*,/);
  const m = src.indexOf('function meet(');
  assert.ok(m >= 0);
  const body = src.slice(m, src.indexOf('function graded(', m));
  assert.match(body, /recordEvent\(\s*\{[^}]*step:\s*'meet'/);
  assert.match(body, /key:\s*cell\.key/);
  const r = src.indexOf('const recordEvent');
  assert.ok(r >= 0);
  // recordEvent is either a one-line arrow or a braced block: take just that statement
  const afterHead = src.slice(r, src.indexOf('\n', r) + 1);
  const rBody = /=>\s*\{\s*$/.test(afterHead.trimEnd()) ? src.slice(r, src.indexOf('\n  };', r) + 5) : afterHead;
  assert.doesNotMatch(rBody, /if\s*\(\s*!isScored\(event\)\s*\)\s*return/);
  assert.match(rBody, /progress\.record\(event\)/);
});

test('js/practice.js does not record a Meet event from the look-back copy', () => {
  const src = readFileSync(new URL('../js/practice.js', import.meta.url), 'utf8');
  const count = (src.match(/step:\s*'meet'/g) || []).length;
  assert.equal(count, 1, 'exactly one place records a meet event');
});

// ---- topLevel and tenseComplete (brief 2-04) ----

const PAIR_VERBS = ['vir', 'ver', 'ir', 'ser', 'ter', 'estar', 'pôr', 'poder'];
const formsOf = (verb, tense) => Object.keys(data.verbs[verb].forms[tense]);
const progressWith = (verb, tense, levelFor) => ({
  version: 2,
  cells: Object.fromEntries(formsOf(verb, tense).map(p => [`${verb}.${tense}.${p}`, { level: levelFor(p) }])),
});

test('topLevel is 5 for the form of a pair verb that Discriminate can score, and 4 otherwise, for every real form', () => {
  assert.equal(typeof session.topLevel, 'function');
  let seen = 0;
  for (const [verb, v] of Object.entries(data.verbs)) {
    for (const [tense, persons] of Object.entries(v.forms)) {
      for (const person of Object.keys(persons)) {
        const pairVerb = PAIR_VERBS.includes(verb);
        const ppsIrSer = tense === 'pps' && (verb === 'ir' || verb === 'ser');
        const expected = pairVerb && !ppsIrSer ? 5 : 4;
        assert.equal(session.topLevel(data, verb, tense, person), expected, `${verb}.${tense}.${person}`);
        seen++;
      }
    }
  }
  assert.ok(seen >= 70);
});

test('topLevel: the homograph vimos is 5 for both vir present nós and ver PPS nós', () => {
  assert.equal(session.topLevel(data, 'vir', 'pres', 'nós'), 5);
  assert.equal(session.topLevel(data, 'ver', 'pps', 'nós'), 5);
});

test('topLevel is 4 for all ten ir and ser PPS forms and for every form of the verbs without a partner', () => {
  for (const verb of ['ir', 'ser']) for (const p of formsOf(verb, 'pps')) assert.equal(session.topLevel(data, verb, 'pps', p), 4);
  for (const verb of ['fazer', 'dizer', 'querer', 'saber', 'trazer', 'dar', 'haver']) {
    for (const t of Object.keys(data.verbs[verb].forms)) {
      for (const p of formsOf(verb, t)) assert.equal(session.topLevel(data, verb, t, p), 4, `${verb}.${t}.${p}`);
    }
  }
});

test('topLevel gives the same answer on repeated calls', () => {
  for (const [verb, tense, person] of [['vir', 'pres', 'nós'], ['ir', 'pps', 'eu'], ['ter', 'pps', 'tu'], ['fazer', 'pres', 'eu']]) {
    const first = session.topLevel(data, verb, tense, person);
    for (let i = 0; i < 30; i++) assert.equal(session.topLevel(data, verb, tense, person), first);
  }
});

test('topLevel is 4 for an unknown verb, tense or person', () => {
  assert.equal(session.topLevel(data, 'nope', 'pres', 'eu'), 4);
  assert.equal(session.topLevel(data, 'vir', 'nope', 'eu'), 4);
  assert.equal(session.topLevel(data, 'vir', 'pres', 'nope'), 4);
  assert.equal(session.topLevel(data, 'vir', 'pres', undefined), 4);
});

test('tenseComplete is false with empty progress, for any verb and tense', () => {
  assert.equal(typeof session.tenseComplete, 'function');
  for (const verb of Object.keys(data.verbs)) {
    for (const t of Object.keys(data.verbs[verb].forms)) {
      assert.equal(session.tenseComplete(data, { version: 2, cells: {} }, verb, t), false, `${verb}.${t}`);
    }
  }
});

test('tenseComplete for a pair verb is true only when all five forms are at level 5', () => {
  assert.equal(session.tenseComplete(data, progressWith('vir', 'pres', () => 5), 'vir', 'pres'), true);
  assert.equal(session.tenseComplete(data, progressWith('vir', 'pres', () => 4), 'vir', 'pres'), false);
  assert.equal(session.tenseComplete(data, progressWith('ter', 'pps', p => (p === 'eles' ? 4 : 5)), 'ter', 'pps'), false);
  assert.equal(session.tenseComplete(data, progressWith('ter', 'pps', p => (p === 'eu' ? 3 : 5)), 'ter', 'pps'), false);
});

test('tenseComplete for ir PPS is true when all five forms are at level 4, false when one is at 3', () => {
  assert.equal(session.tenseComplete(data, progressWith('ir', 'pps', () => 4), 'ir', 'pps'), true);
  assert.equal(session.tenseComplete(data, progressWith('ir', 'pps', p => (p === 'tu' ? 3 : 4)), 'ir', 'pps'), false);
  // but ir present, which can reach 5, needs 5
  assert.equal(session.tenseComplete(data, progressWith('ir', 'pres', () => 4), 'ir', 'pres'), false);
});

test('tenseComplete for fazer present is true at level 4 and false when one form is one level short', () => {
  assert.equal(session.tenseComplete(data, progressWith('fazer', 'pres', () => 4), 'fazer', 'pres'), true);
  assert.equal(session.tenseComplete(data, progressWith('fazer', 'pres', p => (p === 'nós' ? 3 : 4)), 'fazer', 'pres'), false);
});

test('tenseComplete for haver is true when its one form in that tense is at level 4', () => {
  for (const t of Object.keys(data.verbs.haver.forms)) {
    assert.equal(session.tenseComplete(data, progressWith('haver', t, () => 4), 'haver', t), true, t);
    assert.equal(session.tenseComplete(data, progressWith('haver', t, () => 3), 'haver', t), false, t);
  }
});

test('tenseComplete is false for an unknown verb or tense, even with matching progress', () => {
  const p = { version: 2, cells: { 'nope.pres.eu': { level: 5 }, 'vir.nope.eu': { level: 5 } } };
  assert.equal(session.tenseComplete(data, p, 'nope', 'pres'), false);
  assert.equal(session.tenseComplete(data, p, 'vir', 'nope'), false);
});

test('tenseComplete looks only at that verb and tense', () => {
  const p = progressWith('vir', 'pres', () => 5);
  assert.equal(session.tenseComplete(data, p, 'vir', 'pps'), false);
  assert.equal(session.tenseComplete(data, p, 'ver', 'pres'), false);
});

// ---- Brief 2-06: lookedUpNote and looked-up taps ----

test('lookedUpNote: nothing looked up, or no attempts, gives null', () => {
  assert.equal(typeof session.lookedUpNote, 'function');
  assert.equal(session.lookedUpNote([]), null);
  assert.equal(session.lookedUpNote([false]), null);
  assert.equal(session.lookedUpNote([false, false]), null);
});

test('lookedUpNote: one attempt that was looked up says "looked up"', () => {
  assert.equal(session.lookedUpNote([true]), 'looked up');
});

test('lookedUpNote: with a retry it names the try (first, retry or both)', () => {
  assert.equal(session.lookedUpNote([true, false]), 'looked up on the first try');
  assert.equal(session.lookedUpNote([false, true]), 'looked up on the retry');
  assert.equal(session.lookedUpNote([true, true]), 'looked up on both tries');
});

test('tallyDiscriminate: a looked-up tap goes only in the lookedUp bucket, never scored or practice', () => {
  const taps = [
    { key: 'a', counts: true, right: true, lookedUp: true },
    { key: 'a', counts: true, right: false, lookedUp: true },
    { key: 'a', counts: false, right: true, lookedUp: true },
    { key: 'a', counts: true, right: true, lookedUp: false },
    { key: 'a', counts: false, right: false },
  ];
  assert.deepEqual(tallyDiscriminate(taps).get('a'), {
    scored: { right: 1, total: 1 }, practice: { right: 0, total: 1 }, lookedUp: { right: 2, total: 3 },
  });
});

test('tallyDiscriminate: a cell with only looked-up taps still appears, with empty scored and practice', () => {
  const t = tallyDiscriminate([{ key: 'b', counts: true, right: true, lookedUp: true }]);
  assert.deepEqual(t.get('b'), {
    scored: { right: 0, total: 0 }, practice: { right: 0, total: 0 }, lookedUp: { right: 1, total: 1 },
  });
});

test('tallyDiscriminate: two cells keep their looked-up counts apart', () => {
  const t = tallyDiscriminate([
    { key: 'a', counts: true, right: true, lookedUp: true }, { key: 'b', counts: true, right: true },
  ]);
  assert.deepEqual(t.get('a').lookedUp, { right: 1, total: 1 });
  assert.deepEqual(t.get('b').lookedUp, { right: 0, total: 0 });
  assert.deepEqual(t.get('b').scored, { right: 1, total: 1 });
});

// ---- Brief 2-07: buildCells with selection.keys ("Practice these") ----
test('buildCells with keys: exactly those forms, in the order given, with form and anchors', () => {
  const keys = ['ver.pps.tu', 'vir.pps.eu', 'ser.pres.ele'];
  const { cells, skipped } = buildCells(data, { keys, steps: ['transfer'] });
  assert.deepEqual(cells.map(c => c.key), keys);
  assert.equal(skipped, 0);
  for (const c of cells) {
    const [verb, tense, person] = c.key.split('.');
    assert.equal(c.verb, verb);
    assert.equal(c.tense, tense);
    assert.equal(c.person, person);
    assert.equal(c.form, data.verbs[verb].forms[tense][person]);
    assert.ok(c.anchors.length > 0);
  }
});

test('buildCells with keys: verbs, tenses and persons are ignored, even when they disagree', () => {
  const keys = ['ir.pres.eu'];
  const { cells } = buildCells(data, { verbs: ['vir'], tenses: ['pps'], persons: ['tu'], keys, steps: [] });
  assert.deepEqual(cells.map(c => c.key), keys);
});

test('buildCells with keys: unknown, malformed, form-less and repeated keys are left out and not counted as skipped', () => {
  const keys = ['vir.pps.eu', 'nope.pres.eu', 'vir.nope.eu', 'vir.pps.nope', 'garbage', '', 'haver.pps.eu', 'vir.pps.eu', 'ver.pres.eu'];
  const { cells, skipped } = buildCells(data, { keys, steps: [] });
  assert.deepEqual(cells.map(c => c.key), ['vir.pps.eu', 'ver.pres.eu']);
  assert.equal(skipped, 0);
});

test('buildCells with keys: a form with no anchor is left out and not counted as skipped', () => {
  const byCell = new Map([['vir.pps.eu', [{ id: 'x' }]]]);
  const { cells, skipped } = buildCells(data, { keys: ['ver.pps.eu', 'vir.pps.eu'], steps: [] }, byCell);
  assert.deepEqual(cells.map(c => c.key), ['vir.pps.eu']);
  assert.equal(skipped, 0);
});

test('buildCells with an empty keys list gives no cells (it does not fall back to verbs)', () => {
  const { cells } = buildCells(data, { ...defaultSelection(data), verbs: ['vir'], keys: [] });
  assert.deepEqual(cells, []);
});

// ---- Brief 2-08: the guardrail before confusable pairs ----
const gr = {
  FOOTHOLD_FORMS: session.FOOTHOLD_FORMS, hasFoothold: session.hasFoothold, guardrail: session.guardrail,
  guardrailText: session.guardrailText, guardrailDrops: session.guardrailDrops,
};
const GUARD_STEPS = ['meet', 'recall', 'echo', 'discriminate', 'transfer'];
const guardCells = (verbs, tenses = ['pres', 'pps'], persons = data.persons) =>
  buildCells(data, { verbs, tenses, persons, steps: GUARD_STEPS }).cells;
// Made-up saved progress: `levels` maps cell keys to a level.
const guardProgress = levels => ({
  version: 2, cells: Object.fromEntries(Object.entries(levels).map(([k, level]) => [k, { level }])),
});
const guardLevels = (verb, tense, level, persons = data.persons) =>
  Object.fromEntries(persons.map(p => [`${verb}.${tense}.${p}`, level]));

test('guardrail: FOOTHOLD_FORMS is 4', () => {
  assert.equal(gr.FOOTHOLD_FORMS, 4);
});

test('hasFoothold: false with empty progress', () => {
  assert.equal(gr.hasFoothold(data, { cells: {} }, 'vir', 'pres'), false);
});

test('hasFoothold: true with 4 of 5 forms at level 3 or above', () => {
  const p = guardProgress(guardLevels('vir', 'pres', 3, data.persons.slice(0, 4)));
  assert.equal(gr.hasFoothold(data, p, 'vir', 'pres'), true);
  const q = guardProgress({ ...guardLevels('vir', 'pres', 4, data.persons.slice(0, 3)), 'vir.pres.eles': 5 });
  assert.equal(gr.hasFoothold(data, q, 'vir', 'pres'), true);
});

test('hasFoothold: false with only 3 of 5 forms at level 3', () => {
  const p = guardProgress(guardLevels('vir', 'pres', 3, data.persons.slice(0, 3)));
  assert.equal(gr.hasFoothold(data, p, 'vir', 'pres'), false);
});

test('hasFoothold: level 2 does not count', () => {
  const p = guardProgress({ ...guardLevels('vir', 'pres', 3, data.persons.slice(0, 3)), 'vir.pres.nós': 2, 'vir.pres.eles': 2 });
  assert.equal(gr.hasFoothold(data, p, 'vir', 'pres'), false);
});

test('hasFoothold: a verb with one form in the tense (haver) has a foothold when that form is at level 3', () => {
  assert.equal(gr.hasFoothold(data, guardProgress({ 'haver.pres.ele': 3 }), 'haver', 'pres'), true);
  assert.equal(gr.hasFoothold(data, guardProgress({ 'haver.pres.ele': 2 }), 'haver', 'pres'), false);
});

test('hasFoothold: false for an unknown verb or tense', () => {
  const p = guardProgress({ ...guardLevels('vir', 'pres', 5), 'nope.pres.eu': 5 });
  assert.equal(gr.hasFoothold(data, p, 'nope', 'pres'), false);
  assert.equal(gr.hasFoothold(data, p, 'vir', 'nope'), false);
});

test('guardrail: vir + ver in both tenses with empty progress gives one warning naming both tenses, keeping vir', () => {
  assert.deepEqual(gr.guardrail(data, { cells: {} }, guardCells(['vir', 'ver'])),
    [{ pair: ['vir', 'ver'], tenses: ['pres', 'pps'], keep: 'vir' }]);
});

test('guardrail: no warning when only one verb of a pair is in the session', () => {
  assert.deepEqual(gr.guardrail(data, { cells: {} }, guardCells(['vir'])), []);
  assert.deepEqual(gr.guardrail(data, { cells: {} }, guardCells(['ver'])), []);
});

test('guardrail: no warning when vir is only in the present and ver only in the PPS', () => {
  const cells = [...guardCells(['vir'], ['pres']), ...guardCells(['ver'], ['pps'])];
  assert.deepEqual(gr.guardrail(data, { cells: {} }, cells), []);
});

test('guardrail: no warning when either verb has a foothold in the tense, each way round', () => {
  const cells = guardCells(['vir', 'ver'], ['pres']);
  assert.deepEqual(gr.guardrail(data, guardProgress(guardLevels('vir', 'pres', 3)), cells), []);
  assert.deepEqual(gr.guardrail(data, guardProgress(guardLevels('ver', 'pres', 3)), cells), []);
});

test('guardrail: no warning for verbs that are not a pair (vir + fazer)', () => {
  assert.deepEqual(gr.guardrail(data, { cells: {} }, guardCells(['vir', 'fazer'])), []);
});

test('guardrail: a foothold in one tense removes only that tense (vir steady in the present leaves pps)', () => {
  const w = gr.guardrail(data, guardProgress(guardLevels('vir', 'pres', 3)), guardCells(['vir', 'ver']));
  assert.equal(w.length, 1);
  assert.deepEqual(w[0].tenses, ['pps']);
  assert.deepEqual(w[0].pair, ['vir', 'ver']);
});

test('guardrail: keep is the verb with more progress in the warned tenses, counting forms outside the session', () => {
  // ver has the higher levels (2 on all five forms, but only the eu cell is in the session)
  const cells = guardCells(['vir', 'ver'], ['pres'], ['eu']);
  const p = guardProgress({ ...guardLevels('ver', 'pres', 2), 'vir.pres.eu': 1 });
  const w = gr.guardrail(data, p, cells);
  assert.equal(w.length, 1);
  assert.equal(w[0].keep, 'ver');
});

test('guardrail: keep sums only the warned tenses (progress in a tense that is not warned does not count)', () => {
  // vir is steady in pres (so only pps is warned); ver has more in pps; vir's pres levels must not win
  const p = guardProgress({ ...guardLevels('vir', 'pres', 5), ...guardLevels('ver', 'pps', 2) });
  const w = gr.guardrail(data, p, guardCells(['vir', 'ver']));
  assert.deepEqual(w[0].tenses, ['pps']);
  assert.equal(w[0].keep, 'ver');
});

test('guardrail: equal progress keeps the first of the pair, whichever way the pair is selected', () => {
  const p = guardProgress({ ...guardLevels('vir', 'pres', 2), ...guardLevels('ver', 'pres', 2) });
  const w = gr.guardrail(data, p, guardCells(['ver', 'vir'], ['pres']));
  assert.equal(w[0].keep, 'vir');
  assert.deepEqual(w[0].pair, ['vir', 'ver']);
  const w2 = gr.guardrail(data, { cells: {} }, guardCells(['pôr', 'poder'], ['pps']));
  assert.deepEqual(w2, [{ pair: ['pôr', 'poder'], tenses: ['pps'], keep: 'pôr' }]);
});

test('guardrail: two pairs at once give two warnings in data.verbs order', () => {
  const w = gr.guardrail(data, { cells: {} }, guardCells(['ser', 'ver', 'ir', 'vir']));
  assert.deepEqual(w.map(x => x.pair), [['vir', 'ver'], ['ir', 'ser']]);
  assert.deepEqual(w.map(x => x.keep), ['vir', 'ir']);
});

test('guardrail: an empty or missing cells list gives no warnings', () => {
  assert.deepEqual(gr.guardrail(data, { cells: {} }, []), []);
  assert.deepEqual(gr.guardrail(data, { cells: {} }, undefined), []);
  assert.deepEqual(gr.guardrail(data, { cells: {} }, null), []);
});

test('guardrailText: the line for one tense and for two tenses, word for word', () => {
  assert.deepEqual(gr.guardrailText([{ pair: ['vir', 'ver'], tenses: ['pps'], keep: 'vir' }]).lines,
    ['vir and ver are easy to mix up, and neither is steady yet in the PPS.']);
  assert.deepEqual(gr.guardrailText([{ pair: ['vir', 'ver'], tenses: ['pres', 'pps'], keep: 'vir' }]).lines,
    ['vir and ver are easy to mix up, and neither is steady yet in the present or the PPS.']);
});

test('guardrailText: the keep label for one, two and three warnings, word for word', () => {
  const w = (a, b, keep) => ({ pair: [a, b], tenses: ['pres'], keep });
  assert.equal(gr.guardrailText([w('vir', 'ver', 'vir')]).keepLabel, 'Practice vir only');
  assert.equal(gr.guardrailText([w('vir', 'ver', 'vir'), w('ir', 'ser', 'ir')]).keepLabel, 'Practice vir and ir only');
  assert.equal(gr.guardrailText([w('vir', 'ver', 'vir'), w('ir', 'ser', 'ir'), w('ter', 'estar', 'ter')]).keepLabel,
    'Practice vir, ir and ter only');
  assert.equal(gr.guardrailText([w('vir', 'ver', 'ver')]).keepLabel, 'Practice ver only');
});

test('guardrailDrops: gives the other verb of each pair', () => {
  assert.deepEqual(gr.guardrailDrops([
    { pair: ['vir', 'ver'], tenses: ['pres'], keep: 'vir' },
    { pair: ['ir', 'ser'], tenses: ['pps'], keep: 'ser' },
  ]), ['ver', 'ir']);
  assert.deepEqual(gr.guardrailDrops([]), []);
});

test('guardrail: the progress and the cells passed in are not changed', () => {
  const cells = guardCells(['vir', 'ver']);
  const progress = guardProgress({ ...guardLevels('vir', 'pres', 2), 'ver.pps.eu': 1 });
  const cellsBefore = JSON.stringify(cells);
  const progressBefore = JSON.stringify(progress);
  const warnings = gr.guardrail(data, progress, cells);
  gr.guardrailText(warnings);
  gr.guardrailDrops(warnings);
  gr.hasFoothold(data, progress, 'vir', 'pres');
  assert.equal(JSON.stringify(cells), cellsBefore);
  assert.equal(JSON.stringify(progress), progressBefore);
});

// ---- t-04: an unchecked Transfer sentence is shown like any other (#13, decision 0023) ----

test('pickTransfer: an entry marked needs_native_check is returned, not the bare prompt', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Vim sozinho.', en: 'I came alone.', needs_native_check: true }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet] }, meet),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });
});

test('pickTransfer: an unchecked entry first in the list is returned ahead of a checked one after it (list order decides)', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [
    { pt: 'Vim sozinho.', en: 'I came alone.', needs_native_check: true },
    { pt: 'Vim de comboio.', en: 'I came by train.', needs_native_check: false },
  ] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet] }, meet),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });
});

test('pickTransfer: an unchecked entry on the Meet anchor is returned ahead of a checked one on another anchor of the cell', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Vim sozinho.', en: 'I came alone.', needs_native_check: true }] };
  const other = { id: 'o', pt: 'Ele veio.', transfer: [{ pt: 'Vim de comboio.', en: 'I came by train.' }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet, other] }, meet),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });
});

test('pickTransfer: unchecked entries on every anchor of the cell still give a sentence, the Meet anchor first', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Vim sozinho.', en: 'x', needs_native_check: true }] };
  const other = { id: 'o', pt: 'Ele veio.', transfer: [{ pt: 'Vim de comboio.', en: 'y', needs_native_check: true }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet, other] }, meet),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'x' });
});

test('pickTransfer: an unchecked entry on another anchor is used when the Meet anchor has no usable entry', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Ele veio.', en: 'He came.', needs_native_check: true }] };
  const other = { id: 'o', pt: 'Ele veio.', transfer: [{ pt: 'Vim de comboio.', en: 'y', needs_native_check: true }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet, other] }, meet),
    { source: 'transfer', pt: 'Vim de comboio.', en: 'y' });
});

test('pickTransfer: an unchecked entry without the form is still skipped, flagged or not', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [
    { pt: 'Ele veio sozinho.', en: 'a', needs_native_check: true },
    { pt: 'Ele veio de comboio.', en: 'b', needs_native_check: false },
    { pt: 'Vim de carro.', en: 'c', needs_native_check: true },
  ] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet] }, meet),
    { source: 'transfer', pt: 'Vim de carro.', en: 'c' });
  const none = { id: 'n', pt: 'Vim cá.', transfer: [{ pt: 'Ele veio.', en: 'a', needs_native_check: true }] };
  assert.deepEqual(pickTransfer({ form: 'vim', anchors: [none] }, none), { source: 'bare' });
});

test('pickTransfer: the result has exactly the keys source, pt, en (the flag is not passed on)', () => {
  const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Vim sozinho.', en: 'I came alone.', needs_native_check: true }] };
  const r = pickTransfer({ form: 'vim', anchors: [meet] }, meet);
  assert.deepEqual(Object.keys(r).sort(), ['en', 'pt', 'source']);
});

test('pickTransfer: needs_native_check false, a missing field and a plain string are still returned', () => {
  const run = entry => {
    const meet = { id: 'm', pt: 'Vim cá.', transfer: [entry] };
    return pickTransfer({ form: 'vim', anchors: [meet] }, meet);
  };
  assert.deepEqual(run({ pt: 'Vim sozinho.', en: 'I came alone.', needs_native_check: false }),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });
  assert.deepEqual(run({ pt: 'Vim sozinho.', en: 'I came alone.' }),
    { source: 'transfer', pt: 'Vim sozinho.', en: 'I came alone.' });
  assert.deepEqual(run('Vim sozinho.'), { source: 'transfer', pt: 'Vim sozinho.', en: undefined });
});

test('pickTransfer: a flag that is not exactly true or false ("true", 1, "false", "yes", {}) does not hide the entry', () => {
  for (const flag of ['true', 1, 'false', 'yes', {}]) {
    const meet = { id: 'm', pt: 'Vim cá.', transfer: [{ pt: 'Vim sozinho.', en: 'x', needs_native_check: flag }] };
    assert.deepEqual(pickTransfer({ form: 'vim', anchors: [meet] }, meet),
      { source: 'transfer', pt: 'Vim sozinho.', en: 'x' }, `flag ${JSON.stringify(flag)}`);
  }
});
