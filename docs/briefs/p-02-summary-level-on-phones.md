# Brief p-02: session summary on phones, Level column in view (#68)

**Stage:** between stages (leftover from Stage 2, slice 2-06; issue #68, priority next)
**Status:** merged
**Branch:** slice/p-02-summary-level-on-phones

## Goal
On a phone, the session summary shows each form's Level without scrolling sideways: the Level
column sits right after Form, and its change tags may drop onto a line below the level name.
In the Discriminate column, "(+N looked up)" is separated from what comes before it by a real
space.

## Facts
- The app is a static page: plain HTML, CSS and JavaScript modules, no build step, no
  dependencies. Tests run with `node --test` (every file in `test/`). American English in
  page text, comments and docs.
- The summary screen is built by `summary()` in `js/practice.js` (about lines 439–496). Today
  its table (`table.summary`, inside `div.scroll`) has the columns, in this order:
  **Cell, Form, Recall, Echo, Discriminate, Transfer, Level**. The header row is

  ```js
  el('th', { scope: 'col' }, 'Cell'), el('th', { scope: 'col' }, 'Form'),
  columns.map(([name]) => el('th', { scope: 'col' }, name)), el('th', { scope: 'col' }, 'Level')
  ```

  and each body row is

  ```js
  el('td', { lang: 'pt-PT' }, cueText(cell)),
  el('td', { lang: 'pt-PT' }, el('b', {}, cell.form)),
  columns.map(([, key]) => status(key, i)), levelCell(cell)
  ```

- The Level cell is built by `levelCell` inside `summary()`:

  ```js
  return el('td', { title: formLabel(`${cueText(cell)} ${cell.form}`, rec, top) }, LEVELS[rec.level], ...tags);
  ```

  `LEVELS[rec.level]` is the level's name (for example "In a phrase", "On its own"); `tags`
  are spans with class `lv-tag-good` or `lv-tag-warn` (for example "↑ from In a phrase",
  "slipping").
- `el(tag, attrs, ...children)` in `js/dom.js` flattens arrays of children, skips `null`
  and turns strings into text.
- In `style.css`:

  ```css
  table.summary { width: auto; min-width: min(100%, 420px); background: transparent; }
  table.summary th, table.summary td { padding: 6px 14px 6px 0; white-space: nowrap; }
  .mastered-tag, .lv-tag-good, .lv-tag-warn { margin-left: 6px; padding: 1px 7px; border-radius: 10px; font-size: 0.75rem; white-space: nowrap; }
  ```

  Every cell is `nowrap`, so at phone width (412 px) the table is wider than the screen and
  the last column, Level, is off-screen until the learner scrolls sideways.
- In the Discriminate column the cell is built like this:

  ```js
  return el('td', { class: style }, scored.total ? `${scored.right}/${scored.total}` : '—',
    practice.total ? el('span', { class: 'practice-tag' }, ` (+${practice.right}/${practice.total} practice)`) : null,
    looked.total ? el('span', { class: 'looked-tag' }, `(+${looked.total} looked up)`) : null);
  ```

  The practice note starts with a space; the looked-up note does not, so the cell's text
  reads "2/3(+1 looked up)" (to a screen reader, or when copied) and the gap on screen comes
  only from the tag's margin. `.looked-tag` is a pill with a background, so the space must
  go **outside** the pill, not inside its text.
- Existing tests read the source of `js/practice.js` and `style.css` as text
  (`test/summary-levels.test.mjs`, from brief 2-06). One of them is titled "the summary
  table's last column is headed Level, not Progress"; Level is no longer the last column
  after this slice, so that test's title (and, if needed, its check) must be brought up to
  date. No test loads `js/practice.js` as a module (it needs a browser), so the new tests
  also read the source.

### What to build
1. **Column order.** Cell, Form, **Level**, Recall, Echo, Discriminate, Transfer, in the
   header row and in every body row. Same at every screen width. Nothing else about the
   cells changes (same text, same `title`, same tags).
2. **Level cell may wrap.** The Level `td` gets the class `level`. The level's name is
   wrapped in `el('span', { class: 'lv-name' }, LEVELS[rec.level])`, followed by the tags as
   now. In `style.css`: `table.summary td.level` has `white-space: normal`, and `.lv-name`
   has `white-space: nowrap`, so the name never breaks in the middle and the tags (already
   `nowrap` each) may drop to the next line when there is no room.
3. **The space.** In the Discriminate cell, when the looked-up tag is shown it is preceded
   by a separate `' '` text child (for example `looked.total ? [' ', el('span', ...)] : null`).
   The tag's own text stays exactly `(+N looked up)`, with no leading space. No space is
   added when there is no tag.

## Files it may touch
### Tests (test-writer)
- test/summary-levels.test.mjs
### Code (builder)
- js/practice.js
- style.css
### Read only (for reference)
- js/dom.js, js/progress.js, js/session.js
- docs/briefs/2-06-summary-by-level.md

## Out of scope
- Stacking the summary table into cards on phones, or hiding any column.
- Any change to the step columns' wording, the other tags (`almost-tag`, the typed steps'
  looked-up tag), the level rules, or what is saved.
- The home screen, the Forms panel, the Data page.
- Other open issues (#66, #67, #62, #61 and the rest).

## How it will be judged
1. In `js/practice.js`, the summary's header row lists `'Level'` after `'Form'` and before
   the step columns (`columns.map(...)`); no header comes after the step columns.
2. In each body row, `levelCell(cell)` comes after the Form cell and before
   `columns.map(([, key]) => status(key, i))`.
3. The Level `td` has class `level`, keeps its `title` from `formLabel(...)`, and holds the
   level name in a span with class `lv-name`, followed by the change tags.
4. `style.css` gives `table.summary td.level` `white-space: normal` and `.lv-name`
   `white-space: nowrap`. The existing `table.summary th, table.summary td` rule still makes
   the other cells `nowrap`.
5. In the Discriminate cell, the looked-up tag is preceded by a separate `' '` child that is
   there only when the tag is; the tag's text is still `(+${looked.total} looked up)` with
   no leading space.
6. The test from brief 2-06 about the Level header no longer says Level is the last column,
   and still checks that there is a Level header and no Progress header. No other existing
   test is weakened or removed.
7. `node --test` passes in full; `node --check js/practice.js` and `node validate.mjs` are OK.
8. Only the files listed above are changed.

## Done or checked by the lead
- **Browser check at phone size.** In headless Chrome at 412×915, play a session through to
  the summary with at least one form whose level changed. Evidence: the measured right edge
  of the Level column is inside the screen with the page not scrolled sideways, for every
  row; the level names are on one line; the Discriminate cell's text has a space before
  "(+N looked up)" when that tag appears. Also a look at laptop width (1280) that the table
  still reads well.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
### Round 1 (2026-12-22): the lead's phone check failed; the brief had a hole
The reviewer passed round 1. The lead's browser check at 412×915 then found that the tags
never drop to the next line: the name span and the tag spans sit side by side with **no
space between them**, and a browser only breaks a line at a space. With the short tag
"↑ from New" the Level column still fits (right edge 359 of 396), but with a longer one
(tried: "On its own" + "↓ from Holding steady" + "slipping") its right edge is at 529, off
the screen. The cell's text also reads "Met↑ from New", run together. This is a fault in
the brief's "What to build" item 2, not in the builder's work.

**Fix.** In `levelCell` in `js/practice.js`, each change tag is preceded by a separate `' '`
text child, so the line can break before any tag. Build it in the `tags` list itself:

```js
const tags = levelChanges(cellRecord(before, cell.key), rec).map(t =>
  [' ', el('span', { class: ... as now ... }, t)]);
```

and leave the `return el('td', { class: 'level', ... }, el('span', { class: 'lv-name' }, LEVELS[rec.level]), ...tags);`
line as it is (`el` flattens the pairs). No space is added when there are no tags. Nothing
else changes; `style.css` is expected to need no change.

**Extra judging point 9.** In `levelCell`, every change tag span is preceded by a separate
`' '` child (the `tags` list maps each change to `[' ', el('span', ...)]`); the tag's own
text and classes are unchanged.

- **Test-writer:** add one test for point 9 to test/summary-levels.test.mjs, shown failing;
  change no existing test.
- **Builder:** make it pass, in js/practice.js only.
- Then a fresh reviewer, and the lead repeats the browser check, this time also with the
  widest Level cell.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 504fe39 (main, 2026-12-22)
- **Tests commit:** 590de51. The test-writer added 5 tests named "p-02: …" to
  test/summary-levels.test.mjs and renamed the old "last column is headed Level" test to "the
  summary table has a Level header and no Progress header" (its check unchanged). Lead ran
  `node --test`: 444 tests, 439 pass, 5 fail, the five new ones: Level header not between Form
  and the step columns; `levelCell(cell)` not between the Form cell and the step cells; no
  `class: 'level'` / `lv-name` span; no `table.summary td.level` rule; no `' '` child before
  the looked-up tag. Only the test file changed.
- **Code commit:** d5f440f. The builder changed js/practice.js (Level header and cell moved to
  right after Form; Level `td` has class `level` with the name in `span.lv-name`; a separate
  `' '` child before the Discriminate looked-up tag) and style.css (two rules). Lead ran
  `node --test`: 444 tests, 444 pass, 0 fail; `node --check js/practice.js` OK; `node
  validate.mjs`: "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". Only those two
  files changed; the test file is unchanged since the tests commit.
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings. All 8 judging
  points met. The reviewer ran `node --test` (444/444), `node --check js/practice.js` and
  `node validate.mjs` (OK), and confirmed the test file is unchanged since the tests commit
  and that the only change to an existing test is the rename.
- **Checked by the lead, not the reviewer:** headless Chrome driven by a script kept outside
  the repo, throwaway profile, local server, 2026-12-22.
  - *Round 0 (before the rework): failed.* See "Rework", round 1.
  - *After the rework, 412×915 touch: passed.* A session of ter + estar · PPS · eu, nós with
    all steps (the pair warning appeared; "Go ahead anyway"), every typed answer wrong, Forms
    opened before one Discriminate tap. Headers: Cell, Form, Level, Recall, Echo,
    Discriminate, Transfer. In all four rows the Level column ends at 332 px; the visible
    area ends at 396 px, with nothing scrolled sideways. Each Level cell reads
    "Met ↑ from New", the name on one line and the tag on the line below. One Discriminate
    cell reads "1/3 (+0/1 practice) (+1 looked up)", with the space.
  - *Widest cells, tried by rewriting one row's text on the page (not real practice):*
    "trazer · PPS · eles" with "On its own ↑ from In a phrase" ends at 365; "dizer · present
    · eles" with "Contrast-proof ↑ from Holding" at 363; "trazer · PPS · eles" with "Holding
    ↓ from Contrast-proof slipping" at 387; "trazer · present · eles" with "On its own
    ↑ from In a phrase" at 388: all inside 396. **One case pokes out:** "trazer · present ·
    eles" with "Holding ↓ from Contrast-proof slipping" ends at 411, so the last 15 px of
    that tag are cut off until scrolled; the level name is still in view. Left as an issue.
  - *1280×800:* the same session; the table reads well, Level right after Form. The table
    (718 px) is still wider than the practice card (640 px), so the last step columns need a
    sideways scroll there too; that was already so before this slice (744 px). In the issue.
- **Rework round 1, tests commit:** cb47731. One test added ("p-02: in the Level cell every change
  tag is preceded by a separate space child"); no existing test changed. Lead ran
  `node --test`: 445 tests, 444 pass, 1 fail (the new one: "tags are not built as
  [' ', el('span', ...)] pairs").
- **Rework round 1, code commit:** 241bcae. The builder changed js/practice.js only: the `tags`
  list now maps each change to `[' ', el('span', ...)]`. Lead ran `node --test`: 445 tests,
  445 pass, 0 fail; `node --check js/practice.js` OK; `node validate.mjs` OK. Test file
  unchanged since cb47731.
- **Rework round 1, reviewer verdict (fresh reviewer):** PASS, no blocking items and no other
  findings. All nine judging points met; `node --test` 445/445, `node --check
  js/practice.js` and `node validate.mjs` OK; test file unchanged since cb47731.
- **Issues opened:** #70 (chore, later): one rare longest tag is cut off by 15 px on phones; the
  table is wider than the card on laptops. #68 closed by the merge.
- **Merged as:** 07d34aa (2026-12-22)
