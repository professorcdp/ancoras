# Brief 2-01: saved progress, version 2 (format, conversion, new storage key)

**Stage:** 2, learning core (SPEC.md §8 and §11 "Stages after v1"; decision 0022)
**Status:** merged
**Branch:** slice/2-01-progress-v2-format (from `stage-2`, not from `main`; merges back into `stage-2`)

## Goal
Saved progress gets a new format (version 2) with room for levels, misses and dates. Progress
saved by the current live site, in the browser or in an exported file, is converted with
nothing lost, and the old saved value is left untouched as a backup. Nothing the learner
sees changes in this slice.

## Facts
- SPEC.md §8 (quoted): "**Saved per form:** level, evidence days, the Discriminate run, the
  slipping mark, misses per step, the dates of recent misses, last practiced and last
  missed. Format version 2; version 1 progress (in the browser or in an export file) is
  converted with nothing lost."
- Decision 0022 §3 (quoted): "A version 1 value (storage or an export file) is converted:
  events > 0 gives level 1; any day gives level 3; days that satisfy Holding give level 4;
  everything else starts empty." and "version 2 is saved under a new key,
  "ancoras.progress.v2". The old "ancoras.progress" value is read once to convert it and is
  never written or removed" and "Import accepts version 1 and version 2 files; Export writes
  version 2."
- Holding (SPEC §8, level 4): "level 3 evidence on 3 different days, with at least 7 days
  between the first and the last". `days` is the list of level 3 evidence dates.
- Today: `js/progress.js` holds version 1 (`{ version: 1, cells: { key: { streak, days,
  events } } }`); `js/store.js` saves it under `KEY = 'ancoras.progress'`. Read both files.
  `js/picker.js` imports a file with `validateProgress(parsed)` and then `progress.replace(...)`,
  and exports `JSON.stringify(progress.get(), null, 1)`; it must keep working unchanged.

### The version 2 format (exact)
```
{ version: 2, cells: { "<verb>.<tense>.<person>": {
    level: 0,            // whole number 0–5
    streak: 0,           // as in version 1
    days: [],            // as in version 1: distinct "YYYY-MM-DD", sorted
    events: 0,           // as in version 1
    run: 0,              // whole number ≥ 0 (the Discriminate run; used by a later slice)
    slipping: null,      // null or "YYYY-MM-DD"
    holdFrom: null,      // null or "YYYY-MM-DD"
    misses: { recall: 0, echo: 0, discriminate: 0, transfer: 0 },  // whole numbers ≥ 0
    missDates: [],       // "YYYY-MM-DD", one per miss, sorted ascending, repeats allowed, at most the latest 20
    last: null,          // null or "YYYY-MM-DD" (last practiced)
    lastMiss: null       // null or "YYYY-MM-DD"
} } }
```

### `js/progress.js` after this slice
- `VERSION` is 2. `emptyProgress()` returns `{ version: 2, cells: {} }`.
- `blankRecord()` (new export) returns a fresh record with exactly the fields and default
  values above. `cellRecord(progress, key)` returns the stored record, or `blankRecord()`
  when there is none.
- `HOLD_DAYS = 3` and `HOLD_SPAN = 7` (new exports). `isHolding(days, from = null)` (new
  export): true when, among the dates in `days` that are strictly later than `from` (all of
  them when `from` is null), there are at least `HOLD_DAYS` different dates and the last is
  at least `HOLD_SPAN` calendar days after the first. Count calendar days, so a clock change
  (daylight saving) in between does not matter: "2026-03-25" to "2026-04-01" is 7.
- `migrateV1(progress)` (new export): takes a valid version 1 progress object and returns a
  version 2 one. For every cell: `streak`, `days`, `events` copied unchanged; `level` is 4
  if `isHolding(days)`, else 3 if there is at least one day, else 1 if `events > 0`, else 0;
  `last` is the latest date in `days`, or null; every other field has its blank value. The
  input is not changed.
- `validateProgress(value)` accepts both versions and always returns version 2:
  - version 1: checked exactly as today, then converted with `migrateV1`. Result
    `{ ok: true, progress, from: 1 }`.
  - version 2: every field checked against the format above; result
    `{ ok: true, progress, from: 2 }` with a clean copy (days distinct and sorted, missDates
    sorted and cut to the latest 20, unknown extra fields dropped). A wrong or missing field
    gives `{ ok: false, error }` with an error naming the cell and the field.
  - any other version: `{ ok: false, error }`, the error mentioning the version found.
- `applyEvent` keeps today's behavior for `streak`, `days` and `events`, carries every other
  field of the record over unchanged, and returns `version: 2`. (The level rules come in
  slice 2-02.) `isScored`, `isMastered`, `cellStatus`, `groupMastered`, `localDate`,
  `MASTERY_STREAK`, `MASTERY_DAYS` stay and behave as today.

### `js/store.js` after this slice
- `KEY = 'ancoras.progress.v2'`; new export `OLD_KEY = 'ancoras.progress'`; `BAD_KEY` unchanged.
- Loading: if `KEY` holds a value, use it (validated as today; a damaged one is copied to
  `BAD_KEY`, reported, and treated as empty, as today). Only if `KEY` holds nothing, read
  `OLD_KEY`: nothing there means empty progress; a valid value is converted and returned; a
  damaged one is copied to `BAD_KEY`, reported as damaged, and treated as empty.
- The store never calls `setItem` or `removeItem` for `OLD_KEY`. Every save goes to `KEY`.
- After `reset()`, loading gives empty progress even though `OLD_KEY` still holds the old
  value (because `KEY` now holds a value).
- Everything else as today: every `record()` re-reads the latest stored copy first; blocked
  storage and failed saves are reported and progress carries on in memory.

### The fixture
`test/fixtures/progress-v1-export.json` was made by the lead with the live site's own saving
code, written as its Export button writes it (made-up practice, no personal details). After
conversion its seven forms must be: `fazer.pps.ele` level 4, `ver.pps.eu` level 4,
`ir.pps.ele` level 3, `ver.pres.nós` level 3, `vir.pps.eu` level 3, `vir.pres.eu` level 1,
`ter.pres.tu` level 1; each with its `streak`, `days` and `events` exactly as in the file.

## Files it may touch
### Tests (test-writer)
- test/progress.test.mjs (existing: change the assertions this brief makes untrue, e.g. the
  version number; say in the report which ones and why)
- test/store.test.mjs (existing: same)
### Code (builder)
- js/progress.js
- js/store.js
### Read only (for reference)
- test/fixtures/progress-v1-export.json (the lead's; nobody edits it)
- js/picker.js, js/practice.js, js/main.js (callers; not to be changed)
- SPEC.md §8, docs/decisions/0022-levels-per-form.md

## Out of scope
- The level rules (what an answer does to `level`, `run`, `slipping`, `misses`, the dates):
  slices 2-02 to 2-04.
- Anything the learner sees: the grid, the summary, the picker's texts.
- Removing `streak`, `events`, `cellStatus` or `isMastered`.

## How it will be judged
1. `emptyProgress()`, `blankRecord()` and `cellRecord()` give the version 2 shape exactly as
   in Facts; two calls to `blankRecord()` share no arrays or objects.
2. `isHolding`: true for 3 different dates spanning 7 or more days; false for 3 dates
   spanning 6; false for 2 dates spanning 30; with `from`, only dates strictly after it
   count; a span across a daylight-saving change is counted in calendar days.
3. `migrateV1` gives levels 0, 1, 3 and 4 by the rule in Facts, copies `streak`, `days`,
   `events` unchanged, sets `last` to the latest day or null, leaves every other field
   blank, and does not change its input.
4. `validateProgress` on the fixture file returns `ok: true`, `from: 1`, version 2, and the
   seven forms at the levels listed in Facts with `streak`, `days` and `events` unchanged.
5. `validateProgress` on a version 2 value returns `from: 2` and a clean copy; each kind of
   wrong field (level 6, level 1.5, a negative run, a slipping value that is not a date, a
   `misses` without `transfer`, a missDates entry that is not a date) is refused with an
   error naming the cell; more than 20 missDates are cut to the latest 20; a version 3
   value is refused.
6. A version 1 value that was refused before (e.g. a negative streak) is still refused.
7. `applyEvent` on version 2 progress updates `streak`, `days`, `events` exactly as before,
   leaves the other fields of that record as they were (e.g. a `level` of 4 and a `misses`
   count stay), returns `version: 2`, and does not change its input.
8. Store: with only `OLD_KEY` holding a version 1 value, `get()` returns the converted
   progress; after a `record()`, `KEY` holds version 2 and the `OLD_KEY` value is
   byte-for-byte what it was. The store never writes or removes `OLD_KEY` (checked with a
   fake storage that records calls).
9. Store: when both keys hold values, `KEY` wins. After `reset()`, `get()` is empty while
   `OLD_KEY` still holds its value.
10. Store: a damaged `OLD_KEY` value (with nothing in `KEY`) is copied to `BAD_KEY`, reported
    as `damaged`, and progress starts empty; a damaged `KEY` value behaves the same.
11. The whole suite passes (`node --test`), and `node validate.mjs` still prints
    "anchors.json OK".

## Done or checked by the lead
- The fixture was produced by the lead (see Facts) and is committed with the brief.
- A real in-browser export from the live site, imported into the new version, is a
  stage-exit check, not part of this slice.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** f54edb5 (on stage-2)
- **Tests commit:** d40e3a8. Test-writer: 20 new tests (13 in test/progress.test.mjs, 7 in
  test/store.test.mjs) and 5 existing assertions changed because version 2 makes them untrue
  (version numbers; the fake storage gained a call log). Only the two test files changed.
  Lead ran `node --test`: 225 tests, 204 pass, 21 fail, all for the expected reasons (e.g.
  "migrateV1 is not a function"; `KEY` still 'ancoras.progress'; version 2 refused). Two new
  tests pass already and are guards: "a version 3 value is refused" and "a version 1 value
  that was refused before is still refused" (today's code already refuses both).
- **Code commit:** 6516ed9. Builder: first try; changed only js/progress.js and js/store.js.
  Test files unchanged since the tests commit (`git diff d40e3a8 -- test/` is empty). Lead
  ran `node --test`: 225 tests, 225 pass, 0 fail; `node validate.mjs`: "anchors.json OK: 15
  verbs, 150 anchors, 142 cells covered". Builder's stated assumptions: a blocked read of
  the old key is reported as `blocked`, like the new key; `isHolding` ignores repeated
  dates; `misses` keeps only the four known steps.
- **Reviewer verdict:** PASS, round 1, no blocking items; all 11 judging points met. The
  reviewer ran `node --test` (225/225) and `node validate.mjs` (OK), confirmed the tests were
  not changed after the tests commit, and found no data-loss path (the old key is never
  written). One other finding: `applyEvent` builds the new record with a shallow copy, so it
  shares its `misses` object and `missDates` list with the input; harmless today, but slice
  2-02 must not change them in place (chore, next).
- **Checked by the lead, not the reviewer:** the fixture: built on 2026-12-21 by running the
  live site's own js/store.js and js/progress.js (downloaded from the live address; identical
  to `main`) in Node with made-up answers over seven dates, written as the Export button
  writes it. The browser tool would not connect, so it was not clicked out of a browser; a
  real in-browser export is a stage-exit check. Nothing in this slice changes what the
  learner sees, so there was no browser check.
- **Issues opened:** #64 (the reviewer's finding; to be dealt with in slice 2-02).
- **Merged as:** f15bf20, into `stage-2` (not `main`; see decision 0022). `node --test` 225/225 before merging.
