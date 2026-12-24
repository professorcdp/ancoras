# Brief t-02: Transfer sentences on the review page and in the import (#13)

**Stage:** side track of Stage 2 (decision 0022, section 6; issue #13), second of three slices
**Status:** merged
**Branch:** slice/t-02-review-transfer

## Goal
The native reviewer sees each extra Transfer sentence as a card of its own on the review page,
answers it with OK / CHANGE / FORM like any other, and `node review-import.mjs` applies those
answers to `anchors.json`, so a checked sentence can be shown to learners.

## Facts
- Static page, plain JavaScript modules, no build step, no dependencies. Tests: `node --test`.
  American English in page text, messages, comments and docs.
- Decision 0022 §6: "New Portuguese is unchecked: the review page and review-import are extended
  so the native reviewer checks these the same way, and an unchecked transfer sentence is never
  shown to learners".
- An anchor in `anchors.json`: `{ id, kind, pt, en, turns?, targets: [{verb, tense, person,
  form}], established, needs_native_check, transfer: [] }`. A `transfer` entry is a string or
  `{ pt, en, needs_native_check? }` (SPEC.md §4). All 150 lists are empty today; slice T-03
  fills them with objects. Entries have no id. The validator (`js/validate.js`) already checks
  them (slice t-01).
- Shared, pure, tested logic is in `review/review-core.js` (tests: `test/review.test.mjs`):
  `isStale`, `isAnswered`, `formatLine`, `formatAnswers(anchors, answers, date)`,
  `parseAnswers(text)`, `splitEcho`, `applyAnswer(anchor, answer)`. Read their comments. They
  only use an anchor's `id`, `pt`, `en`, `kind`, `targets`, so they also work on any object with
  those fields. An answers line is `<id> OK|CHANGE|FORM [| pt: … | en: … | note: …]`, and
  `parseAnswers` accepts any id without spaces.
- `applyAnswer` returns `{ status: 'applied' | 'skipped' | 'flagged', anchor?, reason }` and
  skips a CHANGE whose new Portuguese no longer contains a target form.
- `review/review.js` is the page (it needs a browser, so tests can't load it): it fetches
  `../anchors.json`, keeps the list in `anchors`, and draws one card per item with
  `renderCard(a)`. `FILTERS` has the keys `all`, `unanswered`, `check`, `set`; the variable
  `filter` starts as `'all'`; `progress()` writes "N of M answered" and the bar's width.
- `review-import.mjs` (project root) keeps the raw text as `review/answers-YYYY-MM-DD.txt` beside
  itself **even in a dry run**, works out each answer with `applyAnswer`, prints APPLIED /
  SKIPPED / FLAGGED, and with `--write` commits the raw file, validates, and writes
  `anchors.json`. It finds its files relative to its own location.
- `targetsIn(anchor, text)` in `js/session.js` (pure) gives the anchor's targets whose form
  appears in `text` as a whole word, one per cell, in target order.

### What to build
1. **`reviewItems(anchors)`** in `review/review-core.js`: the things to review, in file order.
   Each anchor (the same object, unchanged) is followed by one item per reviewable entry of its
   `transfer` list:

   ```js
   { id: `${anchor.id}-t${N}`, kind: 'transfer', pt, en, needs_native_check, established: false, targets }
   ```

   - `N` is the entry's position in the `transfer` list, counting from 1. Every entry counts
     toward the position, including those not listed.
   - Listed: an object entry whose `pt` is a non-blank string. Not listed: strings (the app
     already treats them as checked) and malformed entries.
   - `en` is the entry's `en`, or `''` when it isn't a string. `needs_native_check` is `true`
     when the entry's value is truthy, else `false` (the same rule as `pickTransfer`).
   - `targets` is `targetsIn(anchor, pt)`.
   - Anything in `anchors` that isn't an object is left out; a missing or malformed `transfer`
     just gives no extra items. It never throws, and never changes its input. If `anchors` is
     not a list the result is `[]`.
2. **`applyToAnchors(anchors, answer)`** in `review/review-core.js`: finds what the answer is
   about and applies it. Returns `{ status, reason, index?, anchor? }`; never changes its input.
   - If an anchor has exactly the answer's id: the result of `applyAnswer` for that anchor. When
     applied, `index` is its place in `anchors` and `anchor` the new anchor.
   - Otherwise, if the id is that of a Transfer item (as `reviewItems` names them): `applyAnswer`
     on that item. When applied, `index` is the owning anchor's place, and `anchor` is a copy
     of the owning anchor in which only that `transfer` entry is replaced, by a copy of the
     entry with `pt` and `en` from the result and `needs_native_check: false`. The entry gets
     no other new fields (no `id`, `kind`, `established` or `targets`). Other entries and the
     anchor's own fields stay the same.
   - Otherwise: `{ status: 'skipped', reason: 'unknown anchor id "<id>"' }`.
   - `skipped` and `flagged` results have no `anchor`.
3. **`review-import.mjs`** uses `applyToAnchors(data.anchors, answer)` for each answer, one after
   another, so an answer about an anchor and one about its Transfer sentence in the same file are
   both kept. Everything else about it stays the same.
4. **`reviewProgress(items, answers)`** in `review/review-core.js` returns `{ text, fraction }`.
   With no item whose `needs_native_check` is `true`: `text` is `N of M answered`, `fraction` is
   N/M (0 when M is 0). With such items: `text` is `C of K marked CHECK answered (N of M in
   all)`, `fraction` is C/K. "Answered" is `isAnswered(answers?.[item.id], item)`.
5. **`defaultFilter(items)`** in `review/review-core.js`: `'check'` when any item has
   `needs_native_check === true`, else `'all'`.
6. **`review/review.js`**: the list of cards is `reviewItems(...)` of the loaded anchors (cards,
   filters, Copy, Download and "Jump to first unanswered" all work on it); the page opens on
   `defaultFilter(...)`; `progress()` shows `reviewProgress(...)`'s text and fraction. The line
   on a card that ends in the kind says `extra sentence` for a Transfer item, and the kind as
   now for the others.
7. **`review/index.html`**, end of the intro paragraph: replace "Cards marked CHECK matter most;
   'set phrase' ones should be fine." with "Cards marked CHECK are the ones that still need your
   answer; the others have already been checked."

## Files it may touch
### Tests (test-writer)
- test/review.test.mjs
- test/review-import.test.mjs (new; for item 3, see judging point 6)
### Code (builder)
- review/review-core.js
- review/review.js
- review/index.html
- review-import.mjs
### Read only (for reference)
- js/session.js, js/validate.js, anchors.json, docs/decisions/0016-native-review-by-page.md

## Out of scope
- Writing any Transfer sentence, or any change to anchors.json (T-03).
- The answers format, the browser storage key and shape, `applyAnswer`'s and `parseAnswers`'s
  rules, the look of the cards.
- Giving Transfer entries a stored id. Reviewing plain-string entries.
- The app itself (js/), including what learners see.

## How it will be judged
1. `reviewItems` gives anchors and Transfer items in the order, with exactly the fields, ids
   and rules of item 1, including positions when an unlisted entry comes first, an anchor with
   two targets where the sentence has only one of the forms, and malformed input.
2. Round trip: answers on Transfer items go through `formatAnswers(reviewItems(…), …)` and
   `parseAnswers` with their ids intact; a stale one is not sent.
3. `applyToAnchors` with OK on a Transfer id clears only that entry's flag; with CHANGE it
   replaces that entry's `pt` (and `en` if given) and clears the flag; a CHANGE that loses the
   form is skipped; FORM is flagged. The entry gains no extra fields, other entries and the
   anchor are untouched, and the input is not changed.
4. `applyToAnchors` with an anchor id gives what `applyAnswer` gives, plus `index`; an unknown
   id, a position out of range, or the id of an unlisted entry is skipped as unknown.
5. `reviewProgress` and `defaultFilter` follow items 4 and 5, word for word.
6. The import works end to end: a test copies what the script needs into a new temporary folder
   (never running it in the project, where it would leave a file), with an anchors.json that has
   Transfer sentences, and runs it there. A dry run reports the Transfer answers and changes
   nothing in anchors.json. With `--write`, in a temporary git repository, anchors.json has the
   anchor's answer and its Transfer sentence's answer both applied, and the validator passes
   it. The temporary folder is removed afterward.
7. review.js uses `reviewItems`, `reviewProgress` and `defaultFilter` as item 6 says, and the
   intro in index.html has the new sentence and not the old one (checked by reading the source).
8. Existing review tests are unchanged and pass; `node --test` passes in full; `node
   validate.mjs` is OK; running the tests leaves no new file in the project.
9. Only the files listed above are changed.

## Done or checked by the lead
- **In the browser:** on a throwaway copy of the site (outside the repo) whose anchors.json has a
  few unchecked Transfer sentences, open the review page in headless Chrome at phone size.
  Evidence: it opens on the CHECK cards only; answering OK, CHANGE and FORM updates the
  progress line; the answers text has the right lines; and importing that text on the copy
  makes the OK'd sentence appear in the app's Transfer step.
- **On the real data:** the page still lists all 150 anchors and opens on All.

**Blocks this slice:** any point above not met; a failing, fake or weakened test; a file changed outside the lists above; a security, privacy or data-loss risk; a secret in the code.

## Rework
Filled in by the lead only if the reviewer blocked the slice: the blocking items, and who fixes each.

## Record
Filled in by the lead as each step finishes, and committed each time, not at the end.
- **Started from commit:** 3c02088 (main, 2026-12-24)
- **Tests commit:** 6ca8466. The test-writer added 18 tests: 16 in test/review.test.mjs, 2 in the
  new test/review-import.test.mjs (run in a temporary folder that is removed afterward). Lead
  ran `node --test`: 482 tests, 464 pass, 18 fail, all new: `reviewItems`, `applyToAnchors`,
  `reviewProgress` and `defaultFilter` don't exist; review.js and index.html aren't updated;
  the import skips the Transfer ids as unknown. No existing test changed; no file left
  behind in the project.
- **Code commit:** 1d88f6a. The builder changed review/review-core.js (the four functions),
  review/review.js, review/index.html and review-import.mjs. Lead ran `node --test`: 482
  tests, 482 pass, 0 fail; `node --check review/review.js` OK; `node validate.mjs` OK. Test
  files unchanged since the tests commit; no file left behind in the project.
- **Reviewer verdict:** PASS, round 1, no blocking items and no other findings; all 9 judging
  points met. The reviewer ran `node --test` (482/482) and `node validate.mjs` (OK), and
  confirmed no existing test changed and no file was left behind.
- **Checked by the lead, not the reviewer:** passed, 2026-12-24, headless Chrome at 412×915 on
  a throwaway copy of the site.
  - *Real data:* 150 cards, opens on All, "0 of 150 answered".
  - *With three made-up unchecked sentences (dar · present · eu, tu, ele):* opens on CHECK
    only with just those 3 cards of 153. Pressing OK, CHANGE (field prefilled, then edited)
    and FORM moved the line from "0 of 3" to "3 of 3 marked CHECK answered (3 of 153 in
    all)". Copied text: `dar-pres-eu-1-t1 OK`, `dar-pres-tu-1-t1 CHANGE | pt: Tu dás-lhe
    sempre boleia.`, `dar-pres-ele-1-t1 FORM`.
  - *Import of that text on the copy:* dry run 2 applied, 0 skipped, 1 flagged; `--write`
    committed the raw file first and wrote anchors.json, which validated.
  - *The app afterward, Transfer only:* eu showed "Eu ____ uma ajuda amanhã.", tu the
    corrected "Tu ____-lhe sempre boleia.", ele (FORM, still unchecked) the bare prompt.
- **Issues opened:** #72 (chore, later): the longer progress text squeezes the bar on phones.
- **Merged as:** bf5c74a (2026-12-24)
