// Tests for js/progress.js. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  emptyProgress, applyEvent, cellRecord, cellStatus, isMastered, groupMastered, validateProgress,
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

test('mastered is derived: streak ≥ 3 and 2 days; a miss un-derives it, days stay', () => {
  let p = run([transfer('correct')], '2026-10-09');
  p = run([transfer('correct'), tap('correct')], '2026-10-10', p);
  assert.equal(cellStatus(p, K), 'mastered');
  assert.ok(isMastered(cellRecord(p, K)));
  p = run([tap('wrong')], '2026-10-10', p);
  assert.equal(cellStatus(p, K), 'learning');
  assert.equal(cellRecord(p, K).days.length, 2);
  // streak 3 on a single day is not enough
  assert.equal(cellStatus(run([transfer('correct'), tap('correct'), tap('correct')]), K), 'learning');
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
  assert.equal(cellStatus(start, K), 'new');
});

test('status: new → learning → mastered, per cell', () => {
  const p = run([tap('wrong')]);
  assert.equal(cellStatus(p, K), 'learning');
  assert.equal(cellStatus(p, 'ver.pps.eu'), 'new');
});

test('a verb+tense is mastered only when all its covered cells are', () => {
  const two = ['vir.pps.eu', 'vir.pps.tu'];
  let p = emptyProgress();
  for (const key of two) {
    p = run([transfer('correct', true, key)], '2026-10-09', p);
    p = run([transfer('correct', true, key), tap('correct', true, key)], '2026-10-10', p);
  }
  assert.equal(groupMastered(p, two), true);
  assert.equal(groupMastered(p, [...two, 'vir.pps.ele']), false);
  assert.equal(groupMastered(p, []), false);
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

test('applyEvent on version 2 keeps level, run, slipping and holdFrom, moves streak/days/events/last, counts a wrong tap as a miss', () => {
  const start = v2({ level: 4, streak: 2, days: ['2026-10-01'], events: 3, run: 1, slipping: '2026-10-02',
    holdFrom: '2026-10-01', misses: { recall: 1, echo: 2, discriminate: 3, transfer: 4 },
    missDates: ['2026-10-02'], last: '2026-10-05', lastMiss: '2026-10-02' });
  const copy = JSON.parse(JSON.stringify(start));
  const p = applyEvent(start, transfer('correct'), '2026-10-09');
  assert.deepEqual(start, copy);
  assert.equal(p.version, 2);
  assert.deepEqual(p.cells[K], { ...copy.cells[K], streak: 3, days: ['2026-10-01', '2026-10-09'], events: 4, last: '2026-10-09' });
  const q = applyEvent(p, tap('wrong'), '2026-10-10');
  assert.equal(q.cells[K].streak, 0);
  assert.equal(q.cells[K].level, 4);
  assert.deepEqual(q.cells[K].misses, { recall: 1, echo: 2, discriminate: 4, transfer: 4 });
  assert.deepEqual(q.cells[K].missDates, ['2026-10-02', '2026-10-10']);
  assert.equal(q.cells[K].lastMiss, '2026-10-10');
  assert.equal(q.cells[K].last, '2026-10-10');
  assert.equal(q.cells[K].run, 1);
  assert.equal(q.cells[K].slipping, '2026-10-02');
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

test('a level never goes down: a level 4 form keeps it after Meet, a wrong Recall and a wrong Transfer', () => {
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

test('run, slipping and holdFrom are never changed and no event gives level 5', () => {
  const base = { ...blankRecord(), level: 4, run: 2, slipping: '2026-10-01', holdFrom: '2026-09-01',
    days: ['2026-10-01', '2026-10-04', '2026-10-09'] };
  let p = { version: 2, cells: { [K]: base } };
  const events = [{ key: K, step: 'meet' }, ev('recall', 'correct'), ev('echo', 'wrong'), transfer('correct'),
    transfer('wrong'), tap('correct'), tap('wrong'), tap('correct'), tap('correct'), tap('correct')];
  events.forEach((e, i) => {
    p = applyEvent(p, e, `2026-10-${10 + i}`);
    assert.equal(rec(p).run, 2);
    assert.equal(rec(p).slipping, '2026-10-01');
    assert.equal(rec(p).holdFrom, '2026-09-01');
    assert.ok(rec(p).level <= 4);
    assert.equal(rec(p).last, `2026-10-${10 + i}`); // the event did take effect
  });
});

test('existing cellStatus and mastery still follow streak and days after the new events', () => {
  const p = at([{ key: K, step: 'meet' }, ev('recall', 'correct')]);
  assert.equal(cellStatus(p, K), 'new'); // no scored answer yet
});
