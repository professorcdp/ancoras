# Brief 2-02: answers earn levels 0 to 4; misses and dates are saved

**Stage:** 2, learning core (SPEC.md §8; decision 0022 §1 to §3)
**Status:** merged
**Branch:** slice/2-02-levels-0-to-4 (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
Every answer now moves a form's saved level (New, Met, In a phrase, On its own, Holding) by
the rules of decision 0022, and misses and practice dates are saved per form. Meet, Recall
and Echo now reach saved progress. Nothing the learner sees changes yet.

## Facts
- SPEC.md §8 (quoted):

  | Level | Name | Earned by |
  |---|---|---|
  | 0 | New | never practiced |
  | 1 | Met | shown in Meet, or any scored answer |
  | 2 | In a phrase | Recall or Echo right on the first try, not looked up |
  | 3 | On its own | Transfer right on the first try, not looked up |
  | 4 | Holding | level 3 evidence on 3 different days, with at least 7 days between the first and the last |

  "A form's level is the highest it has earned; switched-off steps are not required."
- Decision 0022 §1 (quoted): "in Recall and Echo the phrase can hold several target forms.
  What counts for a form is the grade of **that form** inside the typed phrase, not the grade
  of the whole phrase."
- Decision 0022 §2 (quoted): "A **miss** is a wrong or "almost" answer that was not looked
  up. … only the first try of an item can be a miss (a wrong retry is the same slip, not a
  second one); in Discriminate every scored tap is its own item. Misses in any graded step
  count."
- The saved format is version 2, built in slice 2-01: see `blankRecord()` in `js/progress.js`
  (`level, streak, days, events, run, slipping, holdFrom, misses{recall, echo, discriminate,
  transfer}, missDates, last, lastMiss`) and `isHolding(days, from)`.
- Level 5, the `run` field and the slipping rules are later slices (2-03, 2-04): this slice
  never changes `run`, `slipping` or `holdFrom`, and never gives level 5.

### `js/progress.js` after this slice
- New export `LEVELS = ['New', 'Met', 'In a phrase', 'On its own', 'Holding', 'Contrast-proof']`.
- New export `levelOf(progress, key)`: the form's stored level (0 when there is no record).
- `applyEvent(progress, event, today)`. The event is
  `{ key, step, result, firstAttempt, counts, lookedUp }`, `step` one of `'meet'`,
  `'recall'`, `'echo'`, `'discriminate'`, `'transfer'`.
  - **Ignored** (the same progress object is returned): no string `key`; `lookedUp === true`;
    a `'discriminate'` event whose `counts` is not `true`; any other `step`.
  - Otherwise a new progress object is returned with a new record for that form. The input
    progress and its records are not changed, and the new record shares no object or list
    with the old one (`days`, `misses`, `missDates` are copied; this is issue #64).
  - Every event that is not ignored sets `last` to `today` and raises `level` to at least 1.
  - `'meet'`: nothing more.
  - `'recall'` and `'echo'`: `result` correct and `firstAttempt === true` raises `level` to
    at least 2. A first try that is not correct is a miss (below). A retry
    (`firstAttempt` not true) changes nothing more. `streak`, `days` and `events` are not
    touched by these steps.
  - `'transfer'`: `streak`, `days` and `events` exactly as today (every attempt moves
    `streak` and `events`; a correct first try adds `today` to `days`). A correct first try
    also raises `level` to at least 3, and then to at least 4 if
    `isHolding(days, holdFrom)` is true for the new `days`. A first try that is not correct
    is a miss. A retry earns no level and is never a miss.
  - `'discriminate'` with `counts === true`: `streak` and `events` exactly as today; a tap
    that is not correct is a miss (every tap is its own first try, whatever `firstAttempt` says).
  - **A miss** adds 1 to `misses[step]`, appends `today` to `missDates` (kept sorted, at most
    the latest 20), and sets `lastMiss` to `today`.
  - A level never goes down in this slice: it is the larger of the old level and what the
    event earns.
- `isScored`, `isMastered`, `cellStatus`, `groupMastered` stay and behave as today.

### `js/session.js`: one new pure function
- `answerEvent(cell, step, outcome, { firstAttempt, lookedUp })` returns the event to record
  for a typed answer: `{ key: cell.key, step, result, firstAttempt, lookedUp }`.
  - For `'transfer'`, `result` is `outcome.result`.
  - For `'recall'` and `'echo'`, `outcome` is what `gradePhrase` (js/grade.js) returns:
    `{ result, missing, forms: [{ form, grade }] }`. `result` is the `grade` of the entry
    whose `form` equals `cell.form` (compared after NFC normalizing and lowercasing); if
    there is no such entry, `outcome.result`.
  - Example: the phrase's targets are *vim* and *vi*, the learner types *vim* right and
    *vi* wrong. For the cell whose form is *vim* the event's result is `'correct'`; for the
    cell whose form is *vi* it is `'wrong'`.

### `js/practice.js` (thin glue; read it first)
- Each time a Meet screen is shown for a cell (function `meet`), record
  `{ key: cell.key, step: 'meet' }`. A look-back copy of a Meet screen records nothing.
- In `graded` (Recall, Echo, Transfer), build the event with `answerEvent(cell, step.key,
  outcome, { firstAttempt: item.attempt === 1, lookedUp: peeked })`.
- `recordEvent` passes every event to `progress.record` (today it drops the ones `isScored`
  refuses). `missedThisSession` keeps its present meaning: only events `isScored` accepts
  and that are not correct. What the screen shows (the verdict, the retry, the summary
  columns, which still use the whole-phrase result) does not change.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs (change existing assertions this brief makes untrue, and say which)
- test/session.test.mjs
### Code (builder)
- js/progress.js
- js/session.js
- js/practice.js
### Read only (for reference)
- js/grade.js, js/store.js, js/picker.js
- SPEC.md §8, docs/decisions/0022-levels-per-form.md

## Out of scope
- Slipping, dropping a level, `holdFrom` (slice 2-03). Level 5 and `run` (slice 2-04).
- The grid, the summary, and the texts that still say "mastery" or "Progress is recorded in
  Discriminate and Transfer" (slices 2-05, 2-06).
- Changing `isScored`.

## How it will be judged
1. `LEVELS` has the six names in order; `levelOf` gives 0 for an unknown form and the stored
   level otherwise.
2. A `'meet'` event on a new form gives level 1 and `last` = today, with `streak`, `days`,
   `events`, `misses` unchanged.
3. Recall and Echo: a correct first try gives level 2; a correct retry does not; a wrong or
   "almost" first try gives level 1, adds one miss for that step, one `missDates` entry and
   `lastMiss`; a wrong retry adds no miss. Neither step changes `streak`, `days` or `events`.
4. Transfer: a correct first try gives level 3 and adds the day; a correct retry gives only
   level 1; a wrong first try is one miss for `transfer`; `streak`, `days`, `events` move
   exactly as before this slice.
5. Holding: correct first-try Transfers on three dates spanning 7 or more days give level 4
   on the third; three dates spanning 6 days leave level 3; with `holdFrom` set, only days
   after it count.
6. Discriminate: a counting tap gives level 1 and moves `streak` and `events` as before; a
   wrong counting tap is one miss for `discriminate` even when `firstAttempt` is absent; a
   tap with `counts` not true changes nothing.
7. A looked-up event of any step, an event without a key, and an unknown step return the
   same progress object.
8. A level never goes down: a form at level 4 that gets a Meet event, a wrong Recall or a
   wrong Transfer is still level 4 (and the miss is recorded).
9. `missDates` keeps at most the latest 20 entries after many misses.
10. The input progress is unchanged after any event, including a miss, and the new record's
    `days`, `misses` and `missDates` are not the same objects as the old record's (#64).
11. `run`, `slipping` and `holdFrom` are never changed, and no event gives level 5.
12. `answerEvent`: for Transfer it carries `outcome.result`; for Recall and Echo it carries
    the grade of the cell's own form (the two-form example in Facts, both ways; a form that
    differs only by capital letters still matches); with no matching entry it falls back to
    `outcome.result`; `firstAttempt` and `lookedUp` are carried over.
13. `js/practice.js` records a `'meet'` event in `meet`, uses `answerEvent`, and no longer
    drops events before `progress.record` (checked by reading the source, as the existing
    tests for that file do).
14. The whole suite passes (`node --test`), and `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- `node --check js/practice.js` passes (no test loads that file, #63).
- In a browser at phone size on the local server, in a profile with no saved progress: run a
  short session (one verb, all steps) and read the saved value under "ancoras.progress.v2".
  Evidence: a form shown in Meet has level ≥ 1 and `last` set; a correct first-try Recall
  gives level 2; a correct first-try Transfer gives level 3 with today in `days`; a wrong
  first try adds a miss; a looked-up answer changes nothing. If the browser tool is not
  available, this check moves to the stage exit and the Record says so.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** a698608 (on stage-2)
- **Tests commit:** e666a08. Test-writer: 39 new tests (progress rules in
  test/progress.test.mjs; `answerEvent` and two source checks of js/practice.js in
  test/session.test.mjs); one old test narrowed ("Recall, Echo … never touch progress" is no
  longer true; the Discriminate part and the `isScored` checks are kept). Only the two test
  files changed. Lead ran `node --test`: 264 tests, 228 pass, 36 fail, for the expected
  reasons (`LEVELS`, `levelOf`, `answerEvent` missing; Meet/Recall/Echo events ignored; no
  level, miss or date recorded). Four new tests pass already and are guards for behavior
  that must stay (non-counting taps, looked-up events, old `cellStatus`). The test-writer
  read "a retry changes nothing more" as: a retry still sets `last` and level 1, which is
  what the brief's "every event that is not ignored" line says.
- **Tests corrected:** 8abe91b. The builder's code passed 262 of 264 and the builder stopped at two
  tests that contradicted the brief (it did not touch them). The lead read both and agreed:
  (1) the 2-01 test "applyEvent on version 2 keeps the other fields…" still expected `last`
  unchanged and no miss after a wrong tap; (2) the #64 blank-record test read the wrong
  form, so it compared against an empty record. A fresh test-writer corrected only those two
  tests in test/progress.test.mjs (the first now also checks `missDates`, `lastMiss`, `run`,
  `slipping`, `holdFrom`; nothing weakened). The reviewer's "tests commit" is this one.
- **Code commit:** e4263ef. Builder: changed only js/progress.js, js/session.js, js/practice.js.
  Lead ran `node --test`: 264 tests, 264 pass, 0 fail; `node --check js/practice.js` OK;
  `node validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered".
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings; all 14
  judging points met. The reviewer ran `node --test` (264/264), `node validate.mjs` (OK) and
  `node --check js/practice.js` (OK), confirmed the code commit did not touch the tests, and
  judged the two corrected tests stricter than before, not weaker.
- **Checked by the lead, not the reviewer:** `node --check js/practice.js` passes. **The
  browser check was not done:** the browser tool would not connect (two tries on 2026-12-21,
  one on 2026-12-22). As the brief allows, it moves to the stage exit: run a short session
  and read the saved value (Meet gives level ≥ 1 and `last`; first-try Recall level 2;
  first-try Transfer level 3 with today in `days`; a wrong first try adds a miss; a
  looked-up answer changes nothing).
- **Issues opened:** none. #64 (from slice 2-01) is fixed here and closed.
- **Merged as:** 32659d8, into `stage-2`. `node --test` 264/264 before merging.
