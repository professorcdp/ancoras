# Brief 1-04: Text search on the Data page

**Stage:** 1, quick fixes (decision 0020)
**Status:** merged
**Branch:** slice/1-04-data-text-search

## Goal
The Data page's filter bar gets a search box. Typing in it narrows the Anchors and Verbs
tables to what matches, in Portuguese or English, ignoring accents and capitals ("ja" finds
"Já venho!"). It works together with the verb filter. Issue #48.

## Facts
- The Data page (`#data`) is drawn by `js/data-view.js` from `index.html`'s `#data-filter`
  bar: a `<select id="verb-filter">`, a button `#verb-filter-clear` ("× Show all verbs",
  hidden unless a verb is chosen) and a count `#anchor-count` ("19 of 150"). On phones
  (≤700px) the bar is sticky at the top (`.filter-bar` in `style.css`).
- `js/data-filter.js` is pure (no DOM) and exports `filterByVerb(data, verb)`, returning
  `{ verb, filtered, verbs, anchors, total }`: `verb` is the applied verb or `''`; `verbs`
  the verb keys to show; `anchors` the anchor objects to show; `total` the number of anchors
  (objects only). `data-view.js` calls it in `draw()` and passes `f.verbs` to `renderVerbs`
  and `f` to `renderAnchors`. `test/data-filter.test.mjs` has 13 tests for all this.
- Anchor shape in `anchors.json`: `{ id, kind, pt, en, turns? (two strings, echo anchors
  only), targets: [{ verb, tense, person, form }], ... }`. Verb shape:
  `verbs[key] = { gloss, confusion_set, forms: { pres: { eu: 'venho', … }, pps: { … } } }`.
- **New pure functions in `js/data-filter.js`:**
  - `foldText(s)`: a string ready for comparing: Unicode NFD, combining marks removed (so
    á→a, ç→c, ô→o), lower-cased, runs of whitespace collapsed to one space, trimmed. A
    non-string gives `''`.
  - `filterData(data, { verb, query } = {})` returns
    `{ verb, query, filtered, verbs, anchors, total }`:
    - `verb`: as in `filterByVerb` (unknown, missing or non-string → `''`).
    - `query`: the given text trimmed (`''` if missing or not a string). The search is
      active when `foldText(query)` is not empty.
    - `anchors`: the anchors `filterByVerb` would give for `verb`, and, when the search is
      active, only those where the folded query is a substring of the folded `pt`, the
      folded `en`, or any folded string in `turns`. Other fields (id, kind, forms) are not
      searched. Non-string fields are skipped without error. File order is kept.
    - `verbs`: when the search is not active, exactly what `filterByVerb` gives. When it is
      active: of the verbs `filterByVerb` would give, those where the folded query is a
      substring of the folded verb key, its folded `gloss`, or any of its folded forms, or
      that at least one matching anchor targets. File order is kept.
    - `filtered`: true when a verb is applied or the search is active.
    - `total`: as in `filterByVerb`.
    - It must not change `data`, and must not throw on malformed data (same tolerance as
      `filterByVerb`).
  - `filterByVerb(data, verb)` keeps its exact behaviour and return shape (its 13 tests stay
    as they are, apart from the one about the button's label, below).
- **Page (`index.html`):** inside `#data-filter`, after the Verb label and before the clear
  button, add `<input type="search" id="text-filter">` with a visible or `aria-label` name,
  placeholder `Search Portuguese or English`, and `autocomplete="off"`,
  `autocapitalize="none"`, `spellcheck="false"`. The clear button keeps its id
  `verb-filter-clear` and its `hidden` and `type="button"` attributes, but its label becomes
  `× Show all` (it now clears both). After the bar, add `<p id="filter-empty" class="muted"
  hidden>No matches.</p>`.
- **Behaviour (`js/data-view.js`):** `draw()` uses `filterData(data, { verb: select.value,
  query: input.value })` for both tables. Typing in the box (the `input` event) redraws.
  The clear button is shown when `filtered` is true and, when clicked, empties both the
  select and the box. `#filter-empty` is shown only when there are no anchors and no verbs
  to show; the Verbs section is hidden when there are no verbs to show and the Anchors
  section when there are no anchors (and shown again when there are). Redrawing must not
  take focus away from the box while typing.
- **Style (`style.css`):** the box must fit the bar at phone width (412px) without making
  the page scroll sideways, and use a font size of at least 16px on phones (smaller makes
  iPhones zoom in on focus). Keep the existing `.filter-bar` sticky rule as it is.
- Real data, expected results (150 anchors, 15 verbs):
  - query `movie` → 1 anchor (`ver-pps-nós-1`), verbs `['ver']`.
  - query `ja` and query `Já` → the same 7 anchors, first `vir-pres-eu-1` ("Já venho!").
  - query `porto` → 2 anchors (`vir-pres-tu-1`, `ir-pps-tu-1`), verbs `['vir','ir']`;
    with verb `vir` → 1 anchor (`vir-pres-tu-1`), verbs `['vir']`.
  - query `vimos` → 4 anchors, verbs `['vir','ver']`.
  - query `  de   onde ` (extra spaces) → 2 anchors (`vir-pres-tu-1`, `ser-pres-tu-1`).
  - query `movie` with verb `vir` → 0 anchors, 0 verbs.
  - query `zzz` → 0 anchors, 0 verbs, `filtered` true, `total` 150.
  - query `''` or only spaces, no verb → 150 anchors, 15 verbs, `filtered` false.
- Run the tests with `node --test` in the project folder. No dependencies.

## Files it may touch
### Tests (test-writer)
- `test/data-filter.test.mjs`
### Code (builder)
- `js/data-filter.js`
- `js/data-view.js`
- `index.html` (the `#data-filter` bar and the `#filter-empty` line only)
- `style.css` (rules for the search box and the empty line only)
### Read only (for reference)
- `anchors.json`, `js/dom.js`

## Out of scope
- Highlighting the matched text; searching ids, kinds or flags; whole-word or multi-term
  ("and") matching; remembering the search between visits.
- Issue #44 (a verb whose value isn't an object crashes the Verbs table).
- Any change to practice, the picker or `anchors.json`.

## How it will be judged
1. `foldText('  Já   VENHO! ')` is `'ja venho!'`; `foldText('pôr')` is `'por'`;
   `foldText('ação')` is `'acao'`; `foldText(undefined)` is `''`.
2. Each "Real data, expected results" line above holds for `filterData` on the real
   `anchors.json`.
3. The search looks in `pt`, `en` and `turns` only: on made-up data, a query equal to an
   anchor's `id` or `kind` finds nothing, and a query found only in the second string of
   `turns` finds that anchor.
4. Verbs under an active search: on made-up data, a verb matched only by its gloss, one
   matched only by a form, and one matched only because a matching anchor targets it are
   all shown; a verb with none of these is not; file order is kept.
5. Verb and search combine: an anchor must pass both.
6. `filterData` does not change its input and does not throw on malformed data (null
   anchors, anchors with non-string `pt`/`en`, `turns` that is not an array, verbs that are
   not objects, a missing `data`).
7. `filterByVerb`'s existing tests still pass unchanged, except two: the label test, which
   now expects `× Show all`, and (added by the lead 2026-12-20, after the builder found the
   conflict) the old wiring test "data-filter.js is pure and data-view.js uses it for both
   tables", which must now require `js/data-view.js` to import and call `filterData`, not
   `filterByVerb`. Its other assertions (no DOM in data-filter.js, no second copy of the
   filtering rule in data-view.js) stay.
8. `index.html`: `#text-filter` exists once, is `type="search"`, sits inside the bar between
   `#verb-filter` and `#verb-filter-clear`, and has the placeholder above;
   `#filter-empty` exists once, after the bar, with `hidden`.
9. `js/data-view.js` imports and calls `filterData`, listens for `input` on the box, and its
   clear handler empties the box as well as the select (source-text tests are acceptable).
   `js/data-filter.js` still has no DOM use.
10. `node --test` passes in full; `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In Chrome at phone size (412×915), local server, separate browser profile: typing `ja`
  shows "7 of 150" with "Já venho!" first; `movie` shows 1 anchor and only the ver row in
  Verbs; choosing verb vir and typing `porto` shows 1; `zzz` shows "No matches." and "0 of
  150"; "× Show all" restores 15 verbs and 150 anchors and empties the box; the bar stays
  at the top after scrolling; the page does not scroll sideways; the box keeps focus while
  typing. Also a look at 1280×800 and in the dark theme. Evidence: what was seen, in the Record.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
- 2026-12-20, before review (found by the builder, not the reviewer): an old test required
  `data-view.js` to import and call `filterByVerb`, which contradicts this brief (`draw()`
  uses `filterData`). The brief's point 7 was wrong to call that test unchanged. Fix: the
  test-writer updates those two assertions to `filterData`; the builder's code stays as is.
- 2026-12-20, reviewer round 1, blocking: `filterData` must not throw for a chosen verb whose
  value is not an object while a search is active. (1) Test-writer: add a failing case to the
  malformed-data tests, e.g. `{verbs:{a:null}, anchors:[]}` with `{verb:'a', query:'zzz'}`,
  and a non-object verb chosen with a query that matches its key (expected: no throw; the
  verb may be listed only if its key matches or a matching anchor targets it). (2) Builder:
  guard `v` in js/data-filter.js before reading `gloss` and `forms`.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** a4363f5
- **Tests commit:** 4b83b0a. Test-writer: 28 new tests in test/data-filter.test.mjs and one changed
  (the clear button's label, now "× Show all"); the other 12 old tests untouched. Lead ran
  `node --test`: 189 tests, 160 pass, 29 fail, all new or the changed one, mostly
  `TypeError: … foldText is not a function` / `filterData is not a function`, plus
  `#text-filter` and `#filter-empty` missing from index.html. Only the test file changed.
  No tests for the CSS or for focus and section hiding: those are in the lead's browser check.
- **Tests commit, second:** 15c0f7f. The test-writer changed two assertions in the old wiring test from
  `filterByVerb` to `filterData` (see Rework); nothing else. The reviewer should take 15c0f7f as
  the tests commit.
- **Code commit:** 976c8b8. Builder changed js/data-filter.js, js/data-view.js, index.html and style.css,
  one try; it stopped at 188/189 on the old wiring test rather than add a dead call, which
  led to the brief correction above. Lead ran `node --test`: 189 tests, 189 pass, 0 fail;
  `node validate.mjs`: "anchors.json OK". Test file unchanged since 15c0f7f.
- **Rework commits:** tests a066651 (3 tests for a non-object verb with a search; 2 failed with the
  reviewer's TypeError, 1 guards the key-match rule) and code 363d38d (js/data-filter.js only:
  `gloss` and `forms` are read only when the verb's value is an object). Lead ran `node --test`:
  192 tests, 192 pass, 0 fail; `node validate.mjs` OK. Final tests commit for review: a066651.
- **Reviewer verdict:** Round 1 (2026-12-20): **BLOCKED**, one item. `filterData` throws when a
  chosen verb's value is not an object and a search is active
  (`filterData({verbs:{a:null}, anchors:[]}, {verb:'a', query:'zzz'})` → TypeError reading
  'gloss', js/data-filter.js line 42), breaking point 6; `filterByVerb` does not throw there.
  The malformed-data test missed it because it only chooses a well-formed verb. Points 1–5 and
  7–10 met. Other finding: none new (the page-level crash for such a verb is already #44).
  Round 2 (2026-12-20, a fresh reviewer): **PASS**. No blocking items, no other findings; the
  round 1 block is fixed; all ten points met; test file unchanged since a066651; 192/192.
- **Checked by the lead, not the reviewer:** 2026-12-20, Chrome at 412×915 (phone, touch), local
  server, separate browser profile, page reloaded after the rework commit. Typing `ja`: "7 of
  150", first row "Já venho!", Verbs rows vir, ver, ir, pôr, trazer. `movie`: "1 of 150"
  ("Já vimos esse filme."), Verbs shows only ver. Verb vir + `porto`: "1 of 150". `zzz`: "0 of
  150", "No matches." shown, both sections hidden. The box kept focus after every keystroke.
  Scrolled 3000px down: the bar stayed at the top (sticky, about 103px tall: the verb select
  and the box on one line, "× Show all" and the count on the next), opaque over the tables in
  the dark theme (screenshot looked at). No sideways scroll (page width 412 = screen width).
  Box font size 16px. "× Show all" restored 15 verbs and 150 anchors and emptied the box and
  the select. At 1280×800, light theme: the bar is not sticky, one line, no sideways scroll.
- **Issues opened:** none (the reviewer's side note is already #44)
- **Merged as:** 9a65df1 (2026-12-20). #48 closed.
