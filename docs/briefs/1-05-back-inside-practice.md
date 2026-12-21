# Brief 1-05: A Back control inside practice steps

**Stage:** 1, quick fixes (decision 0020)
**Status:** merged
**Branch:** slice/1-05-back-inside-practice

## Goal
During a session, a "‹ Back" button re-shows the previous screen as it was left (read-only)
and plays its audio again; the learner can go further back and come forward again to the
live screen, which is exactly as they left it. Nothing is re-graded and progress is not
affected. Issue #49, decision 0021.

## Facts
- Decision 0021, in full, is the design: read `docs/decisions/0021-look-back-inside-practice.md`.
- `js/practice.js`, `startSession(...)`: every screen is drawn by `show(...children)`, which
  calls `stop()` (audio), replaces `#practice`'s children with a top bar (`.practice-top`:
  "← End session" and the "Forms" button) plus the screen's children, and scrolls to the top.
  Screens: `meet` (plays its anchor with `speak(spokenPhrase(cell.meet))`), the three graded
  steps through `graded(step, …)` (Recall, Echo, Transfer; after an answer the feedback has
  a Play button for `step.spoken(cell)`), `discriminate` (no audio; after a **correct** tap it
  moves on by itself after `AUTO_ADVANCE_MS` = 600 ms with
  `setTimeout(() => { if (buttons[0].isConnected) advance(); }, …)`), and `summary`.
  Each screen calls `setFocus(cells, onPeek)`: `onPeek()` marks the unanswered attempt as
  looked up (decision 0015) and is what the Forms button calls before opening the panel.
  `speak(text)` and `stop()` come from `js/audio.js`.
- **New pure module `js/trail.js`** (no DOM, no imports from DOM modules). A trail is a plain
  object `{ records: [...], at: null | number }`; `at` is `null` on the live screen, else the
  index of the record being looked at. A record is `{ keys, audio, ... }`: `keys` is an
  array of cell keys (strings like `"vir.pps.eu"`) the screen showed; `audio` is the text to
  speak or `null`; other fields (e.g. the saved page nodes) are carried along untouched. No
  function may change its arguments. Exports:
  - `emptyTrail()` → `{ records: [], at: null }`.
  - `trailPush(trail, record)` → a new trail with `record` added at the end; `at` unchanged.
  - `trailBack(trail)` → from live (`at` null) with records: `at` = last index; from
    `at` > 0: `at - 1`; from `at` 0, or with no records: the trail unchanged in value.
  - `trailForward(trail)` → from `at` below the last index: `at + 1`; from the last index:
    `at` null (the live screen); from live: unchanged in value.
  - `trailReturn(trail)` → `at` null, whatever it was.
  - `trailView(trail)` → `null` on the live screen; else
    `{ record, index, total, canBack }` with `index` = `at`, `total` = number of records,
    `canBack` = `index > 0`.
  - `canLookBack(trail)` → true when there are records and (`at` is null or `at` > 0).
  - `lookBackPeeks(record, keys)` → true when `record.keys` and `keys` share at least one
    string; false if either is missing, not an array, or empty.
- **Behaviour in `js/practice.js`:**
  - When a live screen is replaced by the next live screen, a record of the screen being
    left is pushed: a read-only copy of what it showed (the step line, the card, the typed
    answer, the feedback), its `keys`, and its `audio`. Keys: the session cell's key plus
    the keys of every target cell that screen showed (Meet and Recall: the Meet anchor's
    targets; Echo: the echo anchor's targets; Transfer: the cell, plus the Meet anchor's
    targets only when the answer was a miss (wrong or almost), because only then is the hint
    with that anchor shown (corrected by the lead 2026-12-20, see Rework); Discriminate: the item's `key`). Audio:
    Meet → the anchor phrase it played; Recall, Echo, Transfer → `step.spoken(cell)`;
    Discriminate → `null`.
  - The top bar gets a third button between the other two: text `‹ Back`, `aria-label`
    "Back to the previous screen", disabled when `canLookBack` is false. It is not shown on
    the summary.
  - Pressing it shows the previous record: the top bar, then a look-back bar, then the
    copy. The look-back bar holds: the text `Looking back · N of M` (N = `index + 1`,
    M = `total`); a `‹ Back` button (disabled when `canBack` is false); a `▶ Play` button
    with class `play` that speaks the record's audio (left out when `audio` is null); and a
    `Forward ›` button (`trailForward`: the next record, or the live screen after the last).
  - Showing a record calls `stop()`, then `speak(record.audio)` when it is not null. (Audio
    is silent anyway when there is no pt-PT voice; `speak` handles that.)
  - In a copy nothing can be typed, tapped or graded: its inputs and buttons are disabled
    (its own Play and Next buttons may be removed instead). Looking back never calls
    `recordEvent`, never touches `results`, `taps` or the queue.
  - Coming forward to the live screen puts back the very same live screen: the same
    elements with their handlers, a half-typed answer intact, and keyboard focus in the
    answer box (or on Next if the item is already answered). It calls `stop()` and does not
    replay the live screen's audio.
  - The peek rule (decision 0021): if, while an attempt is pending, the learner views a
    record for which `lookBackPeeks(record, [key of the pending cell or item])` is true,
    the pending attempt is marked looked up by calling the screen's existing `onPeek` (the
    same thing the Forms button does). Viewing records about other cells calls nothing.
  - A correct Discriminate tap must never strand the learner: the `‹ Back` button must be
    unusable from that tap until the next item is showing (for example disabled for those
    600 ms), so the auto-advance always happens on a connected screen.
  - "← End session" and the Forms button keep working while looking back, as on the live
    screen. Leaving the session from a look-back works as from the live screen.
- **Style (`style.css`):** the look-back bar must be clearly different from a live screen
  (so the learner knows the copy cannot be answered) in both light and dark themes, using
  the existing color variables; the three top-bar buttons must fit on one line at 412px.
- `js/main.js` and the browser-history handling are not changed (decision 0021).
- Run the tests with `node --test` in the project folder. No dependencies.

## Files it may touch
### Tests (test-writer)
- `test/trail.test.mjs` (new)
### Code (builder)
- `js/trail.js` (new)
- `js/practice.js`
- `style.css` (rules for the Back button and the look-back bar only)
### Read only (for reference)
- `docs/decisions/0021-look-back-inside-practice.md`, `docs/decisions/0015-forms-reference-peeks-dont-score.md`
- `js/session.js`, `js/audio.js`, `js/forms.js`, `js/dom.js`, `js/main.js`

## Out of scope
- Changing an answer, re-grading, or undoing anything.
- The browser's Back/Forward buttons, `beforeunload`, `confirm()` (#21 stays as it is).
- Back on the summary; keyboard shortcuts; remembering the trail after the session ends.
- Any change to grading, progress rules, the session order or `js/session.js`.

## How it will be judged
1. `emptyTrail()` is `{ records: [], at: null }`; `trailView` of it is `null`; `canLookBack`
   is false; `trailBack` and `trailForward` of it leave it equal.
2. After three pushes: `trailBack` gives `at` 2, again 1, again 0, again still 0;
   `canLookBack` is true at live, 2 and 1, false at 0.
3. `trailForward` from 0 gives 1, then 2, then `null`; from `null` it stays `null`.
   `trailReturn` gives `null` from any position.
4. `trailView` at `at` 1 of three gives that record with `index` 1, `total` 3, `canBack`
   true; at 0, `canBack` false.
5. `trailPush` while looking back (e.g. `at` 1) adds the record and keeps `at` 1.
6. No function changes its arguments (trails and records passed in are deep-equal to their
   earlier copies afterwards), and records come back as the same objects that were pushed
   (extra fields untouched).
7. `lookBackPeeks({keys:['vir.pps.eu','ver.pps.eu']}, ['ver.pps.eu'])` is true; with
   `['ir.pps.eu']` false; with a missing, non-array or empty `keys` on either side, false.
8. `js/trail.js` has no DOM use and imports nothing from `dom.js`, `forms.js`, `audio.js`
   or `practice.js`.
9. `js/practice.js` imports from `./trail.js` and uses `trailPush`, `trailBack`,
   `trailForward`, `trailView`, `canLookBack` and `lookBackPeeks`; it contains the texts
   `‹ Back`, `Forward ›`, `Looking back` and the aria-label "Back to the previous screen"
   (source-text tests are acceptable, since practice.js needs a DOM).
10. `js/main.js` and `js/session.js` are unchanged from the starting commit.
11. `node --test` passes in full; `node validate.mjs` prints "anchors.json OK".

## Done or checked by the lead
In Chrome at phone size (412×915), local server, separate browser profile, with
`speechSynthesis.speak` counted by a script. Evidence for each, written in the Record:
- Back is disabled on the first screen and enabled from the second; not on the summary.
- After Meet → Recall (answered wrong) → next screen: Back shows the Recall screen with the
  typed answer and its feedback, read-only, "Looking back · 2 of 2"; Back again shows the
  Meet screen; Forward twice returns to the live screen with a half-typed answer intact and
  focus in the box.
- Showing a Meet or graded copy asks for speech (the speak counter goes up); Play on the
  look-back bar does too.
- Saved progress (`localStorage` "ancoras.progress") is identical before and after looking
  back and forward; the step line of the live screen ("Transfer · 2 of 4") is unchanged.
- Peek rule: Transfer answered wrong, Next, second try pending, look back at the first try,
  come forward, answer correctly → the feedback and summary show "looked up" and the cell's
  saved record did not gain from it. Looking back at a different cell's screen and then
  answering → no "looked up".
- Discriminate: after a correct tap Back cannot be pressed until the next item shows; the
  session never gets stuck after a look-back.
- End session and Forms work while looking back. Light and dark themes; the top bar fits on
  one line.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
- 2026-12-20, found by the lead's browser check after the reviewer's PASS (a lead-only step
  failed; the fault is in this brief's rule, which the builder followed). In a Transfer
  session of vir · PPS · tu and eu: tu answered correctly (its screen showed only "vir · PPS ·
  tu → vieste"), then with eu pending the learner looked back at the tu screen and came
  forward; the eu answer was marked "looked up" although *vim* was never on the tu screen.
  Cause: a Transfer record's keys always included the Meet anchor's targets (tu's anchor
  "Como vieste? — Vim a pé." also targets eu), but that anchor is only shown as the hint
  after a miss. Fix (builder, js/practice.js only): a Transfer record's keys are the cell's
  key, plus the Meet anchor's target keys only when that Transfer answer was a miss. No test
  can cover it (DOM); a fresh reviewer reads the change and the lead repeats the check.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 3bf2612
- **Tests commit:** 2376452. Test-writer: 13 tests in test/trail.test.mjs (new), covering points 1–9.
  Lead ran `node --test`: 205 tests, 192 pass, 13 fail, all new: eleven with
  `ERR_MODULE_NOT_FOUND … js/trail.js`, one `ENOENT` reading js/trail.js, one because
  practice.js has no trail import yet. A fourteenth test for point 10, pinned to the starting
  commit's hash, was removed at the lead's request (it would fail after any later change to
  js/session.js); point 10 is checked with `git diff` by the reviewer and the lead. The
  behaviour inside practice.js (copies, peek rule, Discriminate lock, focus) has no tests:
  it needs a DOM, so it rests on the reviewer's reading and the lead's browser checks.
- **Code commit:** e1c4f4e. Builder added js/trail.js and changed js/practice.js and style.css, first
  try; js/main.js, js/session.js and the test file untouched (`git diff` empty). Lead ran
  `node --test`: 205 tests, 205 pass, 0 fail; `node validate.mjs`: "anchors.json OK". The
  builder did not run a browser and named what it was unsure of (focus on return, layout at
  412px, dark theme): covered by the lead's checks below.
- **Rework commit:** c781dee (js/practice.js only): a graded screen's record keys are now worked
  out when the screen is left, from the answer given there; Transfer gives the cell's key,
  plus the Meet anchor's targets only after a miss. Lead ran `node --check` on every js file
  (all pass), `node --test`: 205/205, `node validate.mjs` OK. No new tests (DOM behaviour).
- **Reviewer verdict:** PASS, first round (2026-12-20). No blocking items; all 11 points met; the
  practice.js flows traced by hand against the brief (copies, top-bar Back, look-back bar,
  nothing graded, coming forward, peek rule, Discriminate lock, End session and Forms,
  summary). Two other findings, to become issues: (1) keyboard focus is dropped when a
  look-back view is shown (nothing gets focus; returning to live is fine), chore/later;
  (2) the frozen copy keeps the feedback's `aria-live`, so a screen reader may re-read old
  feedback each time a copy is shown, bug/later.
  Round 2 (2026-12-20, a fresh reviewer, after the lead's rework): **PASS**. No blocking items.
  The rework matches the corrected rule (a correct "tu" Transfer gives keys ["vir.pps.tu"], so
  a pending "eu" is not marked). Same two other findings as round 1, nothing new.
- **Checked by the lead, not the reviewer:** 2026-12-20, Chrome at 412×915 (phone, touch), local
  server, separate browser profile, `speechSynthesis.speak` replaced by a counter. First
  pass (before the rework) found the over-broad peek rule (see Rework); everything else
  below held then too. Second pass, page reloaded after the rework commit:
  - Top bar: "← End session", "‹ Back" (aria-label "Back to the previous screen"), "Forms",
    on one line, no sideways scroll. Back disabled on the first screen (Meet · 1 of 1),
    enabled from the second; the summary's top bar has only End session and Forms.
  - Meet → Recall answered "x" → second try with "Vim, vi" half typed → Back: "Looking back ·
    2 of 2", the copy shows "Recall · 1 of 1", the typed "x" (disabled) and the feedback
    "✗ Not quite. Check vim, vi.", 0 enabled controls in the copy. Back again: "Looking back ·
    1 of 2", the Meet screen, the bar's Back disabled. Forward twice: the live screen, the
    very same input element, still "Vim, vi", focus in the box, nothing spoken on return.
  - Speech: each copy shown asked for speech once ("Vim, vi e venci."; "vieste" for a bare
    Transfer); the bar's Play did too. A Discriminate copy has no Play.
  - Progress: `localStorage` "ancoras.progress" identical before and after every look back
    and forward; the live step line unchanged.
  - Peek rule: second try with the first try looked at → "✓ Correct looked up", saved progress
    unchanged by that answer; the summary row shows "looked up". tu answered wrong (hint
    "Como vieste? — Vim a pé." shown), looked at with eu pending → eu "looked up". tu answered
    correctly (screen shows only "vieste"), looked at with eu pending → eu "✓ Correct" with no
    tag, and it counted (the case that failed before the rework).
  - Discriminate: right after a correct tap Back is disabled and a forced click does
    nothing; 0.8 s later the next item ("2 of 10") shows and Back works. After a wrong tap:
    look back, forward, focus on Next, Next moves on; the session reached the summary.
  - End session while looking back: asks, then goes home. Forms while looking back: opens,
    one block (vir).
  - Dark theme screenshot looked at: the look-back bar has a dashed green border, the copy
    is dimmed with a bar down its left side; clear in light theme too (first pass).
- **Issues opened:** #61 (focus dropped in a look-back view), #62 (aria-live kept in the copy), #63 (no test loads the DOM modules)
- **Merged as:** 514e398 (2026-12-20). #49 closed.
