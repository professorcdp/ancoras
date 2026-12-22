# Brief 2-06: the session summary shows levels; "looked up" per attempt

**Stage:** 2, learning core (SPEC.md §8; decision 0022 §4; issues #28, #40, #65)
**Status:** merged
**Branch:** slice/2-06-summary-by-level (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
The summary at the end of a session shows each form's level and what the session changed
(level gained, dropped, slipping, no longer slipping) in place of the streak and "streak
reset". The "looked up" tag says which try it applies to. The old "mastered" code is removed.

## Facts
- SPEC.md §8 (quoted): "The session summary shows each form's level and what changed."
- Decision 0022 §4 (quoted): "The session summary shows each form's level after the session
  and what changed (level gained, slipping, dropped) in place of the streak and "streak
  reset" (#28). The "looked up" tag sits on the attempt it applies to (#40)."
- Issue #28: the summary shows "streak reset" after any scored miss, even when the streak was
  rebuilt in the same session. Issue #40: the "looked up" tag is kept per cell and step, so
  a cell whose first try was looked up and missed, and whose honest retry was right, is
  tagged as if the right answer had been looked up.
- Today (read `js/practice.js`, function `summary`, and the `lookedUp` sets filled in
  `graded` and `discriminate`): the Progress column shows `streak N` with a "mastered" or
  "streak reset" badge, from `cellStatus` and `missedThisSession`. `results[step]` maps a
  cell key to the list of its grades in order (first try, then retry). `taps` holds
  `{ key, counts, right }` per Discriminate tap. `summarize` and `tallyDiscriminate` are in
  `js/session.js`.
- Already built in `js/progress.js`: `LEVELS`, `cellRecord`, `formLabel`, and the record
  fields `level` and `slipping`. `js/practice.js` takes `before = progress.get()` at the
  start of a session and can read `progress.get()` again at the summary.
- American English in all learner-facing text.

### New pure functions (exact output)
- `js/progress.js`: `levelChanges(before, after)` takes a form's record before and after the
  session and returns a list of short strings, in this order:
  1. `↑ from <LEVELS[before.level]>` when `after.level > before.level`, or
     `↓ from <LEVELS[before.level]>` when `after.level < before.level`;
  2. `slipping` when `after.slipping` is set and `before.slipping` is not, or
     `no longer slipping` when `before.slipping` is set and `after.slipping` is not.
  No change gives an empty list. Example: a form that went from Met to On its own and then
  missed: `['↑ from Met', 'slipping']`.
- `js/session.js`: `lookedUpNote(flags)` takes one boolean per attempt of a typed item
  (first try, then the retry if there was one) and returns: `null` when none is true;
  `'looked up'` when there was one attempt and it was looked up; with two attempts,
  `'looked up on the first try'`, `'looked up on the retry'` or `'looked up on both tries'`.
- `js/session.js`: `tallyDiscriminate(taps)` now reads `lookedUp` on each tap
  (`{ key, counts, right, lookedUp }`). A looked-up tap is counted in a third bucket,
  `lookedUp: { right, total }`, and in neither `scored` nor `practice`. Without looked-up
  taps `scored` and `practice` are exactly as today, and `lookedUp` is `{ right: 0, total: 0 }`.

### The summary screen (`js/practice.js`)
- The last column's heading is `Level` (was `Progress`). Each row shows
  `LEVELS[level after the session]`, followed by one small tag per string of
  `levelChanges(before record, after record)`. The cell's `title` is `formLabel(name, after
  record, top)` with `name` = the cue text and form already shown in that row and `top` from
  `topLevel` (js/session.js).
- Tags that are good news (`↑ …`, `no longer slipping`) and tags that are warnings (`↓ …`,
  `slipping`) are styled differently and are told apart by their text, not only by color.
- Recall, Echo and Transfer columns: the "looked up" tag shows the text of `lookedUpNote`
  for that cell's attempts in that step (nothing when it returns null). The session must
  therefore remember, per step and cell, whether each attempt was looked up, in order.
- Discriminate column: each tap is stored with its `lookedUp` flag; the column shows the
  scored tally as today, the practice tally as today, and `(+N looked up)` when the
  looked-up bucket has N > 0 taps.
- The explanatory line under the headline becomes: `Levels: Meet makes a form Met; a
  first-try Recall or Echo, In a phrase; a first-try Transfer, On its own. Answers you
  looked up are not counted. Progress is saved after every answer.`
- `missedThisSession`, the "mastered" badge and the "streak reset" badge are removed. No
  learner-facing text in `js/practice.js` says "mastery", "mastered" or "streak".

### Removing the old code
- `js/progress.js`: remove `MASTERY_STREAK`, `MASTERY_DAYS`, `isMastered`, `cellStatus` and
  `groupMastered` (nothing uses them after this slice). `isScored` stays. The `streak`
  field stays in the saved record and keeps being updated.
- `style.css`: remove `.reset-tag` and the unused `--sq-learning` and `--sq-mastered`
  variables from all three theme blocks (#65). `.mastered-tag` stays (the home screen's
  "✓ tense" badge uses it).

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs (remove the tests of the functions this brief removes, and say which)
- test/session.test.mjs
- test/home-levels.test.mjs (its guard that `.reset-tag` stays is no longer true)
- test/summary-levels.test.mjs (new: checks made by reading js/practice.js and style.css)
- test/american-english.test.mjs (only if this brief makes one of its assertions untrue)
### Code (builder)
- js/progress.js
- js/session.js
- js/practice.js
- style.css
### Read only (for reference)
- js/picker.js, js/trail.js, SPEC.md §8, docs/decisions/0022-levels-per-form.md

## Out of scope
- The "Giving you trouble" list (2-07) and the guardrail (2-08).
- Changing what is graded, recorded or retried; the look-back trail.
- The other columns' wording (`✓ first try`, `✓ on retry`, `✗`, `almost`).

## How it will be judged
1. `levelChanges`: empty for no change; `↑ from <old name>` for a gain; `↓ from <old name>`
   for a drop; `slipping` and `no longer slipping` as described; a gain together with new
   slipping gives both, in that order; works when `before` is a blank record.
2. `lookedUpNote`: the five cases in Facts, plus an empty list giving `null`.
3. `tallyDiscriminate`: looked-up taps land only in the `lookedUp` bucket; taps without the
   flag are tallied exactly as before; the existing tests of it still pass unchanged or
   with `lookedUp: { right: 0, total: 0 }` added to their expected values.
4. js/practice.js (read from the source): the heading `Level`; uses `levelChanges`,
   `lookedUpNote`, `formLabel`, `topLevel`; taps carry `lookedUp`; no `missedThisSession`,
   `cellStatus`, `streak reset` or `mastered-tag`; the new explanatory line word for word;
   no quoted learner-facing text containing "mastery", "mastered" or "streak".
5. The #40 case, read from the code: a cell whose first Transfer try was looked up and
   wrong and whose retry was right without looking shows `looked up on the first try`.
6. js/progress.js no longer exports `MASTERY_STREAK`, `MASTERY_DAYS`, `isMastered`,
   `cellStatus` or `groupMastered`; `isScored` is still exported; no other file imports the
   removed names.
7. style.css has no `.reset-tag`, no `--sq-learning` and no `--sq-mastered`; `.mastered-tag`
   is still there; there are styles for the good-news and the warning level tags.
8. The whole suite passes (`node --test`); `node --check js/practice.js` passes;
   `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In a browser at phone size on the local server, in a profile with no saved progress: run a
  short session (two forms, all steps) with one deliberate miss and one answer given after
  opening Forms. Evidence: the summary's Level column shows level names with `↑ from New`
  (or similar) tags; no "streak" or "mastered" anywhere; the looked-up tag names the try;
  the saved value under "ancoras.progress.v2" matches (this also covers the check owed from
  slice 2-02: Meet gives level ≥ 1 and `last`; a first-try Recall level 2; a first-try
  Transfer level 3 with today in `days`; a wrong first try adds a miss; a looked-up answer
  changes nothing).

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** b62bbc5 (on stage-2)
- **Tests commit:** 59d355a. Test-writer: `levelChanges` (8) and two "old code is gone" tests
  in test/progress.test.mjs; `lookedUpNote` (3) and `tallyDiscriminate` (3 new, 1 updated)
  in test/session.test.mjs; the new test/summary-levels.test.mjs (source checks of
  js/practice.js and style.css); the `.reset-tag` guard in test/home-levels.test.mjs
  replaced. Removed from test/progress.test.mjs, as the brief removes the functions: the
  three "mastered" tests, the "existing cellStatus…" guard, one `cellStatus` assertion, and
  the named imports. Only test files changed. Lead ran `node --test`: 384 tests, 356 pass,
  28 fail, for the expected reasons (functions missing; the summary still says Progress,
  streak, mastered; the old CSS still there). Point 5 (#40) is covered by the
  `lookedUpNote([true, false])` test plus a loose source check; the lead's browser check
  covers the screen.
- **Test corrected:** 3ca53e7. The builder's code passed 383 of 384 and the builder stopped at one
  older test in test/session.test.mjs (from slice 2-02) whose last assertion required
  `missedThisSession` in `recordEvent`, which this brief removes. The lead read it and
  agreed. A fresh test-writer removed that one assertion and made the test look only at
  `recordEvent` itself; every other assertion kept. The reviewer's "tests commit" is this one.
- **Code commit:** 12c9bca. Builder: changed only js/progress.js, js/session.js, js/practice.js and
  style.css. Lead ran `node --test`: 384 tests, 384 pass, 0 fail; `node --check
  js/practice.js` OK; `node validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142
  cells covered". The builder did not open a browser.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 8 judging points met (4, 5 and 7
  by reading the code). The reviewer ran `node --test` (384/384), `node --check
  js/practice.js` and `node validate.mjs` (OK), and confirmed no test changed after the
  tests commit. One other finding: in the Discriminate column `(+N looked up)` has no space
  in front of it, so its spacing depends on the tag's margin (chore, later).
- **Checked by the lead, not the reviewer:** done 2026-12-22 in headless Chrome driven by a
  script, throwaway profile with no saved progress, local server, 412×915 touch. A session
  of vir · PPS · eu, tu, ele with all steps was played through (20 screens): all Recalls
  and the Echo right first time; Transfer *vieste* answered after opening Forms; Transfer
  *vim* deliberately wrong, then right on the second try; Transfer *veio* right first time.
  Summary rows: eu "✓ first try | ✓ first try | — | ✓ on retry | In a phrase ↑ from New";
  tu "… | ✓ first try looked up | In a phrase ↑ from New"; ele "… | ✓ first try | On its own
  ↑ from New". The explanatory line is the new one; "streak" and "master" appear nowhere on
  the page; no console errors. Saved under "ancoras.progress.v2" (the old key stayed empty):
  eu level 2, one Transfer miss dated today, `lastMiss` today; tu level 2, no events (the
  looked-up answer changed nothing); ele level 3 with today in `days`; all three have `last`
  today. This also covers the check owed from slice 2-02. Seen: the table scrolls sideways
  on a phone and the Level column starts off-screen (#68). Not checked on screen: the
  "looked up on the first try" wording (covered by its test and the reviewer's reading), the
  Discriminate column's "(+N looked up)", and the ↓ / slipping tags (they need several days).
- **Issues opened:** #68 (summary layout on phones; the reviewer's spacing finding). #65 closed (fixed here).
- **Merged as:** d997575, into `stage-2`. `node --test` 384/384 before merging.
