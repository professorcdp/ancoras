// Tests for brief 1-01: American English in visible text and English glosses
// (decision 0019). Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { startBlocker } from '../js/session.js';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const data = JSON.parse(read('anchors.json'));
const byId = id => data.anchors.find(a => a.id === id);

// Every English gloss: each anchor's `en` plus any `en` inside its `transfer` entries.
function allEn() {
  const out = [];
  const walk = (v, id) => {
    if (Array.isArray(v)) v.forEach(x => walk(x, id));
    else if (v && typeof v === 'object') {
      if (typeof v.en === 'string') out.push({ id, en: v.en });
      if (v.transfer) walk(v.transfer, id);
    }
  };
  data.anchors.forEach(a => walk(a, a.id));
  return out;
}

test('no visible file contains "practis" in any case (British spelling is gone)', () => {
  const files = [
    'index.html', 'manifest.webmanifest', 'anchors.json', 'review/index.html',
    ...readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')).map(f => `js/${f}`),
    ...readdirSync(new URL('review/', root)).filter(f => f.endsWith('.js')).map(f => `review/${f}`),
  ];
  for (const f of files) {
    assert.doesNotMatch(read(f), /practis/i, `${f} still has "practis"`);
  }
});

test('the Data page link, home heading and finish button say Practice, and "come around again"', () => {
  assert.ok(read('index.html').includes('← Practice'));
  assert.ok(read('js/picker.js').includes("'Practice'"));
  const practice = read('js/practice.js');
  assert.ok(practice.includes("'Practice again'"));
  assert.ok(practice.includes('come around again'));
  assert.ok(read('js/picker.js').includes('not practiced in v1'));
});

test('startBlocker: no steps chosen says "(choose at least one step)"', () => {
  const b = startBlocker({ ok: true, cells: 1, steps: 0, screens: 0 });
  assert.equal(b.reason, 'no-steps');
  assert.equal(b.message, '(choose at least one step)');
});

test('startBlocker: no screens says "nothing to practice" and "chosen steps", never "tick"', () => {
  const b = startBlocker({ ok: true, cells: 10, steps: 5, screens: 0 });
  assert.equal(b.reason, 'no-screens');
  assert.match(b.message, /nothing to practice/);
  assert.match(b.message, /chosen steps/);
  assert.doesNotMatch(b.message, /tick/i);
});

test('the seven reworded glosses have exactly the new American wording', () => {
  const expected = {
    'ver-pps-nós-1': "We've already seen that movie.",
    'ir-pps-tu-1': 'Did you go to Porto over the weekend?',
    'ser-pps-nós-1': 'We were neighbors for ten years.',
    'estar-pps-ele-2': 'He was sick and had to stay home.',
    'trazer-pres-eu-1': "I'll bring the check right away.",
    'trazer-pres-nós-1': "We'll bring the food, you guys bring the drinks.",
    'dar-pres-tu-1': 'Can you give me a ride?',
  };
  for (const [id, en] of Object.entries(expected)) {
    assert.ok(byId(id), `${id} exists`);
    assert.equal(byId(id).en, en, id);
  }
});

test('no English gloss uses a British word (film, at the weekend, neighbours, ill, lift, you lot, the bill)', () => {
  const bad = /\b(film|at the weekend|neighbours|ill|lift|you lot|the bill)\b/i;
  const all = allEn();
  assert.ok(all.length >= 150);
  const hits = all.filter(x => bad.test(x.en)).map(x => `${x.id}: ${x.en}`);
  assert.deepEqual(hits, []);
});

test('no anchor was sent back for a native check (all 150 still false)', () => {
  assert.equal(data.anchors.length, 150);
  const flagged = data.anchors.filter(a => a.needs_native_check !== false).map(a => a.id);
  assert.deepEqual(flagged, []);
});

// GUARD test: passes before and after the build. It fails only if the Portuguese changes.
test('guard: the Portuguese (pt, turns, targets, established, verbs) is unchanged', () => {
  const picked = data.anchors.map(a => ({
    id: a.id, kind: a.kind, pt: a.pt, turns: a.turns, targets: a.targets, established: a.established,
  }));
  const hash = createHash('sha256').update(JSON.stringify({ anchors: picked, verbs: data.verbs })).digest('hex');
  assert.equal(hash, '88bbe5448969a84e4abf8df542b74d2206d9427639ce618993658ea1a983f788');
});
