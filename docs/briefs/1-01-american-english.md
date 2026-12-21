# Brief 1-01: American English in visible text and English glosses

**Stage:** 1, quick fixes (decision 0020)
**Status:** merged
**Branch:** slice/1-01-american-english

## Goal
Everything a learner reads in English uses American spelling and wording: "Practice", not
"Practise", and seven English glosses in `anchors.json` reworded. No Portuguese changes, and
no anchor goes back to "needs native check". Issue #47, decision 0019.

## Facts
- Decision 0019: "American English in everything a learner sees: page text, messages, and
  the English glosses in `anchors.json`." and "Changing only an English gloss does not send
  an anchor back for a native check. `needs_native_check` is about the Portuguese."
- Nothing in the code sets `needs_native_check` automatically; it is a plain field on each
  anchor in `anchors.json`. Today all 150 anchors have `needs_native_check: false`. It must
  stay that way.
- **Visible text to change** (exact old → new; these are all the places found):
  - `index.html` line 27: `← Practise` → `← Practice`
  - `js/picker.js`: heading `'Practise'` → `'Practice'`; the tooltip
    `uncovered, not practised in v1` → `uncovered, not practiced in v1`
  - `js/practice.js`: button `'Practise again'` → `'Practice again'`;
    `'This one will come round again.'` → `'This one will come around again.'`
  - `js/session.js`, in `startBlocker`: `'(tick at least one step)'` →
    `'(choose at least one step)'`; and `'(nothing to practise: none of these cells has the
    ticked steps — Echo needs a question-and-answer anchor, Discriminate a verb with a
    confusion set)'` → the same sentence with `practise` → `practice` and `ticked` → `chosen`.
    Nothing else in that message changes.
- **English glosses to change in `anchors.json`** (the anchor's `en` field only; exact new
  values):
  - `ver-pps-nós-1`: `We've already seen that movie.`
  - `ir-pps-tu-1`: `Did you go to Porto over the weekend?`
  - `ser-pps-nós-1`: `We were neighbors for ten years.`
  - `estar-pps-ele-2`: `He was sick and had to stay home.`
  - `trazer-pres-eu-1`: `I'll bring the check right away.`
  - `trazer-pres-nós-1`: `We'll bring the food, you guys bring the drinks.`
  - `dar-pres-tu-1`: `Can you give me a ride?`
- `anchors.json` must keep its current formatting (one-space indentation, key order, final
  newline or lack of one) so the change shows as seven changed lines. Edit the seven lines in
  place; do not re-serialize the file.
- Code comments and test names are not visible text and are out of scope (decision 0019: old
  records are not rewritten).
- One existing test asserts the old wording: `test/session.test.mjs` (the `startBlocker`
  test) has `assert.match(none.message, /nothing to practise/)`. It must change to the new
  spelling.
- Run the tests with `node --test` and the content check with `node validate.mjs`, both in
  the project folder. No dependencies.

## Files it may touch
### Tests (test-writer)
- `test/american-english.test.mjs` (new)
- `test/session.test.mjs` (only the `startBlocker` assertions about the message wording)
### Code (builder)
- `index.html`
- `js/picker.js`
- `js/practice.js`
- `js/session.js`
- `anchors.json` (the seven `en` values only)
- `js/progress.js` (added by the lead 2026-12-20: only the word "practised" → "practiced" in the
  comment on line 8, because judging point 1 scans whole files, comments included; the same
  goes for the one comment in `js/session.js`)
### Read only (for reference)
- `docs/decisions/0019-american-english.md`
- `review/` (the review page; it has no British spelling, do not change it)

## Out of scope
- Any Portuguese text (`pt`, `turns`, target `form`s), verb glosses, rules, ids.
- Comments, test names, docs, CLAUDE.md, SPEC.md (the lead has already added the CLAUDE.md line).
- The wording about Discriminate in the `startBlocker` message (brief 1-02 changes it).
- Renaming anything in code (variables, functions, CSS classes, storage keys).

## How it will be judged
1. No file among `index.html`, `js/*.js`, `review/*.js`, `review/index.html`,
   `manifest.webmanifest` and `anchors.json` contains "practis" (any case). A test checks this.
2. `index.html` contains `← Practice`; `js/picker.js` contains the heading `'Practice'`;
   `js/practice.js` contains `'Practice again'` and `come around again`. Tests check the
   source text.
3. `startBlocker({ ok: true, cells: 1, steps: 0, screens: 0 }).message` is
   `(choose at least one step)`, and the no-screens message contains `nothing to practice`
   and `chosen steps` and does not contain `tick`.
4. Each of the seven anchors above has exactly the new `en` value given.
5. No `en` value in `anchors.json` (anchors and any `transfer` entries) contains, as whole
   words and ignoring case: `film`, `at the weekend`, `neighbours`, `ill`, `lift`, `you lot`,
   `the bill`.
6. All 150 anchors still have `needs_native_check: false`.
7. The Portuguese is unchanged: a test holds a fingerprint (SHA-256 of the JSON of every
   anchor's `id`, `kind`, `pt`, `turns`, `targets` and `established`, plus `verbs`) taken
   from the file as it is before this slice, and the file still matches it. This is a guard
   test: it passes before and after the build, and the test-writer should say so. Points 4,
   5 (partly), 1, 2 and 3 are the ones that must fail before the build.
8. `git diff` of `anchors.json` shows exactly seven changed lines, all `"en":` lines.
9. `node --test` passes in full and `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
- In Chrome at phone size (412×915), on the local server: the home heading reads "Practice";
  the Data page link reads "← Practice"; a finished session's button reads "Practice again";
  the Data page shows the seven new glosses and no "needs native check" flag. Evidence: what
  was seen, written in the Record.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 2430a23
- **Tests commit:** fb34f93. Test-writer: 8 new tests in test/american-english.test.mjs (6
  failing, 2 guards that pass before and after: all 150 anchors unchecked-flag false, and the
  Portuguese fingerprint) and one changed line in test/session.test.mjs. Lead ran `node --test`:
  145 tests, 138 pass, 7 fail, for the reasons given, e.g.
  `✖ no visible file contains "practis" in any case`, `+ '(tick at least one step)' - '(choose
  at least one step)'`, `+ "We've already seen that film." - "...that movie."`. Only the two
  test files changed. Point 8 (seven changed lines) has no test: checked with `git diff`.
- **Code commit:** ff19809. Builder changed index.html, js/picker.js, js/practice.js, js/session.js,
  js/progress.js and anchors.json. First try left one failure (a "practised" in a js/progress.js
  comment, a file the brief had not listed; the lead added it to the brief, 2nd try passed).
  Lead ran `node --test`: 145 tests, 145 pass, 0 fail; `node validate.mjs`: "anchors.json OK: 15
  verbs, 150 anchors, 142 cells covered". Test files unchanged since the tests commit.
  `git diff` of anchors.json: exactly seven changed lines, all `"en":` (point 8).
- **Reviewer verdict:** PASS, first round (2026-12-20). No blocking items, no other findings.
  All nine points met; the reviewer recomputed the Portuguese fingerprint from the starting
  commit and got the value the guard test holds; `git diff fb34f93 -- test/` empty; 145/145.
- **Checked by the lead, not the reviewer:** 2026-12-20, Chrome at 412×915 (phone, touch), local
  server, in a separate browser profile so Jim's saved progress was not touched. Home heading
  reads "Practice". Data page link reads "← Practice"; the seven anchors show the new glosses
  (movie, over the weekend, neighbors, sick, the check, you guys, a ride); 150 rows, 0 "needs
  native check" flags. A one-cell Transfer session (dar · present · eu): after a wrong answer
  the note reads "This one will come around again."; the summary's button reads "Practice
  again". No "practis" anywhere in the page text on any of these screens.
- **Issues opened:** none
- **Merged as:** 168644b (2026-12-20). #47 closed.
