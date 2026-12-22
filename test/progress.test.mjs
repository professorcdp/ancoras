// Tests for js/progress.js. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  emptyProgress, applyEvent, cellRecord, validateProgress,
  localDate, isScored, VERSION,
} from '../js/progress.js';
import * as P from '../js/progress.js'; // the new version 2 names, so each test fails on its own now
const { blankRecord, isHolding, migrateV1, HOLD_DAYS, HOLD_SPAN } = P;

const K = 'vir.pps.eu';
const transfer = (result, firstAttempt = true, key = K) => ({ key, step: 'transfer', result, firstAttempt });
const tap = (result, counts = true, key = K) => ({ key, step: 'discriminate', result, counts });
const run = (events, day = '2026-10-09', start = emptyProgress()) =>
  events.reduce((p, e) => applyEvent(p, e, day), start);

test('streak builds on correct bare-form answers and resets on a miss', () => {
  let p = run([tap('correct'), tap('correct'), transfer('correct')]);
  assert.equal(cellRecord(p, K).streak, 3);
  p = run([tap('wrong')], '2026-10-09', p);
  assert.equal(cellRecord(p, K).streak, 0);
  assert.equal(cellRecord(p, K).events, 4);
});

test('"almost" is a miss for mastery', () => {
  const p = run([transfer('correct'), transfer('almost', false)]);
  assert.equal(cellRecord(p, K).streak, 0);
});

test('days are distinct dates of a correct FIRST Transfer attempt', () => {
  let p = run([transfer('correct'), transfer('correct')], '2026-10-09');
  assert.deepEqual(cellRecord(p, K).days, ['2026-10-09']);           // same day twice → 1
  p = run([transfer('correct')], '2026-10-10', p);
  assert.deepEqual(cellRecord(p, K).days, ['2026-10-09', '2026-10-10']);
  p = run([transfer('correct')], '2026-10-08', p);                   // kept in date order
  assert.deepEqual(cellRecord(p, K).days, ['2026-10-08', '2026-10-09', '2026-10-10']);
});

test('a correct retry builds the streak but adds no day; Discriminate adds no day', () => {
  const p = run([transfer('wrong'), transfer('correct', false), tap('correct')]);
  assert.deepEqual(cellRecord(p, K).days, []);
  assert.equal(cellRecord(p, K).streak, 2);
});

// Changed by brief 2-02: Recall and Echo events now reach progress (level and misses), so the old
// "never touch progress" claim is narrowed to practice-only Discriminate taps; isScored is unchanged.
test('practice-only Discriminate taps never touch progress; Recall and Echo are still not "scored"', () => {
  const start = emptyProgress();
  for (const e of [tap('correct', false), tap('wrong', false)]) {
    assert.equal(isScored(e), false);
    assert.equal(applyEvent(start, e, '2026-10-09'), start);
  }
  for (const e of [{ key: K, step: 'recall', result: 'correct' }, { key: K, step: 'echo', result: 'wrong' }]) {
    assert.equal(isScored(e), false);
  }
});

test('applyEvent does not change its input', () => {
  const p = run([transfer('correct')]);
  const copy = JSON.parse(JSON.stringify(p));
  applyEvent(p, tap('wrong'), '2026-10-11');
  applyEvent(p, transfer('correct'), '2026-10-11');
  assert.deepEqual(p, copy);
});

test('progress round-trips through JSON with version 2', () => {
  const p = run([transfer('correct'), tap('correct')]);
  const back = validateProgress(JSON.parse(JSON.stringify(p)));
  assert.equal(back.ok, true);
  assert.deepEqual(back.progress, p);
  assert.equal(p.version, 2);
});

test('validateProgress rejects bad shapes and versions', () => {
  const bad = [
    [null, /JSON object/], [[], /JSON object/], ['x', /JSON object/],
    [{ version: 3, cells: {} }, /version 3/], [{ cells: {} }, /version undefined/],
    [{ version: 1 }, /"cells"/], [{ version: 1, cells: [] }, /"cells"/],
    [{ version: 1, cells: { a: 1 } }, /cell a is not an object/],
    [{ version: 1, cells: { a: { streak: -1, days: [], events: 0 } } }, /streak/],
    [{ version: 1, cells: { a: { streak: 1.5, days: [], events: 0 } } }, /streak/],
    [{ version: 1, cells: { a: { streak: 0, days: ['9/10/2026'], events: 0 } } }, /days/],
    [{ version: 1, cells: { a: { streak: 0, days: [], events: 'x' } } }, /events/],
  ];
  for (const [value, re] of bad) {
    const r = validateProgress(value);
    assert.equal(r.ok, false, JSON.stringify(value));
    assert.match(r.error, re);
  }
  assert.equal(validateProgress(emptyProgress()).ok, true);
});

test('localDate uses the local calendar date', () => {
  assert.equal(localDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('a looked-up attempt is graded elsewhere but never touches progress (decision 0015)', () => {
  const start = run([transfer('correct'), tap('correct')]);
  const before = cellRecord(start, K);
  for (const e of [
    { ...transfer('correct'), lookedUp: true },              // would build streak and add a day
    { ...transfer('wrong'), lookedUp: true },                // would reset the streak
    { ...tap('correct'), lookedUp: true },
    { ...tap('wrong'), lookedUp: true },
  ]) {
    assert.equal(isScored(e), false);
    assert.equal(applyEvent(start, e, '2026-10-26'), start);
  }
  assert.deepEqual(cellRecord(start, K), before);
  // lookedUp: false (or absent) changes nothing about the normal rules
  assert.equal(isScored({ ...transfer('correct'), lookedUp: false }), true);
});

// ---- Version 2 (brief 2-01) ----

const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/progress-v1-export.json', import.meta.url), 'utf8'));
const BLANK = {
  level: 0, streak: 0, days: [], events: 0, run: 0, slipping: null, holdFrom: null,
  misses: { recall: 0, echo: 0, discriminate: 0, transfer: 0 }, missDates: [], last: null, lastMiss: null,
};
const v2 = (rec, key = 'vir.pps.eu') => ({ version: 2, cells: { [key]: { ...BLANK, ...rec } } });

test('empty progress, a blank record and a missing cell have the exact version 2 shape', () => {
  assert.equal(VERSION, 2);
  assert.deepEqual(emptyProgress(), { version: 2, cells: {} });
  assert.deepEqual(blankRecord(), BLANK);
  assert.deepEqual(cellRecord(emptyProgress(), 'vir.pps.eu'), BLANK);
  assert.deepEqual(cellRecord(v2({ level: 3 }), 'ver.pps.eu'), BLANK);
  assert.equal(cellRecord(v2({ level: 3 }), 'vir.pps.eu').level, 3);
});

test('two blank records share no arrays or objects', () => {
  const a = blankRecord();
  const b = blankRecord();
  a.days.push('2026-10-09');
  a.missDates.push('2026-10-09');
  a.misses.recall = 4;
  assert.deepEqual(b, BLANK);
  assert.notEqual(a.days, b.days);
  assert.notEqual(a.misses, b.misses);
});

test('holding needs 3 different days spanning at least 7 days', () => {
  assert.equal(HOLD_DAYS, 3);
  assert.equal(HOLD_SPAN, 7);
  assert.equal(isHolding(['2026-10-01', '2026-10-04', '2026-10-08']), true);   // span 7
  assert.equal(isHolding(['2026-10-01', '2026-10-04', '2026-10-20']), true);
  assert.equal(isHolding(['2026-10-01', '2026-10-04', '2026-10-07']), false);  // span 6
  assert.equal(isHolding(['2026-09-01', '2026-10-01']), false);                // 2 dates, span 30
  assert.equal(isHolding([]), false);
});

test('holding with a "from" date counts only days strictly after it', () => {
  const days = ['2026-10-01', '2026-10-04', '2026-10-08', '2026-10-12'];
  assert.equal(isHolding(days, '2026-10-01'), true);   // 04, 08, 12: span 8
  assert.equal(isHolding(days, '2026-10-04'), false);  // 08, 12 only
  assert.equal(isHolding(days, '2026-10-02'), true);
  assert.equal(isHolding(['2026-10-01', '2026-10-04', '2026-10-08'], '2026-10-01'), false); // 2 left
  assert.equal(isHolding(days, null), true);
});

test('holding counts calendar days across a daylight-saving change', () => {
  assert.equal(isHolding(['2026-03-25', '2026-03-28', '2026-04-01']), true);   // 7 days over the EU change
  assert.equal(isHolding(['2026-10-25', '2026-10-28', '2026-11-01']), true);   // 7 days over the US change
  assert.equal(isHolding(['2026-03-08', '2026-03-10', '2026-03-15']), true);   // US change on the 8th, span 7
  assert.equal(isHolding(['2026-03-08', '2026-03-10', '2026-03-14']), false);  // span 6
});

test('migrateV1 gives levels 0, 1, 3 and 4, copies the old fields and blanks the rest', () => {
  const v1 = { version: 1, cells: {
    never: { streak: 0, days: [], events: 0 },
    met: { streak: 2, days: [], events: 3 },
    some: { streak: 1, days: ['2026-10-09'], events: 1 },
    two: { streak: 1, days: ['2026-10-01', '2026-10-30'], events: 2 },
    hold: { streak: 4, days: ['2026-10-01', '2026-10-04', '2026-10-08'], events: 6 },
  } };
  const copy = JSON.parse(JSON.stringify(v1));
  const out = migrateV1(v1);
  assert.deepEqual(v1, copy);                       // input untouched
  assert.equal(out.version, 2);
  const lv = Object.fromEntries(Object.entries(out.cells).map(([k, r]) => [k, r.level]));
  assert.deepEqual(lv, { never: 0, met: 1, some: 3, two: 3, hold: 4 });
  for (const [k, r] of Object.entries(out.cells)) {
    const old = v1.cells[k];
    assert.equal(r.streak, old.streak);
    assert.deepEqual(r.days, old.days);
    assert.equal(r.events, old.events);
    assert.equal(r.last, old.days.length ? old.days[old.days.length - 1] : null);
    const { level, streak, days, events, last, ...rest } = r;
    const { level: _l, streak: _s, days: _d, events: _e, last: _la, ...blankRest } = BLANK;
    assert.deepEqual(rest, blankRest);
  }
  out.cells.some.days.push('2030-01-01');
  assert.deepEqual(v1, copy);                       // no shared arrays either
});

test('the live site\'s exported file converts with nothing lost', () => {
  const r = validateProgress(FIXTURE);
  assert.equal(r.ok, true);
  assert.equal(r.from, 1);
  assert.equal(r.progress.version, 2);
  const want = {
    'fazer.pps.ele': 4, 'ver.pps.eu': 4, 'ir.pps.ele': 3, 'ver.pres.nós': 3,
    'vir.pps.eu': 3, 'vir.pres.eu': 1, 'ter.pres.tu': 1,
  };
  assert.deepEqual(Object.keys(r.progress.cells).sort(), Object.keys(want).sort());
  for (const [k, level] of Object.entries(want)) {
    const c = r.progress.cells[k];
    assert.equal(c.level, level, k);
    assert.equal(c.streak, FIXTURE.cells[k].streak, k);
    assert.deepEqual(c.days, FIXTURE.cells[k].days, k);
    assert.equal(c.events, FIXTURE.cells[k].events, k);
  }
});

test('a version 2 value is accepted as a clean copy, from: 2', () => {
  const good = v2({ level: 4, streak: 2, days: ['2026-10-01', '2026-10-04', '2026-10-09'], events: 5, run: 2,
    slipping: '2026-10-10', holdFrom: '2026-10-02', misses: { recall: 1, echo: 0, discriminate: 2, transfer: 3 },
    missDates: ['2026-10-05', '2026-10-05'], last: '2026-10-10', lastMiss: '2026-10-05' });
  const r = validateProgress(good);
  assert.equal(r.ok, true);
  assert.equal(r.from, 2);
  assert.deepEqual(r.progress, good);
  assert.notEqual(r.progress, good);
  assert.equal(validateProgress(emptyProgress()).from, 2);
  // tidied: days distinct and sorted, missDates sorted, extra fields dropped
  const messy = v2({ days: ['2026-10-09', '2026-10-01', '2026-10-09'], missDates: ['2026-10-09', '2026-10-01'] });
  messy.cells['vir.pps.eu'].extra = 'x';
  messy.extraTop = 1;
  const t = validateProgress(messy).progress;
  assert.deepEqual(t.cells['vir.pps.eu'].days, ['2026-10-01', '2026-10-09']);
  assert.deepEqual(t.cells['vir.pps.eu'].missDates, ['2026-10-01', '2026-10-09']);
  assert.equal('extra' in t.cells['vir.pps.eu'], false);
  assert.equal('extraTop' in t, false);
});

test('a version 2 value with a wrong field is refused, naming the cell', () => {
  const bad = {
    'level 6': { level: 6 }, 'level 1.5': { level: 1.5 }, 'negative level': { level: -1 },
    'negative run': { run: -1 }, 'slipping not a date': { slipping: 'yes' },
    'holdFrom not a date': { holdFrom: '9/10/2026' }, 'last not a date': { last: 5 },
    'lastMiss not a date': { lastMiss: 'x' },
    'misses without transfer': { misses: { recall: 0, echo: 0, discriminate: 0 } },
    'negative misses': { misses: { recall: -1, echo: 0, discriminate: 0, transfer: 0 } },
    'missDates entry not a date': { missDates: ['2026-10-01', 'tuesday'] },
    'bad days': { days: ['nope'] },
    'streak': { streak: -1 },
    'events': { events: 'x' },
  };
  for (const [name, rec] of Object.entries(bad)) {
    const r = validateProgress(v2(rec, 'ter.pres.tu'));
    assert.equal(r.ok, false, name);
    assert.match(r.error, /ter\.pres\.tu/, name);
  }
  // a missing field is refused too
  const missing = v2({}, 'ter.pres.tu');
  delete missing.cells['ter.pres.tu'].run;
  const r = validateProgress(missing);
  assert.equal(r.ok, false);
  assert.match(r.error, /ter\.pres\.tu/);
  assert.match(r.error, /run/);
});

test('more than 20 missDates are cut to the latest 20', () => {
  const dates = Array.from({ length: 25 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`);
  const r = validateProgress(v2({ missDates: dates }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.progress.cells['vir.pps.eu'].missDates, dates.slice(5));
});

test('a version 3 value is refused and the error names the version', () => {
  const r = validateProgress({ version: 3, cells: {} });
  assert.equal(r.ok, false);
  assert.match(r.error, /3/);
});

test('a version 1 value that was refused before is still refused', () => {
  for (const rec of [
    { streak: -1, days: [], events: 0 }, { streak: 0, days: ['x'], events: 0 }, { streak: 0, days: [], events: 1.5 },
  ]) {
    assert.equal(validateProgress({ version: 1, cells: { a: rec } }).ok, false);
  }
  assert.match(validateProgress({ version: 1, cells: { a: { streak: -1, days: [], events: 0 } } }).error, /streak/);
});

// Changed by brief 2-03: a correct first-try Transfer on a later day now clears the mark, and a miss on a
// level 3+ form now sets it. So slipping is no longer expected to stay '2026-10-02' (null, then '2026-10-10').
test('applyEvent on version 2 keeps level, run and holdFrom, moves streak/days/events/last, counts a wrong tap as a miss', () => {
  const start = v2({ level: 4, streak: 2, days: ['2026-10-01'], events: 3, run: 1, slipping: '2026-10-02',
    holdFrom: '2026-10-01', misses: { recall: 1, echo: 2, discriminate: 3, transfer: 4 },
    missDates: ['2026-10-02'], last: '2026-10-05', lastMiss: '2026-10-02' });
  const copy = JSON.parse(JSON.stringify(start));
  const p = applyEvent(start, transfer('correct'), '2026-10-09');
  assert.deepEqual(start, copy);
  assert.equal(p.version, 2);
  assert.deepEqual(p.cells[K], { ...copy.cells[K], streak: 3, days: ['2026-10-01', '2026-10-09'], events: 4, last: '2026-10-09', slipping: null });
  const q = applyEvent(p, tap('wrong'), '2026-10-10');
  assert.equal(q.cells[K].streak, 0);
  assert.equal(q.cells[K].level, 4);
  assert.deepEqual(q.cells[K].misses, { recall: 1, echo: 2, discriminate: 4, transfer: 4 });
  assert.deepEqual(q.cells[K].missDates, ['2026-10-02', '2026-10-10']);
  assert.equal(q.cells[K].lastMiss, '2026-10-10');
  assert.equal(q.cells[K].last, '2026-10-10');
  assert.equal(q.cells[K].run, 0); // changed by brief 2-04: a wrong scored tap sets run to 0 (was: stayed 1)
  assert.equal(q.cells[K].slipping, '2026-10-10');
  assert.equal(q.cells[K].holdFrom, '2026-10-01');
  // a first answer on an empty cell gives a full version 2 record
  assert.deepEqual(applyEvent(emptyProgress(), transfer('correct'), '2026-10-09').cells[K],
    { ...BLANK, level: 3, streak: 1, days: ['2026-10-09'], events: 1, last: '2026-10-09' });
});

// ---- Levels 0 to 4, misses and dates (brief 2-02) ----

const ev = (step, result, extra = {}) => ({ key: K, step, result, firstAttempt: true, ...extra });
const rec = p => cellRecord(p, K);
const at = (events, day, start = emptyProgress()) => run(events, day, start);

test('LEVELS has the six names in order', () => {
  assert.deepEqual(P.LEVELS, ['New', 'Met', 'In a phrase', 'On its own', 'Holding', 'Contrast-proof']);
});

test('levelOf is 0 for an unknown form and the stored level otherwise', () => {
  assert.equal(P.levelOf(emptyProgress(), 'nope.pps.eu'), 0);
  assert.equal(P.levelOf(undefined, K), 0);
  const p = { version: 2, cells: { [K]: { ...blankRecord(), level: 3 } } };
  assert.equal(P.levelOf(p, K), 3);
  assert.equal(P.levelOf(p, 'ver.pps.eu'), 0);
});

test('a Meet event gives level 1 and the last date; nothing else changes', () => {
  const p = at([{ key: K, step: 'meet' }], '2026-10-09');
  const r = rec(p);
  assert.equal(r.level, 1);
  assert.equal(r.last, '2026-10-09');
  assert.equal(r.streak, 0);
  assert.deepEqual(r.days, []);
  assert.equal(r.events, 0);
  assert.deepEqual(r.misses, blankRecord().misses);
  assert.deepEqual(r.missDates, []);
  assert.equal(r.lastMiss, null);
});

for (const step of ['recall', 'echo']) {
  test(`${step}: a correct first try gives level 2 and leaves streak, days and events alone`, () => {
    const r = rec(at([ev(step, 'correct')], '2026-10-09'));
    assert.equal(r.level, 2);
    assert.equal(r.last, '2026-10-09');
    assert.equal(r.streak, 0);
    assert.deepEqual(r.days, []);
    assert.equal(r.events, 0);
    assert.equal(r.misses[step], 0);
  });

  test(`${step}: a correct retry gives only level 1`, () => {
    const r = rec(at([ev(step, 'correct', { firstAttempt: false })]));
    assert.equal(r.level, 1);
    assert.equal(r.misses[step], 0);
  });

  for (const bad of ['wrong', 'almost']) {
    test(`${step}: a ${bad} first try keeps level 1 and is one miss with its date`, () => {
      const r = rec(at([ev(step, bad)], '2026-10-09'));
      assert.equal(r.level, 1);
      assert.equal(r.misses[step], 1);
      assert.deepEqual(r.missDates, ['2026-10-09']);
      assert.equal(r.lastMiss, '2026-10-09');
      assert.equal(r.streak, 0);
      assert.equal(r.events, 0);
      assert.deepEqual(r.days, []);
    });
  }

  test(`${step}: a wrong retry adds no miss`, () => {
    const r = rec(at([ev(step, 'wrong', { firstAttempt: false })]));
    assert.equal(r.level, 1);
    assert.equal(r.misses[step], 0);
    assert.deepEqual(r.missDates, []);
    assert.equal(r.lastMiss, null);
  });

  test(`${step}: a miss then a correct retry is one miss and level 1`, () => {
    const r = rec(at([ev(step, 'wrong'), ev(step, 'correct', { firstAttempt: false })]));
    assert.equal(r.level, 1);
    assert.equal(r.misses[step], 1);
  });
}

test('Transfer: a correct first try gives level 3 and adds the day', () => {
  const r = rec(at([transfer('correct')], '2026-10-09'));
  assert.equal(r.level, 3);
  assert.deepEqual(r.days, ['2026-10-09']);
  assert.equal(r.streak, 1);
  assert.equal(r.events, 1);
  assert.equal(r.last, '2026-10-09');
});

test('Transfer: a correct retry gives only level 1 and is not a miss', () => {
  const r = rec(at([transfer('correct', false)]));
  assert.equal(r.level, 1);
  assert.deepEqual(r.days, []);
  assert.equal(r.streak, 1);
  assert.equal(r.events, 1);
  assert.equal(r.misses.transfer, 0);
});

test('Transfer: a wrong first try is one transfer miss; streak and events move as before', () => {
  let p = at([transfer('correct')], '2026-10-08');
  p = at([transfer('wrong')], '2026-10-09', p);
  const r = rec(p);
  assert.equal(r.misses.transfer, 1);
  assert.deepEqual(r.missDates, ['2026-10-09']);
  assert.equal(r.lastMiss, '2026-10-09');
  assert.equal(r.streak, 0);
  assert.equal(r.events, 2);
  assert.equal(r.level, 3);
});

test('Transfer: a wrong retry is not a miss', () => {
  const r = rec(at([transfer('wrong', false)]));
  assert.equal(r.misses.transfer, 0);
  assert.equal(r.streak, 0);
  assert.equal(r.events, 1);
  assert.equal(r.level, 1);
});

test('Holding: three correct first tries over 7 or more days give level 4 on the third', () => {
  let p = at([transfer('correct')], '2026-10-01');
  p = at([transfer('correct')], '2026-10-04', p);
  assert.equal(rec(p).level, 3);
  p = at([transfer('correct')], '2026-10-08', p);
  assert.equal(rec(p).level, 4);
});

test('Holding: three dates spanning only 6 days stay at level 3', () => {
  let p = at([transfer('correct')], '2026-10-01');
  p = at([transfer('correct')], '2026-10-04', p);
  p = at([transfer('correct')], '2026-10-07', p);
  assert.equal(rec(p).level, 3);
});

test('Holding: with holdFrom set, only days after it count', () => {
  const start = { version: 2, cells: { [K]: { ...blankRecord(), level: 3, days: ['2026-10-01', '2026-10-04'], holdFrom: '2026-10-04' } } };
  // 10-01 and 10-04 do not count (not after holdFrom); so 10-08 alone is not enough
  let p = at([transfer('correct')], '2026-10-08', start);
  assert.equal(rec(p).level, 3);
  p = at([transfer('correct')], '2026-10-10', p);
  p = at([transfer('correct')], '2026-10-15', p);
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).holdFrom, '2026-10-04');
});

test('Discriminate: a counting correct tap gives level 1 and moves streak and events', () => {
  const r = rec(at([tap('correct')], '2026-10-09'));
  assert.equal(r.level, 1);
  assert.equal(r.streak, 1);
  assert.equal(r.events, 1);
  assert.equal(r.last, '2026-10-09');
  assert.equal(r.misses.discriminate, 0);
});

test('Discriminate: a wrong counting tap is one miss even with no firstAttempt', () => {
  const r = rec(at([{ key: K, step: 'discriminate', result: 'wrong', counts: true }], '2026-10-09'));
  assert.equal(r.misses.discriminate, 1);
  assert.deepEqual(r.missDates, ['2026-10-09']);
  assert.equal(r.lastMiss, '2026-10-09');
  assert.equal(r.streak, 0);
  assert.equal(r.events, 1);
  assert.equal(r.level, 1);
});

test('Discriminate: a tap that does not count changes nothing', () => {
  const start = emptyProgress();
  for (const t of [tap('correct', false), tap('wrong', false), { key: K, step: 'discriminate', result: 'wrong' }, tap('wrong', 'yes')]) {
    assert.equal(applyEvent(start, t, '2026-10-09'), start);
  }
});

test('looked-up events of every step, events without a key, and unknown steps change nothing', () => {
  const start = at([transfer('correct')], '2026-10-08');
  const ignored = [
    { key: K, step: 'meet', lookedUp: true },
    ev('recall', 'correct', { lookedUp: true }), ev('echo', 'wrong', { lookedUp: true }),
    ev('transfer', 'correct', { lookedUp: true }), null,
    { key: undefined, step: 'meet' }, { step: 'meet' }, { key: 5, step: 'transfer', result: 'correct', firstAttempt: true },
    { key: K, step: 'dance', result: 'correct', firstAttempt: true },
  ];
  ignored[4] = { ...tap('wrong'), lookedUp: true };
  for (const e of ignored) assert.equal(applyEvent(start, e, '2026-10-09'), start, JSON.stringify(e));
});

// Changed by brief 2-03: the title said a level never goes down; it can now, after a miss on a later day
// while slipping. All events here are on one day, so the level still stays at 4.
test('a level 4 form keeps it after Meet, a wrong Recall and a wrong Transfer on one day', () => {
  const start = { version: 2, cells: { [K]: { ...blankRecord(), level: 4, days: ['2026-10-01', '2026-10-04', '2026-10-09'], events: 3, streak: 3 } } };
  let p = at([{ key: K, step: 'meet' }], '2026-10-20', start);
  assert.equal(rec(p).level, 4);
  p = at([ev('recall', 'wrong')], '2026-10-20', p);
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).misses.recall, 1);
  p = at([transfer('wrong')], '2026-10-20', p);
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).misses.transfer, 1);
  p = at([ev('echo', 'correct')], '2026-10-20', p);
  assert.equal(rec(p).level, 4);
});

test('missDates keeps only the latest 20 entries, sorted', () => {
  let p = emptyProgress();
  for (let d = 1; d <= 25; d++) p = at([ev('recall', 'wrong')], `2026-10-${String(d).padStart(2, '0')}`, p);
  const r = rec(p);
  assert.equal(r.missDates.length, 20);
  assert.equal(r.missDates[0], '2026-10-06');
  assert.equal(r.missDates.at(-1), '2026-10-25');
  assert.deepEqual(r.missDates, [...r.missDates].sort());
  assert.equal(r.misses.recall, 25);
});

test('applyEvent leaves its input unchanged, including after a miss, and shares nothing with the old record (#64)', () => {
  const start = at([transfer('correct'), ev('recall', 'wrong')], '2026-10-08');
  const copy = JSON.parse(JSON.stringify(start));
  const oldRec = rec(start);
  for (const e of [ev('recall', 'wrong'), transfer('wrong'), transfer('correct'), tap('wrong'), { key: K, step: 'meet' }]) {
    const next = applyEvent(start, e, '2026-10-09');
    assert.deepEqual(start, copy, JSON.stringify(e));
    const nr = rec(next);
    assert.notEqual(nr, oldRec);
    assert.notEqual(nr.days, oldRec.days);
    assert.notEqual(nr.misses, oldRec.misses);
    assert.notEqual(nr.missDates, oldRec.missDates);
  }
});

test('a new form record from a blank start shares nothing with another blank record (#64)', () => {
  const a = rec(at([transfer('wrong'), { key: K, step: 'meet' }]));
  const b = cellRecord(at([transfer('wrong', true, 'ver.pps.eu'), { key: 'ver.pps.eu', step: 'meet' }]), 'ver.pps.eu');
  assert.equal(a.last, '2026-10-09');
  assert.equal(b.last, '2026-10-09');
  assert.notEqual(a.days, b.days);
  assert.notEqual(a.misses, b.misses);
  assert.notEqual(a.missDates, b.missDates);
});

// Changed by brief 2-04: scored Discriminate taps now change run (and can give level 5), so this keeps only the
// events that leave run alone: Meet, Recall, Echo, Transfer, and taps that do not count. Level 5 is checked elsewhere.
test('run and holdFrom are never changed by one day of Meet, Recall, Echo, Transfer or non-counting taps', () => {
  const base = { ...blankRecord(), level: 4, run: 2, holdFrom: '2026-09-01',
    days: ['2026-10-01', '2026-10-04', '2026-10-09'] };
  let p = { version: 2, cells: { [K]: base } };
  const events = [{ key: K, step: 'meet' }, ev('recall', 'correct'), ev('echo', 'wrong'), transfer('correct'),
    transfer('wrong'), tap('correct', false), tap('wrong', false)];
  for (const e of events) {
    p = applyEvent(p, e, '2026-10-12');
    assert.equal(rec(p).run, 2);
    assert.equal(rec(p).holdFrom, '2026-09-01');
    assert.equal(rec(p).level, 4);
    assert.equal(rec(p).last, '2026-10-12'); // the event did take effect
  }
});

// Brief 2-06 removed the tests of cellStatus, isMastered and groupMastered (the functions are gone).

// ---- Slipping and dropping (brief 2-03) ----

const withRec = (fields, key = K) => ({ version: 2, cells: { [key]: { ...blankRecord(), ...fields } } });
const D = n => `2026-10-${String(n).padStart(2, '0')}`;
const DAYS4 = [D(1), D(5), D(9)]; // spans 8 days: level 4 evidence
const form = (level, extra = {}) => withRec({
  level, days: level >= 3 ? DAYS4 : [], ...(level === 5 ? { run: 3 } : {}), ...extra });
const MISSES = {
  recall: () => ev('recall', 'wrong'),
  echo: () => ev('echo', 'almost'),
  transfer: () => transfer('wrong'),
  discriminate: () => tap('wrong'),
};
const snapshot = p => JSON.parse(JSON.stringify(p));

for (const level of [3, 4, 5]) {
  for (const [step, mk] of Object.entries(MISSES)) {
    test(`a ${step} miss on a level ${level} form that is not slipping keeps the level and marks it slipping today`, () => {
      const r = rec(applyEvent(form(level), mk(), D(10)));
      assert.equal(r.level, level);
      assert.equal(r.slipping, D(10));
      assert.equal(r.misses[step], 1);
      assert.deepEqual(r.days, DAYS4);
    });
  }
}

for (const level of [0, 1, 2]) {
  for (const [step, mk] of Object.entries(MISSES)) {
    test(`a ${step} miss on a level ${level} form does not mark it slipping`, () => {
      const r = rec(applyEvent(form(level), mk(), D(10)));
      assert.equal(r.slipping, null);
      assert.equal(r.level, Math.max(level, 1));
      assert.equal(r.misses[step], 1);
    });
  }
}

test('a miss on a level 2 form that is not slipping never drops it, even on a later day', () => {
  let p = applyEvent(form(2), ev('recall', 'wrong'), D(10));
  p = applyEvent(p, ev('recall', 'wrong'), D(12));
  assert.equal(rec(p).level, 2);
  assert.equal(rec(p).slipping, null);
});

test('a second miss on the same day as the mark changes neither level nor mark, but is counted', () => {
  let p = applyEvent(form(4), transfer('wrong'), D(10));
  p = applyEvent(p, ev('recall', 'wrong'), D(10));
  p = applyEvent(p, tap('wrong'), D(10));
  const r = rec(p);
  assert.equal(r.level, 4);
  assert.equal(r.slipping, D(10));
  assert.equal(r.holdFrom, null);
  assert.deepEqual(r.misses, { recall: 1, echo: 0, discriminate: 1, transfer: 1 });
});

test('a miss on a later day while slipping drops level 5 to 4: run back to 0, mark moves to that day', () => {
  const start = form(5, { slipping: D(10), run: 3 });
  const r = rec(applyEvent(start, tap('wrong'), D(12)));
  assert.equal(r.level, 4);
  assert.equal(r.run, 0);
  assert.equal(r.slipping, D(12));
  assert.equal(r.holdFrom, null);
  assert.equal(r.misses.discriminate, 1);
});

test('a miss on a later day while slipping drops level 4 to 3: holdFrom and mark are that day', () => {
  const r = rec(applyEvent(form(4, { slipping: D(10) }), ev('echo', 'wrong'), D(12)));
  assert.equal(r.level, 3);
  assert.equal(r.holdFrom, D(12));
  assert.equal(r.slipping, D(12));
  assert.deepEqual(r.days, DAYS4);
});

test('a miss on a later day while slipping drops level 3 to 2 and the mark goes', () => {
  const r = rec(applyEvent(form(3, { slipping: D(10), days: [D(9)] }), transfer('wrong'), D(12)));
  assert.equal(r.level, 2);
  assert.equal(r.slipping, null);
  assert.deepEqual(r.days, [D(9)]);
});

test('a drop from level 3 does not change run or holdFrom', () => {
  const r = rec(applyEvent(form(3, { slipping: D(10), run: 1, holdFrom: D(2) }), transfer('wrong'), D(12)));
  assert.equal(r.run, 1);
  assert.equal(r.holdFrom, D(2));
});

test('a drop from level 4 does not change run', () => {
  const r = rec(applyEvent(form(4, { slipping: D(10), run: 2 }), transfer('wrong'), D(12)));
  assert.equal(r.run, 2);
});

test('a level 4 form goes to 3 and then 2 with two more later-day misses after the first mark', () => {
  let p = applyEvent(form(4), transfer('wrong'), D(10));
  assert.equal(rec(p).level, 4);
  p = applyEvent(p, ev('recall', 'wrong'), D(11));
  assert.equal(rec(p).level, 3);
  assert.equal(rec(p).slipping, D(11));
  p = applyEvent(p, ev('echo', 'wrong'), D(12));
  assert.equal(rec(p).level, 2);
  assert.equal(rec(p).slipping, null);
});

test('a correct first-try Transfer on a later day clears the mark; the day, level and streak still count', () => {
  const start = form(4, { slipping: D(10), streak: 1, events: 5 });
  const r = rec(applyEvent(start, transfer('correct'), D(11)));
  assert.equal(r.slipping, null);
  assert.equal(r.level, 4);
  assert.deepEqual(r.days, [...DAYS4, D(11)]);
  assert.equal(r.streak, 2);
});

test('a correct first-try Transfer on the same day as the mark does not clear it', () => {
  let p = applyEvent(form(4), transfer('wrong'), D(10));
  p = applyEvent(p, transfer('correct'), D(10));
  assert.equal(rec(p).slipping, D(10));
  assert.equal(rec(p).level, 4);
});

test('a form cleared by a later Transfer is marked fresh by the next miss, not dropped', () => {
  let p = applyEvent(form(4, { slipping: D(10) }), transfer('correct'), D(11));
  p = applyEvent(p, ev('recall', 'wrong'), D(12));
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(12));
});

test('on a later day, Meet, correct Recall or Echo, a Transfer retry and a correct tap leave the mark and level', () => {
  const start = form(4, { slipping: D(10) });
  const events = [
    { key: K, step: 'meet' }, ev('recall', 'correct'), ev('echo', 'correct'),
    transfer('correct', false), tap('correct'),
  ];
  for (const e of events) {
    const r = rec(applyEvent(start, e, D(12)));
    assert.equal(r.slipping, D(10), JSON.stringify(e));
    assert.equal(r.level, 4, JSON.stringify(e));
  }
});

test('looked-up answers of any kind leave a slipping form exactly as it was', () => {
  const start = form(4, { slipping: D(10) });
  for (const e of [
    { ...transfer('correct'), lookedUp: true }, { ...transfer('wrong'), lookedUp: true },
    { ...ev('recall', 'wrong'), lookedUp: true }, { ...ev('echo', 'wrong'), lookedUp: true },
    { ...tap('wrong'), lookedUp: true },
  ]) {
    assert.deepEqual(applyEvent(start, e, D(12)), start, JSON.stringify(e));
  }
});

test('a wrong retry in Recall, Echo or Transfer neither marks nor drops', () => {
  const retries = [ev('recall', 'wrong', { firstAttempt: false }), ev('echo', 'almost', { firstAttempt: false }),
    transfer('wrong', false)];
  for (const e of retries) {
    let r = rec(applyEvent(form(4), e, D(10)));
    assert.equal(r.slipping, null, JSON.stringify(e));
    assert.equal(r.level, 4);
    r = rec(applyEvent(form(4, { slipping: D(10) }), e, D(12)));
    assert.equal(r.slipping, D(10), JSON.stringify(e));
    assert.equal(r.level, 4);
  }
});

test('the worked example: drop from 4, Holding counts only days after holdFrom, days never shortened', () => {
  let p = form(4);
  p = applyEvent(p, transfer('wrong'), D(10));
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(10));
  p = applyEvent(p, ev('recall', 'wrong'), D(10));
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(10));
  p = applyEvent(p, tap('wrong'), D(12));
  assert.equal(rec(p).level, 3);
  assert.equal(rec(p).slipping, D(12));
  assert.equal(rec(p).holdFrom, D(12));
  p = applyEvent(p, transfer('correct'), D(13));
  assert.equal(rec(p).slipping, null);
  assert.equal(rec(p).level, 3);
  assert.deepEqual(rec(p).days, [D(1), D(5), D(9), D(13)]);
  p = applyEvent(p, transfer('correct'), D(15));
  assert.equal(rec(p).level, 3);
  p = applyEvent(p, transfer('correct'), D(20));
  assert.equal(rec(p).level, 4);
  assert.deepEqual(rec(p).days, [D(1), D(5), D(9), D(13), D(15), D(20)]);
});

test('after a drop from 3 to 2, one correct first-try Transfer gives level 3 again', () => {
  let p = applyEvent(form(3, { days: [D(9)] }), transfer('wrong'), D(10));
  p = applyEvent(p, transfer('wrong'), D(12));
  assert.equal(rec(p).level, 2);
  p = applyEvent(p, transfer('correct'), D(13));
  assert.equal(rec(p).level, 3);
  assert.equal(rec(p).slipping, null);
});

test('slipping on one form does not touch another form', () => {
  const start = {
    version: 2, cells: {
      [K]: { ...blankRecord(), level: 4, days: DAYS4, slipping: D(10) },
      'ver.pps.eu': { ...blankRecord(), level: 4, days: DAYS4 },
    },
  };
  const p = applyEvent(start, transfer('wrong'), D(12));
  assert.equal(rec(p).level, 3);
  assert.equal(cellRecord(p, 'ver.pps.eu').level, 4);
  assert.equal(cellRecord(p, 'ver.pps.eu').slipping, null);
});

test('isSlipping is true only when the mark is set, and false for an unknown form', () => {
  assert.equal(typeof P.isSlipping, 'function');
  assert.equal(P.isSlipping(form(4, { slipping: D(10) }), K), true);
  assert.equal(P.isSlipping(form(4), K), false);
  assert.equal(P.isSlipping(emptyProgress(), 'nope.pps.eu'), false);
  assert.equal(P.isSlipping(undefined, K), false);
});

test('the input progress is unchanged after every kind of slipping event', () => {
  const starts = [form(4), form(4, { slipping: D(10) }), form(5, { slipping: D(10) }), form(3, { slipping: D(10) })];
  const events = [...Object.values(MISSES).map(m => m()), transfer('correct'), transfer('correct', false),
    { key: K, step: 'meet' }, ev('recall', 'correct'), tap('correct')];
  for (const s of starts) {
    const copy = snapshot(s);
    for (const e of events) {
      for (const day of [D(10), D(12)]) {
        applyEvent(s, e, day);
        assert.deepEqual(s, copy, JSON.stringify(e));
      }
    }
  }
});

test('a drop leaves the old record\'s arrays and objects separate from the new one', () => {
  const start = form(4, { slipping: D(10) });
  const next = applyEvent(start, transfer('wrong'), D(12));
  assert.notEqual(rec(next).days, rec(start).days);
  assert.notEqual(rec(next).misses, rec(start).misses);
  assert.notEqual(rec(next).missDates, rec(start).missDates);
});

// ---- Level 5, Contrast-proof (brief 2-04) ----

test('CONTRAST_RUN is 3', () => {
  assert.equal(P.CONTRAST_RUN, 3);
});

test('each correct scored tap raises run by one and a wrong scored tap sets it to 0', () => {
  let p = withRec({ level: 2 });
  for (let i = 1; i <= 4; i++) {
    p = applyEvent(p, tap('correct'), D(10));
    assert.equal(rec(p).run, i);
  }
  p = applyEvent(p, tap('wrong'), D(10));
  assert.equal(rec(p).run, 0);
  p = applyEvent(p, tap('almost'), D(10));
  assert.equal(rec(p).run, 0);
  p = applyEvent(p, tap('correct'), D(10));
  assert.equal(rec(p).run, 1);
  p = applyEvent(p, tap('almost'), D(10));
  assert.equal(rec(p).run, 0);
});

test('non-counting taps, looked-up taps and Meet, Recall, Echo and Transfer events leave run as it was', () => {
  const start = withRec({ level: 2, run: 2 });
  const events = [
    tap('correct', false), tap('wrong', false), { ...tap('correct'), lookedUp: true }, { ...tap('wrong'), lookedUp: true },
    { key: K, step: 'meet' }, ev('recall', 'correct'), ev('recall', 'wrong'), ev('echo', 'correct'),
    ev('echo', 'almost'), transfer('correct'), transfer('wrong'), transfer('correct', false),
  ];
  for (const e of events) assert.equal(rec(applyEvent(start, e, D(10))).run, 2, JSON.stringify(e));
});

test('a level 4 form becomes level 5 on its third correct scored tap in a row, not on the second', () => {
  let p = form(4);
  p = applyEvent(p, tap('correct'), D(10));
  assert.equal(rec(p).level, 4);
  p = applyEvent(p, tap('correct'), D(10));
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).run, 2);
  p = applyEvent(p, tap('correct'), D(10));
  assert.equal(rec(p).level, 5);
  assert.equal(rec(p).run, 3);
  assert.equal(rec(p).slipping, null);
});

test('a wrong tap in between starts the run again: level 5 needs three correct taps after it', () => {
  let p = form(4);
  p = applyEvent(p, tap('correct'), D(10));
  p = applyEvent(p, tap('correct'), D(10));
  p = applyEvent(p, tap('wrong'), D(10)); // also marks the level 4 form slipping
  assert.equal(rec(p).run, 0);
  assert.equal(rec(p).level, 4);
  // the run restarts at 0 after the wrong tap, so two more correct taps make run 2, not 4
  let q = form(4);
  q = applyEvent(q, tap('correct'), D(10));
  q = applyEvent(q, tap('correct'), D(10));
  q = applyEvent(q, tap('wrong'), D(10));
  q = applyEvent(q, tap('correct'), D(10));
  q = applyEvent(q, tap('correct'), D(10));
  assert.equal(rec(q).level, 4);
  assert.equal(rec(q).run, 2);
});

test('a form that is not slipping and has run 2 is promoted by one more correct tap, but a non-counting tap does nothing', () => {
  assert.equal(rec(applyEvent(form(4, { run: 2 }), tap('correct', false), D(10))).level, 4);
  assert.equal(rec(applyEvent(form(4, { run: 2 }), tap('correct'), D(10))).level, 5);
});

test('level 5 keeps counting: a fourth correct tap raises run to 4 and the level stays 5', () => {
  const r = rec(applyEvent(form(5), tap('correct'), D(10)));
  assert.equal(r.level, 5);
  assert.equal(r.run, 4);
});

test('a form below level 4 does not become level 5 however long its run', () => {
  for (const level of [0, 1, 2, 3]) {
    let p = withRec({ level, days: level === 3 ? [D(9)] : [] });
    for (let i = 0; i < 6; i++) p = applyEvent(p, tap('correct'), D(10));
    assert.equal(rec(p).run, 6);
    assert.equal(rec(p).level, Math.max(level, 1), `level ${level}`);
  }
});

test('a run of 3 built before level 4 makes the form level 5 on the first-try Transfer that makes it Holding', () => {
  let p = withRec({ level: 3, days: [D(1), D(5)], run: 3 });
  p = applyEvent(p, transfer('correct'), D(9)); // third day, 8 days from the first: Holding
  assert.equal(rec(p).level, 5);
  assert.equal(rec(p).run, 3);
  // a Transfer that does not make it Holding leaves it at 3
  const q = applyEvent(withRec({ level: 3, days: [D(1), D(5)], run: 3 }), transfer('correct'), D(7));
  assert.equal(rec(q).level, 3);
  // so does a Transfer retry (not first try)
  const r = applyEvent(withRec({ level: 3, days: [D(1), D(5)], run: 3 }), transfer('correct', false), D(9));
  assert.equal(rec(r).level, 3);
});

test('a level 4 form with a full run that is somehow still level 4 is promoted on any event that counts', () => {
  assert.equal(rec(applyEvent(form(4, { run: 3 }), ev('recall', 'correct'), D(10))).level, 5);
  assert.equal(rec(applyEvent(form(4, { run: 3 }), { key: K, step: 'meet' }, D(10))).level, 5);
});

test('an event that is ignored does not promote: looked up, or a non-counting tap', () => {
  const start = form(4, { run: 3 });
  assert.deepEqual(applyEvent(start, { ...transfer('correct'), lookedUp: true }, D(10)), start);
  assert.deepEqual(applyEvent(start, tap('correct', false), D(10)), start);
});

test('a slipping level 4 form is not promoted by a run of 3', () => {
  let p = form(4, { slipping: D(10) });
  for (let i = 0; i < 4; i++) p = applyEvent(p, tap('correct'), D(12));
  assert.equal(rec(p).run, 4);
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(10));
});

test('a slipping level 4 form with a full run becomes level 5 on the later-day first-try Transfer that clears the mark', () => {
  const start = form(4, { slipping: D(10), run: 3 });
  const r = rec(applyEvent(start, transfer('correct'), D(11)));
  assert.equal(r.slipping, null);
  assert.equal(r.level, 5);
  // same day as the mark: not cleared, so not promoted
  const same = rec(applyEvent(start, transfer('correct'), D(10)));
  assert.equal(same.slipping, D(10));
  assert.equal(same.level, 4);
});

test('a wrong scored tap on a level 5 form keeps level 5, marks it slipping and sets run to 0', () => {
  const r = rec(applyEvent(form(5), tap('wrong'), D(10)));
  assert.equal(r.level, 5);
  assert.equal(r.slipping, D(10));
  assert.equal(r.run, 0);
  assert.equal(r.misses.discriminate, 1);
});

test('a later-day miss drops a slipping level 5 form to 4, and three new correct taps do not bring 5 back while slipping', () => {
  let p = applyEvent(form(5), tap('wrong'), D(10));
  p = applyEvent(p, ev('recall', 'wrong'), D(12));
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(12));
  for (let i = 0; i < 3; i++) p = applyEvent(p, tap('correct'), D(13));
  assert.equal(rec(p).run, 3);
  assert.equal(rec(p).level, 4);
  assert.equal(rec(p).slipping, D(12));
});

test('a level 5 form with a mark keeps level 5 through correct taps on the same day (no change from slice 2-03)', () => {
  let p = applyEvent(form(5), tap('wrong'), D(10));
  for (let i = 0; i < 3; i++) p = applyEvent(p, tap('correct'), D(10));
  assert.equal(rec(p).level, 5);
  assert.equal(rec(p).slipping, D(10));
});

test('the input progress is unchanged after the level 5 events', () => {
  const starts = [form(4), form(4, { run: 2 }), form(4, { run: 3, slipping: D(10) }), form(5), form(3, { run: 3, days: [D(1), D(5)] })];
  const events = [tap('correct'), tap('wrong'), tap('correct', false), transfer('correct'), ev('recall', 'correct')];
  for (const s of starts) {
    const copy = snapshot(s);
    for (const e of events) {
      for (const day of [D(10), D(12)]) {
        applyEvent(s, e, day);
        assert.deepEqual(s, copy, JSON.stringify(e));
      }
    }
  }
});

// ---- Brief 2-05: the words for a form's details (formDetails, formLabel, summarizeForms) ----
const rec25 = (extra = {}) => ({ ...blankRecord(), ...extra });

test('formDetails: a blank record (top 4) gives four plain "nothing yet" lines', () => {
  assert.deepEqual(P.formDetails(blankRecord(), 4), [
    'Level 0 of 4: New', 'Not yet right on its own', 'No misses', 'Never practiced',
  ]);
});

test('formDetails: a level 3 form with one day says "1 day" (singular) and its last practice', () => {
  const r = rec25({ level: 3, days: ['2026-12-01'], last: '2026-12-01' });
  assert.deepEqual(P.formDetails(r, 5), [
    'Level 3 of 5: On its own', 'Right on its own on 1 day, last 2026-12-01', 'No misses', 'Last practiced 2026-12-01',
  ]);
});

test('formDetails: a level 4 slipping form with 3 days and misses in two steps, in the fixed step order', () => {
  const r = rec25({
    level: 4, slipping: '2026-12-10', days: ['2026-12-01', '2026-12-12', '2026-12-05'],
    misses: { recall: 1, echo: 0, discriminate: 0, transfer: 2 }, lastMiss: '2026-12-10', last: '2026-12-12',
  });
  assert.deepEqual(P.formDetails(r, 5), [
    'Level 4 of 5: Holding, slipping since 2026-12-10',
    'Right on its own on 3 days, last 2026-12-12',
    'Misses: 1 in Recall, 2 in Transfer, last 2026-12-10',
    'Last practiced 2026-12-12',
  ]);
});

test('formDetails: misses with no lastMiss leave out the ", last" part; all four steps are named in order', () => {
  const r = rec25({ level: 2, misses: { recall: 3, echo: 1, discriminate: 2, transfer: 4 }, last: '2026-12-02' });
  const lines = P.formDetails(r, 4);
  assert.equal(lines[2], 'Misses: 3 in Recall, 1 in Echo, 2 in Discriminate, 4 in Transfer');
  assert.equal(lines[0], 'Level 2 of 4: In a phrase');
});

test('formLabel: the name, a colon, the four lines joined by ". " and a final period', () => {
  const r = rec25({ level: 3, days: ['2026-12-01'], last: '2026-12-01' });
  assert.equal(
    P.formLabel('vir · PPS · eu (vim)', r, 5),
    'vir · PPS · eu (vim): Level 3 of 5: On its own. Right on its own on 1 day, last 2026-12-01. No misses. Last practiced 2026-12-01.',
  );
});

test('summarizeForms: counts forms at their top level and slipping ones; no slipping part when none', () => {
  assert.equal(P.summarizeForms([
    { level: 4, top: 4, slipping: null }, { level: 5, top: 5, slipping: null }, { level: 3, top: 5, slipping: null },
    { level: 2, top: 4, slipping: null },
  ]), '2 of 4 forms at their top level');
});

test('summarizeForms: slipping forms are counted after a comma, and a slipping form at top still counts as at top', () => {
  assert.equal(P.summarizeForms([
    { level: 4, top: 4, slipping: '2026-12-10' }, { level: 3, top: 4, slipping: '2026-12-11' }, { level: 0, top: 4, slipping: null },
  ]), '1 of 3 forms at their top level, 2 slipping');
});

test('summarizeForms: an empty list and a single form', () => {
  assert.equal(P.summarizeForms([]), '0 of 0 forms at their top level');
  assert.equal(P.summarizeForms([{ level: 4, top: 4, slipping: false }]), '1 of 1 forms at their top level');
});

// ---- Brief 2-06: levelChanges and the removed mastery code ----

test('levelChanges: no change gives an empty list', () => {
  assert.equal(typeof P.levelChanges, 'function');
  assert.deepEqual(P.levelChanges(rec25({ level: 3 }), rec25({ level: 3 })), []);
  assert.deepEqual(P.levelChanges(blankRecord(), blankRecord()), []);
  const s = rec25({ level: 4, slipping: '2026-12-10' });
  assert.deepEqual(P.levelChanges(s, { ...s }), []);
});

test('levelChanges: a gain says "↑ from" and the old level name', () => {
  assert.deepEqual(P.levelChanges(rec25({ level: 1 }), rec25({ level: 3 })), ['↑ from Met']);
  assert.deepEqual(P.levelChanges(blankRecord(), rec25({ level: 1 })), ['↑ from New']);
  assert.deepEqual(P.levelChanges(rec25({ level: 4 }), rec25({ level: 5 })), ['↑ from Holding']);
});

test('levelChanges: a drop says "↓ from" and the old level name', () => {
  assert.deepEqual(P.levelChanges(rec25({ level: 4 }), rec25({ level: 3 })), ['↓ from Holding']);
  assert.deepEqual(P.levelChanges(rec25({ level: 5 }), rec25({ level: 4 })), ['↓ from Contrast-proof']);
});

test('levelChanges: newly slipping says "slipping"; clearing the mark says "no longer slipping"', () => {
  assert.deepEqual(P.levelChanges(rec25({ level: 4 }), rec25({ level: 4, slipping: '2026-12-10' })), ['slipping']);
  assert.deepEqual(P.levelChanges(rec25({ level: 4, slipping: '2026-12-10' }), rec25({ level: 4 })), ['no longer slipping']);
});

test('levelChanges: a form that was already slipping and still is gives nothing for the mark', () => {
  const a = rec25({ level: 4, slipping: '2026-12-10' });
  assert.deepEqual(P.levelChanges(a, rec25({ level: 4, slipping: '2026-12-12' })), []);
});

test('levelChanges: a gain and new slipping give both, gain first (Met to On its own, then a miss)', () => {
  assert.deepEqual(P.levelChanges(rec25({ level: 1 }), rec25({ level: 3, slipping: '2026-12-10' })), ['↑ from Met', 'slipping']);
});

test('levelChanges: a drop that also clears the mark gives both, level first', () => {
  assert.deepEqual(
    P.levelChanges(rec25({ level: 3, slipping: '2026-12-10' }), rec25({ level: 2 })), ['↓ from On its own', 'no longer slipping']);
});

test('levelChanges: works from a blank record and does not change its inputs', () => {
  const b = blankRecord(), a = rec25({ level: 2, days: [] });
  const copy = JSON.stringify([b, a]);
  assert.deepEqual(P.levelChanges(b, a), ['↑ from New']);
  assert.equal(JSON.stringify([b, a]), copy);
});

test('the mastery code is gone from progress.js; isScored stays', () => {
  for (const name of ['MASTERY_STREAK', 'MASTERY_DAYS', 'isMastered', 'cellStatus', 'groupMastered']) {
    assert.equal(name in P, false, `${name} is still exported`);
  }
  assert.equal(typeof P.isScored, 'function');
});

test('no file in js/, review/ or test/ imports a removed mastery name', () => {
  const removed = /\b(cellStatus|isMastered|groupMastered|MASTERY_STREAK|MASTERY_DAYS)\b/;
  const dirs = ['../js/', '../review/', './'];
  for (const d of dirs) {
    for (const f of readdirSync(new URL(d, import.meta.url)).filter(x => /\.m?js$/.test(x))) {
      if (f === 'progress.js' || f === 'progress.test.mjs' || f === 'home-levels.test.mjs' || f === 'summary-levels.test.mjs') continue;
      assert.doesNotMatch(readFileSync(new URL(d + f, import.meta.url), 'utf8'), removed, `${d}${f} mentions a removed name`);
    }
  }
});

// ---- Brief 2-07: the "Giving you trouble" list ----
const { troubleForms, troubleReason, TROUBLE_DAYS, TROUBLE_MISSES, TROUBLE_MAX } = P;
const TODAY = '2026-12-22';
const daysBefore = n => localDate(new Date(2026, 11, 22 - n));
const prog = cells => ({
  version: VERSION,
  cells: Object.fromEntries(Object.entries(cells).map(([k, c]) => [k, {
    ...blankRecord(), ...c,
    lastMiss: c.lastMiss ?? (c.missDates?.length ? c.missDates[c.missDates.length - 1] : null),
  }])),
});

test('trouble list: the three limits are exported with the agreed values', () => {
  assert.equal(TROUBLE_DAYS, 14);
  assert.equal(TROUBLE_MISSES, 2);
  assert.equal(TROUBLE_MAX, 8);
});

test('trouble list: empty progress gives an empty list', () => {
  assert.deepEqual(troubleForms(emptyProgress(), TODAY), []);
});

test('trouble list: slipping forms come first, latest mark first, equal dates by key; then repeat-miss forms', () => {
  const d1 = daysBefore(1), d2 = daysBefore(2);
  const p = prog({
    'ver.pps.eu': { level: 3, slipping: d2, missDates: [d2] },
    'vir.pps.eu': { level: 3, slipping: d1, missDates: [d1] },
    'ir.pps.eu': { level: 3, slipping: d1, missDates: [d1] },
    'ter.pps.eu': { missDates: [daysBefore(5), daysBefore(4)] },
    'ser.pps.eu': { missDates: [daysBefore(5), daysBefore(4), daysBefore(3)] },
    'estar.pps.eu': { missDates: [daysBefore(6), daysBefore(1)] },
  });
  assert.deepEqual(troubleForms(p, TODAY).map(i => i.key),
    ['ir.pps.eu', 'vir.pps.eu', 'ver.pps.eu', 'ser.pps.eu', 'estar.pps.eu', 'ter.pps.eu']);
});

test('trouble list: items carry key, slipping (date or null) and misses', () => {
  const d1 = daysBefore(1);
  const p = prog({
    'ir.pps.eu': { level: 3, slipping: d1, missDates: [d1] },
    'ser.pps.eu': { missDates: [daysBefore(3), daysBefore(2)] },
  });
  assert.deepEqual(troubleForms(p, TODAY), [
    { key: 'ir.pps.eu', slipping: d1, misses: 1 },
    { key: 'ser.pps.eu', slipping: null, misses: 2 },
  ]);
});

test('trouble list: a miss 13 days ago counts, 14 days ago does not, a future date does not', () => {
  const two = (a, b) => troubleForms(prog({ [K]: { missDates: [a, b] } }), TODAY);
  assert.equal(two(daysBefore(13), daysBefore(0)).length, 1);
  assert.equal(two(daysBefore(14), daysBefore(0)).length, 0);
  assert.equal(two(daysBefore(1), '2026-12-23').length, 0);
  assert.equal(two(daysBefore(13), daysBefore(13))[0].misses, 2);
});

test('trouble list: one recent miss is not enough, and old misses do not add up', () => {
  assert.deepEqual(troubleForms(prog({ [K]: { missDates: [daysBefore(1)] } }), TODAY), []);
  const old = [30, 29, 28, 27, 26].map(daysBefore);
  assert.deepEqual(troubleForms(prog({ [K]: { missDates: [...old, daysBefore(2)] } }), TODAY), []);
});

test('trouble list: a slipping form appears once, as slipping, with its recent miss count', () => {
  const d = daysBefore(1);
  const p = prog({ [K]: { level: 3, slipping: d, missDates: [daysBefore(3), daysBefore(2), d] } });
  assert.deepEqual(troubleForms(p, TODAY), [{ key: K, slipping: d, misses: 3 }]);
});

test('trouble list: repeat-miss forms are ordered by misses, then latest last miss, then key', () => {
  const p = prog({
    'ver.pps.eu': { missDates: [daysBefore(5), daysBefore(4)] },
    'vir.pps.eu': { missDates: [daysBefore(5), daysBefore(2)] },
    'ir.pps.eu': { missDates: [daysBefore(5), daysBefore(2)] },
    'ser.pps.eu': { missDates: [daysBefore(6), daysBefore(5), daysBefore(4)] },
  });
  assert.deepEqual(troubleForms(p, TODAY).map(i => i.key),
    ['ser.pps.eu', 'ir.pps.eu', 'vir.pps.eu', 'ver.pps.eu']);
});

test('trouble list: with 10 candidates only 8 are listed and slipping ones are kept', () => {
  const cells = {};
  const keys = ['vir', 'ver', 'ir', 'ser', 'ter', 'estar', 'pôr', 'poder', 'saber', 'dar'].map(v => `${v}.pres.eu`);
  keys.forEach((k, i) => {
    cells[k] = i >= 8
      ? { level: 3, slipping: daysBefore(20 + i), missDates: [daysBefore(20 + i)] }
      : { missDates: [daysBefore(3), daysBefore(2), daysBefore(1)] };
  });
  const list = troubleForms(prog(cells), TODAY);
  assert.equal(list.length, 8);
  assert.ok(list[0].slipping && list[1].slipping);
  assert.deepEqual(list.slice(0, 2).map(i => i.key).sort(), [keys[8], keys[9]].sort());
});

test('trouble list: has() filters unknown keys before the cut to 8', () => {
  const cells = {};
  const known = ['vir', 'ver', 'ir', 'ser', 'ter', 'estar', 'pôr', 'poder'].map(v => `${v}.pres.eu`);
  known.forEach(k => { cells[k] = { missDates: [daysBefore(2), daysBefore(1)] }; });
  for (const g of ['gone1', 'gone2']) {
    cells[`${g}.pres.eu`] = { level: 3, slipping: daysBefore(0), missDates: [daysBefore(0)] };
  }
  const list = troubleForms(prog(cells), TODAY, k => !k.startsWith('gone'));
  assert.equal(list.length, 8);
  assert.deepEqual(list.map(i => i.key).sort(), [...known].sort());
});

test('trouble list: troubleReason says "slipping" or the miss count in words', () => {
  assert.equal(troubleReason({ key: K, slipping: '2026-12-21', misses: 1 }), 'slipping');
  assert.equal(troubleReason({ key: K, slipping: null, misses: 3 }), '3 misses in the last 14 days');
});

test('trouble list: troubleForms does not change the progress it is given', () => {
  const p = prog({
    'ir.pps.eu': { level: 3, slipping: daysBefore(1), missDates: [daysBefore(1)] },
    'ser.pps.eu': { missDates: [daysBefore(3), daysBefore(2)] },
  });
  const before = JSON.stringify(p);
  troubleForms(p, TODAY, () => true);
  assert.equal(JSON.stringify(p), before);
});
