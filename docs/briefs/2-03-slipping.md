# Brief 2-03: slipping after a miss; dropping a level

**Stage:** 2, learning core (SPEC.md §8; decision 0022 §2)
**Status:** merged
**Branch:** slice/2-03-slipping (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
A miss on a form that is at level 3 or above no longer goes unnoticed: the form keeps its
level and is marked "slipping". A clean Transfer on a later day clears the mark; another miss
on a later day drops the form one level. Nothing the learner sees changes yet.

## Facts
- SPEC.md §8 (quoted): "**After a miss** (wrong or "almost" on the first try, not looked up):
  a form at level 3 or above keeps its level and is marked **slipping**. A first-try correct
  Transfer on a later day clears the mark. A further miss on a later day while still
  slipping drops it one level; a dropped level is earned again with new evidence."
- Decision 0022 §2 (quoted): "it stays slipping (so each further later-day miss drops it
  again) until a later-day first-try Transfer clears it, or until it falls below level 3,
  where the mark goes. A dropped level has to be earned again with new evidence: back to 5
  needs a new run of 3; back to 4 needs three new days of level 3 evidence spanning 7 days,
  counted from after the drop; back to 3 needs one first-try Transfer. The stored days are
  never deleted."
- `applyEvent(progress, event, today)` in `js/progress.js` already decides what a **miss** is
  (slice 2-02: a first try that is not correct in Recall, Echo or Transfer; any wrong
  counting Discriminate tap; never a looked-up answer) and records it in `misses`,
  `missDates`, `lastMiss`. Read it first. The record's fields `slipping` (null or
  "YYYY-MM-DD"), `holdFrom` (null or date) and `run` exist since slice 2-01 and are unused.
- Dates are "YYYY-MM-DD" strings; "a later day" means `today > slipping` (string comparison).

### Rules to add to `applyEvent` (exact)
Let `L` be the form's level and `S` its `slipping` value **before** the event.
- **A miss when `L >= 3`:**
  - `S` is null: set `slipping = today`. The level stays `L`.
  - `S` is a date and `today > S`: the form **drops**: `level = L - 1`. Then:
    - if `L` was 5: `run = 0`;
    - if `L` was 4: `holdFrom = today`;
    - if the new level is 3 or above: `slipping = today`; otherwise `slipping = null`.
  - `S` is a date and `today <= S` (the same day): nothing more happens.
- **A miss when `L < 3`:** `slipping` is not set.
- **A correct first-try Transfer** (not looked up) when `S` is a date and `today > S`:
  `slipping = null`. On the same day as `S` the mark stays. The event still earns what it
  earned before this slice (the day, level 3, Holding via `isHolding(days, holdFrom)`).
- Nothing else clears or sets `slipping`: not Meet, not Recall or Echo however correct, not a
  Transfer retry, not a correct Discriminate tap.
- The miss is still recorded in `misses`, `missDates`, `lastMiss` exactly as before.
- `days` is never shortened.
- New export `isSlipping(progress, key)`: true when the form's `slipping` is a date.

### Worked example (dates are days of one month)
A form at level 4 with days 1, 5, 9. Day 10: wrong Transfer first try → level 4, slipping
10. Day 10 again: wrong Recall → still level 4, slipping 10 (same day). Day 12: wrong
Discriminate tap → level 3, slipping 12, holdFrom 12. Day 13: correct first-try Transfer →
slipping null, level 3, days 1, 5, 9, 13 (only day 13 is after holdFrom, so not Holding).
Days 15 and 20, correct first-try Transfers → on day 20 days after holdFrom are 13, 15, 20,
spanning 7: level 4 again.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs (change existing assertions this brief makes untrue, and say which)
### Code (builder)
- js/progress.js
### Read only (for reference)
- js/store.js, js/practice.js, SPEC.md §8, docs/decisions/0022-levels-per-form.md

## Out of scope
- Level 5 and counting the `run` (slice 2-04). This slice only resets `run` to 0 on a drop
  from level 5; tests may start from a stored record at level 5.
- Showing slipping anywhere (slices 2-05 to 2-07).

## How it will be judged
1. A miss in each of Recall, Echo, Transfer (first try) and a wrong counting Discriminate tap,
   on a form at level 3, 4 or 5 that is not slipping, keeps the level and sets `slipping` to
   today.
2. A miss on a form at level 0, 1 or 2 does not set `slipping`.
3. A second miss on the same day as the mark changes neither the level nor the mark (the
   miss is still counted in `misses`).
4. A miss on a later day while slipping drops one level: 5 → 4 with `run` 0 and `slipping` =
   that day; 4 → 3 with `holdFrom` = that day and `slipping` = that day; 3 → 2 with
   `slipping` null.
5. Two more later-day misses after the first mark take a level 4 form to 3 and then to 2.
6. A correct first-try Transfer on a later day clears the mark; on the same day it does not.
7. Meet, a correct first-try Recall or Echo, a correct Transfer retry, a correct
   Discriminate tap and any looked-up answer leave the mark as it is.
8. A wrong retry (Recall, Echo or Transfer) neither marks nor drops.
9. After a drop from 4, Holding counts only days after `holdFrom`: the worked example in
   Facts holds step by step, and `days` is never shortened.
10. After a drop from 3 to 2, one correct first-try Transfer gives level 3 again.
11. `isSlipping` is true only when the mark is set; false for an unknown form.
12. The input progress is unchanged after every kind of event above.
13. The whole suite passes (`node --test`), and `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
None (rules only; nothing visible changes).

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** f7e615d (on stage-2)
- **Tests commit:** 20dc8d7. Test-writer: 44 new tests in test/progress.test.mjs, and three
  existing tests changed because this brief makes them untrue (each marked "Changed by brief
  2-03": a later-day Transfer now clears a mark; "a level never goes down" and "slipping is
  never changed" are no longer true and were narrowed to one day of events). Only that file
  changed. Lead ran `node --test`: 308 tests, 283 pass, 25 fail, for the expected reasons
  (`slipping` never set, the level never drops, `isSlipping` missing). The new tests that
  pass already are guards (no mark below level 3, looked-up answers, wrong retries, input
  unchanged).
- **Code commit:** 87631ef. Builder: first try; changed only js/progress.js. Test file
  unchanged since the tests commit (`git diff 20dc8d7 -- test/` is empty). Lead ran
  `node --test`: 308 tests, 308 pass, 0 fail; `node validate.mjs`: "anchors.json OK: 15
  verbs, 150 anchors, 142 cells covered".
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings; all 13
  judging points met. The reviewer ran `node --test` (308/308) and `node validate.mjs` (OK),
  confirmed the tests were not changed after the tests commit, and judged the three changed
  older tests necessary and not weakened.
- **Checked by the lead, not the reviewer:** none listed (rules only). After each helper the
  lead checked which files changed and ran the whole suite.
- **Issues opened:** none.
- **Merged as:** 9c96612, into `stage-2`. `node --test` 308/308 before merging.
