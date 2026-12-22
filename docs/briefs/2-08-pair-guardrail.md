# Brief 2-08: a warning before mixing a confusable pair too early

**Stage:** 2, learning core (SPEC.md §5; decision 0022 §5; issues #53, #69)
**Status:** merged
**Branch:** slice/2-08-pair-guardrail (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
When the learner presses Start with both verbs of a confusable pair selected and neither is
steady yet in a tense, the home screen shows a plain warning with two choices: practice the
stronger verb only, or go ahead anyway. It is advice, never a lock. Also: "Practice these"
can no longer start a session that has nothing to practice (#69).

## Facts
- SPEC.md §5 (quoted): "**Guardrail before confusable pairs** (decision 0022). Judged per
  tense. A verb has a *foothold* in a tense when at least 4 of its 5 forms in that tense are
  at level 3 or above (§8). If the selection holds both verbs of a pair in a tense where
  neither has a foothold, show a plain warning before starting, with "Practice <verb> only"
  (the verb with more progress there; if equal, the first of the pair) and "Go ahead
  anyway". The presets give the same warning. It is advice, never a lock." and
  ""Practice these" … is exempt from the guardrail".
- Decision 0022 §5 (quoted): ""Practice <verb> only" takes the other verb of the pair out of
  the selection and starts; other chosen verbs stay. If two pairs are warned at once the
  button names both verbs kept."
- Pairs come from `confusion_set` in anchors.json: vir/ver, ir/ser, ter/estar, pôr/poder
  (each lists the other). "The first of the pair" is the verb that comes first in
  `data.verbs` (vir, ir, ter, pôr). Every pair verb has 5 forms per tense.
- Already built: `levelOf(progress, key)` (js/progress.js); in js/session.js `buildCells`
  (cells `{ key, verb, tense, person, form, anchors }`), `tenseLabel` ('present', 'PPS'),
  `screenCount(data, cells, steps)`, `startBlocker({ ok, cells, steps, screens })`; keys via
  `cellKey(verb, tense, person)` (js/validate.js).
- In js/picker.js (read it first): the Start button calls `onStart(read())`; `update()` runs
  on every checkbox change, saves the selection, and enables or disables Start through
  `startBlocker`; `setVerbs` is what the preset buttons call; the "Practice these" button
  (slice 2-07) calls `onStart({ keys, steps })` and is disabled when `ok` is false or no
  step is chosen.
- Issue #69: with only Echo and/or Discriminate chosen and no listed form having those
  steps, "Practice these" starts a session with no screens.
- American English in all learner-facing text.

### New pure code in `js/session.js`
- Export `FOOTHOLD_FORMS = 4`.
- `hasFoothold(data, progress, verb, tense)`: let n be the number of forms the verb has in
  that tense and k the number of those at level 3 or above. True when n > 0 and
  k >= min(FOOTHOLD_FORMS, n). Unknown verb or tense: false.
- `guardrail(data, progress, cells)` takes a session's cells and returns a list of warnings
  `{ pair: [first, second], tenses: [...], keep }`, one per pair, pairs in `data.verbs`
  order:
  - a pair is two verbs that list each other in `confusion_set`, `first` being the earlier
    in `data.verbs`;
  - `tenses` are the tenses (in `data.tenses` key order) in which both verbs have at least
    one cell in `cells` and neither `hasFoothold`; a pair with no such tense gives no warning;
  - `keep` is the verb of the pair with more progress in the warned tenses: the sum of the
    levels of all its forms in those tenses (all five persons, whether in the session or
    not); when equal, `first`.
  - An empty or missing `cells` gives an empty list.
- `guardrailText(warnings)` returns `{ lines, keepLabel }`:
  - one line per warning: `<first> and <second> are easy to mix up, and neither is steady
    yet in the <tenses>.` where `<tenses>` is the tense labels (`tenseLabel`) joined with
    ` or the `. Examples: `vir and ver are easy to mix up, and neither is steady yet in the
    PPS.`; `… yet in the present or the PPS.`
  - `keepLabel`: `Practice <names> only`, `<names>` being the `keep` verbs: `vir`; `vir and
    ir`; `vir, ir and ter`.
- `guardrailDrops(warnings)` returns the verb of each pair that is not `keep`.

### The home screen (`js/picker.js`, `style.css`)
- Pressing Start: compute `guardrail(data, progress.get(), <the cells of the current
  selection>)`. No warnings: start as today. Otherwise do not start; show a warning box
  just under the Start row, with `role="alert"`, containing: the heading `Before you mix
  these`; the `lines`; the sentence `It usually goes better to get one steady on its own
  first.`; a button with `keepLabel`; and a button `Go ahead anyway`.
- The `keepLabel` button unticks the checkboxes of `guardrailDrops(warnings)`, runs the
  normal update (so the count, the saved selection and Start's enabled state follow), hides
  the box, and starts the session with the new selection, unless Start is now disabled
  (for example only Discriminate is chosen and no pair is left), in which case it does not
  start and the usual message beside Start explains why.
- `Go ahead anyway` hides the box and starts the session with the selection as it is.
- Any change to a checkbox, and any preset / All / None button, hides the box. Starting
  through the box never shows the box again for that start.
- The preset buttons only tick verbs, as today; the warning comes when Start is pressed.
- "Practice these" never shows the warning.
- **#69:** "Practice these" is also disabled when its session would have no screens: use
  `startBlocker({ ok, cells, steps, screens })` with the listed forms' cells and
  `screenCount`, and show the blocker's message, if it has one, in small text beside the
  button. Its state is recomputed when the Steps checkboxes change and on `refresh()`.

## Files it may touch
### Tests (test-writer)
- test/session.test.mjs
- test/home-levels.test.mjs (source checks of js/picker.js for the warning box and #69)
### Code (builder)
- js/session.js
- js/picker.js
- style.css
### Read only (for reference)
- js/progress.js, js/main.js, js/practice.js, anchors.json, SPEC.md §5

## Out of scope
- "Practice again" on the summary (it reruns the same session without asking again).
- Remembering that the learner chose "Go ahead anyway".
- Any change to `js/practice.js`, `js/main.js` or `js/progress.js`.

## How it will be judged
1. `hasFoothold`: false with empty progress; true with 4 of 5 forms at level 3 or above;
   false with 3; level 2 does not count; true for a verb with one form in the tense
   (haver) when that form is at level 3; false for an unknown verb or tense.
2. `guardrail` with the real anchors.json and empty progress: a vir + ver session in both
   tenses gives one warning `{ pair: ['vir', 'ver'], tenses: ['pres', 'pps'], keep: 'vir' }`.
3. No warning when: only one verb of a pair is in the session; the session holds vir only
   in the present and ver only in the PPS; either verb has a foothold in that tense (each
   way round); the session's verbs are not a pair (vir + fazer).
4. A foothold in one tense removes only that tense from `tenses` (vir steady in the present:
   the warning lists only `pps`).
5. `keep` is the verb with the larger sum of levels in the warned tenses, counting forms
   that are not in the session; equal sums give the first of the pair.
6. Two pairs at once (vir + ver + ir + ser) give two warnings in `data.verbs` order; an
   empty or missing cells list gives none.
7. `guardrailText`: the line for one tense and for two tenses word for word; `keepLabel`
   for one, two and three warnings word for word. `guardrailDrops` gives the other verb of
   each pair.
8. The inputs (`progress`, `cells`) are not changed.
9. js/picker.js (read from the source): Start no longer calls `onStart` unconditionally: it
   goes through `guardrail(`; the warning box has `role="alert"`, the heading, the sentence
   and `Go ahead anyway` word for word, and uses `guardrailText` and `guardrailDrops`; the
   "Practice these" handler does not call `guardrail(`; "Practice these" uses
   `startBlocker` and `screenCount`.
10. Read from the code: the keep button unticks the dropped verbs, updates, and starts only
    if Start is enabled; "Go ahead anyway" starts with the selection unchanged; any checkbox
    change or preset hides the box.
11. The whole suite passes (`node --test`); `node --check js/picker.js` passes;
    `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In a browser at phone size on the local server: with empty progress, the vir + ver preset
  and Start shows the warning (both tenses named) and does not start; "Go ahead anyway"
  starts a session with both verbs; back home, Start again and "Practice vir only" unticks
  ver and starts a vir-only session, and the remembered selection has vir without ver;
  ticking a checkbox while the box is open hides it; with made-up progress giving ver a
  foothold in both tenses there is no warning; vir alone gives no warning; with trouble
  forms from a pair, "Practice these" starts without a warning, and with only Discriminate
  chosen and no pair in the list it is disabled with a message (#69); the layout holds at
  412 px in light and dark.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** d214f56 (on stage-2)
- **Tests commit:** aed917d. Test-writer: 21 tests in test/session.test.mjs (`hasFoothold`,
  `guardrail` against the real anchors.json, `guardrailText`, `guardrailDrops`) and 9 source
  checks in test/home-levels.test.mjs; one slice 2-07 check rewritten (the "Practice these"
  disabled state now lives in `syncPractice`, which must still mention `disabled`, `ok` and
  `steps`). Only those two files changed. Lead ran `node --test`: 439 tests, 410 pass, 29
  fail (28 new tests, plus the file entry), for the expected reasons (the four functions and
  `FOOTHOLD_FORMS` missing; Start still calls `onStart(read())` directly; no alert box; no
  `startBlocker` in `syncPractice`). Two new tests pass already and are guards. The source
  checks pin that `update()` hides the box and that the existing `syncPractice` and
  `setVerbs` names stay; behavior on screen is the lead's browser check.
- **Code commit:** f68da74. Builder: first try; changed only js/session.js, js/picker.js and
  style.css. Test files unchanged since the tests commit. Lead ran `node --test` on the
  final files: 439 tests, 439 pass, 0 fail; `node --check js/picker.js` OK;
  `node validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". The
  builder did not open a browser.
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings; all 11 judging
  points met (9 and 10 by reading js/picker.js). The reviewer ran `node --test` (439/439),
  `node --check js/picker.js` and `node validate.mjs` (OK), and confirmed no test changed
  after the tests commit.
- **Checked by the lead, not the reviewer:** done 2026-12-22 in headless Chrome driven by a
  script, throwaway profile, local server, 412×915 touch, light and dark. Empty progress,
  the "vir + ver" preset, Start: the box showed "Before you mix these / vir and ver are easy
  to mix up, and neither is steady yet in the present or the PPS. / It usually goes better
  to get one steady on its own first." with "Practice vir only" and "Go ahead anyway", and
  no session started; the page was not wider than the screen. Ticking a checkbox hid the
  box; so did a preset button. "Go ahead anyway" started "Meet · 1 of 20" with vir and ver
  still selected. "Practice vir only" started "Meet · 1 of 10"; the remembered selection
  then held vir only, and after a reload only vir was ticked. With only Discriminate chosen,
  "Practice vir only" did not start: Start was disabled with the "nothing to practice"
  message. With made-up progress giving ver a foothold in both tenses, Start began the
  session with no box; with a foothold only in the present, the box named only the PPS.
  With two slipping forms from the pair, "Practice these" started "Meet · 1 of 2" with no
  box. #69: with only Discriminate chosen and one slipping fazer form, "Practice these" was
  disabled with the "nothing to practice" message beside it, and enabled again with
  Transfer. No console errors. Not checked: a real phone, a screen reader.
- **Issues opened:** none. #69 (from slice 2-07) is fixed here and closed.
- **Merged as:** d92934c, into `stage-2`. `node --test` 439/439 before merging.
