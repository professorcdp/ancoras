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

test('the clear button is hidden, type=button, and says "× Show all"', () => {
  const html = read('../index.html');
  const m = html.match(/<button\b[^>]*id="verb-filter-clear"[^>]*>([^<]*)<\/button>/);
  assert.ok(m, 'button exists');
  assert.match(m[0], /\bhidden\b/);
  assert.match(m[0], /type="button"/);
  assert.equal(m[1].trim(), '× Show all');
  const bar = html.match(/<div\b[^>]*id="data-filter"[^>]*>/);
  assert.ok(bar && /class="[^"]*\bfilter-bar\b/.test(bar[0]), 'bar has class filter-bar');
});

// 7. module wiring
test('data-filter.js is pure and data-view.js uses it for both tables', () => {
  const mod = read('../js/data-filter.js');
  assert.ok(!/from\s+['"]\.\/dom\.js['"]/.test(mod), 'no import of dom.js');
  assert.ok(!/\bdocument\b|\bwindow\b/.test(mod), 'no DOM globals');
  const view = read('../js/data-view.js');
  assert.match(view, /import\s*\{[^}]*\bfilterData\b[^}]*\}\s*from\s*['"]\.\/data-filter\.js['"]/);
  assert.match(view, /filterData\(/);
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

// ---- Slice 1-04: text search ----
const mod = () => import('../js/data-filter.js');
const foldText = async s => (await mod()).foldText(s);
const filterData = async (...a) => (await mod()).filterData(...a);

// made-up data: every verb/anchor is findable by exactly one route
const made = () => ({
  verbs: {
    ser: { gloss: 'be', forms: { pres: { eu: 'sou' } } },
    ir: { gloss: 'wander', forms: { pres: { eu: 'vou' } } },
    ver: { gloss: 'see', forms: { pres: { eu: 'vejo' } } },
    pôr: { gloss: 'put', forms: { pres: { eu: 'ponho' } } },
    dar: { gloss: 'give', forms: { pres: { eu: 'dou' } } },
  },
  anchors: [
    { id: 'zid1', kind: 'kindy', pt: 'Olá', en: 'Hello', targets: [t('ser')] },
    { id: 'a2', kind: 'echo', pt: 'Quem?', en: 'Who?', turns: ['Primeira fala', 'Segunda Réplica'], targets: [t('ir')] },
    { id: 'a3', kind: 'k', pt: 'Foi', en: 'He went', targets: [t('ver')] },
    { id: 'a4', kind: 'k', pt: 'Foi embora', en: 'Left', targets: [t('ser'), t('ir')] },
  ],
});
const mids = r => r.anchors.map(a => a.id);

// 1. foldText
test('foldText removes accents and capitals, collapses spaces and trims', async () => {
  assert.equal(await foldText('  Já   VENHO! '), 'ja venho!');
  assert.equal(await foldText('pôr'), 'por');
  assert.equal(await foldText('ação'), 'acao');
});

test('foldText gives an empty string for anything that is not a string', async () => {
  for (const v of [undefined, null, 5, {}, ['a']]) assert.equal(await foldText(v), '');
});

// 2. real data
test('on the real data, "movie" finds one anchor and only the ver row', async () => {
  const r = await filterData(real, { query: 'movie' });
  assert.deepEqual(mids(r), ['ver-pps-nós-1']);
  assert.deepEqual(r.verbs, ['ver']);
});

test('on the real data, "ja" and "Já" find the same 7 anchors, "Já venho!" first', async () => {
  const a = await filterData(real, { query: 'ja' });
  const b = await filterData(real, { query: 'Já' });
  assert.equal(a.anchors.length, 7);
  assert.deepEqual(mids(a), mids(b));
  assert.equal(a.anchors[0].id, 'vir-pres-eu-1');
});

test('on the real data, "porto" finds 2 anchors, and with verb vir only 1', async () => {
  const r = await filterData(real, { query: 'porto' });
  assert.deepEqual(mids(r), ['vir-pres-tu-1', 'ir-pps-tu-1']);
  assert.deepEqual(r.verbs, ['vir', 'ir']);
  const v = await filterData(real, { verb: 'vir', query: 'porto' });
  assert.deepEqual(mids(v), ['vir-pres-tu-1']);
  assert.deepEqual(v.verbs, ['vir']);
});

test('on the real data, "vimos" finds 4 anchors and the verbs vir and ver', async () => {
  const r = await filterData(real, { query: 'vimos' });
  assert.equal(r.anchors.length, 4);
  assert.deepEqual(r.verbs, ['vir', 'ver']);
});

test('on the real data, extra spaces in "  de   onde " do not matter', async () => {
  const r = await filterData(real, { query: '  de   onde ' });
  assert.deepEqual(mids(r), ['vir-pres-tu-1', 'ser-pres-tu-1']);
  assert.equal(r.query, 'de   onde');
});

test('on the real data, "movie" with verb vir finds nothing', async () => {
  const r = await filterData(real, { verb: 'vir', query: 'movie' });
  assert.equal(r.anchors.length, 0);
  assert.equal(r.verbs.length, 0);
});

test('on the real data, "zzz" finds nothing, is filtered, and total stays 150', async () => {
  const r = await filterData(real, { query: 'zzz' });
  assert.equal(r.anchors.length, 0);
  assert.equal(r.verbs.length, 0);
  assert.equal(r.filtered, true);
  assert.equal(r.total, 150);
});

test('an empty or spaces-only search with no verb shows everything and is not filtered', async () => {
  for (const q of ['', '   ', undefined, null, 7]) {
    const r = await filterData(real, { query: q });
    assert.equal(r.anchors.length, 150);
    assert.equal(r.verbs.length, 15);
    assert.equal(r.filtered, false);
    assert.equal(r.query, '');
  }
  const none = await filterData(real);
  assert.equal(none.anchors.length, 150);
  assert.equal(none.filtered, false);
});

// 3. what is searched
test('a search for an anchor id or kind finds nothing', async () => {
  assert.equal((await filterData(made(), { query: 'zid1' })).anchors.length, 0);
  assert.equal((await filterData(made(), { query: 'kindy' })).anchors.length, 0);
});

test('a query found only in the second string of turns finds that anchor', async () => {
  const r = await filterData(made(), { query: 'replica' });
  assert.deepEqual(mids(r), ['a2']);
  assert.deepEqual((await filterData(made(), { query: 'primeira' })).anchors.map(a => a.id), ['a2']);
});

test('the search matches English text too, ignoring capitals', async () => {
  assert.deepEqual(mids(await filterData(made(), { query: 'HE WENT' })), ['a3']);
});

// 4. verbs under a search
test('a verb matched only by its gloss is shown', async () => {
  const r = await filterData(made(), { query: 'wander' });
  assert.deepEqual(r.verbs, ['ir']);
});

test('a verb matched only by one of its forms is shown, accents ignored', async () => {
  const r = await filterData(made(), { query: 'PONHO' });
  assert.deepEqual(r.verbs, ['pôr']);
  assert.deepEqual((await filterData(made(), { query: 'por' })).verbs, ['pôr']);
});

test('a verb matched by its key is shown', async () => {
  assert.deepEqual((await filterData(made(), { query: 'dar' })).verbs, ['dar']);
});

test('a verb is shown when a matching anchor targets it, and one with no match is not', async () => {
  const r = await filterData(made(), { query: 'embora' }); // anchor a4 targets ser and ir
  assert.deepEqual(r.verbs, ['ser', 'ir']);
  assert.ok(!r.verbs.includes('dar'));
  assert.ok(!r.verbs.includes('ver'));
});

test('verbs under a search keep file order', async () => {
  const r = await filterData(made(), { query: 'o' });
  const order = Object.keys(made().verbs);
  assert.deepEqual(r.verbs, order.filter(k => r.verbs.includes(k)));
  assert.ok(r.verbs.length > 1);
});

// 5. verb and search combine
test('an anchor must pass both the verb and the search', async () => {
  const both = await filterData(made(), { verb: 'ser', query: 'foi' });
  assert.deepEqual(mids(both), ['a4']);
  assert.deepEqual(both.verbs, ['ser']);
  assert.equal(both.filtered, true);
  assert.equal(both.verb, 'ser');
  // matches "Foi" but a3 targets ver, not ser
  assert.ok(!mids(both).includes('a3'));
  const verbOnly = await filterData(made(), { verb: 'ser' });
  assert.deepEqual(mids(verbOnly), ['zid1', 'a4']);
  assert.equal(verbOnly.filtered, true);
});

test('a search that matches nothing under a chosen verb shows no verbs, even the chosen one', async () => {
  const r = await filterData(made(), { verb: 'dar', query: 'hello' });
  assert.equal(r.anchors.length, 0);
  assert.equal(r.verbs.length, 0);
});

test('an unknown or non-string verb is ignored by filterData', async () => {
  for (const v of ['nonesuch', 5, undefined, null]) {
    const r = await filterData(made(), { verb: v, query: 'hello' });
    assert.equal(r.verb, '');
    assert.deepEqual(mids(r), ['zid1']);
  }
});

test('filterData with no search gives the same as filterByVerb', async () => {
  const { filterByVerb: fb } = await mod();
  const a = await filterData(made(), { verb: 'ir' });
  const b = fb(made(), 'ir');
  assert.deepEqual(a.anchors, b.anchors);
  assert.deepEqual(a.verbs, b.verbs);
  assert.equal(a.total, b.total);
  assert.equal(a.filtered, b.filtered);
});

// 6. safety
test('filterData does not change its input', async () => {
  const d = made();
  const copy = JSON.parse(JSON.stringify(d));
  await filterData(d, { verb: 'ser', query: 'foi' });
  await filterData(d, { query: 'wander' });
  assert.deepEqual(d, copy);
});

test('filterData does not throw on malformed data', async () => {
  const bad = {
    verbs: { ser: null, ir: 'x', ver: { gloss: 5, forms: 'no' }, dar: { gloss: 'give', forms: { pres: null } } },
    anchors: [null, 5, { id: 'n1', pt: 5, en: null, turns: 'not array', targets: [null, t('dar')] },
      { id: 'n2', pt: 'give me', en: {}, turns: [1, null, 'give'], targets: 'x' }, { id: 'n3' }],
  };
  for (const data of [bad, null, undefined, 5, {}, { verbs: [], anchors: {} }]) {
    for (const opts of [{ query: 'give' }, { verb: 'dar', query: 'give' }, undefined, { query: 'x' }]) {
      const r = await filterData(data, opts);
      assert.ok(Array.isArray(r.anchors) && Array.isArray(r.verbs));
    }
  }
  const r = await filterData(bad, { query: 'give' });
  assert.deepEqual(mids(r), ['n2']);
  assert.deepEqual(r.verbs, ['dar']);
});

// 8. index.html
test('index.html has one search box (type=search, with the placeholder) between the verb select and the clear button', () => {
  const html = read('../index.html');
  const count = id => html.split(`id="${id}"`).length - 1;
  assert.equal(count('text-filter'), 1);
  const m = html.match(/<input\b[^>]*id="text-filter"[^>]*>/);
  assert.ok(m, 'input exists');
  assert.match(m[0], /type="search"/);
  assert.match(m[0], /placeholder="Search Portuguese or English"/);
  assert.match(m[0], /autocomplete="off"/);
  assert.match(m[0], /autocapitalize="none"/);
  assert.match(m[0], /spellcheck="false"/);
  assert.match(html.slice(html.indexOf('id="data-filter"'), html.indexOf('id="verbs-section"')) , /aria-label=|<label/);
  const at = id => html.indexOf(`id="${id}"`);
  assert.ok(at('text-filter') > at('verb-filter') && at('text-filter') < at('verb-filter-clear'));
});

test('index.html has one hidden "No matches." line after the filter bar', () => {
  const html = read('../index.html');
  assert.equal(html.split('id="filter-empty"').length - 1, 1);
  const m = html.match(/<p\b[^>]*id="filter-empty"[^>]*>([^<]*)<\/p>/);
  assert.ok(m, 'paragraph exists');
  assert.match(m[0], /\bhidden\b/);
  assert.match(m[0], /class="[^"]*\bmuted\b/);
  assert.equal(m[1].trim(), 'No matches.');
  const barEnd = html.indexOf('id="anchor-count"');
  assert.ok(html.indexOf('id="filter-empty"') > barEnd, 'after the bar contents');
  assert.ok(html.indexOf('id="filter-empty"') < html.indexOf('id="verbs-section"'));
});

// 9. data-view.js wiring
test('data-view.js imports and calls filterData, listens for input, and clear empties the box', () => {
  const view = read('../js/data-view.js');
  assert.match(view, /import\s*\{[^}]*\bfilterData\b[^}]*\}\s*from\s*['"]\.\/data-filter\.js['"]/);
  assert.match(view, /filterData\(/);
  assert.match(view, /text-filter/);
  assert.match(view, /addEventListener\(\s*['"]input['"]/);
  assert.match(view, /filter-empty/);
  // the clear handler sets both values to ''
  assert.ok((view.match(/\.value\s*=\s*['"]{2}/g) || []).length >= 2, 'select and box both emptied');
});

test('data-filter.js still has no DOM use after the search is added', () => {
  const m = read('../js/data-filter.js');
  assert.ok(!/\bdocument\b|\bwindow\b/.test(m));
  assert.match(m, /export\s+function\s+foldText/);
  assert.match(m, /export\s+function\s+filterData/);
});

// Rework (reviewer round 1): a chosen verb whose value is not an object, with a search active
test('a chosen verb that is not an object, with a search that matches nothing, does not throw and shows nothing', async () => {
  const r = await filterData({ verbs: { a: null }, anchors: [] }, { verb: 'a', query: 'zzz' });
  assert.deepEqual(r.anchors, []);
  assert.deepEqual(r.verbs, []);
});

test('a chosen verb that is not an object is still listed when the search matches its key', async () => {
  for (const bad of [null, 'x', 5, []]) {
    const r = await filterData({ verbs: { ser: bad }, anchors: [] }, { verb: 'ser', query: 'ser' });
    assert.deepEqual(r.verbs, ['ser']);
    assert.deepEqual(r.anchors, []);
  }
});

test('a chosen verb that is not an object is still listed when a matching anchor targets it', async () => {
  const data = {
    verbs: { ser: null, ir: { gloss: 'go' } },
    anchors: [{ id: 'm1', pt: 'Eu sou', en: 'I am', targets: [t('ser')] }, { id: 'm2', pt: 'Eu vou', en: 'I go', targets: [t('ir')] }],
  };
  const r = await filterData(data, { verb: 'ser', query: 'sou' });
  assert.deepEqual(mids(r), ['m1']);
  assert.deepEqual(r.verbs, ['ser']);
});
