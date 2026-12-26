# Brief t-04: show Transfer sentences that are still unchecked (#13)

**Stage:** side track after Stage 2 (issue #13; decision 0023, which replaces one point of decision 0022)
**Status:** merged
**Branch:** slice/t-04-show-unchecked-transfer

## Goal
The Transfer step shows a sentence from an anchor's `transfer` list whether or not a native
speaker has checked it yet. The `needs_native_check` flag stays in the data and now only
tells the review page which cards are new; it no longer hides anything in practice.

## Facts
- Static page, plain JavaScript modules, no build step, no dependencies. Tests: `node --test`.
  American English in messages, comments and docs.
- **This slice reverses a rule built in slice t-01, on Jim's decision of 2026-12-26
  (decision 0023).** Until now an entry marked `needs_native_check: true` was never shown.
  From now on the flag is ignored by practice. So some existing tests state the old rule and
  must be rewritten to state the new one. That is the point of the slice, not a weakening.
- anchors.json has 109 Transfer entries, each `{pt, en, needs_native_check: true}`, one for
  each form that otherwise gets the bare prompt. **anchors.json is not changed by this slice:
  the 109 flags stay `true`** so the reviewer's page still opens on those cards.
- SPEC.md §4, as it now reads:
  > `transfer`: Extra gap-fill sentences for step 5. An entry is a string or `{pt, en}`. An
  > entry marked `needs_native_check: true` has not been checked by a native speaker yet; it
  > is shown to learners all the same (decision 0023), and the flag only marks it for the
  > review page.
- SPEC.md §6 step 5: "draw the sentence from another anchor that targets the same cell when
  one exists, otherwise from `transfer`; if neither exists, fall back to a bare prompt".
- `pickTransfer(cell, meet, rng)` in `js/session.js` makes that choice. Its last part today:

  ```js
  for (const a of [meet, ...cell.anchors.filter(a => a !== meet)]) {
    for (const entry of list(a.transfer)) {
      if (isObject(entry) && entry.needs_native_check) continue; // unchecked: never shown (decision 0022)
      const pt = typeof entry === 'string' ? entry : entry?.pt;
      if (has(pt)) return { source: 'transfer', pt, en: isObject(entry) ? entry.en : undefined };
    }
  }
  return { source: 'bare' };
  ```

  No other code in the app reads the flag of a Transfer entry in order to hide it
  (`js/validate.js` only checks that it is true or false; `review/` uses it for the CHECK
  cards; both stay as they are).

### What to build
1. **`pickTransfer` ignores `needs_native_check`.** The `continue` line goes. The first entry
   (Meet anchor's list first, then the cell's other anchors' lists, each in list order) whose
   Portuguese contains the cell's form as a whole word is returned, whatever its flag: `true`,
   `false`, missing, or any other value. What is returned is unchanged in shape:
   `{ source: 'transfer', pt, en }`, with no flag in it. Everything else in `pickTransfer`
   stays: another anchor of the cell still comes before any `transfer` entry, an entry that
   does not contain the form is still skipped, and with nothing usable the result is still
   `{ source: 'bare' }`. No comment may be left saying that unchecked entries are hidden.

### Tests to rewrite (test-writer)
- **test/session.test.mjs**, the block headed `// ---- t-01: an unchecked Transfer sentence is
  never shown (#13) ----`. Five of its six tests state the old rule (the ones named "…is never
  returned, so the bare prompt is used", "skips an unchecked entry and returns the checked one
  after it (same list)", "an unchecked entry on the Meet anchor loses to a checked one on
  another anchor of the cell", "unchecked entries on every anchor of the cell give the bare
  prompt", and "a truthy needs_native_check that is not true … is also treated as unchecked").
  Replace each with a test of the new rule on the same kind of data, and change the heading.
  The sixth ("needs_native_check false, a missing field and a plain string are still
  returned") stays as it is. The older test `pickTransfer: other anchor, then transfer list,
  then bare` stays as it is.
- **test/transfer-sentences.test.mjs**: the last test ("with the flags as they are, Transfer
  never offers an entry that is not marked checked") states the old rule. Replace it with
  tests on the real anchors.json **with the flags as they are in the file** (no `withFlags`).
  The file's header comment says the tests never pin a flag's value: keep to that (the new
  tests must pass whether the flags in the file are true or false). Update the header comment
  where it says "once checked". The other tests in the file stay.

## Files it may touch
### Tests (test-writer)
- test/session.test.mjs
- test/transfer-sentences.test.mjs
### Code (builder)
- js/session.js
### Read only (for reference)
- anchors.json, js/practice.js, js/validate.js, review/review-core.js, SPEC.md,
  docs/decisions/0023-show-unchecked-transfer.md

## Out of scope
- Any change to anchors.json: no flag is flipped, no sentence edited, no list reordered.
- The review page, review-import.mjs and the validator.
- Whether an unchecked *anchor* is shown (anchors were always shown; unchanged).
- Showing any "not yet checked" mark on the Transfer screen or on the Data page.
- The order: other anchor → `transfer` → bare prompt.

## How it will be judged
1. With one entry marked `needs_native_check: true` that contains the form, `pickTransfer`
   returns that entry as `{ source: 'transfer', pt, en }`, not `{ source: 'bare' }`.
2. With an unchecked entry followed by a checked one in the same list, the unchecked (first)
   one is returned: list order decides, not the flag.
3. With an unchecked entry on the Meet anchor and a checked one on another anchor of the cell
   (whose own `pt` can't be used), the Meet anchor's entry is returned.
4. An entry whose flag is some other value (`"true"`, `1`, `"false"`, `{}`) is returned too.
5. The result object has exactly the keys `source`, `pt`, `en`: the flag is not passed on.
6. Unchanged behavior still holds and is still tested: `false`, a missing field and a plain
   string are returned; an entry without the form is skipped (flagged or not); another anchor
   of the cell wins over a `transfer` entry; nothing usable gives `{ source: 'bare' }`.
7. On the real anchors.json with its flags as they are: no cell gets `{ source: 'bare' }`, and
   every cell with a single anchor gets `source: 'transfer'` with a sentence that contains
   its form exactly once.
8. No test in the two files still asserts that a flagged entry is hidden; apart from the tests
   named above, no existing test is changed, weakened or removed.
9. anchors.json is byte-for-byte unchanged, and still has 109 entries flagged `true`
   (`git diff` shows nothing for it). `node validate.mjs` is OK and `node --test` passes in full.
10. Only the files listed above are changed.

## Done or checked by the lead
- **In the browser, at phone size (412×915):** serve the branch locally and play a
  Transfer-only session on forms that used to get the bare prompt. Evidence: each shows a
  full sentence with a blank and its English, not "verb · tense · person → ____".
- **Review page:** still opens on the 109 CHECK cards of 259.
- **After the push:** the live site serves the new js/session.js.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 8e82d6f (main, 2026-12-26)
- **Tests commit:** 03c7d1b. The test-writer replaced the 6 old-rule tests (5 in
  test/session.test.mjs, 1 in test/transfer-sentences.test.mjs) with 10 tests of the new rule
  (8 and 2), and left every other test alone (lead read the diff's test names). Lead ran
  `node --test`: 492 tests, 482 pass, 10 fail, all 10 the new ones, each because `pickTransfer`
  still skips a flagged entry (bare prompt or a later sentence comes back).
- **Code commit:** d3db27c. The builder changed js/session.js only: the one `continue` line
  in `pickTransfer` is gone. Lead ran `node --test`: 492 tests, 492 pass, 0 fail;
  `node validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". Test files
  unchanged since the tests commit; anchors.json unchanged, 109 flags still true.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 10 judging points met. The
  reviewer ran `node --test` (492/492) and `node validate.mjs` (OK). One other finding: the
  start commit 5f4e466 also changed SPEC.md, DECISIONS-FOR-JIM.md and decisions 0022 and 0023,
  which the brief's file lists don't name. Those are the lead's own records of decision 0023,
  made on purpose; no issue opened.
- **Checked by the lead, not the reviewer:** 2026-12-26, Chrome at 412×915 (phone emulation,
  a separate empty browser context), the branch served locally.
  - **Transfer:** passed. A Transfer-only session of dar, trazer and querer (30 forms, every
    answer wrong twice). All 30 screens showed a full sentence with a blank and its English
    (e.g. "____ o livro ao meu irmão." / "I gave the book to my brother."); none showed the
    bare prompt; the page never scrolled sideways; the session ended on its summary.
  - **Review page:** passed. It still shows 109 cards marked CHECK.
  - **Live site after the push:** passed. About 40 seconds after the push, the live
    js/session.js was byte-for-byte the same as the merged file.
- **Issues opened:** none.
- **Merged as:** 1e38a69 (2026-12-26)
