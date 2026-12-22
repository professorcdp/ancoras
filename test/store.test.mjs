// Tests for js/store.js with a fake, localStorage-like storage. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, KEY, BAD_KEY } from '../js/store.js';
import * as S from '../js/store.js';
const OLD_KEY = S.OLD_KEY ?? 'ancoras.progress'; // fallback so tests fail on behaviour, not on a missing name
import { readFileSync } from 'node:fs';
import { cellRecord } from '../js/progress.js';
import * as P from '../js/progress.js';
const blankRecord = P.blankRecord ?? (() => ({}));

// A Map-backed stand-in for localStorage; failSet / failGet make it throw like a full or
// blocked browser storage.
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    failSet: false,
    failGet: false,
    calls: [],
    removeItem(k) { this.calls.push(['remove', k]); map.delete(k); },
    getItem(k) { if (this.failGet) throw new Error('blocked'); return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { this.calls.push(['set', k]); if (this.failSet) throw new Error('full'); map.set(k, String(v)); },
  };
}
const today = () => '2026-10-09';
const transfer = (key, result = 'correct') => ({ key, step: 'transfer', result, firstAttempt: true });
const stored = s => JSON.parse(s.map.get(KEY));

test('two tabs sharing one storage both keep their answers', () => {
  const storage = fakeStorage();
  const tabA = createStore(storage, { today });
  const tabB = createStore(storage, { today });
  tabA.get(); tabB.get(); // both "open" before either answers
  tabA.record(transfer('vir.pps.eu'));
  tabB.record(transfer('ver.pps.eu'));
  tabA.record(transfer('vir.pps.eu'));
  const p = stored(storage);
  assert.equal(cellRecord(p, 'vir.pps.eu').streak, 2);
  assert.equal(cellRecord(p, 'ver.pps.eu').streak, 1);
  assert.deepEqual(tabB.get(), p); // either tab sees the latest copy
});

test('damaged saved progress is copied aside before being overwritten, and reported once', () => {
  const raw = '{"version":1,"cells":{"x":{"streak":"lots"}}}';
  const storage = fakeStorage({ [KEY]: raw });
  const store = createStore(storage, { today });
  const seen = [];
  store.onProblem(p => seen.push(p.kind));
  assert.deepEqual(store.get(), { version: 2, cells: {} });
  assert.equal(storage.map.get(BAD_KEY), raw);
  store.record(transfer('vir.pps.eu'));
  assert.equal(storage.map.get(BAD_KEY), raw);              // copy kept
  assert.equal(cellRecord(stored(storage), 'vir.pps.eu').streak, 1);
  store.get();
  assert.deepEqual(seen, ['damaged']);
  assert.match(store.problems()[0].message, /streak must be a whole number/);
});

test('wrong-version and unreadable saved values are kept aside too', () => {
  for (const raw of ['{"version":3,"cells":{}}', 'not json']) {
    const storage = fakeStorage({ [KEY]: raw });
    const store = createStore(storage, { today });
    store.record(transfer('vir.pps.eu'));
    assert.equal(storage.map.get(BAD_KEY), raw);
    assert.equal(store.problems()[0].kind, 'damaged');
  }
});

test('a failed save is reported once and progress carries on in memory', () => {
  const storage = fakeStorage();
  const store = createStore(storage, { today });
  store.record(transfer('vir.pps.eu'));
  storage.failSet = true;
  const seen = [];
  store.onProblem(p => seen.push(p.kind));
  store.record(transfer('vir.pps.eu'));
  store.record(transfer('vir.pps.eu'));
  assert.deepEqual(seen, ['save-failed']);
  assert.equal(cellRecord(store.get(), 'vir.pps.eu').streak, 3); // nothing lost in this page
  assert.equal(cellRecord(stored(storage), 'vir.pps.eu').streak, 1); // storage kept its last good copy
});

test('blocked or missing storage is reported, and practice still works in memory', () => {
  for (const storage of [null, Object.assign(fakeStorage(), { failGet: true })]) {
    const store = createStore(storage, { today });
    const seen = [];
    store.onProblem(p => seen.push(p.kind));
    store.record(transfer('vir.pps.eu'));
    store.record(transfer('vir.pps.eu'));
    assert.deepEqual(seen, ['blocked']);
    assert.equal(cellRecord(store.get(), 'vir.pps.eu').streak, 2);
  }
});

test('listeners added later still hear about earlier problems', () => {
  const store = createStore(null, { today });
  store.get();
  const seen = [];
  store.onProblem(p => seen.push(p.kind));
  assert.deepEqual(seen, ['blocked']);
});

test('replace and reset save at once', () => {
  const storage = fakeStorage();
  const store = createStore(storage, { today });
  store.replace({ version: 2, cells: { a: { ...blankRecord(), streak: 2, events: 2 } } });
  assert.equal(stored(storage).cells.a.streak, 2);
  store.reset();
  assert.deepEqual(stored(storage), { version: 2, cells: {} });
});

// ---- Version 2 storage (brief 2-01) ----

const FIXTURE_RAW = readFileSync(new URL('./fixtures/progress-v1-export.json', import.meta.url), 'utf8');
const V1_RAW = JSON.stringify(JSON.parse(FIXTURE_RAW));
const touchedOld = s => s.calls.filter(([, k]) => k === OLD_KEY);

test('keys: new saved progress lives under ancoras.progress.v2, the old key is named OLD_KEY', () => {
  assert.equal(KEY, 'ancoras.progress.v2');
  assert.equal(S.OLD_KEY, 'ancoras.progress');
  assert.equal(BAD_KEY, 'ancoras.progress.bad');
});

test('with only the old key set, get() converts it; saving writes the new key and leaves the old one alone', () => {
  const storage = fakeStorage({ [OLD_KEY]: V1_RAW });
  const store = createStore(storage, { today });
  const p = store.get();
  assert.equal(p.version, 2);
  assert.equal(p.cells['ver.pps.eu'].level, 4);
  assert.equal(p.cells['vir.pres.eu'].level, 1);
  assert.deepEqual(p.cells['ir.pps.ele'].days, JSON.parse(V1_RAW).cells['ir.pps.ele'].days);
  assert.equal(storage.map.has(KEY), false);                  // reading alone saves nothing
  store.record(transfer('vir.pps.eu'));
  assert.equal(stored(storage).version, 2);
  assert.equal(cellRecord(stored(storage), 'vir.pps.eu').events, 2);   // 1 from the old file + 1 new
  assert.equal(cellRecord(stored(storage), 'ver.pps.eu').level, 4);    // others carried over
  assert.equal(storage.map.get(OLD_KEY), V1_RAW);             // byte for byte
  assert.deepEqual(touchedOld(storage), []);                  // never set or removed
  assert.deepEqual(storage.calls.filter(([op]) => op === 'remove'), []);
});

test('the store never writes or removes the old key, whatever it does', () => {
  const storage = fakeStorage({ [OLD_KEY]: V1_RAW });
  const store = createStore(storage, { today });
  store.get();
  store.record(transfer('vir.pps.eu'));
  store.replace(store.get());
  store.reset();
  store.record(transfer('ver.pps.eu'));
  assert.deepEqual(touchedOld(storage), []);
  assert.equal(storage.map.get(OLD_KEY), V1_RAW);
});

test('when both keys hold values, the new key wins', () => {
  const newer = { version: 2, cells: { 'ter.pres.tu': { ...blankRecord(), level: 2, events: 9 } } };
  const storage = fakeStorage({ [OLD_KEY]: V1_RAW, [KEY]: JSON.stringify(newer) });
  const p = createStore(storage, { today }).get();
  assert.deepEqual(Object.keys(p.cells), ['ter.pres.tu']);
  assert.equal(p.cells['ter.pres.tu'].events, 9);
});

test('after reset, progress is empty even though the old key still holds its value', () => {
  const storage = fakeStorage({ [OLD_KEY]: V1_RAW });
  const store = createStore(storage, { today });
  assert.ok(Object.keys(store.get().cells).length > 0);
  store.reset();
  assert.deepEqual(store.get(), { version: 2, cells: {} });
  assert.deepEqual(createStore(storage, { today }).get(), { version: 2, cells: {} });  // a fresh page too
  assert.equal(storage.map.get(OLD_KEY), V1_RAW);
});

test('a damaged old value (nothing under the new key) is kept aside, reported, and progress starts empty', () => {
  for (const raw of ['{"version":1,"cells":{"x":{"streak":"lots"}}}', 'not json']) {
    const storage = fakeStorage({ [OLD_KEY]: raw });
    const store = createStore(storage, { today });
    const seen = [];
    store.onProblem(p => seen.push(p.kind));
    assert.deepEqual(store.get(), { version: 2, cells: {} });
    assert.equal(storage.map.get(BAD_KEY), raw);
    assert.deepEqual(seen, ['damaged']);
    assert.deepEqual(touchedOld(storage), []);
    assert.equal(storage.map.get(OLD_KEY), raw);
  }
});

test('a damaged new value is kept aside, reported, and progress starts empty', () => {
  const raw = '{"version":2,"cells":{"x":{"level":9}}}';
  const storage = fakeStorage({ [KEY]: raw, [OLD_KEY]: V1_RAW });
  const store = createStore(storage, { today });
  const seen = [];
  store.onProblem(p => seen.push(p.kind));
  assert.deepEqual(store.get(), { version: 2, cells: {} });   // the old key is not used instead
  assert.equal(storage.map.get(BAD_KEY), raw);
  assert.deepEqual(seen, ['damaged']);
});
