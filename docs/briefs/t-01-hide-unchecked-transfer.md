# Brief t-01: hide unchecked Transfer sentences, and validate them (#13)

**Stage:** side track of Stage 2 (decision 0022, section 6; issue #13), first of three slices
**Status:** merged
**Branch:** slice/t-01-hide-unchecked-transfer

## Goal
A Transfer sentence that a native speaker has not checked is never shown to a learner: the app
moves on to a checked one, or to the bare prompt. And `node validate.mjs` (and the page's
banner) reports a badly written Transfer sentence.

## Facts
- Static page, plain JavaScript modules, no build step, no dependencies. Tests: `node --test`.
  American English in messages, comments and docs.
- Every anchor in `anchors.json` has a `transfer` list. All 150 are empty today; a later slice
  (T-03) fills them. SPEC.md §4 says of the field:
  > Extra gap-fill sentences for step 5 (empty until #13). An entry is a string or
  > `{pt, en}`; an entry marked `needs_native_check: true` is never shown to learners
  > (decision 0022).
- SPEC.md §6 step 5: "In v1, draw the sentence from another anchor that targets the same cell
  when one exists, otherwise from `transfer`; if neither exists, fall back to a bare prompt".
- Decision 0022 §6: "an unchecked transfer sentence is never shown to learners (the bare prompt
  stays until it is checked)."
- `pickTransfer(cell, meet, rng)` in `js/session.js` (about line 164) makes that choice. Its
  last part loops over the Meet anchor's `transfer` entries, then the cell's other anchors',
  and returns the first one whose text contains the cell's form as a whole word:

  ```js
  for (const a of [meet, ...cell.anchors.filter(a => a !== meet)]) {
    for (const entry of list(a.transfer)) {
      const pt = typeof entry === 'string' ? entry : entry?.pt;
      if (has(pt)) return { source: 'transfer', pt, en: isObject(entry) ? entry.en : undefined };
    }
  }
  return { source: 'bare' };
  ```

  It ignores `needs_native_check` today.
- `validate(data)` in `js/validate.js` returns `{ problems, covered, stats }`; each problem is
  `{ ref, msg }`, added with `add(ref, msg)`. For anchors `ref` is `` `anchor ${a.id}` ``. It
  never throws on malformed data. It does not look at `transfer` today. `isObject(x)` and
  `containsForm(text, form)` (whole word, case-insensitive, accents count) are in the same
  file. Note that the per-anchor function returns early when `targets` is not a list.

### What to build
1. **`pickTransfer` skips unchecked entries.** An object entry whose `needs_native_check` is
   anything truthy is skipped, as if it were not in the list. An entry without the field, or
   with `false`, is used as before, and so is a plain string. The search goes on to the next
   entry and the next anchor, and ends at `{ source: 'bare' }`. What it returns is unchanged.
2. **The validator checks each anchor's `transfer`.** All problems use the anchor's own `ref`;
   `N` is the entry's position in the list, counting from 1. The messages, word for word:
   - `transfer` is present but not a list: `"transfer" is not a list` (`null` counts as
     present). A missing `transfer` is fine.
   - an entry that is neither a string nor a plain object: `transfer #N is not a string or an object`
   - no Portuguese (an empty or blank string entry; or an object whose `pt` is missing, not a
     string, or blank): `transfer #N has no pt`
   - an object whose `en` is missing, not a string, or blank: `transfer #N has no en`. String
     entries have no English and are not reported for it.
   - an object that has `needs_native_check` and its value is not `true` or `false`:
     `transfer #N needs_native_check is not true or false`
   - Portuguese that contains none of the anchor's target forms as a whole word:
     `transfer #N "<pt>" contains none of the anchor's target forms`. Only checked when the
     entry has Portuguese and the anchor has at least one target with a non-empty string form.
   One entry can have several problems; report each one. An anchor whose `targets` is missing
   or not a list still has the other transfer checks made. Never throw.

## Files it may touch
### Tests (test-writer)
- test/session.test.mjs
- test/validate.test.mjs
### Code (builder)
- js/session.js
- js/validate.js
### Read only (for reference)
- anchors.json, js/practice.js, SPEC.md

## Out of scope
- Writing any Transfer sentence, or any change to anchors.json (T-03).
- The review page and review-import.mjs (T-02).
- The order anchors → `transfer` → bare prompt. Whether an unchecked *anchor* is shown.
- The validator's one-line summary and its `stats`.

## How it will be judged
1. With one entry marked `needs_native_check: true` that contains the form, `pickTransfer`
   returns `{ source: 'bare' }`.
2. With an unchecked entry followed by a checked one (in the same list, and also in another
   anchor of the cell whose own `pt` can't be used), it returns the checked one.
3. An entry with `needs_native_check: false`, one without the field, and a plain string are
   still returned, with the same result as before.
4. An entry whose `needs_native_check` is a truthy value other than `true` (e.g. `"true"`) is
   not returned.
5. Each of the six messages above is reported, word for word, for data that deserves it, with
   the right entry number and `ref`; and not for valid entries (a string, `{pt, en}`, and
   `{pt, en, needs_native_check: true}` or `false`), an empty list, or a missing `transfer`.
6. The form check follows `containsForm`: a capitalized form counts, a form inside a longer word
   or without its accent does not; in an anchor with two targets, either form is enough.
7. Malformed entries (null, numbers, lists) never make `validate` throw.
8. The real anchors.json passes: `node validate.mjs` is OK. `node --test` passes in full, and no
   existing test is weakened or removed.
9. Only the files listed above are changed.

## Done or checked by the lead
- **In the browser:** on a throwaway copy of the site (outside the repo) whose anchors.json has
  one unchecked and one checked Transfer sentence, play Transfer in headless Chrome. Evidence:
  the checked sentence appears with a blank, the unchecked one never does and its form gets the
  bare prompt.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 9a6d975 (main, 2026-12-24)
- **Tests commit:** 4bf6923. The test-writer added 19 tests (6 in test/session.test.mjs, 13 in
  test/validate.test.mjs; its report said 22, the lead counted 19). Lead ran `node --test`:
  464 tests, 448 pass, 16 fail: 5 `pickTransfer:` tests get the unchecked sentence back; 11
  `transfer:` tests get no problem where one is expected. The other 3 new tests pass already
  and guard behavior that must stay. No existing test changed.
- **Code commit:** fe9b488. The builder changed js/session.js (one line in `pickTransfer`) and
  js/validate.js (the `transfer` checks, made before the early return on bad `targets`). Lead
  ran `node --test`: 464 tests, 464 pass, 0 fail; `node validate.mjs`: "anchors.json OK: 15
  verbs, 150 anchors, 142 cells covered". Test files unchanged since the tests commit.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 9 judging points met. The reviewer
  ran `node --test` (464/464) and `node validate.mjs` (OK), and found no other way for an
  unchecked sentence to reach the screen. One other finding: `transfer: null` is handled
  correctly but has no test (chore, later).
- **Checked by the lead, not the reviewer:** passed, 2026-12-24, headless Chrome at 412×915 on
  a throwaway copy of the site with two made-up sentences: a checked one on dar · present ·
  eu, an unchecked one on dar · present · tu. A Transfer-only session of the two forms, all
  answers wrong: eu showed "Eu ____ uma ajuda amanhã." with its English, both tries; tu
  showed the bare prompt "dar · present · tu → ____", both tries; the unchecked sentence and
  its English were never on screen, including the feedback after a miss. Control: with the
  flag set to false the same script does see that sentence.
- **Issues opened:** #71 (chore, later): a test for `transfer: null`.
- **Merged as:** 76a2eab (2026-12-24)
