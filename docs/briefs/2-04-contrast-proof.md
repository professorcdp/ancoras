# Brief 2-04: level 5 (Contrast-proof), top level per form, verb+tense complete

**Stage:** 2, learning core (SPEC.md §8; decision 0022 §1)
**Status:** merged
**Branch:** slice/2-04-contrast-proof (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
A form of a confusable pair can now reach level 5, "Contrast-proof", by a run of three
correct scored Discriminate answers once it is Holding. The app can say what each form's top
level is and whether a verb+tense is complete. Nothing the learner sees changes yet.

## Facts
- SPEC.md §8 (quoted): "| 5 | Contrast-proof | pair verbs only: at level 4, and a run of 3
  correct scored Discriminate answers for that form |" and "Verbs without a partner top out
  at 4, and so does a form Discriminate can never score (the ir/ser PPS). A verb+tense is
  **complete** when every form is at its top level."
- `applyEvent(progress, event, today)` in `js/progress.js` holds the rules so far (slices
  2-02, 2-03). Read it first. The record's `run` field (whole number, 0 by default) is the
  Discriminate run; so far it is only reset to 0 when a form drops from level 5.
- A "scored Discriminate answer" is a `'discriminate'` event with `counts === true` that is
  not looked up. `applyEvent` already ignores all other Discriminate events.
- `discriminateItemsFor(data, cell, rng, sessionVerbs)` in `js/session.js` builds a cell's
  Discriminate items; each item has `counts` (true when it is about the cell's own form). It
  returns no items when the verb has no partner in `sessionVerbs`, and for the ir/ser PPS no
  items at all (the forms are identical).

### Rules to add to `applyEvent` (exact)
- New export `CONTRAST_RUN = 3`.
- A scored Discriminate answer: correct → `run = run + 1`; not correct → `run = 0`. No
  other event changes `run` (apart from the existing reset on a drop from level 5).
- After all the other rules for an event have been applied (level gains, the miss, the
  slipping rules, the run), **promotion:** if the record's level is exactly 4, its `run` is at
  least `CONTRAST_RUN`, and it is not slipping (`slipping` is null), the level becomes 5.
  This check runs on every event that is not ignored, so a form whose run was built before
  it reached level 4 becomes level 5 on the very event that makes it Holding, and a slipping
  form with a full run becomes level 5 on the event that clears the mark.
- A wrong tap on a level 5 form keeps level 5 and marks it slipping (slice 2-03) and sets
  `run` to 0; it is not promoted or demoted further by this slice.

### `js/session.js`: two new pure functions
- `topLevel(data, verb, tense, person)`: 5 when Discriminate could ask a scored question
  about that form if every verb of its confusion set were in the session, that is, when
  `discriminateItemsFor(data, cell, rng, [verb, ...its confusion_set])` gives at least one
  item with `counts === true`; otherwise 4. An unknown verb, tense or person gives 4. The
  result must not depend on chance.
- `tenseComplete(data, progress, verb, tense)`: true when the verb has at least one form in
  that tense and every one of them (the persons in `data.verbs[verb].forms[tense]`) is at
  its `topLevel` or above in `progress` (use `levelOf` from js/progress.js). Unknown verb or
  tense gives false.
- With the real `anchors.json`: `topLevel` is 5 for every present-tense form of vir, ver,
  ir, ser, ter, estar, pôr, poder and for every PPS form of vir, ver, ter, estar, pôr,
  poder (including the homograph *vimos*: vir present nós and ver PPS nós both give 5,
  because the "which form?" question is possible); it is 4 for all ten ir and ser PPS forms,
  and 4 for every form of fazer, dizer, querer, saber, trazer, dar and haver.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs (change existing assertions this brief makes untrue, and say which)
- test/session.test.mjs
### Code (builder)
- js/progress.js
- js/session.js
### Read only (for reference)
- anchors.json, js/practice.js, SPEC.md §8, docs/decisions/0022-levels-per-form.md

## Out of scope
- Showing levels, completeness or slipping anywhere (slices 2-05 to 2-07).
- Removing `streak`, `cellStatus`, `isMastered`, `groupMastered` (still used by the screens).

## How it will be judged
1. `CONTRAST_RUN` is 3. Correct scored taps raise `run` by one each; a wrong scored tap sets
   it to 0; a non-counting tap, a looked-up tap, and Meet, Recall, Echo and Transfer events
   leave `run` as it was.
2. A form at level 4 (not slipping) becomes level 5 on its third correct scored tap in a
   row, not on the second; a wrong tap in between starts the run again.
3. A form below level 4 does not become level 5 however long its run; with a run of 3
   already built, it becomes level 5 on the first-try Transfer that makes it Holding.
4. A slipping level 4 form is not promoted by a run of 3; on the later-day first-try
   Transfer that clears the mark it becomes level 5.
5. A wrong scored tap on a level 5 form keeps level 5, marks it slipping and sets `run` to
   0; a later-day miss then drops it to 4, and three new correct taps do not bring 5 back
   while it is still slipping.
6. `topLevel` with the real anchors.json gives exactly the values listed in Facts (checked
   for every form of every verb), and gives the same answer on repeated calls.
7. `topLevel` gives 4 for an unknown verb, tense or person.
8. `tenseComplete`: false with empty progress; true for a pair verb's tense only when all
   five forms are at level 5; true for ir PPS when all five are at level 4; true for fazer
   present at level 4; false when one form is one level short; true for haver (one form per
   tense) when that form is at level 4; false for an unknown verb or tense.
9. The input progress is unchanged after the new kinds of event.
10. The whole suite passes (`node --test`), and `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
None (rules only; nothing visible changes).

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** ae185e3 (on stage-2)
- **Tests commit:** c13e018. Test-writer: 17 new tests in test/progress.test.mjs and 12 in
  test/session.test.mjs; two older progress tests changed because this brief makes them
  untrue (a wrong counting tap now sets `run` to 0; "no event gives level 5" narrowed to the
  events that leave `run` alone). Only the two test files changed. Lead ran `node --test`:
  337 tests, 311 pass, 26 fail, for the expected reasons (`CONTRAST_RUN`, `topLevel`,
  `tenseComplete` missing; `run` never counted; nothing promotes to 5). Four new tests pass
  already and are guards (ignored events leave `run` alone and do not promote; input
  unchanged).
- **Code commit:** 461be3d. Builder: first try; changed only js/progress.js and js/session.js.
  Test files unchanged since the tests commit (`git diff c13e018 -- test/` is empty). Lead
  ran `node --test`: 337 tests, 337 pass, 0 fail; `node validate.mjs`: "anchors.json OK: 15
  verbs, 150 anchors, 142 cells covered".
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings; all 10
  judging points met. The reviewer ran `node --test` (337/337) and `node validate.mjs` (OK),
  confirmed the tests were not changed after the tests commit, and that the new import in
  js/session.js creates no circular import.
- **Checked by the lead, not the reviewer:** none listed (rules only). After each helper the
  lead checked which files changed and ran the whole suite.
- **Issues opened:** none.
- **Merged as:** 3853ec0, into `stage-2`. `node --test` 337/337 before merging.
