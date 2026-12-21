// Tests for js/trail.js (look-back trail inside practice) and the files that use it. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
// Loaded inside each test so a missing module fails that test, not the whole file.
const T = () => import('../js/trail.js');

const rec = (n, extra = {}) => ({ keys: [`vir.pps.k${n}`], audio: `frase ${n}`, ...extra });
const three = async () => {
  const { emptyTrail, trailPush } = await T();
  let t = emptyTrail();
  for (const n of [0, 1, 2]) t = trailPush(t, rec(n));
  return t;
};
const at = (t, n) => ({ ...t, at: n });

// 1
test('an empty trail has no records, is live, cannot look back, and Back/Forward leave it alone', async () => {
  const { emptyTrail, trailView, canLookBack, trailBack, trailForward } = await T();
  const e = emptyTrail();
  assert.deepEqual(e, { records: [], at: null });
  assert.equal(trailView(e), null);
  assert.equal(canLookBack(e), false);
  assert.deepEqual(trailBack(e), e);
  assert.deepEqual(trailForward(e), e);
});

// 2
test('going back through three screens stops at the first; canLookBack is false only there', async () => {
  const { trailBack, canLookBack } = await T();
  let t = await three();
  assert.equal(canLookBack(t), true);
  t = trailBack(t); assert.equal(t.at, 2); assert.equal(canLookBack(t), true);
  t = trailBack(t); assert.equal(t.at, 1); assert.equal(canLookBack(t), true);
  t = trailBack(t); assert.equal(t.at, 0); assert.equal(canLookBack(t), false);
  t = trailBack(t); assert.equal(t.at, 0);
});

// 3
test('coming forward goes 0, 1, 2, then back to the live screen; live stays live', async () => {
  const { trailForward, trailReturn } = await T();
  let t = at(await three(), 0);
  t = trailForward(t); assert.equal(t.at, 1);
  t = trailForward(t); assert.equal(t.at, 2);
  t = trailForward(t); assert.equal(t.at, null);
  t = trailForward(t); assert.equal(t.at, null);
});

test('trailReturn goes to the live screen from any position', async () => {
  const { trailReturn } = await T();
  const base = await three();
  for (const n of [null, 0, 1, 2]) assert.equal(trailReturn(at(base, n)).at, null);
});

// 4
test('trailView gives the record, its place, the total and whether Back is possible', async () => {
  const { trailView } = await T();
  const t = await three();
  const v1 = trailView(at(t, 1));
  assert.equal(v1.record, t.records[1]);
  assert.equal(v1.index, 1);
  assert.equal(v1.total, 3);
  assert.equal(v1.canBack, true);
  assert.equal(trailView(at(t, 0)).canBack, false);
  assert.equal(trailView(at(t, 2)).canBack, true);
  assert.equal(trailView(t), null);
});

// 5
test('pushing a record while looking back adds it and keeps the place', async () => {
  const { trailPush } = await T();
  const t = at(await three(), 1);
  const r = rec(9);
  const n = trailPush(t, r);
  assert.equal(n.records.length, 4);
  assert.equal(n.records[3], r);
  assert.equal(n.at, 1);
});

test('pushing a record on the live screen leaves it live', async () => {
  const { emptyTrail, trailPush } = await T();
  assert.equal(trailPush(emptyTrail(), rec(1)).at, null);
});

// 6
test('no trail function changes what it was given', async () => {
  const { emptyTrail, trailPush, trailBack, trailForward, trailReturn, trailView, canLookBack } = await T();
  const r = rec(7, { nodes: { a: 1 } });
  for (const pos of [null, 0, 1, 2]) {
    const t = at(await three(), pos);
    const copy = structuredClone(t);
    const rcopy = structuredClone(r);
    trailPush(t, r); trailBack(t); trailForward(t); trailReturn(t); trailView(t); canLookBack(t);
    assert.deepEqual(t, copy);
    assert.deepEqual(r, rcopy);
  }
  const e = emptyTrail();
  trailPush(e, r);
  assert.deepEqual(e, { records: [], at: null });
});

test('records come back as the very same objects that were pushed, extra fields intact', async () => {
  const { emptyTrail, trailPush, trailView } = await T();
  const node = { fake: 'node' };
  const a = rec(1, { nodes: node }), b = rec(2, { note: 'x' });
  const t = trailPush(trailPush(emptyTrail(), a), b);
  assert.equal(t.records[0], a);
  assert.equal(t.records[1], b);
  assert.equal(trailView(at(t, 0)).record, a);
  assert.equal(trailView(at(t, 0)).record.nodes, node);
});

// 7
test('lookBackPeeks is true when the screen showed a cell the pending item is about', async () => {
  const { lookBackPeeks } = await T();
  assert.equal(lookBackPeeks({ keys: ['vir.pps.eu', 'ver.pps.eu'] }, ['ver.pps.eu']), true);
  assert.equal(lookBackPeeks({ keys: ['vir.pps.eu', 'ver.pps.eu'] }, ['ir.pps.eu']), false);
});

test('lookBackPeeks is false when keys are missing, not lists, or empty on either side', async () => {
  const { lookBackPeeks } = await T();
  const ok = ['ver.pps.eu'];
  assert.equal(lookBackPeeks({}, ok), false);
  assert.equal(lookBackPeeks(null, ok), false);
  assert.equal(lookBackPeeks({ keys: 'ver.pps.eu' }, ok), false);
  assert.equal(lookBackPeeks({ keys: [] }, ok), false);
  assert.equal(lookBackPeeks({ keys: ok }, undefined), false);
  assert.equal(lookBackPeeks({ keys: ok }, 'ver.pps.eu'), false);
  assert.equal(lookBackPeeks({ keys: ok }, []), false);
});

// 8
test('trail.js uses no DOM and imports nothing from dom, forms, audio or practice', () => {
  const src = read('../js/trail.js');
  assert.doesNotMatch(src, /\b(document|window|localStorage|HTMLElement)\b/);
  const froms = [...src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  for (const f of froms) assert.doesNotMatch(f, /dom|forms|audio|practice/);
});

// 9
test('practice.js imports the trail functions and has the Back / Forward / Looking back texts', () => {
  const src = read('../js/practice.js');
  assert.match(src, /import\s*\{[^}]*\}\s*from\s*['"]\.\/trail\.js['"]/);
  for (const name of ['trailPush', 'trailBack', 'trailForward', 'trailView', 'canLookBack', 'lookBackPeeks']) {
    assert.match(src, new RegExp(`\\b${name}\\b`), name);
  }
  for (const text of ['‹ Back', 'Forward ›', 'Looking back', 'Back to the previous screen']) {
    assert.ok(src.includes(text), text);
  }
});
