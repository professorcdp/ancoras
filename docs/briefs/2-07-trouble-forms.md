# Brief 2-07: "Giving you trouble" list and "Practice these"

**Stage:** 2, learning core (SPEC.md §5; decision 0022 §4; issue #52)
**Status:** merged
**Branch:** slice/2-07-trouble-forms (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
The home screen shows a short "Giving you trouble" list: forms that are slipping, then forms
missed twice or more in the last 14 days, eight at most. A "Practice these" button starts a
session of exactly those forms.

## Facts
- SPEC.md §5 (quoted): "**Giving you trouble.** The home screen lists up to 8 forms: slipping
  forms first (§8), then forms with 2 or more misses in the last 14 days. "Practice these"
  starts a session of exactly those forms with the steps currently chosen; it is exempt
  from the guardrail and does not change the remembered selection."
- Decision 0022 §4 (quoted): "slipping forms first (most recently marked first), then forms
  with 2 or more misses in the last 14 days (most misses first); at most 8."
- A saved record (js/progress.js, `cellRecord`) has `slipping` (null or "YYYY-MM-DD"),
  `missDates` (one date per miss, sorted, the latest 20 kept), `lastMiss`, `level`.
  `LEVELS`, `levelOf`, `isSlipping` exist. Dates compare as strings; js/progress.js already
  counts calendar days between two dates for `isHolding` (a private helper).
- A session is started by the picker calling `onStart(selection)` (js/main.js passes it to
  `startSession`, and "Practice again" reuses the same selection). `startSession` builds its
  cells with `buildCells(data, selection)` in js/session.js, where `selection` is
  `{ verbs, tenses, persons, steps }`. Each cell is `{ key, verb, tense, person, form,
  anchors }`. Keys are `<verb>.<tense>.<person>` (`cellKey` in js/validate.js).
- The picker (js/picker.js) remembers the selection by calling `save(sel)` inside
  `update()`; `anchorsByCell(data)` (`byCell`) says which forms have anchors; `refresh()`
  redraws the grids after a session, an import or a reset. The validator result `ok` and
  `startBlocker` decide whether Start is enabled. Read js/picker.js first.
- American English in all learner-facing text.

### New pure code in `js/progress.js`
- Exports `TROUBLE_DAYS = 14`, `TROUBLE_MISSES = 2`, `TROUBLE_MAX = 8`.
- `troubleForms(progress, today, has)` returns a list of `{ key, slipping, misses }`:
  - `has` is an optional function `key => boolean`; when given, only keys it accepts are
    considered (forms no longer in the content file must not take a place in the list).
  - `misses` is the number of entries in the form's `missDates` that fall in the last
    `TROUBLE_DAYS` days: on `today` or on one of the 13 calendar days before it. Dates
    after `today` are not counted.
  - First every slipping form (`slipping` is the date string), ordered by slipping date,
    latest first; equal dates by key, A to Z.
  - Then every form that is not slipping and has `misses >= TROUBLE_MISSES` (`slipping`
    is null in the result), ordered by `misses`, most first; then by `lastMiss`, latest
    first; then by key.
  - At most `TROUBLE_MAX` entries. A slipping form is never listed twice.
- `troubleReason(item)` returns `slipping` for a slipping item, otherwise
  `<misses> misses in the last 14 days`.

### `js/session.js`
- `buildCells(data, selection, byCell)`: when `selection.keys` is an array, the result's
  cells are exactly those keys, in the order given, each built as today (`{ key, verb,
  tense, person, form, anchors }`); `selection.verbs`, `tenses` and `persons` are ignored
  and may be absent. A key that is malformed, unknown, has no form, or has no anchor is
  left out (and not counted in `skipped`); a repeated key is used once. Without
  `selection.keys` the function behaves exactly as today.

### The home screen (`js/picker.js`, `style.css`)
- A section headed `Giving you trouble`, placed between the legend and the Verbs box. It is
  not shown at all when the list is empty.
- One line per form: a level swatch (`sq lv<level>`, with `slipping`), the form in
  Portuguese (`lang="pt-PT"`), then `<verb> · <tense label> · <person>`, then
  `troubleReason(item)`.
- A button `Practice these`. It calls `onStart({ keys: [the listed keys], steps: [the steps
  currently chosen] })`. It must not call `save` and must not change any checkbox. It is
  disabled when `ok` is false or no step is chosen.
- `refresh()` redraws the section (today's date from `localDate()`), and changing the Steps
  checkboxes updates whether the button is enabled.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs
- test/session.test.mjs
- test/home-levels.test.mjs (source checks of js/picker.js for this section)
### Code (builder)
- js/progress.js
- js/session.js
- js/picker.js
- style.css
### Read only (for reference)
- js/main.js, js/practice.js, js/validate.js, SPEC.md §5

## Out of scope
- The guardrail before confusable pairs (slice 2-08). "Practice these" simply does not go
  through it.
- Any change to `js/practice.js` or `js/main.js`: a session started with `keys` must work
  through the existing `onStart` → `startSession` → `buildCells` path, including "Practice
  again".
- Dismissing or reordering the list by hand.

## How it will be judged
1. `troubleForms` with empty progress gives an empty list.
2. Slipping forms come first, latest mark first, ties by key; then non-slipping forms with 2
   or more misses in the window, most misses first, then latest `lastMiss`, then key.
3. The window: a miss exactly 13 days before `today` counts; one 14 days before does not; a
   date after `today` does not; one miss in the window is not enough; a form with 5 old
   misses and 1 recent one is not listed.
4. A slipping form is listed once, as slipping, with its `misses` count, even with 3 recent misses.
5. With 10 candidates the list has 8, slipping ones kept first.
6. `has` filters keys before the cut to 8 (two unknown slipping keys do not push out known forms).
7. `troubleReason` gives `slipping` and e.g. `3 misses in the last 14 days`.
8. `buildCells` with `keys`: exactly those forms in that order, with form and anchors, from
   the real anchors.json; unknown, malformed, anchor-less and repeated keys handled as in
   Facts; `verbs`/`tenses`/`persons` may be absent; without `keys` the old behavior is
   unchanged (the existing tests still pass untouched).
9. The input progress is not changed by `troubleForms`.
10. js/picker.js (read from the source): the heading `Giving you trouble` and the button
    `Practice these` word for word; it uses `troubleForms` and `troubleReason`; the button's
    handler calls `onStart` with `keys` and `steps` and does not call `save(`; the section
    is drawn from `refresh()`; it is not rendered when the list is empty.
11. The whole suite passes (`node --test`); `node --check js/picker.js` passes;
    `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In a browser at phone size on the local server, with made-up saved progress (two slipping
  forms, three forms with recent misses, one form with only old misses): the section lists
  the right five in the right order with their reasons and is absent with empty progress;
  "Practice these" starts a session of exactly those forms; the remembered selection
  ("ancoras.selection") is unchanged afterwards; "Practice again" on the summary runs the
  same forms; with no step chosen the button is disabled; the layout holds at 412 px.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** be5aa00 (on stage-2)
- **Tests commit:** 1fb6420. Test-writer: 24 new tests, all appended (12 "trouble list" in
  test/progress.test.mjs, 5 "buildCells with keys" in test/session.test.mjs, 7 "trouble
  section" source checks in test/home-levels.test.mjs); no existing test changed. Only those
  three files changed. Lead ran `node --test`: 408 tests, 384 pass, 24 fail, all the new
  ones, for the expected reasons (`troubleForms`, `troubleReason` and the constants missing;
  `buildCells` ignores `keys`; the picker has no such section). The test-writer notes two
  source checks are loose (the disabled button; "no `save(` near the button"): the reviewer
  reads the code for those and the lead's browser check covers the behavior.
- **Code commit:** 392764b. Builder: first try; changed only js/progress.js, js/session.js,
  js/picker.js and style.css. Test files unchanged since the tests commit. Lead ran
  `node --test`: 408 tests, 408 pass, 0 fail; `node --check js/picker.js` OK;
  `node validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". The
  builder did not open a browser.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 11 judging points met (10 by
  reading js/picker.js). The reviewer ran `node --test` (408/408), `node --check
  js/picker.js` and `node validate.mjs` (OK), and confirmed no test changed after the tests
  commit. One other finding: "Practice these" is disabled only when the content has problems
  or no step is chosen; with only Echo and/or Discriminate chosen and no listed form having
  an Echo anchor or a partner in the list, it starts a session with no screens (bug, next).
- **Checked by the lead, not the reviewer:** done 2026-12-22 in headless Chrome driven by a
  script, throwaway profile, local server, 412×915 touch, light and dark. With empty
  progress the section is absent. With made-up progress (two slipping forms; forms with 3,
  2 and 2 misses in the last 14 days; one form with four misses 14 or more days old) the
  section lists exactly: *vim* slipping, *vemos* slipping, *vou* "3 misses in the last 14
  days", *teve* "2 misses…" (last miss yesterday), *és* "2 misses…" (last miss 5 days ago);
  the old-misses form is not listed; the page is not wider than the screen. With no step
  chosen the button is disabled; with Transfer alone it is enabled. "Practice these"
  started a session of exactly those five forms (Transfer 1 of 5 … then five second tries),
  and the summary listed the same five; "Practice again" started "Transfer · 1 of 5" again.
  The remembered selection ("ancoras.selection": verbs dizer) was the same before and after,
  and dizer stayed the only ticked verb. No console errors. The summary also showed the drop
  tags from slice 2-06 for the first time: "On its own ↓ from Holding" and "In a phrase ↓
  from On its own, no longer slipping". Not checked: the empty-session case (#69), a real phone.
- **Issues opened:** #69 ("Practice these" with no screens; to be fixed in slice 2-08).
- **Merged as:** a239138, into `stage-2`. `node --test` 408/408 before merging.
