# Brief m-01: the review tests stop depending on unchecked anchors in the real data

**Stage:** maintenance after v1 (no SPEC.md stage; follows applying the native review, #7)
**Status:** merged
**Branch:** slice/m-01-review-test-own-data

## Goal
`node --test` passes again now that every anchor in `anchors.json` has
`needs_native_check: false`. The test that broke checks the same behaviour as before, but no
longer relies on the real data still holding an unchecked anchor.

## Facts
- On 2026-12-14 the native-speaker review was applied: all 150 anchors in `anchors.json` now
  have `needs_native_check: false` (commit 65a2814). This is correct and stays.
- `test/review.test.mjs` loads the real `anchors.json` and looks anchors up with `byId`.
- The test `apply OK: clears needs_native_check only` (test/review.test.mjs, about line 66)
  takes the real anchor `poder-pres-tu-1`, applies an OK answer with `applyAnswer` from
  `review/review-core.js`, and then asserts `a.needs_native_check === true` ("input
  unchanged"). That last assertion now fails (`false !== true`) because the real anchor is no
  longer unchecked. It is the only failing test: 123 of 124 pass.
- What `applyAnswer` does for OK (review/review-core.js, about line 98): returns
  `{ status: 'applied', anchor: { ...anchor, needs_native_check: false }, reason: 'OK' }`,
  without changing the anchor it was given.
- A test that starts from an anchor whose flag is already `false` proves nothing about
  "clears the flag", so the test must start from an anchor with `needs_native_check: true`.
  Build that input inside the test, e.g. a copy of the real anchor with the flag set to true
  (`{ ...byId('poder-pres-tu-1'), needs_native_check: true }`), or a small hand-written
  anchor.
- Other tests in the same file that assert `needs_native_check` on a result (e.g. the CHANGE
  test, about line 80) must likewise start from an input with the flag `true` wherever the
  assertion is meant to show the flag being cleared; otherwise they pass without proving it.
- This slice has no builder step: no app code changes. Because the code already exists, the
  usual "show the new tests failing first" does not apply. Instead the test-writer shows the
  suite failing before the edit (1 failure) and passing after (124 of 124).

## Files it may touch
### Tests (test-writer)
- test/review.test.mjs
### Code (builder)
- None.
### Read only (for reference)
- review/review-core.js
- anchors.json

## Out of scope
- Any change to `anchors.json`, `review/`, `review-import.mjs` or other test files.
- Removing or renaming tests; adding tests for new behaviour.

## How it will be judged
1. `node --test` reports 124 tests, 124 pass, 0 fail.
2. The OK test starts from an anchor with `needs_native_check: true`, and still asserts all
   three things: status is `applied`; the result equals the input with only
   `needs_native_check` set to `false`; the input object is unchanged (its flag still `true`).
3. Every assertion in test/review.test.mjs that a result has `needs_native_check: false`
   after an applied answer starts from an input whose flag is `true`.
4. No test was deleted, skipped or weakened; the number of tests in the file is unchanged.
5. Only test/review.test.mjs changed.

## Done or checked by the lead
- None.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework

## Record
- **Started from commit:** 65a2814 (main, after applying the review; 123 of 124 tests pass)
- **Tests commit:** bc74516. Before: 123 of 124 pass, `apply OK: clears needs_native_check only` fails (false !== true). After: 124 of 124 pass (run by the lead). Two inputs changed to copies with the flag set true (OK test, CHANGE test); no test added, removed or loosened.
- **Code commit:** none (no builder step)
- **Reviewer verdict:** PASS, first round. No blocking items, no other findings. All five judging points met; the reviewer ran the suite itself (124 of 124).
- **Checked by the lead, not the reviewer:** none listed
- **Issues opened:** none (no other findings)
- **Merged as:** 6948e5a
