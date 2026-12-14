# Brief p-01: the Data page's verb filter sits at the top, filters both sections, and has a way back

**Stage:** phone fixes after v1 (no SPEC.md stage; issue #42, go-ahead from Jim 2026-12-14)
**Status:** merged
**Branch:** slice/p-01-data-filter-on-phones

## Goal
On the Data page, the verb filter is the first thing on the page, choosing a verb shows only
that verb's card and that verb's anchors, a "× Show all verbs" button undoes it, and on phones
the filter bar stays stuck to the top of the screen while scrolling.

## Facts
- The app is plain HTML, CSS and JavaScript modules, no build step, no dependencies. Tests are
  `node --test` files in `test/` (see the existing ones for style); there is no DOM in tests,
  so decisions live in pure modules and the DOM code stays thin. All paths in the app must
  stay relative (the site is served under /ancoras/).
- The problem (issue #42, reported on a Pixel, reproduced at 412×915): the Verb dropdown sits
  inside the Anchors section, below all 15 verb cards (about 5,750 px down a ~50,000 px page
  on a phone). After picking a verb there is no visible way back to the full list. The
  dropdown filters only the Anchors list; the Verbs section keeps showing all 15 verbs.
- Today, in `index.html`, `<section id="data-view">` holds a `<p class="sub">`, then
  `<section id="verbs-section">` (with `<table id="verbs-table">`), then
  `<section id="anchors-section">`, which holds
  `<div class="controls">` with `<label>Verb <select id="verb-filter"><option value="">All verbs</option></select></label>`
  and `<span id="anchor-count" class="count">`, then `<table id="anchors-table">`.
- Today, in `js/data-view.js`: `renderDataView(data, result)` calls `renderVerbs` (draws every
  verb once) and `renderAnchors` (fills the select with one option per verb, and on `change`
  redraws the anchors whose targets include that verb, and sets `#anchor-count` to
  "`<shown>` of `<all>`"). The data can be malformed (the page also shows validation
  problems), so the code guards with `isObject` / `Array.isArray`; keep that tolerance.
- Data shape (`anchors.json`): `data.verbs` is an object keyed by verb name (15 verbs, in
  file order); `data.anchors` is a list; each anchor has `targets`, a list of
  `{verb, tense, person, form}`. A `contrast` anchor targets more than one verb, so it belongs
  to each of those verbs. Example from the real data: choosing `haver` gives 2 anchors
  (`haver-pres-ele-1`, `haver-pps-ele-1`).

### What to build
1. **A new pure module `js/data-filter.js`** (no DOM, no imports from `js/dom.js`) exporting
   `filterByVerb(data, verb)`, which returns an object:
   - `verb`: the verb actually applied: the given `verb` if it is a key of `data.verbs`,
     otherwise `''` (so `''`, `undefined`, and an unknown name all mean "all verbs").
   - `filtered`: `true` when `verb` (as returned) is not `''`, else `false`.
   - `verbs`: the verb names to show, in `data.verbs` order: every verb whose value is an
     object when not filtered; `[verb]` when filtered.
   - `anchors`: the anchor objects to show, in `data.anchors` order: every anchor that is an
     object when not filtered; when filtered, those with at least one target whose `verb` is
     the chosen verb.
   - `total`: the number of anchors that are objects, regardless of the filter.
   - It must not throw on malformed data (`data.verbs` missing or not an object,
     `data.anchors` missing or not a list, an anchor that is not an object, an anchor with no
     `targets` list, a target that is not an object); such items are simply left out. It must
     not change `data`.
2. **`index.html`:** move the filter out of the Anchors section into a bar that is the first
   element inside `<section id="data-view">` after the `<p class="sub">`, before
   `#verbs-section`: `<div id="data-filter" class="controls filter-bar">` holding the label
   and `<select id="verb-filter">` (same ids, same "All verbs" first option), a
   `<button type="button" id="verb-filter-clear" hidden>× Show all verbs</button>`, and
   `<span id="anchor-count" class="count">`. No filter controls remain inside
   `#anchors-section`.
3. **`js/data-view.js`:** both sections draw from one `filterByVerb(data, select.value)`
   call: the Verbs table shows only `verbs`, the Anchors table only `anchors`, and
   `#anchor-count` shows "`<anchors.length>` of `<total>`" as now. `#verb-filter-clear` is
   hidden when `filtered` is false and visible when true; clicking it sets the select back
   to "All verbs" and redraws. After the learner changes the filter or clears it, scroll so
   the top of `#data-view` is in view (so the result isn't off screen). The select's options
   are added once.
4. **`style.css`:** inside a `@media (max-width: 700px)` block, `.filter-bar` is
   `position: sticky; top: 0`, with an opaque background from the existing theme variables
   (it must not be see-through in light or dark theme) and a `z-index` above the page content
   but below the Forms panel / any existing overlay. On wider screens the bar is not sticky.

## Files it may touch
### Tests (test-writer)
- test/data-filter.test.mjs (new)
### Code (builder)
- js/data-filter.js (new)
- js/data-view.js
- index.html
- style.css
### Read only (for reference)
- anchors.json
- js/validate.js, js/dom.js, js/forms.js, js/main.js
- test/session.test.mjs (for test style and how the real anchors.json is loaded)

## Out of scope
- Remembering the chosen verb between visits; filtering by tense, person or kind.
- Showing the confusion set's verbs alongside the chosen verb.
- Any change to the practice screens, the picker, the review page or `anchors.json`.
- Issues #29, #39, #41 and other open issues.

## How it will be judged
1. `filterByVerb(data, '')`, `filterByVerb(data, undefined)` and an unknown verb name each
   return `verb: ''`, `filtered: false`, all verb names in order, all anchors in order, and
   `total` equal to the number of anchors. On the real `anchors.json`: 15 verbs, 150 anchors,
   total 150.
2. `filterByVerb(data, v)` for a known verb returns `verb: v`, `filtered: true`,
   `verbs: [v]`, only anchors with a target for `v` (in original order), and `total` still
   the number of all anchors. Shown with two different verbs. On the real data, `haver`
   gives exactly `haver-pres-ele-1` and `haver-pps-ele-1`, total 150.
3. An anchor that targets two verbs (a contrast anchor) appears under each of them, and an
   anchor targeting only another verb appears under neither.
4. Malformed data does not throw and bad items are left out: `{}`, `verbs` not an object,
   `anchors` not a list, a `null` anchor, an anchor without `targets`, a `null` target, a
   verb whose value is not an object.
5. `filterByVerb` does not change the data it is given.
6. In `index.html`, the element with `id="data-filter"` comes before `id="verbs-section"`;
   `id="verb-filter"`, `id="verb-filter-clear"` and `id="anchor-count"` come after
   `id="data-filter"` and before `id="verbs-section"`; each of those ids appears exactly
   once; the clear button has `hidden` and `type="button"` and the text "× Show all verbs".
   (A test may read `index.html` as text to check this.)
7. `js/data-filter.js` imports nothing that touches the DOM, and `js/data-view.js` uses
   `filterByVerb` for both the Verbs table and the Anchors table (no second copy of the
   filtering rule).
8. In `js/data-view.js`: the clear button is hidden when not filtered and shown when
   filtered; clicking it resets the select to "All verbs" and redraws both sections; a
   change of filter scrolls the top of `#data-view` into view.
9. In `style.css`: `.filter-bar` is sticky at the top only inside a
   `@media (max-width: 700px)` block, with an opaque background from the theme variables.
10. `node --test` passes in full, and `node validate.mjs` still prints "anchors.json OK".
11. Only the files listed above changed; all paths added are relative.

## Done or checked by the lead
- In a real browser at phone size (412×915), on the local server: the filter bar is at the
  top of the Data page; choosing a verb leaves one verb card and only its anchors, with the
  right count; after scrolling far down, the bar is still visible; "× Show all verbs" brings
  back 15 verbs and 150 anchors and then hides itself. Evidence: the counts read from the
  page, and a screenshot.
- The same page at laptop width: the bar is at the top, not sticky, nothing overlaps.
- Dark theme at phone size: the stuck bar is not see-through.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework

## Record
- **Started from commit:** ff4682d (main; 124 of 124 tests pass)
- **Tests commit:** 554a33c. 13 new tests in test/data-filter.test.mjs, all failing (run by the lead: 137 tests, 124 pass, 13 fail): 8 logic tests with ERR_MODULE_NOT_FOUND for js/data-filter.js; 5 source-reading tests (index.html ids, clear button, wiring, style.css) because none of it exists yet. Points 8 and 9 are checked by reading the source for patterns only, so the lead's browser check carries them.
- **Code commit:** 61c86bb. Changed: js/data-filter.js (new), js/data-view.js, index.html, style.css; tests untouched since the tests commit. Run by the lead: 137 tests, 137 pass, 0 fail; validate.mjs OK (15 verbs, 150 anchors, 142 cells). First try.
- **Reviewer verdict:** PASS, first round. No blocking items; all 11 judging points met (8 and 9 from reading the code; the lead's browser check covers them at runtime). One other finding, not blocking: if anchors.json had a verb whose value is not an object (e.g. `"ir": null`), it still gets an option in the select, and choosing it makes renderVerbs read `.gloss` on null and throw; before this slice such verbs were dropped. Real data is fine. To become an issue (bug, later).
- **Checked by the lead, not the reviewer:** 2026-12-14, Chrome on the local server (values read from the page; screenshots viewed, not kept in the repo).
  - Phone size 412×915, touch: the bar is before the Verbs section. Start: 15 verb cards, 150 anchors, "150 of 150", clear button hidden, page 48,255 px tall. Choose vir: 1 card (vir), 19 anchors, "19 of 150", button visible, page 6,165 px, scrolled to the top of the Data view. Scrolled to the bottom (5,250 px): bar still at the top of the screen (top 0). Choose haver: 1 card, 2 anchors, "2 of 150". Tap "× Show all verbs" from the bottom: 15 cards, 150 anchors, button hidden again, back at the top. With all verbs, scrolled 20,000 px down: bar still at top 0. pôr: 13 of 150.
  - Laptop width 1280×800: bar at the top under the page heading, position static (scrolls away with the page), nothing overlapping.
  - Dark theme at phone size, scrolled: the stuck bar has a solid background; cards pass under it without showing through.
- **Issues opened:** #44 (bug, later): choosing a verb whose value is not an object crashes the Verbs table
- **Merged as:** 9fad07f
