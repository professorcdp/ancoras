// Tests for js/data-filter.js (Data page verb filter) and the files that use it. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const real = JSON.parse(read('../anchors.json'));
// Loaded inside each test so a missing module fails that test, not the whole file.
const filterByVerb = async (...args) => (await import('../js/data-filter.js')).filterByVerb(...args);

const t = (verb, form = 'x') => ({ verb, tense: 'pres', person: 'eu', form });
const small = () => ({
  verbs: { ser: { gloss: 'be' }, ir: { gloss: 'go' }, ver: { gloss: 'see' } },
  anchors: [
    { id: 'a1', targets: [t('ser')] },
    { id: 'a2', targets: [t('ir')] },
    { id: 'a3', targets: [t('ser'), t('ir')] }, // contrast anchor
    { id: 'a4', targets: [t('ver')] },
  ],
});
const ids = r => r.anchors.map(a => a.id);

// 1. all verbs
test('an empty, missing or unknown verb means all verbs, in file order', async () => {
  for (const v of ['', undefined, 'nonesuch']) {
    const r = await filterByVerb(small(), v);
    assert.equal(r.verb, '');
    assert.equal(r.filtered, false);
    assert.deepEqual(r.verbs, ['ser', 'ir', 'ver']);
    assert.deepEqual(ids(r), ['a1', 'a2', 'a3', 'a4']);
    assert.equal(r.total, 4);
  }
});

test('on the real anchors.json, no filter gives 15 verbs and 150 anchors', async () => {
  const r = await filterByVerb(real, '');
  assert.equal(r.verbs.length, 15);
  assert.deepEqual(r.verbs, Object.keys(real.verbs));
  assert.equal(r.anchors.length, 150);
  assert.equal(r.total, 150);
});

// 2. one verb
test('choosing a verb shows only that verb and only its anchors, total unchanged', async () => {
  const r = await filterByVerb(small(), 'ver');
  assert.equal(r.verb, 'ver');
  assert.equal(r.filtered, true);
  assert.deepEqual(r.verbs, ['ver']);
  assert.deepEqual(ids(r), ['a4']);
  assert.equal(r.total, 4);
  const s = await filterByVerb(small(), 'ser');
  assert.deepEqual(s.verbs, ['ser']);
  assert.deepEqual(ids(s), ['a1', 'a3']);
  assert.equal(s.total, 4);
});

test('on the real data, haver gives exactly its two anchors out of 150', async () => {
  const r = await filterByVerb(real, 'haver');
  assert.equal(r.filtered, true);
  assert.deepEqual(r.verbs, ['haver']);
  assert.deepEqual(ids(r), ['haver-pres-ele-1', 'haver-pps-ele-1']);
  assert.equal(r.total, 150);
});

// 3. contrast anchors
test('an anchor aimed at two verbs shows under each, and under no other verb', async () => {
  assert.ok(ids(await filterByVerb(small(), 'ser')).includes('a3'));
  assert.ok(ids(await filterByVerb(small(), 'ir')).includes('a3'));
  assert.ok(!ids(await filterByVerb(small(), 'ver')).includes('a3'));
  assert.ok(!ids(await filterByVerb(small(), 'ser')).includes('a2'));
  assert.ok(!ids(await filterByVerb(small(), 'ir')).includes('a4'));
});

// 4. malformed data
test('malformed data does not throw and bad items are left out', async () => {
  for (const bad of [{}, { verbs: 'x', anchors: 'y' }, { verbs: null, anchors: null }, { verbs: [], anchors: {} }]) {
    for (const v of ['', 'ser']) {
      const r = await filterByVerb(bad, v);
      assert.deepEqual(r.anchors, []);
      assert.equal(r.total, 0);
      assert.deepEqual(r.verbs, []);
      assert.equal(r.filtered, false); // no such verb in the data, so no filter applied
      assert.equal(r.verb, '');
    }
  }
});

test('null anchors, anchors without targets, and null targets are left out', async () => {
  const d = {
    verbs: { ser: { gloss: 'be' }, ir: null, ver: 'oops' },
    anchors: [null, 'str', { id: 'n1' }, { id: 'n2', targets: 'no' }, { id: 'n3', targets: [null, 5] },
      { id: 'ok', targets: [null, t('ser')] }],
  };
  const all = await filterByVerb(d, '');
  assert.deepEqual(all.verbs, ['ser']); // verbs whose value is not an object are left out
  assert.deepEqual(ids(all), ['n1', 'n2', 'n3', 'ok']); // objects stay when unfiltered
  assert.equal(all.total, 4);
  const one = await filterByVerb(d, 'ser');
  assert.deepEqual(ids(one), ['ok']);
  assert.equal(one.total, 4);
});

// 5. no mutation
test('filtering does not change the data it is given', async () => {
  const d = small();
  const before = JSON.stringify(d);
  await filterByVerb(d, 'ser');
  await filterByVerb(d, '');
  assert.equal(JSON.stringify(d), before);
  const realBefore = JSON.stringify(real);
  await filterByVerb(real, 'haver');
  assert.equal(JSON.stringify(real), realBefore);
});

// 6. index.html layout
test('index.html puts the filter bar before the Verbs section, each id once', () => {
  const html = read('../index.html');
  const count = id => html.split(`id="${id}"`).length - 1;
  const at = id => html.indexOf(`id="${id}"`);
  for (const id of ['data-filter', 'verb-filter', 'verb-filter-clear', 'anchor-count', 'verbs-section']) {
    assert.equal(count(id), 1, `${id} should appear exactly once`);
  }
  assert.ok(at('data-filter') < at('verbs-section'), 'data-filter before verbs-section');
  for (const id of ['verb-filter', 'verb-filter-clear', 'anchor-count']) {
    assert.ok(at(id) > at('data-filter') && at(id) < at('verbs-section'), `${id} inside the bar, above verbs`);
  }
  const anchorsSection = html.slice(html.indexOf('id="anchors-section"'));
  assert.ok(!anchorsSection.includes('id="verb-filter"'), 'no filter control left in Anchors section');
});

test('the clear button is hidden, type=button, and says "× Show all verbs"', () => {
  const html = read('../index.html');
  const m = html.match(/<button\b[^>]*id="verb-filter-clear"[^>]*>([^<]*)<\/button>/);
  assert.ok(m, 'button exists');
  assert.match(m[0], /\bhidden\b/);
  assert.match(m[0], /type="button"/);
  assert.equal(m[1].trim(), '× Show all verbs');
  const bar = html.match(/<div\b[^>]*id="data-filter"[^>]*>/);
  assert.ok(bar && /class="[^"]*\bfilter-bar\b/.test(bar[0]), 'bar has class filter-bar');
});

// 7. module wiring
test('data-filter.js is pure and data-view.js uses it for both tables', () => {
  const mod = read('../js/data-filter.js');
  assert.ok(!/from\s+['"]\.\/dom\.js['"]/.test(mod), 'no import of dom.js');
  assert.ok(!/\bdocument\b|\bwindow\b/.test(mod), 'no DOM globals');
  const view = read('../js/data-view.js');
  assert.match(view, /import\s*\{[^}]*\bfilterByVerb\b[^}]*\}\s*from\s*['"]\.\/data-filter\.js['"]/);
  assert.match(view, /filterByVerb\(/);
  assert.ok(!/\.some\(\s*t\s*=>\s*t\.verb\s*===/.test(view), 'no second copy of the filtering rule');
});

// 8. data-view behaviour (checked in source; no DOM in tests)
test('data-view.js wires the clear button and scrolls to the top of the data view', () => {
  const view = read('../js/data-view.js');
  assert.match(view, /verb-filter-clear/);
  assert.match(view, /\.hidden\s*=\s*!/, 'clear button hidden follows filtered');
  assert.match(view, /addEventListener\(\s*['"]click['"]/);
  assert.match(view, /\.value\s*=\s*['"]{2}/, 'clicking clear resets the select to All verbs');
  assert.match(view, /scrollIntoView|scrollTo/);
  assert.match(view, /data-view/);
});

// 9. style.css
test('style.css makes .filter-bar sticky only inside the phone media query, with an opaque background', () => {
  const css = read('../style.css');
  const start = css.search(/@media\s*\(\s*max-width:\s*700px\s*\)\s*\{/);
  assert.ok(start >= 0, 'a max-width: 700px block exists');
  // Take the block by matching braces.
  let i = css.indexOf('{', start), depth = 0, end = i;
  for (; end < css.length; end++) {
    if (css[end] === '{') depth++;
    if (css[end] === '}' && --depth === 0) break;
  }
  const inBlock = css.slice(i, end);
  const outside = css.slice(0, start) + css.slice(end);
  const rule = inBlock.match(/\.filter-bar\s*\{([^}]*)\}/);
  assert.ok(rule, '.filter-bar rule inside the phone block');
  assert.match(rule[1], /position:\s*sticky/);
  assert.match(rule[1], /top:\s*0/);
  assert.match(rule[1], /background(-color)?:\s*var\(--(bg|surface)\)/, 'opaque theme background');
  assert.match(rule[1], /z-index:\s*\d+/);
  assert.ok(!/\.filter-bar[^{]*\{[^}]*sticky/.test(outside), 'not sticky outside the phone block');
});
