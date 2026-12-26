# 0023. Transfer sentences are shown before the native check

- **Date:** 2026-12-26
- **Status:** accepted (decided by Jim). Replaces one point of decision 0022 (section 6 and
  the advisor's default "hiding unchecked transfer sentences").

## Context
Decision 0022 hid any Transfer sentence still marked `needs_native_check`, so the 109
sentences added on 2026-12-24 (#13) could not be practiced until the native reviewer had
answered. Her answers have not come yet. In her first round she approved all 150 anchors
without a change, and Jim read all 109 drafts himself and found them fine.

The flag did two jobs: it hid the sentence in practice, and it told the review page which
cards are new, so the reviewer sees 109 cards and not 259.

## Decision
- The Transfer step shows a sentence from a `transfer` list whether or not it is flagged.
  `needs_native_check` no longer hides anything from learners.
- The 109 flags stay `true`. The flag now means only "not yet seen by the native reviewer",
  and the review page still opens on those cards. Jim will do the check with her later; her
  answers are imported with review-import.mjs as before, which clears each flag.
- The other choice, marking all 109 as checked, was turned down: the data would claim a
  check that has not happened, and the reviewer would lose her short list.

## Consequences
- Learners get full sentences in Transfer for every form now.
- Any Transfer sentence added in future is also shown before it is checked. Whoever adds one
  should read it with care; the validator still checks its shape and that it contains the form.
- A learner may practice a sentence the reviewer later changes. The import fixes it in place.
- The rule "don't reorder a `transfer` list while answers are out" still holds, and #13 stays
  open until her answers are imported.
