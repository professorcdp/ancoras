# Brief 1-02: Discriminate runs only when both verbs of a pair are in the session

**Stage:** 1, quick fixes (decision 0020)
**Status:** merged
**Branch:** slice/1-02-discriminate-needs-both-verbs

## Goal
A session that has only one verb of a confusable pair (say only *vir*) no longer gets a
Discriminate step. Discriminate appears only for cells whose verb and its confusable partner
are both in the session. Issue #45, decision 0017 (amends 0008).

## Facts
- SPEC §6 step 4, as amended: "**Discriminate.** Only for a cell whose verb and at least one
  verb of its confusion set are both in the session (decision 0017, amending 0008); a session
  with only one verb of a pair skips this step."
- Decision 0017: "Discriminate runs for a cell only when its verb **and at least one verb of
  its confusion set** are both in the session. "In the session" means the verb has at least
  one cell in it. The items are built only from the set's verbs that are in the session.
  Everything else in 0008 (the two kinds of item, what counts toward mastery, about 5 items
  per cell) is unchanged."
- Today, in `js/session.js`, `discriminateItemsFor(data, cell, rng = Math.random)` builds
  `set = [cell.verb, ...confusion_set]` from the data alone and returns up to
  `DISCRIMINATE_ITEMS` (5) items. It is called from `prepareCells(data, cells, rng)` (used by
  `screenCount`, which the picker uses for the screen count and for `startBlocker`) and
  directly from `startSession` in `js/practice.js` (`discriminate: discriminateItemsFor(data, cell)`).
  `planPhases` leaves the Discriminate phase out when no cell has items, and the summary
  already shows "—" for a cell with no Discriminate taps. Those need no change.
- **New rule, exactly:**
  - New export in `js/session.js`: `sessionVerbsOf(cells)` returns the distinct `verb` values
    of a list of cells, in first-seen order; anything that is not an array gives `[]`.
  - `discriminateItemsFor(data, cell, rng = Math.random, sessionVerbs)` gets a fourth
    parameter. The set becomes `cell.verb` plus those verbs of its `confusion_set` that are
    in `sessionVerbs` (and exist in the data). If fewer than two verbs remain, it returns
    `[]`. If `sessionVerbs` is not an array, it returns `[]` (a call that forgets to pass it
    fails safe: no Discriminate). Everything after the set is built works as now, so options
    and "which verb?" forms only ever come from verbs in the session.
  - `prepareCells(data, cells, rng)` passes `sessionVerbsOf(cells)`. Its signature does not
    change, so `screenCount` and the picker follow without changes.
  - `startSession` in `js/practice.js` passes `sessionVerbsOf` of the cells it built with
    `buildCells(data, selection).cells`.
  - The `startBlocker` no-screens message changes its last clause only. New full text:
    `(nothing to practice: none of these cells has the chosen steps — Echo needs a question-and-answer anchor, Discriminate both verbs of a confusable pair)`
- Real data (`anchors.json`): the pairs are vir+ver, ir+ser, ter+estar, pôr+poder; every
  confusion set has exactly one verb. Persons: eu, tu, ele, nós, eles; tenses: pres, pps.
  ir/ser PPS cells get no items even together (identical forms; decision 0008), and that
  stays true.
- Existing tests in `test/session.test.mjs` call `discriminateItemsFor(data, cell, rng)`
  with three arguments; under the new rule those calls return `[]`, so those tests must pass
  the session's verbs. Their expectations for a full pair must not change.
- Run the tests with `node --test` in the project folder. No dependencies.

## Files it may touch
### Tests (test-writer)
- `test/session.test.mjs`
### Code (builder)
- `js/session.js`
- `js/practice.js` (only the call that builds the plan's `discriminate` items, and the import)
### Read only (for reference)
- `docs/decisions/0008-discriminate-item-design.md`, `docs/decisions/0017-discriminate-needs-both-verbs.md`
- `js/picker.js` (uses `screenCount` and `startBlocker`; must not need a change)
- `anchors.json`

## Out of scope
- Any change to the kinds of item, the number of items, `counts`, the tally, or mastery.
- Requiring the partner to have a cell at the same tense and person: "in the session" is
  about the verb, as decision 0017 says.
- The Forms panel (brief 1-03). Making `practice.js` use `prepareCells` (#36).
- Any picker change (e.g. greying out the Discriminate box).

## How it will be judged
1. `sessionVerbsOf([{verb:'vir'},{verb:'ver'},{verb:'vir'}])` is `['vir','ver']`;
   `sessionVerbsOf(undefined)` is `[]`.
2. On the real data, for every vir cell: `discriminateItemsFor(data, cell, rng, ['vir'])` is
   `[]`; with `['vir','ver']` it gives the same items as before this slice (5 items for
   `vir.pres.tu`, two options each).
3. `discriminateItemsFor(data, cell, rng)` with no fourth argument, or with a non-array,
   returns `[]`.
4. Two verbs from different pairs do not trigger it: with session verbs `['vir','ir']`, no
   vir cell and no ir cell gets items.
5. In a session of ter + estar + vir, the ter and estar cells get items and the vir cells
   get none (through `prepareCells` on cells built by `buildCells`).
6. With a made-up data set where verb `a` has `confusion_set: ['b','c']` and the session is
   `['a','b']`, every item's options come only from `a` and `b` (infinitives or their
   forms); nothing from `c` appears as an option or as a shown form.
7. `screenCount` on the real data: a vir-only selection (all tenses and persons) with steps
   `['discriminate']` is 0; the existing vir+ver figures are unchanged.
8. `planPhases(prepareCells(data, virOnlyCells))` has no `discriminate` phase;
   for vir+ver it has one.
9. The `startBlocker` no-screens message is exactly the new text above.
10. `js/practice.js` imports `sessionVerbsOf` and passes it into its `discriminateItemsFor`
    call (a source-text test is acceptable here, since practice.js needs a DOM).
11. Every Discriminate test that existed before still asserts what it asserted, changed only
    by passing the session's verbs. `node --test` passes in full; `node validate.mjs` OK.

## Done or checked by the lead
- In Chrome at phone size (412×915), local server, separate browser profile:
  (a) a vir-only session with all steps has no Discriminate screens and the summary's
  Discriminate column shows "—"; (b) a vir+ver session has Discriminate screens;
  (c) vir only with Discriminate as the only step: Start is off and the new message shows.
  Evidence: what was seen, written in the Record.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 4692fc3
- **Tests commit:** 6ccf05d. Test-writer: 10 new tests and one extended test (startBlocker's exact
  message) in test/session.test.mjs; existing Discriminate tests changed only to pass the
  session's verbs (helpers `itemsFor`, `itemsOf`, the `vimos` check, the interleave test).
  Lead ran `node --test`: 155 tests, 144 pass, 11 fail, all the new ones, e.g.
  `✖ sessionVerbsOf: distinct verbs in first-seen order`, `✖ Discriminate: with only vir in the
  session, no vir cell gets items`, `✖ screenCount: vir alone with only Discriminate is 0`
  (got 50). Only test/session.test.mjs changed.
- **Code commit:** 95f8c06. Builder changed js/session.js and js/practice.js, first try. One thing
  beyond the brief's wording: a "which form?" item's `answer` is now looked up from the data
  (`formAt(cell.verb)`) instead of `cell.form`, because a test's made-up cell has no `form`;
  for real cells the two are the same value (`buildCells` sets `form` from that same lookup).
  Lead ran `node --test`: 155 tests, 155 pass, 0 fail; `node validate.mjs`: "anchors.json OK".
  Test file unchanged since the tests commit.
- **Reviewer verdict:** PASS, first round (2026-12-20). No blocking items. All 11 points met. The
  reviewer compared old and new `discriminateItemsFor` output for every cell of every real
  pair over 10 seeds (800 comparisons, 0 differences), so the `formAt(cell.verb)` change is
  neutral on real data. One cosmetic note, no issue needed: the comment on the practice.js
  call still says "empty: no confusion set (or no item)" and doesn't mention the new reason.
- **Checked by the lead, not the reviewer:** 2026-12-20, Chrome at 412×915 (phone, touch), local
  server, separate browser profile, page reloaded after the code commit; sessions driven
  through every screen with person eu, both tenses, all steps. (a) vir only: "2 cells · ~8
  screens"; screens seen were Meet, Recall, Echo, Transfer only, no Discriminate; the
  summary's Discriminate column showed "—" for both cells. (b) vir+ver: "4 cells · ~35
  screens"; 20 Discriminate screens; the summary showed figures like "1/4 (+1/1 practice)".
  (c) vir only with Discriminate as the only step: Start is off, "~0 screens", with the
  message "(nothing to practice: none of these cells has the chosen steps — Echo needs a
  question-and-answer anchor, Discriminate both verbs of a confusable pair)".
- **Issues opened:** none
- **Merged as:** e1a7c16 (2026-12-20). #45 closed.
