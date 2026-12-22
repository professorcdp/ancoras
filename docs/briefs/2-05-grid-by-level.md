# Brief 2-05: the home grid shows levels; tap it for level, days and misses in words

**Stage:** 2, learning core (SPEC.md §8; decision 0022 §4; issues #52, #29)
**Status:** merged
**Branch:** slice/2-05-grid-by-level (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
On the home screen each verb's small grid is colored by level (New to Contrast-proof), with
slipping forms marked. Tapping the grid opens a panel under the verb with its forms as large
buttons; tapping a form says its level, days and misses in words. Screen readers can read
all of it. "✓ tense" now means every form of that tense is at its top level.

## Facts
- SPEC.md §8 (quoted): "The home screen shows a grid per verb (persons × tenses) colored by
  level, with slipping marked; tapping a square says its level, days and misses in words."
- Decision 0022 §4 (quoted): "The grid shows the level by color, with a mark for slipping.
  Tapping a square shows the level, days and misses in words; the squares are real buttons
  with labels, so screen readers can read them (#29)."
- Issue #29: today the grid's squares are 11 px, show streak and days only in a hover
  tooltip (invisible on phones), and the grid is `aria-hidden`.
- **Lead's reading of "tapping a square":** an 11 px square cannot be tapped on a phone. So
  the small grid stays as the at-a-glance picture and becomes one button; tapping it opens a
  panel with the same forms as large buttons, and those are the squares one taps.
- Already built (read them): in `js/progress.js`, `LEVELS`, `levelOf`, `cellRecord`,
  `isSlipping`; a record is `{ level, streak, days, events, run, slipping, holdFrom,
  misses{recall, echo, discriminate, transfer}, missDates, last, lastMiss }`. In
  `js/session.js`, `topLevel(data, verb, tense, person)` (4 or 5) and
  `tenseComplete(data, progress, verb, tense)`.
- The grid is drawn in `js/picker.js` (`drawGrid`, `verbRow`, `legend`, `refresh`); styles in
  `style.css` (`.minigrid`, `.sq`, `.sq.learning`, `.sq.mastered`, the `--sq-*` variables,
  defined once for light and twice for dark: the `prefers-color-scheme` block and the forced
  dark theme block). Read both files first.
- American English in all learner-facing text (decision 0019).

### New pure functions in `js/progress.js` (exact output)
- `formDetails(rec, top)` returns four strings, in this order:
  1. `Level <level> of <top>: <LEVELS[level]>`, followed by `, slipping since <date>` when
     `rec.slipping` is set. Example: `Level 4 of 5: Holding, slipping since 2026-12-10`.
  2. With no days: `Not yet right on its own`. Otherwise
     `Right on its own on <n> day(s), last <latest date in days>`, with "day" for 1 and
     "days" otherwise. Example: `Right on its own on 3 days, last 2026-12-12`.
  3. With no misses at all: `No misses`. Otherwise `Misses: ` followed by `<count> in <Step>`
     for each step with a count above 0, in the order Recall, Echo, Discriminate, Transfer,
     joined by `, `, and then `, last <lastMiss>` when `rec.lastMiss` is set. Example:
     `Misses: 1 in Recall, 2 in Transfer, last 2026-12-10`.
  4. `Last practiced <last>`, or `Never practiced` when `rec.last` is null.
- `formLabel(name, rec, top)` returns `<name>: ` followed by the four strings joined by `. `
  and a final `.`. Example start: `vir · PPS · eu (vim): Level 3 of 5: On its own. Right on…`.
- `summarizeForms(list)` takes `[{ level, top, slipping }]` (slipping truthy or not) and
  returns `<n> of <total> forms at their top level`, followed by `, <k> slipping` when k > 0.
  With one form: `1 of 1 forms at their top level` is acceptable wording ("forms" always).

### The home screen (`js/picker.js`, `style.css`)
- **Small grid.** Each covered square has class `sq lv<level>` (`lv0` to `lv5`), plus
  `slipping` when the form is slipping. The slipping mark must not rely on color alone (a
  shape, e.g. a dot or a corner). The six levels must be told apart in the light and the
  dark theme. Uncovered and missing squares stay as today.
- The small grid is no longer `aria-hidden`. It sits inside one `<button type="button">` per
  verb with `aria-expanded` (false/true) and an `aria-label` of the form
  `Levels for <verb>: <summarizeForms(...)>`. The squares inside it need no labels of their
  own (keep a `title` on each for mouse users, built with `formLabel`).
- **Panel.** Tapping that button opens a panel directly under the verb's row; tapping it
  again closes it. Only one verb's panel is open at a time. The panel shows, per tense (the
  tense label as a heading), one button per covered form, at least 40 px high, showing a
  level swatch (the same `.sq lv<level>` classes, with `slipping`) and the form in
  Portuguese (`lang="pt-PT"`). Each has `aria-label` = `formLabel(name, rec, top)` with
  `name` = `<verb> · <tense label> · <person> (<form>)`, and `top` from `topLevel`.
- Tapping a form button shows its four `formDetails` lines under the buttons, in an element
  with `role="status"`, headed by the same `name`. Before any form is tapped the panel says
  `Tap a form to see its level, days and misses.`
- The form's text must stay readable in both themes: put the color in the swatch, not
  behind the text.
- `refresh()` (after a session, an import or a reset) redraws the small grids and an open panel.
- **Legend:** the six level names each with its swatch, then `slipping` with its mark, then
  `uncovered`; the note about rows and columns stays.
- **"✓ tense" badge:** shown when `tenseComplete(data, progress, verb, tense)` is true; its
  `title` is `<verb> <tense label>: every form at its top level`.
- **Steps note** (under the Steps checkboxes) becomes: `Every step feeds a form's level:
  Meet (Met), Recall and Echo (In a phrase), Transfer (On its own, Holding), Discriminate
  (Contrast-proof). Recall uses the Meet phrase even when Meet is off.`
- `js/picker.js` no longer uses `cellStatus` or `groupMastered`.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs
- test/home-levels.test.mjs (new: checks made by reading the source of js/picker.js and
  style.css, as test/session.test.mjs and test/trail.test.mjs already do for other files)
- test/american-english.test.mjs (only if this brief makes one of its assertions untrue)
### Code (builder)
- js/progress.js
- js/picker.js
- style.css
### Read only (for reference)
- js/session.js, js/dom.js, js/forms.js, js/practice.js, index.html, SPEC.md §8

## Out of scope
- The session summary, which keeps "streak" and "mastered" until slice 2-06 (so
  `.mastered-tag` and `.reset-tag` in style.css, and `cellStatus` in js/progress.js, stay).
- The "Giving you trouble" list (2-07) and the guardrail (2-08).
- The Forms panel and the Data page.

## How it will be judged
1. `formDetails` returns exactly the four strings described, for: a blank record (top 4); a
   level 3 form with one day; a level 4 slipping form with three days and misses in two
   steps; a form with misses but no `lastMiss`.
2. `formLabel` joins the name and the four strings as described.
3. `summarizeForms` counts forms at or above their top level and slipping forms, and leaves
   the slipping part out when there are none; an empty list gives `0 of 0 forms at their top level`.
4. js/picker.js: squares get `lv<level>` and `slipping` classes from `levelOf` /
   `isSlipping`; it imports and uses `topLevel`, `tenseComplete`, `formDetails`,
   `formLabel`, `summarizeForms`; it no longer imports `cellStatus` or `groupMastered`; the
   mini grid is not `aria-hidden`; the grid button has `aria-expanded`; the details element
   has `role="status"`; the hint and the new Steps note are present word for word; the old
   Steps note is gone.
5. style.css defines `.sq.lv0` to `.sq.lv5` and `.sq.slipping`, and the six level color
   variables exist in the light block and in both dark blocks.
6. Only one panel is open at a time, a second tap closes it, and `refresh()` redraws an
   open panel (read from the code).
7. The form buttons in the panel are at least 40 px high (read from style.css) and carry
   `lang="pt-PT"` on the form text.
8. No learner-facing text on the home screen says "mastered", "learning" or "streak".
9. The whole suite passes (`node --test`), `node --check js/picker.js` passes, and
   `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In a browser at phone size (412×915) and at laptop size, light and dark theme, on the local
  server with made-up saved progress covering all six levels and a slipping form: the small
  grids show six distinguishable colors and the slipping mark; tapping a grid opens the
  panel and a second tap closes it; tapping a form shows the four lines; the row layout does
  not break at 412 px; the legend reads correctly; "✓ tense" appears only for a complete
  tense. If the browser tool is not available, this check moves to the stage exit and the
  Record says so.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** c487875 (on stage-2)
- **Tests commit:** ad9c259. Test-writer: 8 tests in test/progress.test.mjs (`formDetails`,
  `formLabel`, `summarizeForms`) and 16 in the new test/home-levels.test.mjs (checks made by
  reading js/picker.js and style.css); no existing test needed changing. Only those two
  files changed. Lead ran `node --test`: 361 tests, 338 pass, 23 fail, for the expected
  reasons (the three functions missing; the picker still `aria-hidden`, still says "streak",
  has no panel; style.css has no `.sq.lv0`). One new test passes on purpose (a guard that
  `.mastered-tag` and `.reset-tag` stay, for slice 2-06). Points 6 and 7 can only be checked
  loosely from source, so the reviewer reads the code for them; the lead's browser check
  covers the rest.
- **Code commit:** 9a78248. Builder: first try; changed only js/progress.js, js/picker.js and
  style.css. Test files unchanged since the tests commit. Lead ran `node --test`: 361 tests,
  361 pass, 0 fail; `node --check js/picker.js` OK; `node validate.mjs`: "anchors.json OK:
  15 verbs, 150 anchors, 142 cells covered". The builder did not open a browser: layout,
  colors and taps are unchecked until the lead's browser check.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 9 judging points met (6 and 7
  by reading the code). The reviewer ran `node --test` (361/361), `node --check js/picker.js`
  and `node validate.mjs` (OK). Three other findings: (1) the old `--sq-learning` and
  `--sq-mastered` color variables are still in style.css, unused (chore, later); (2) on a
  laptop-width screen the open panel is only one grid column wide and makes that whole row
  taller, pushing down the neighboring verb: to be looked at in the browser check (bug,
  next, if it looks wrong); (3) `refresh()` re-shows the tapped form's details, so a screen
  reader may re-read them after a session or an import (chore, later).
- **Checked by the lead, not the reviewer:** done 2026-12-22 in headless Chrome driven by a
  script (the browser tool would not connect), throwaway profile, local server, made-up
  version 2 progress covering levels 0 to 5, a slipping form and three complete tenses.
  At 412×915 (touch), light and dark: the legend reads "New, Met, In a phrase, On its own,
  Holding, Contrast-proof, slipping, uncovered"; the six colors are told apart in both
  themes and the slipping form carries a dot; "✓ PPS" shows for ver and ir and "✓ present"
  for fazer, and for no other tense; the page is not wider than the screen (412 of 412);
  the grid button reads "Levels for vir: 1 of 10 forms at their top level, 1 slipping";
  tapping it opens the panel with ten form buttons, each 44 px high, and the hint; tapping
  *vim* shows "Level 4 of 5: Holding, slipping since 2026-12-18 / Right on its own on 3
  days, last 2026-12-10 / Misses: 1 in Recall, 2 in Transfer, last 2026-12-18 / Last
  practiced 2026-12-18"; opening ver's grid leaves one panel open; a second tap closes it;
  no errors in the console. At 1280×800 the panel works but is one column wide with a gap
  beside it (#66). `node --check js/picker.js` passes. Not checked: a real phone, and a
  screen reader.
- **Issues opened:** #65 (unused color variables), #66 (panel width on laptops), #67 (details
  re-shown after refresh).
- **Merged as:** aa70e55, into `stage-2`. `node --test` 361/361 before merging.
