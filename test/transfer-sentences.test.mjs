// Tests for the Transfer sentences in anchors.json (brief t-03, issue #13).
// Run with: node --test
// They check shape and that every cell has a sentence to offer, whatever the flags say. They never pin a
// sentence's wording or its needs_native_check value: the native reviewer's answers change both.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCells, pickMeetAnchor, pickTransfer, splitOnForm } from '../js/session.js';

const data = JSON.parse(readFileSync(new URL('../anchors.json', import.meta.url), 'utf8'));

function allCells(d) {
  const verbs = Object.keys(d.verbs ?? {}).length ? Object.keys(d.verbs) : d.verbs;
  const selection = { verbs, tenses: ['pres', 'pps'], persons: ['eu', 'tu', 'ele', 'nós', 'eles'] };
  return buildCells(d, selection).cells;
}

function withFlags(d, value) {
  const copy = structuredClone(d);
  for (const a of copy.anchors) {
    for (const e of a.transfer ?? []) if (e && typeof e === 'object') e.needs_native_check = value;
  }
  return copy;
}

const entries = data.anchors.flatMap(a => (a.transfer ?? []).map(entry => ({ id: a.id, entry })));
const blank = s => typeof s !== 'string' || s.trim() === '';

test('the test sees all the cells of the real file', () => {
  assert.ok(allCells(data).length > 100);
});

test('every Transfer entry has a non-blank pt, a non-blank en and a true/false flag', () => {
  assert.ok(entries.length > 0, 'no Transfer entries in anchors.json yet');
  for (const { id, entry } of entries) {
    assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry), `${id}: entry is not an object`);
    assert.ok(!blank(entry.pt), `${id}: pt is blank or not text`);
    assert.ok(!blank(entry.en), `${id}: en is blank or not text`);
    assert.equal(typeof entry.needs_native_check, 'boolean', `${id}: flag is not true/false`);
  }
});

test('no two Transfer entries in the file have the same Portuguese sentence', () => {
  assert.ok(entries.length > 0, 'no Transfer entries in anchors.json yet');
  const seen = new Set();
  for (const { id, entry } of entries) {
    const pt = String(entry?.pt).normalize('NFC').trim();
    assert.ok(!seen.has(pt), `${id}: repeats "${pt}"`);
    seen.add(pt);
  }
});

test('once every flag is false, no cell is left with only the bare prompt', () => {
  const checked = withFlags(data, false);
  const bare = [];
  for (const cell of allCells(checked)) {
    const r = pickTransfer(cell, pickMeetAnchor(cell.anchors), () => 0);
    if (r.source === 'bare') bare.push(cell.key);
  }
  assert.deepEqual(bare, []);
});

test('once every flag is false, a cell with a single anchor gets a Transfer sentence containing its form exactly once', () => {
  const checked = withFlags(data, false);
  let singles = 0;
  for (const cell of allCells(checked)) {
    if (cell.anchors.length !== 1) continue;
    singles++;
    const r = pickTransfer(cell, pickMeetAnchor(cell.anchors), () => 0);
    assert.equal(r.source, 'transfer', `${cell.key}: source is ${r.source}`);
    const hits = splitOnForm(r.pt, cell.form).filter(p => typeof p === 'object').length;
    assert.equal(hits, 1, `${cell.key}: "${r.pt}" contains "${cell.form}" ${hits} times`);
  }
  assert.ok(singles > 0, 'found no single-anchor cells');
});

test('with the flags as they are in the file, no cell is left with only the bare prompt', () => {
  const bare = [];
  for (const cell of allCells(data)) {
    const r = pickTransfer(cell, pickMeetAnchor(cell.anchors), () => 0);
    if (r.source === 'bare') bare.push(cell.key);
  }
  assert.deepEqual(bare, []);
});

test('with the flags as they are in the file, a cell with a single anchor gets a Transfer sentence containing its form exactly once', () => {
  let singles = 0;
  for (const cell of allCells(data)) {
    if (cell.anchors.length !== 1) continue;
    singles++;
    const r = pickTransfer(cell, pickMeetAnchor(cell.anchors), () => 0);
    assert.equal(r.source, 'transfer', `${cell.key}: source is ${r.source}`);
    const hits = splitOnForm(r.pt, cell.form).filter(p => typeof p === 'object').length;
    assert.equal(hits, 1, `${cell.key}: "${r.pt}" contains "${cell.form}" ${hits} times`);
  }
  assert.ok(singles > 0, 'found no single-anchor cells');
});
