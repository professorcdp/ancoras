# Runlog

Newest entries at the bottom.

## 2026-10-06: Adopted 2nd brain workflow
- **Changed:** started git tracking; added PROJECT.md, CLAUDE.md, docs/runlog.md,
  docs/decisions/ (template + 4 retroactive decisions), .gitignore. Created the private GitHub
  repo and the issue list (milestones M0–M5 plus open items).
- **Issues touched:** created the initial set.
- **Next:** M0, the data check (load and validate `anchors.json`, browsable table).

## 2026-10-06: M0 data check (#1)
- **Changed:** built the static page (`index.html`, `style.css`, `js/main.js`) and the shared
  validator (`js/validate.js`, plus `node validate.mjs` for the command line). The page shows a
  pass/fail banner, a verbs table with each form colored covered / uncovered, and an anchors
  table filterable by verb with target forms highlighted. Both tables stack into cards on phones.
- **Validator checks:** target forms appear in `pt` (whole word, case-insensitive, accents
  significant); unique ids; symmetric confusion sets; targets match the paradigm; every cell
  is covered or in `uncovered_cells` (never both); echo anchors have two `turns`; known kinds.
- **What it found:** nothing. anchors.json OK: 15 verbs, 126 anchors, 117 cells covered
  (+ 25 listed uncovered = all 142 cells). No data edits were made.
- **Issues touched:** #1 closed.
- **Next:** M1 (#2): session picker, Meet and Transfer steps, grading, accent buttons.

## 2026-10-06 (review)
- **Reviewed:** 4581f8d..0bf6a19
- **Verdict:** Sound work with nothing urgent; crash-on-bad-data and missing checker tests to fix before M1.
- **Findings:** Should fix: (1) null entries crash checker / page stuck on Loading; (2) no tests of the checker. Could fix: (3) echo pt vs turns not checked; (4) verb can list itself in confusion_set; (5) highlighter duplicates the match rule and skips NFC normalising. Note for M2: in 10 of 13 echo anchors the id's cell is only in the question turn.
- **Fixed:** (1) `validate()` now skips null or wrong-shaped verbs, anchors, targets and top-level fields and reports them (e.g. "anchor vir-pres-eu-1: target #2 is not an object"); the page wraps rendering so any unexpected error shows a red banner instead of "Loading…", and skips bad entries when drawing tables. (2) Added `test/validate.test.mjs` (run with `node --test`, no dependencies): a valid sample, one broken case per rule, the null cases, and a check that the real anchors.json passes. 15 tests pass; the 4 null-case tests fail against the old checker, as they should.
- **Deferred:** (3) #9, (4) #10, (5) #11, M2 echo note #12.
- **Next:** decide #12 and do #9 before M2; start M1 (#2).

## 2026-10-06: M1 session picker, Meet and Transfer (#2)
- **Changed:** the front page is now the session picker (verbs with confusion-set presets
  derived from the data, tenses, persons, live cell count, last selection remembered in
  localStorage). Sessions run Meet for every cell, then Transfer (sentence from another anchor
  → `transfer` list → bare prompt; form blanked by the validator's whole-word rule; accent
  buttons; correct / almost / wrong with the Meet anchor as hint), then a summary. A miss
  comes round once more. M0 tables moved to `js/data-view.js`, behind the "Data" link.
  New modules: `js/grade.js`, `js/session.js` (both pure), `js/picker.js`, `js/practice.js`,
  `js/dom.js`, `js/audio.js` (silent stub for M5). No changes to anchors.json.
- **Tests:** `node --test` now runs 45 tests (15 validator, 17 grading, 13 session) — all
  pass; `node validate.mjs` OK. Checked in the browser: presets and counts, reload keeps the
  selection, a corrupt stored selection falls back to defaults, a full vir+ver session
  (20 cells, misses retried once, summary), broken data disables Start, phone width.
- **Decisions:** 0005 (M1 session shape).
- **Issues touched:** #2 closed. Opened #13: 85 of 117 cells have no second sentence, so
  Transfer shows the bare prompt for most cells (worst for dar, ir, estar, ter, ser).
- **Next:** decide #12 and do #9, then M2 (#3). #13 needs Jim's call on content.

## 2026-10-09: Start-up script on a free port (#14)
- **Changed:** added `serve.mjs` (Node, no dependencies): serves the folder with correct
  Content-Type (incl. `text/javascript` for modules), `Cache-Control: no-store`, localhost only
  (127.0.0.1 and ::1), 404 for missing and hidden files, refuses paths outside the folder.
  Tries port 8000, then 8001…8020 (or from a port given as the first argument); before
  claiming a port it checks nothing already answers there, so a server bound to all addresses
  (e.g. python http.server) isn't shadowed. Prints the address and opens it in the browser
  (`--no-open` to skip). CLAUDE.md "Run locally" and the load-error hint in js/main.js now say
  `node serve.mjs`.
- **Checked:** with python on 8000, two copies of `serve.mjs` landed on 8001 and 8002 and
  said so; the app loaded from 8002 with no console errors and a session started; headers,
  404s, `..` paths, `.git/`, a custom port, a bad port argument and all-ports-busy all behave.
  The browser-opening step wasn't exercised (tests used `--no-open`). `node --test` 45/45,
  `node validate.mjs` OK.
- **Issues touched:** #14 closed.
- **Next:** decide #12 and do #9, then M2 (#3). #13 still needs Jim's call on content.

## 2026-10-09 (review)
- **Reviewed:** 0bf6a19..9d76314
- **Verdict:** Sound; nothing must-fix. Port-scoped localStorage to fix before M4.
- **Findings:** Should fix: (1) port-scoped localStorage — saved selection (and later M4 mastery) splits across localhost:8000, :8001, … because serve.mjs hops ports; (2) an empty answer is graded wrong and uses up the first attempt. Could fix: (3) Data link visible during practice, Back/Data drops the session with no warning (js/main.js:15-21); (4) orderCells leaves same-verb neighbours in ~46% of ter+estar sessions though alternation is always possible (js/session.js:139-150; test only covers vir+ver); (5) serve.mjs Content-Length from stat before streaming can truncate a file saved mid-request, and its path rules have no automated test.
- **Fixed:** (1) `serve.mjs` now defaults to port 4791 (uncommon, so rarely busy); if it has to fall back (4792–4811) or is given another port, it prints a warning that saved settings and progress live on 4791. CLAUDE.md "Run locally" updated. Note: the selection saved on :8000 doesn't carry over; pick it once more on :4791. (2) Submitting an empty box (or only spaces/punctuation) does nothing and keeps focus in the input; uses the existing tested `normalize()`, so no new pure function or test. Checked in the browser with real keystrokes; `node --test` 45/45, `node validate.mjs` OK.
- **Deferred:** (3) #15, (4) #16 (measured 48% over 5000 runs; pôr+poder repeats are unavoidable, 10 vs 6 cells), (5) #17.
- **Next:** decide #12 and do #9, then M2 (#3). #15 before M4. #13 still needs Jim's call on content.

## 2026-10-09: Echo pairs credit both turns (#12) and echo pt check (#9)
- **#12 decided (Jim with the advisor):** Echo (M2) tests the targets in the answer turn;
  cells whose form is only in the question skip Echo. SPEC §6 step 3 reworded; decision 0006.
- **Data finding:** the planned data change was not needed. The brief expected 12 answer-turn
  forms to be missing from `targets` (venho, vim, vi, vimos, fui ×2, foi, estive, pus, fiz,
  fez, trouxe); all of them have been listed since the first commit, with homographs already
  assigned by meaning (vimos → ver.pps.nós; fui/foi → ser). The earlier review note ("in 10
  of 13 echo anchors the id's cell is only in the question turn") was true of the id's cell,
  not of the targets. anchors.json unchanged; nothing to remove from `uncovered_cells`.
  Under the rule, Echo will test 13 cells and skip 9 question-only (mostly tu) cells.
- **Transfer:** unchanged, still 85 of 117 cells on the bare prompt (#13 not updated). vir.pres.eu
  and vir.pps.eu already draw their echo sentences; confirmed in a vir+ver session.
- **#9 validator rule:** for `kind: "echo"`, `pt` must equal `turns[0] + " — " + turns[1]`
  (space, em dash, space; confirmed on all 13 echo anchors). Validator checks are now: target
  forms appear in `pt` (whole word, case-insensitive, accents significant); unique ids;
  symmetric confusion sets; targets match the paradigm; every cell is covered or in
  `uncovered_cells` (never both); echo anchors have two `turns` **and `pt` equals them joined**;
  known kinds; malformed entries reported, not crashed on.
- **Tests:** `node --test` 47/47 (2 new: echo pt passing and failing case; the failing case
  fails against the old validator). `node validate.mjs` OK.
- **Issues touched:** #12 and #9 closed.
- **Next:** M2 (#3). #15 before M4. #13 still needs Jim's call on content.

## 2026-10-09: Leaving a session asks first (#15); M2 Recall and Echo (#3)
- **#15:** the Data link is hidden during practice; a session gets its own history entry so
  Back returns home; Back, "End session" and the title link ask before abandoning an
  unfinished session (Cancel keeps the current item); from the summary they go home without
  asking. Checked in the browser, incl. after "Practise again". Separate commit.
- **M2:** sessions now run Meet → Recall → Echo → Transfer → summary (decision 0007). Recall
  asks for the Meet anchor's whole phrase from its English (the whole exchange for echo
  pairs); Echo shows the question of an echo pair whose answer contains the cell's form and
  asks for the answer. Both grade with the new `gradePhrase()` (js/grade.js): strict on target
  forms, lenient elsewhere; punctuation becomes a space so hyphenated clitics (Vai-se,
  Dou-te, foi-se) still count. New `pickEchoAnchor()` and `formsIn()` in js/session.js. All
  graded steps share one input / accent / empty-answer / one-retry routine in js/practice.js.
  Summary has Recall, Echo and Transfer columns; the headline counts Transfer first tries.
  SPEC §6 step 2 updated. No change to anchors.json.
- **Session length:** a full vir+ver session (20 cells) is now at least 65 screens: 20 Meet +
  20 Recall + 5 Echo + 20 Transfer, plus one per miss (my test run with 4 misses: 69).
  Opened #18 (question): let the picker choose which steps to run.
- **Tests:** `node --test` 61/61 (14 new: gradePhrase incl. echo with/without dash, contrast
  with one form wrong, clitics, empty; pickEchoAnchor incl. a question-only cell → none,
  ver.pps.nós → ver-pps-eles-1, exactly the 13 cells of decision 0006). `node validate.mjs` OK.
  Browser: vir+ver ran Meet 20, Recall 20+3, Echo 5+1, Transfer 20; echo cells show both
  turns' English in Recall and only the question in Echo; question-only tu cells get no Echo;
  the "Vim, vi e venci" contrast is graded on both forms; Back mid-session asks; phone width.
- **Issues touched:** #15 and #3 closed; opened #18.
- **Next:** M3 (#4), Discriminate. Jim: run /second-opinion in a new chat on these commits.

## 2026-10-09 (review)
- **Reviewed:** 9d76314..9017532
- **Verdict:** Sound; nothing must-fix. Echo-pair English glosses omit the graded verb.
- **Findings:** Should fix: (1) echo anchors' answer English omits the verb that Recall and Echo grade (e.g. "From Porto." → "Venho do Porto."; "Me." → "Fui eu."), so a natural answer is marked wrong; in Recall the cue line names the question's cell, not the answer's; (2) no automated tests for the leave-session/Back logic (js/main.js:75-95) or the phase chaining in js/practice.js. Could fix: (3) reload or closing the tab mid-session gives no warning (no beforeunload); (4) after leaving via Back, Forward lands on a dead history entry that shows home, and if the browser suppresses dialogs, confirm() returns false so Back/title link can't leave a session; (5) stale comment on requeue (js/session.js:169) says "After a Transfer answer".
- **Fixed:** none (no must-fix items).
- **Deferred:** (1) #19 (confirmed against the data: 12 of 13 echo answers' English omits the verb; full table in the issue), (2) #20, (3)+(4) #21, (5) #22.
- **Next:** Jim to choose the approach for #19; then M3 (#4), with #20 before M4 (#5).

## 2026-10-09: Echo English (#19, #22); leave/phase tests (#20); M3 Discriminate (#4)
- **#19 (+#22):** reworded the answer half of `en` for the 13 echo anchors so it names the
  verb ("From Porto." → "I come from Porto.", "Me." → "It was me.", …); only those 13 `en`
  lines changed. Recall's and Echo's cue lines now name every graded cell ("tu + eu · vir ·
  present", "eu · ver + vir · PPS") via `describeCells()`/`targetsIn()`. Fixed the stale
  requeue() comment. Browser: Recall on vir-pres-tu-1 shows the new English; the full
  exchange grades correct there, and "Venho do Porto" grades correct in Echo (vir.pres.eu).
  (In Recall, which grades both vens and venho, the answer half alone is a miss, by design.)
- **#20:** `decideLeave()` (ask / leave / stay, plus what to do with the history entry) and
  `planPhases()`/`runPhases()` (phase order, empty phases left out, last-cell hand-off) are
  pure in js/session.js; main.js and practice.js call them. 7 new tests. Back / End / title /
  summary re-checked in the browser: unchanged.
- **M3 (decision 0008):** Discriminate runs after Echo, 5 tap items per cell of a verb with a
  confusion set, alternating "which verb?" (never for a form shared within the set, derived
  from the data) and "which form?" (cue person · verb (gloss) · tense). Interleaved across
  cells; a correct tap moves on after ~600 ms, a wrong one shows the answer and waits for
  Next; no retries. Summary column "n/5". Found while building: **ir/ser PPS cells get no
  Discriminate items** (identical forms make both kinds impossible); ir/ser present cells
  get both kinds, so an ir+ser session shows both kinds, not only "which form?" as planned.
  Glosses with their own brackets show as "estar, to be (state/location)".
- **Tests:** `node --test` 77/77 (63 → 70 → 77); the shared-form rule was mutation-checked
  (3 tests fail with it switched off). `node validate.mjs` OK.
- **Browser:** ter+estar showed both kinds (95 items); ir+ser showed 50 items from the
  present cells only; auto-advance on correct, Next on wrong; summary column; phone width;
  leaving during the auto-advance pause doesn't advance the old session; no console errors.
- **Session length:** full presets are now 107–165 screens before retries (vir+ver 165: 100
  of them Discriminate taps). Numbers added to #18.
- **Issues touched:** #19, #22, #20, #4 closed; commented on #18.
- **Next:** M4 (#5). Jim: run /second-opinion in a new chat on 3e9a065..HEAD; decide #18.

## 2026-10-09 (review)
- **Reviewed:** 3e9a065..7074ee0
- **Verdict:** Sound; nothing must-fix. Discriminate files "which verb?" taps about another verb's form under the session cell; settle before M4.
- **Findings:** Should fix: (1) Discriminate credits each tap to the session cell even when the item is about a different verb's form (js/session.js:282-296; tally js/practice.js:249). E.g. ver.pps.nós gets "viemos→vir" for 3 of its 5 items and never its own form. SPEC §8 builds streak from these taps in M4, so a cell could advance on another verb's form. (2) The Discriminate tap tally lives in js/practice.js and is untested; M4 will store it, so it should be a pure, tested function in js/session.js. Could fix: (3) a partial score like 4/5 uses the same red "missed" style as 0/5 (js/practice.js:307); (4) identical "which verb?" questions are generated by both cells of a confusable pair (e.g. "vens → vir" from vir.pres.tu and ver.pres.tu), and interleave() can place them back to back (adds to #18); (5) after a correct tap, keyboard focus stays on a removed button (js/practice.js:256), unverified.
- **Fixed:** none (no must-fix items).
- **Deferred:** (1) #23 (bug, now; blocks M4, needs Jim's decision; checked: 22 of 60 "which verb?" items in a vir+ver session are about the other verb), (2) #24, (3) #25, (4) #26 (checked: 18 duplicate questions in a vir+ver session; linked to #18), (5) #27 (to be checked in the browser first).
- **Next:** Jim decides #23 (credit by the form shown, or count only the cell's own form); then M4 (#5) with #24.

## 2026-10-09: Discriminate scoring (#23, #24, #25); M4 mastery (#5)
- **#23 (decided, decision 0008 amended):** only Discriminate items about the cell's own form
  count (`counts` on each item): its "which form?" items and "which verb?" items showing its
  own form; "which verb?" items about a confusable verb's form are practice for no cell.
  **#24:** `tallyDiscriminate()` in js/session.js (scored and practice per cell), tested.
  **#25:** summary shows e.g. "3/3 (+2/2 practice)": full green, partial amber, zero red.
  Separate commit.
- **M4 (decision 0009):** js/progress.js (pure): per-cell `streak`, `days` (local dates of a
  correct first Transfer attempt), `events`; mastered derived (streak ≥ 3, ≥ 2 days); "almost"
  is a miss; scored Discriminate taps and every Transfer attempt feed streak in answer order;
  Recall/Echo never do; `validateProgress` for storage and import. js/store.js saves to
  "ancoras.progress" after every scored answer; a malformed value is ignored with a console
  warning and left in place until the next save. Picker: mastery mini grid beside each verb
  (rows tenses, columns persons; new / learning / mastered / uncovered; tooltip with streak
  and days; "✓ tense" when a tense is fully mastered), legend, Progress section with Export
  (ancoras-progress-YYYY-MM-DD.json), Import (validated, confirmed, replaces) and Reset.
  Summary: Progress column with streak and "mastered" / "streak reset". No rule had to change
  from the advisor's defaults; SPEC unchanged. No change to anchors.json.
- **Tests:** `node --test` 93/93 (81 after Part 1; 12 new progress tests). `node validate.mjs` OK.
- **Browser (isolated test profile):** vir · PPS · tu+nós: cells turn learning; a second
  session the same day raised streaks (5→10, 6→12) with days staying 1; a Transfer miss reset
  a streak ("streak reset"); export → reset (grid cleared) → import (grid back); a version-2
  file is refused with a message; with a previous day imported, a clean session reached
  "mastered" (2 days); leaving after 4 Discriminate taps kept them; a malformed stored value
  gives one console warning; phone width.
- **Issues touched:** #23, #24, #25, #5 closed.
- **Next:** M5 (#6), then stop for learner feedback. Jim: run /second-opinion in a new chat on
  9d32a2c..HEAD; try the grid and decide #18.

## 2026-10-09 (review)
- **Reviewed:** 7074ee0..1a14b7d
- **Verdict:** Sound; nothing must-fix. Three quiet ways to lose saved progress (two tabs, silent save failure, damaged data wiped) should be closed before M5.
- **Findings:** Should fix: (1) two tabs overwrite each other (js/store.js:38, :45); (2) failed saves are silent while the page says it saved (js/store.js:33, js/picker.js:185); (3) damaged saved progress wiped on next answer with only a console warning (js/store.js:26). Could fix: (4) "streak reset" badge shows after the streak was rebuilt in the same session (js/practice.js:316); (5) grid streak/days only in hover tooltips, invisible on phones, grid aria-hidden (js/picker.js:102); (6) no test for the event glue in js/practice.js:156 and :259.
- **Fixed:** (1)–(3). js/store.js is now `createStore(storage)`: `record()` re-reads the stored copy (`load()`) before applying each answer, so two tabs build on each other; a damaged or wrong-version value is copied to "ancoras.progress.bad" before the first save and reported; blocked storage or a failed save is reported once and progress carries on in memory (exportable). Problems show in a warning bar on every view (index.html `#store-warning`), and the Progress box says "Not being saved" instead of "Saved". 7 new tests in test/store.test.mjs with a fake storage (incl. two tabs sharing it); `node --test` 100/100; `node validate.mjs` OK. Browser-checked in an isolated profile: two real tabs answering in turn kept both cells' progress; a planted version-2 value showed the page warning and was kept as "ancoras.progress.bad"; a forced setItem failure showed the warning bar and the "Not being saved" note while the grid kept the in-memory answer. Decision 0009 amended.
- **Deferred:** (4) #28, (5) #29, (6) #30.
- **Next:** M5 (#6), then stop for learner feedback.

## 2026-10-09: M5 pt-PT audio (#6)
- **Changed (decision 0010):** js/audio.js now speaks via speechSynthesis: `choosePtPtVoice`
  (pure, tested) takes only pt-PT voices (pt_PT and case variants accepted), honours the
  remembered voice ("ancoras.voice"), never pt-BR or generic "pt"; voices are re-read on
  `voiceschanged`; speak() cancels, then speaks at rate 0.9 in pt-PT, or does nothing without
  a pt-PT voice. Meet plays its anchor on show, Echo plays its question on show; graded
  feedback gets a Play button (no auto-play); speech stops on every screen change and on
  leaving. Home: "Progress and audio" box with a pt-PT voice dropdown (plays a sample on
  change), or the one-line no-voice notice; Play buttons hidden via `body.no-audio`.
- **Tests:** `node --test` 104/104 (4 new voice-choice tests). `node validate.mjs` OK.
- **Browser:** this Mac's Chrome has 3 pt-PT voices (Joana, Joana (Enhanced), Joaquim
  (Enhanced)) among 13 Portuguese ones; the dropdown lists exactly those 3. The first read of
  the voice list came back partial (only a pt-BR voice), and the Audio line redrew itself when
  the full list arrived, which confirms the late-loading handling. A real Joana utterance ran
  start → end (volume forced to 0 so nothing was heard). With a fake voice list: Meet spoke on
  show and on Play, Echo spoke only the question, nothing auto-played after answers, the
  chosen voice was remembered across reloads, leaving cancelled speech; with only pt-BR /
  generic voices the notice showed, no Play button appeared and nothing was spoken.
- **Issues touched:** #6 closed.
- **Next:** stop for learner feedback (SPEC §11). Jim practises; then decide #18 and review
  the open issues before building anything new.

## 2026-10-10: Theme switch (#31)
- Added "Theme: Follow system / Light / Dark" next to Audio in the home screen's "Progress and
  settings" box, remembered in localStorage ("ancoras.theme"; absent = follow system). An
  inline script at the top of <head> sets data-theme on <html> before the stylesheet loads;
  style.css keeps the dark palette under prefers-color-scheme (guarded with
  :root:not([data-theme="light"])), repeats it under :root[data-theme="dark"], and sets
  color-scheme to match. Browser-checked with emulated light/dark: Dark darkens the picker,
  grid, practice screens, feedback and Data tables while the system is light; the theme is set
  before the stylesheet on reload (no flash); Light holds while the system is dark; Follow
  system tracks it. `node --test` 104/104. Issue #31 closed.

## 2026-10-10: Repo renamed `ancoras`; published with GitHub Pages (#32)
- Renamed the GitHub repo TVFpractice → `ancoras` (`gh repo rename`; local remote updated;
  still private; folder and `.claude-account` unchanged). Before publishing, listed the repo:
  no secrets, but Pages exposes every file (notes, docs, `.vscode/settings.json` with the Mac
  username path); Jim chose to publish everything as planned.
- Enabled Pages from `main` / root: https://jamminalley.github.io/ancoras/. Added
  `.nojekyll`, `manifest.webmanifest` (standalone, light-palette colours), home-screen icons
  `icons/icon-192.png` and `icons/icon-512.png` (the "Â" favicon design, drawn on a canvas
  in Chrome since no image tools are installed), and the apple-mobile-web-app meta tags.
  serve.mjs learned the `.webmanifest` content type. Decision 0011.
- Checks: `node --test` 104/104; `node validate.mjs` OK; local serve.mjs serves the new files
  with the right types.

## 2026-10-10: Android steps in the no-voice notice
- The home screen's no-voice notice (js/picker.js) and decision 0010 now also say how to add a Portuguese (Portugal) voice on Android (Jim's phone is a Pixel); the Mac/iPhone wording is unchanged.

## 2026-10-11: Business project; repo moved to professorcdp and made public (#33)
- Transferred jamminalley/ancoras → **professorcdp/ancoras** (HTTP 202; issues and Pages
  config moved; local remote updated). The site then would not build: GitHub replied "current
  plan does not support private GitHub Pages" (professorcdp is on the free plan per GitHub's
  API; epcompanheiro's Pages site is down for the same reason). Jim chose to make the repo
  public.
- Before going public: scanned the full history and all issues: no secrets; the only personal
  item was a personal email address on all 21 commits. With Jim's approval, rewrote the history
  (git filter-branch) to the noreply address 190651337+jamminalley@users.noreply.github.com,
  author and committer; content verified identical; backup bundle kept outside the repo;
  force-pushed with lease; this clone's git config now uses the noreply address. Old→new IDs:
  docs/commit-id-map.md.
- Made the repo public; Pages built; https://professorcdp.github.io/ancoras/ serves index,
  anchors.json, js/, manifest and icons (200) and a session starts with no console errors.
  The old jamminalley address returns 404, as expected.
- **Still to do (Jim):** GitHub still serves the old commits by ID (checked: 200 anonymously,
  with the old email), and issue timelines link some. Ask GitHub Support to remove cached
  views of the rewritten commits in professorcdp/ancoras.
- Docs: PROJECT.md (stamp BUSINESS, address, status), CLAUDE.md (address, public repo,
  noreply), decision 0012, note in 0011. Restamped BUSINESS last (`claude-stamp business .`).
  Issue #33 closed.

## 2026-10-23: Every cell gets an anchor (#8)
- Added 24 anchors (decision 0013) covering the 25 uncovered cells; `uncovered_cells` is now
  empty. Existing anchors untouched (checked field by field and order kept); new ones placed
  next to their verb and tense. 4 established formulas, 20 `needs_native_check`.
- `node validate.mjs`: 15 verbs, 150 anchors, 142 cells covered. `node --test` 105/105: the
  skip-and-count test now uses a copy of the data with poder's new anchors removed, plus a new
  test that the real data skips nothing and saber has 10 cells.
- Browser: a saber session has 10 cells and no "skipped" note; the grid has no uncovered
  squares. ir.pps.tu still gets no Discriminate items (foste is shared with ser).
- Counts: #7 now 100 of 150 to check; #13 now 109 of 142 cells on the bare Transfer prompt
  (the new cells have one anchor each). SPEC §4 and §13 and PROJECT.md updated.
- **Issues touched:** #8 closed; commented on #7, #13.

## 2026-10-23: Learner chooses the steps (#18)
- Picker: "Steps" checkboxes (Meet · Recall · Echo · Discriminate · Transfer), all on by
  default, saved with the selection (`restoreSelection` gives all five for a missing or
  malformed value, e.g. a selection saved before this change); Start disabled with none
  ticked; small print "Progress is recorded in Discriminate and Transfer…". Count line now
  "20 cells · ~165 screens" via the pure `screenCount()`; `planPhases(cells, enabled)` leaves
  out switched-off steps; new `prepareCells()`. Summary shows "—" for switched-off steps, and
  says so when Transfer was off. Decision 0014; 0005 and 0007 amended with a pointer.
- Bug caught in the browser before committing: the summary's own column list was also named
  `steps` and hid the chosen steps, so every column showed "—"; renamed it `columns`.
- Tests: `node --test` 108/108 (new: planPhases subsets, a stale stored selection, the screen
  count; selection tests updated for `steps`). `node validate.mjs` OK.
- Browser: with Meet and Recall unticked a vir+ver session showed "~125 screens", started at
  "Echo · 1 of 5" and ran Echo → Discriminate → Transfer; the summary showed "—" for Recall;
  the choice survived a reload; no-steps disables Start; phone width fine.
- **Issues touched:** #18 closed.
- **Next:** Jim practises; run /second-opinion on 88cb8d6..HEAD.

## 2026-10-24 (review)
- **Reviewed:** a54c316..b6aae01
- **Verdict:** Mostly sound; one privacy slip (personal email in public docs) must be fixed.
- **Findings:** (1) personal email address written out in docs/runlog.md and decision 0012, both served publicly by Pages; (2) Start enabled at ~0 screens (js/picker.js:98-103); (3) Mac username path in .vscode/settings.json; (4) practice.js duplicates prepareCells(); (5) localStorage shared across the whole professorcdp.github.io origin.
- **Fixed:** (1) both lines now say "a personal email address"; a search of the working tree for the address finds nothing. The address was still in the saved files of commits d08cf35, 8b839d7 and 97e91be (IDs from before the 2026-10-24 rewrite; now 5576501, 88cb8d6 and b6aae01, which no longer contain it), pending a history rewrite (done 2026-10-24, see below) and a GitHub Support purge.
- **Deferred:** (2) #34, (3) #35, (4) #36, (5) #37.

## 2026-10-24: Personal data scrubbed from history (#35); Start off at ~0 screens (#34)
- **History rewrite (round 2), decided by Jim:** backup first: a backup bundle in the parent
  folder, outside the repo (`ancoras-backup-2026-10-24.bundle`; holds the history before
  today and the round-1 original). Installed git-filter-repo
  (Homebrew) and rewrote all 26 commits: the personal email address written out in two docs is
  replaced with "a personal email address" in every commit, and `.vscode/settings.json` (Mac
  username path) is removed from every commit. Verified: the address appears 0 times in all
  history; the settings file is in 0 commits; 26 commits with the same messages; the latest
  tree differs from before only by the removed settings file. The local settings file was
  copied aside and restored (it routes this folder to the business Claude account);
  `.vscode/` is now ignored. Removed the round-1 backup ref and cleared old objects locally
  (they're in the bundle). Force-pushed with lease; Pages rebuilt; the live site returns 200
  for the app, 404 for the settings file, and no address in the served docs.
- docs/commit-id-map.md now maps both rewrites (original → between → current). Commit IDs
  quoted in the runlog from between the rewrites were updated to the current ones, except
  where the old IDs are the point (the 2026-10-24 review entry above).
- **#34:** Start is now off whenever the estimate is ~0 screens, with a one-line reason under
  the count (e.g. only Discriminate ticked for dizer, which has no confusion set). The
  decision is the pure, tested `startBlocker()` in js/session.js.
- Tests: `node --test` 110/110; `node validate.mjs` OK. Browser: dizer + Discriminate only →
  "~0 screens", reason shown, Start off; adding Transfer → ~10 screens, Start on.
- **Issues touched:** #35, #34 closed.

### For Jim: GitHub Support request
- **Repository:** professorcdp/ancoras (public)
- **Reason:** personal data in rewritten commits; please remove cached views. The history was
  rewritten on 2026-10-11 and again on 2026-10-24; the old commits below are no longer on any
  branch but are still viewable on GitHub by ID.
- **Old commit IDs (47: the first 21 from before 2026-10-11, then 26 from between the two
  rewrites):**

```
4581f8d4a2e9bffb9bead14680919428425eb435
0bf6a1955cae05de91fb0c8aa04a7808b7f116d5
1ac38a3e88b411edeee9d83a69e7044bab1ebaeb
6a4ab2e77e0b1ee6d75b172de748ad07c73a53ca
9d76314cd6593140c529492e3202ebe4456b510d
aa5fb488425e8cd1996d69daa10a4d1a72dc8889
e3657a412ba0fbddc09df7acdd5775afaeba7446
1563c278224a95c9a929c6e9f5d8ad7fae013a86
901753291d0b44513f6db1e76acfece414ca20f4
3e9a06509dfee81837213189e82aa2423e29bcde
2e817c3b4b17e3e16487e8e382baa3f52ea7236a
9c99ca96b5ee9d276860f06ae8996d2f8c8776c1
7074ee05f8faa7a680d6f10fcbf88437f6bacb71
9d32a2c92f6be707e0574e09d93dacb12430797f
7078a526b533735914518c40b08358bdac1546ba
1a14b7df2ea70ee0262971b2f54fb94984fb0cfc
494a8ee8ccfc9d0dc97617982e7902752aefc908
180b451af77566bdcec38de28af9095fcdf87dfc
1c8ef1dd750819658d13612547455d635e031f58
f27c67e4227bec7667734251acd13b530cf47969
586853eccb6a41c936912e9fa81ad6705fc7334d
115fc0a556956906ec4f7fbaf2e145da1bc62a40
1f191b857140b7dbbb8f46d06615fabf4c23f5e7
f27ba49139eaed474612b475414fedefeadb64b1
7a9140d03899c1044d65a672aa37f62245fc36ac
05e398e22e3400fb4984e1562d43aa374a57cd11
3f733afef1d1bdf622b79ccb789eca89e0c8b2c9
581b8996344116bdcb30ace6bd4a150fa556975c
279b7e3f0a8683d0b9c705b9b23a45d8ac8ba64d
633dba2818abfd6e2c42a5ab67985c667575b8eb
e29919fcfd2147e1e2bb861e895e02129b4eb4d9
c99de6abb5a14219face68dd6c1f2ce1a64c4feb
8acef36c96b59345e468811e8d0d0fe6dc5f757a
0ac743828a9345e065e69c991a762571051bad4f
d3a82064243a9b92621c1b3f55c46953b228e265
63cfd2dfa6201f9741729f2d0c51fc2a9ede1408
b72f4eba969a27ca08bf8751a58016b5ba2076b0
16fc5b16c8ffdac33876c85c7125d2c23e2e0754
a508cd891402de95d7a30130a1c94a76e893abdb
8a4e546e5621c6e9c97693aeeb1ab83d3af4d28d
ae36c056c9f6d823f518abea7beb62c781bd3af8
613877775cddc2906b48aae6edd940099f29c026
d08cf35c84f09c5218379395aa633d61da095316
8b839d73c93b7867bbf4f99a2cc96e32f8fd5f74
97e91be042a1f527c9618ecebe281ac4844fcea8
04b5b8a54f70b782269da7d3f431e9392fe63772
38c2d852a36df7cc4219d66973ae38a00b18f988
```

## 2026-10-25: Forms button on every screen; peeks don't score (#38)
- New js/forms.js: `formsGrid()` (shared with the Data view, which now uses it) and the Forms
  panel (a native <dialog>: Escape and tap-outside close it, focus returns; bottom sheet on
  phones, side-by-side blocks on laptops). Forms buttons on each picker verb row (that verb,
  nothing highlighted) and in the top bar of every practice screen. `formsFocus()` (pure,
  in js/session.js) picks the verbs (the cell's verb, then its confusion set, then any other
  target verb) and the highlighted cells (every target shown, e.g. both cells of an echo
  pair or a contrast line).
- Looked-up attempts (decision 0015): peeking before answering a Recall / Echo / Transfer
  item or a Discriminate tap marks that attempt; `isScored()` returns false for it, so it
  never feeds progress. Feedback and summary show a "looked up" tag. Peeking after answering
  or on Meet changes nothing.
- Tests: `node --test` 115/115 (new: looked-up events never touch progress; formsFocus for a
  confusion pair, an echo pair, a contrast line, the picker, unknown verbs).
  `node validate.mjs` OK.
- Browser (isolated profile, fake speech engine): Forms on every screen at phone width;
  highlights right (Meet "Como vieste? — Vim a pé" marks vieste and vim; "Vim, vi e venci"
  marks vim and vi); opening the panel never cancelled speech; in Transfer, peek → Escape
  (focus back in the box) → correct answer showed "✓ Correct" + "looked up" with the cell's
  progress unchanged; answering first and then peeking scored normally (streak 2 → 3, day
  added). A first browser pass showed no highlights, but that was my test clicking the
  picker's (hidden) Forms button instead of the session's; rechecked correctly. Laptop panel
  blocks now sit side by side (tables had inherited full width).
- **Issues touched:** #38 closed.

## 2026-10-25 (review)
- **Reviewed:** b6aae01..b034c66
- **Verdict:** Sound; one privacy slip (Mac username path in the runlog) and one loophole in the looked-up rule (Discriminate auto-advance) should be fixed.
- **Findings:** (1) username path in docs/runlog.md:319; (2) Discriminate auto-advance peek loophole: a peek during the ~600 ms pause after a correct tap left the panel open over the next item, whose peeked flag started false, so a looked-up answer could score; (3) panel padding click closes it; (4) looked-up tag per cell, not per attempt, plus the streak-reset design note; (5) panel outlives a session left via Back; (6) no tests for the practice.js glue (#30).
- **Tests at review time:** `node --test` 115/115; `node validate.mjs` OK.
- **Fixed:** (1) the runlog now describes the backup as "a backup bundle in the parent folder, outside the repo"; no home-folder path is left in any tracked file (a search of the tracked files for the path prefix finds nothing). The path remains in the history of two commits (ed2bec1, b034c66); we chose not to rewrite history again. (2) Every graded and Discriminate item now starts out looked up if the Forms panel is open as it appears (`formsPanelOpen()` in js/forms.js), so "an answer given while or after the panel was open for that item doesn't score" holds on every path. Not pure (it depends on the dialog), so browser-checked: in a Discriminate-only vir+ver session, a correct tap, then Forms during the pause; the next item (vir.pps.eu, "which form?") appeared under the open panel; after closing it, a correct answer was not recorded (events 1 → 1). Control: an ordinary which-form tap without a peek was recorded (ver.pps.eu events 0 → 1).
- **Deferred:** (3) #39, (4) #40, (5) #41, (6) added to #30.

## 2026-10-26: Data page filter on phones (#42, reported by Jim)
- Jim couldn't get back to the full list after filtering the Data page by verb on his Pixel,
  and after reopening the app the dropdown seemed to have gone. Reproduced at 412×915 (touch):
  the dropdown sits below all 15 verb cards (~5,750 px down a ~50,000 px page), there is no
  "show all" link, and it filters only the anchors, not the verb cards. After reopening, it is
  still there (reset to "All verbs") but out of sight at the top of the page. No code changed.
- Opened #42 (bug, next) with a proposed fix (filter at the top, filtering both sections; a
  "× Show all verbs" button; sticky on phones). Jim is taking it through the advisor first.

## 2026-10-26: Native-speaker review page and import (#43, for #7)
- `review/` (index.html, review.js, review.css, review-core.js): one card per anchor on one
  page; OK / CHANGE / FORM; separate Corrected Portuguese / Corrected English (CHANGE only,
  prefilled) and Comment; progress bar; filters All / Unanswered / CHECK only / Set phrases;
  Jump to first unanswered; Copy / Download answers. Saved in "ancoras.review.v1"; an answer
  given on Portuguese that has since changed shows "Updated" and is never copied. Reuses the
  app's palette, theme, whole-word matching and pt-PT audio (the no-voice notice moved to
  js/audio.js as `NO_VOICE`, shared with the picker). Lessons from EPspokenfrequency's review
  pages designed out (no paging, no side-effect verdicts, filters that don't shift
  mid-answer, separate fields, stale answers, raw paste kept, reviewer anonymous).
- `review-import.mjs <file> [--write]`: keeps the raw text as review/answers-YYYY-MM-DD.txt;
  dry run reports applied / skipped / flagged; --write commits the raw file first, then
  applies, validates and writes. Tried on a sample (dry run in the repo, --write in a
  throwaway clone): 3 applied (incl. an echo re-split), 3 skipped (a dropped form, an unknown
  id, a bad line), 1 FORM flagged; the raw file was committed before the data. Test files
  removed afterwards.
- Tests: `node --test` 124/124 (9 new for review-core: parsing incl. "|" inside text and
  accents, the stale rule, form-still-present, echo re-split). `node validate.mjs` OK.
- Browser at Pixel size: three answers persist across a reload; Copy gave exactly three lines;
  an answered anchor whose Portuguese changed (simulated) showed "Updated" and dropped out of
  Copy (2 lines); filters 147 / 100 / 50; Jump went to the first unanswered card. Fixed while
  checking: chips rendering, the toolbar is pinned only on wide screens (it took a quarter of
  a phone screen), field names.
- Decision 0016. #7 stays open until her answers are applied.

## 2026-12-12 (advisor handover)
From the retiring advisor chat. No code changes.

**State:** v1 is complete (M0–M5) plus dark mode, step selection, an anchor for every cell, the
Forms panel, and the native-speaker review page. Live at https://professorcdp.github.io/ancoras/.
Nothing is in progress. The project is in the learner-feedback phase (SPEC §11): build nothing
new until Jim reports back from practising.

**Waiting on Jim (not recorded elsewhere):**
1. Native review (#7): the review page went live 2026-10-26. As of 2026-12-12 no answers have
   been imported (no review/answers-*.txt; 100 anchors still `needs_native_check`). Jim is to
   check his WhatsApp thread with the reviewer for a paste starting "ÂNCORAS REVIEW". If found:
   save it as review/incoming.txt and run the import as a dry run first. If not: nudge her; the
   link still works and partial answers persist in her browser on the same device.
2. #42 (Data page filter buried on phones): the coder's proposed fix is fine by the advisor;
   it only needs Jim's go-ahead.
3. GitHub Support purge of the 47 old commit IDs (list in the 2026-10-24 entry). Whether Jim
   sent the request is unknown; ask him.
4. Boring Phone (Jim's own Android launcher, a separate project) doesn't accept pinned
   shortcuts, so no browser can add Âncoras to his Pixel's home screen. A feature brief was
   given to that project's chat; status unknown. Until then he uses a browser bookmark. Nothing
   to change in this repo.
5. Practice feedback, which should drive #13 (109 of 142 cells use the bare Transfer prompt),
   #29 (grid numbers invisible on phones) and the smaller "later" issues.

**Lessons for the next advisor:**
- Read anchors.json properly before prescribing data edits: a truncated grep led to a wrong
  brief in #12, which the coder caught.
- A built GitHub Pages config doesn't prove a site is served; fetch the address. The
  professorcdp org is on the free plan, so Pages needs a public repo.
- The repo is public. Keep email addresses, home-folder paths and the reviewer's name out of
  every tracked file, the runlog included (two slips, both caught by review).
- Progress is per browser and per address, and no browser syncs it; Export/Import is the only
  way to move it. Changing the site address resets everyone's progress.
- Jim's devices: Pixel (Android, Boring Phone launcher), Mac laptops, a Dell (Windows). On
  Android Chrome the install item is now "Install and create shortcut", low in the ⋮ menu.

## 2026-12-14: Native review applied (#7); slice m-01 (first /lead chat)
- The reviewer's answers arrived by email: 150 answers, all OK. Jim pasted them into the chat;
  the lead saved them verbatim and ran `review-import.mjs` (dry run: 150 applied, 0 skipped,
  0 flagged; then `--write`). Raw text kept as review/answers-2026-12-14.txt (f069fed, committed
  before the data). anchors.json: 100 anchors went from `needs_native_check: true` to `false`,
  nothing else changed (65a2814). `node validate.mjs` OK. #7 closed.
- That broke one test, which assumed the real data still had an unchecked anchor. Slice
  [m-01](briefs/m-01-review-test-own-data.md): the test-writer made two tests in
  test/review.test.mjs build their own unchecked input; no builder step (no app code changed);
  reviewer PASS first round, no findings. Merged as 6948e5a. `node --test` 124/124.
- DECISIONS-FOR-JIM.md now holds the open questions from the 2026-12-12 handover; the #7
  question is answered. Still open there: what to build first (lead recommends #42), the
  go-ahead for #42, the GitHub Support purge request, practice feedback.
- Not done, needs Jim's approval because it is SPEC.md: §13 still says "100 of 150" anchors
  need a native check; it should now read as done.
- Next: Jim's answers in DECISIONS-FOR-JIM.md. If #42 gets the go-ahead, the lead writes its brief.

## 2026-12-14: Data page filter on phones (#42), slice p-01
- Jim approved #42 and the SPEC.md §13 update (native check done; ff4682d).
- Slice [p-01](briefs/p-01-data-filter-on-phones.md): the verb filter is now a bar at the top
  of the Data page, filters both the Verbs and the Anchors sections, has a "× Show all verbs"
  button, and stays stuck to the top of the screen on phones (≤700 px). New pure module
  js/data-filter.js (`filterByVerb`), used by js/data-view.js; index.html and style.css changed.
- Test-writer: 13 tests in test/data-filter.test.mjs, all shown failing first. Builder: passed
  first try. Reviewer: PASS first round; one side finding, now #44 (bug, later). Lead: checked
  in Chrome at 412×915 (vir 19 of 150, haver 2 of 150, bar still at the top after scrolling,
  clear button restores 15 verbs / 150 anchors), at 1280×800 (not sticky) and in dark theme
  (bar not see-through). `node --test` 137/137; `node validate.mjs` OK. Merged as 9fad07f; #42 closed.
- CLAUDE.md's Layout list now names js/data-filter.js (added by the lead at Jim's request).
- Waiting on Jim (DECISIONS-FOR-JIM.md): the GitHub Support purge request; practice feedback.
  Jim to try the Data page on his Pixel.
- Next: nothing planned. Back to the learner-feedback phase until Jim says what's next.

## 2026-12-20: Practice feedback, roadmap, Stage 1 started (second /lead chat)
- Jim gave practice feedback and agreed a staged roadmap with the advisor. Recorded as
  decisions 0017 (Discriminate needs both verbs of a pair in the session; amends 0008), 0018
  (Forms panel shows only the session's verbs; amends 0015), 0019 (American English) and 0020
  (roadmap, stages 1–5, with Stage 1's exit). SPEC §6 step 4 and its Forms sentence updated.
  CLAUDE.md has the American English rule.
- Issues: #45–#49 are Stage 1 (priority: now); #50–#53 Stage 2 (next); #54–#60 Stages 3–5
  (later). #13 retitled "109 of 142" and noted as a Stage 2 item.
- Housekeeping: PROJECT.md now says the GitHub purge request was sent (2026-12-19).
- DECISIONS-FOR-JIM.md: practice feedback answered; one open note listing the small
  assumptions the lead made for Stage 1 (gloss wording, the home screen's Forms button, etc.).
- **Stage 1 slices, smallest first:** 1-01 American English (#47), 1-02 Discriminate needs
  both verbs (#45), 1-03 Forms panel session verbs only (#46), 1-04 Data page text search
  (#48), 1-05 Back inside practice steps (#49, with #21 where it overlaps).
- **Slice [1-01](briefs/1-01-american-english.md), merged as 168644b:** "Practise" → "Practice"
  everywhere visible, "tick" → "choose", "come round" → "come around", and seven English
  glosses reworded; Portuguese untouched and all 150 anchors still checked. Test-writer: 8
  tests (6 failing first, 2 guards) plus one changed assertion. Builder: second try (the
  brief had missed a comment in js/progress.js; the lead fixed the brief). Reviewer: PASS
  first round, no findings. Lead: checked in Chrome at 412×915. `node --test` 145/145;
  `node validate.mjs` OK. #47 closed.
- **Slice [1-02](briefs/1-02-discriminate-needs-both-verbs.md), merged as e1a7c16:** Discriminate
  now runs only for cells whose verb and its confusable partner are both in the session (new
  `sessionVerbsOf`; `discriminateItemsFor` takes the session's verbs and gives nothing
  without them). Test-writer: 10 new tests and one extended, all failing first. Builder:
  first try. Reviewer: PASS first round (old and new output identical for full pairs, 800
  comparisons). Lead: in Chrome at 412×915, a vir-only session had no Discriminate screens,
  vir+ver had 20, and vir with only Discriminate chosen cannot start. `node --test` 155/155.
  #45 closed.
- **Slice [1-03](briefs/1-03-forms-panel-session-verbs.md), merged as 585094b:** the Forms panel
  shows only the session's verbs (`formsFocus` takes `sessionVerbs`; without it no partner is
  added). On the home screen a row's button shows that verb plus its partner only if the
  partner is ticked. Test-writer: the four old `formsFocus:` tests replaced by 10 (9 failing
  first). Builder: first try. Reviewer: PASS first round, no findings. Lead: checked in
  Chrome at 412×915 in vir-only and vir+ver sessions and on the home screen. `node --test`
  161/161. #46 closed.
- **Slice [1-04](briefs/1-04-data-text-search.md), merged as 9a65df1:** a search box in the Data
  page's filter bar: matches the Portuguese and English of anchors (any part of the text,
  accents and capitals ignored), combines with the verb filter, "× Show all" clears both,
  "No matches." when nothing fits. New pure `foldText` and `filterData` in js/data-filter.js.
  Test-writer: 28 tests, then 3 more in rework. Builder stopped at one old test that
  contradicted the brief (the lead's mistake; brief and test corrected). Reviewer: round 1
  BLOCKED (a crash on a chosen verb with a broken entry while searching), fixed, round 2 PASS
  by a fresh reviewer. Lead: checked in Chrome at 412×915 (dark) and 1280×800 (light).
  `node --test` 192/192. #48 closed.
- **Slice [1-05](briefs/1-05-back-inside-practice.md), merged as 514e398:** a "‹ Back" button inside
  practice (decision 0021): a look-back trail of read-only copies with audio replay, Forward
  back to the untouched live screen, no grading, no effect on progress; looking back at a
  screen that showed the pending form marks that attempt "looked up". New pure js/trail.js.
  Test-writer: 13 tests. Builder: first try. Reviewer: PASS; then the lead's browser check
  found the brief's peek rule too broad for Transfer (an answer marked "looked up" after
  looking at a screen that never showed the form); brief corrected, builder reworked, a fresh
  reviewer PASS, check repeated and passed. `node --test` 205/205. #49 closed. Issues #61,
  #62 (reviewer's findings) and #63 (no test loads the DOM modules). #21 left as it is, with
  a comment: nothing overlapped.
- **Stage 1 exit:** all five slices merged; report in [evidence/stage-1.md](evidence/stage-1.md).
  The stage is closed only when Jim has read it and said so.
- Waiting on Jim (DECISIONS-FOR-JIM.md): the Stage 1 assumptions, including whether the
  phone's back gesture should look back. Also the GitHub purge ticket (25 more IDs to add).
- Do not start Stage 2 (#50–#53, #13): the advisor and Jim design it first.
- Next: Jim reads the Stage 1 report and tries the five changes on his Pixel.

## 2026-12-20: Stage 1 closed
- Jim read the Stage 1 report (docs/evidence/stage-1.md), said the assumptions are fine, and
  closed Stage 1. DECISIONS-FOR-JIM.md has nothing open; decisions 0018 and 0021 now say the
  lead's readings were confirmed.
- Still not proven, as the report says: nothing was tried on a real phone, and the audio
  replay was not heard. Jim to try the five changes on his Pixel when he practices next.
- Open from Stage 1: #61, #62, #63 (later); #21 and #44 unchanged.
- Waiting on Jim: the GitHub purge ticket (25 more commit IDs to add by replying; then the
  lead re-checks that all 26 addresses return 404).
- Next: Stage 2 (#50–#53, #13) waits for its design by the advisor and Jim; once it is in
  SPEC.md with an exit, start a fresh /lead chat.

## 2026-12-21: Stage 2 designed and started (third /lead chat)
- Jim and the advisor designed Stage 2 (learning core). Recorded as decision 0022 (levels per
  form 0–5, slipping after a miss, what is saved, the trouble list, the pair guardrail, more
  Transfer sentences), which replaces 0009. SPEC.md §4, §5, §6, §8 updated; §11 has the
  Stage 2 exit.
- **Stage 2 is built on the `stage-2` branch, not `main`.** Pushing `main` publishes the site
  and the first slice changes how progress is saved, so slices merge into `stage-2` (pushed
  to GitHub as a backup) and reach `main` only at the stage exit. Slice branches start from
  `stage-2`. Do not push `stage-2` work to `main` before the exit.
- DECISIONS-FOR-JIM.md has one open note: the details the lead filled in (the `stage-2`
  branch, what counts as a miss, how a drop is re-earned, ir/ser PPS topping out at level 4,
  the new storage key, the made-up fixture, the guardrail button, the advisor's defaults).
  The lead builds on them meanwhile.
- **Slices planned:** 2-01 format and conversion; 2-02 levels 0–4, misses and dates, Meet
  events; 2-03 slipping and drops; 2-04 level 5, top level, "complete"; 2-05 grid by level
  with tap-for-details (#29); 2-06 summary by level (#28, #40); 2-07 trouble list and
  "Practice these"; 2-08 guardrail. Then the stage exit. Side track, not needed for the exit
  (#13): T-01 hide unchecked Transfer sentences and validate them; T-02 review page and
  review-import; T-03 draft the 109 sentences.
- **Slice [2-01](briefs/2-01-progress-v2-format.md), merged into `stage-2` as f15bf20:** saved
  progress is version 2 (level, run, slipping, holdFrom, misses per step, missDates, last,
  lastMiss, plus the old streak/days/events), saved under "ancoras.progress.v2"; a version 1
  value in the browser or in an export file is converted (`migrateV1`), and the old
  "ancoras.progress" value is never written or removed. Nothing the learner sees changed.
  Test-writer: 20 new tests, 5 old assertions updated. Builder: first try. Reviewer: PASS
  first round; one side finding, #64 (for 2-02). `node --test` 225/225; `node validate.mjs` OK.
- The fixture test/fixtures/progress-v1-export.json was built with the live site's own code
  in Node (made-up practice), because the browser tool would not connect. Still to do at the
  stage exit: a real export from the live site in a browser, imported into the new version;
  and Jim imports his own export.
- 2026-12-22: Jim said to carry on through Stage 2 without stopping between slices (stop at
  the stage exit, a blocking question, or a stuck slice).
- **Slice [2-02](briefs/2-02-levels-0-to-4.md), merged into `stage-2` as 32659d8:** `applyEvent`
  now sets the level (Met from Meet or any answer; In a phrase from a first-try Recall or
  Echo; On its own from a first-try Transfer; Holding from `isHolding`), saves misses per
  step, `missDates`, `last`, `lastMiss`, and copies everything (#64 fixed, closed). New
  `LEVELS`, `levelOf`; new pure `answerEvent` in js/session.js (Recall and Echo are judged
  on the form's own grade); js/practice.js records Meet, Recall and Echo events. Nothing the
  learner sees changed. Test-writer: 39 tests; the builder stopped at two tests that
  contradicted the brief, a fresh test-writer corrected them. Reviewer: PASS first round, no
  findings. `node --test` 264/264.
- **Slice [2-03](briefs/2-03-slipping.md), merged into `stage-2` as 9c96612:** a miss on a form at
  level 3 or above keeps the level and sets `slipping`; a first-try Transfer on a later day
  clears it; a further later-day miss drops one level (from 5: `run` 0; from 4: `holdFrom`
  set, so Holding is re-earned from after the drop; below 3 the mark goes). New
  `isSlipping`. Test-writer: 44 tests, three older ones narrowed. Builder: first try.
  Reviewer: PASS first round, no findings. `node --test` 308/308.
- **Slice [2-04](briefs/2-04-contrast-proof.md), merged into `stage-2` as 3853ec0:** scored
  Discriminate taps build `run`; a level 4 form that is not slipping with a run of 3
  (`CONTRAST_RUN`) becomes level 5, checked on every event. New pure `topLevel` (5 where
  Discriminate can score the form, else 4: the ir/ser PPS and verbs without a partner) and
  `tenseComplete` in js/session.js. Test-writer: 29 tests, two older ones adjusted. Builder:
  first try. Reviewer: PASS first round, no findings. `node --test` 337/337. The rules for
  #50 and #51 are now complete; the screens still show the old three states.
- **Slice [2-05](briefs/2-05-grid-by-level.md), merged into `stage-2` as aa70e55:** the home grid is
  colored by level (`lv0`–`lv5`) with a dot for slipping; the grid is one button per verb
  that opens a panel of large form buttons, and tapping a form says its level, days and
  misses in words (`formDetails`, `formLabel`, `summarizeForms` in js/progress.js); "✓ tense"
  means complete; new legend and Steps note. Test-writer: 24 tests (new
  test/home-levels.test.mjs reads the source). Builder: first try. Reviewer: PASS first
  round; side findings #65, #66, #67. Lead: checked in headless Chrome at 412×915 light and
  dark, and 1280×800. `node --test` 361/361. #29 is done on `stage-2` (close it at the exit).
- **Slice [2-06](briefs/2-06-summary-by-level.md), merged into `stage-2` as d997575:** the summary's
  last column is "Level": the level name plus tags from the new `levelChanges` (↑ / ↓ from
  the old level, slipping, no longer slipping); "looked up" is kept per attempt
  (`lookedUpNote`: "looked up on the first try" etc.) and Discriminate counts looked-up taps
  apart (`tallyDiscriminate`); the old mastered code and styles are removed (`cellStatus`,
  `isMastered`, `groupMastered`, `.reset-tag`; #65 closed). Test-writer: 30 tests; the
  builder stopped at one older assertion that contradicted the brief, corrected by a fresh
  test-writer. Reviewer: PASS first round. Lead: a 20-screen session played in headless
  Chrome at 412×915; the saved values matched, which also settles slice 2-02's owed check.
  New issue #68 (summary layout on phones). `node --test` 384/384. #28 and #40 are done on
  `stage-2` (close them at the exit).
- **Slice [2-07](briefs/2-07-trouble-forms.md), merged into `stage-2` as a239138:** a "Giving you
  trouble" box on the home screen (new pure `troubleForms`, `troubleReason`: slipping first,
  then 2 or more misses in the last 14 days, 8 at most) with "Practice these", which starts
  a session of exactly those forms (`buildCells` takes `selection.keys`) without touching
  the remembered selection. Test-writer: 24 tests. Builder: first try. Reviewer: PASS first
  round; side finding #69 ("Practice these" can start with no screens; planned for 2-08).
  Lead: checked in headless Chrome at 412×915. `node --test` 408/408.
- **Slice [2-08](briefs/2-08-pair-guardrail.md), merged into `stage-2` as d92934c:** pressing Start
  with both verbs of a pair where neither has a foothold in a tense (4 of 5 forms at level
  3 or above) shows a warning box with "Practice <verb> only" and "Go ahead anyway" (new
  pure `hasFoothold`, `guardrail`, `guardrailText`, `guardrailDrops` in js/session.js);
  "Practice these" is exempt and can no longer start with no screens (#69 fixed, closed).
  Test-writer: 30 tests. Builder: first try. Reviewer: PASS first round, no findings. Lead:
  checked in headless Chrome at 412×915. `node --test` 439/439.
- **All eight Stage 2 slices are merged into `stage-2`.** Next is the stage exit.
- **Browser checks:** the browser tool will not connect, so the lead drives headless Chrome
  with a small script kept outside the repo (throwaway profile, local server on another
  port). Nothing is owed now.
- Waiting on Jim: the open note in DECISIONS-FOR-JIM.md; the GitHub purge ticket (unchanged).
- **Stage 2 exit checked (2026-12-22), report in [evidence/stage-2.md](evidence/stage-2.md):**
  `node --test` 439/439 and `node validate.mjs` OK on `stage-2`. In headless Chrome: the
  fixture's made-up practice was put into the live site, the live Export button's file was
  byte-for-byte test/fixtures/progress-v1-export.json, and that file imported into the new
  version through Import with nothing lost (7 forms; same streak, events and days; levels
  4, 4, 3, 3, 3, 1, 1). A browser holding old-format progress showed it converted; after one
  answer the new key was written and the old key was unchanged byte for byte.
- **Not published.** `stage-2` is not merged into `main`. Waiting on Jim (DECISIONS-FOR-JIM.md):
  the go-ahead to publish, and the note "Stage 2 details the lead filled in". On his go:
  `git switch main`, `git merge --no-ff stage-2`, run both checks, push, check the live site
  serves the new code, close #50, #51, #52, #53, #29, #28, #40, delete the `stage-2` branch
  (local and on GitHub), and update CLAUDE.md's two `stage-2` notes. The stage is closed
  only when Jim says so.
- Not started: the Transfer sentences (#13; slices T-01 to T-03). Stage 3 must not be started.
- This chat ran eight slices; start a fresh /lead chat for whatever comes next.
- Next: Jim reads the Stage 2 report and says whether to publish.

## 2026-12-22: Stage 2 published (fourth /lead chat)
- Jim read the summary, said he had exported his progress, and said to publish.
- `stage-2` merged into `main` as 60eb8cf (`git merge --no-ff`). Before pushing: `node --test`
  439/439, `node validate.mjs` OK. Pushed; GitHub Pages built 60eb8cf; nine live files
  (index.html, style.css, anchors.json and the six main js files) were downloaded and are
  byte-for-byte the merged code.
- Closed #50, #51, #52, #53, #29, #28, #40. Deleted the `stage-2` branch, local and on GitHub.
  CLAUDE.md's two `stage-2` notes updated; slice branches start from `main` again.
- DECISIONS-FOR-JIM.md: the publish question is answered. Still open: "Stage 2 details the
  lead filled in".
- **Stage 2 is not closed yet.** Waiting on Jim: try it on the Pixel (grid panel, trouble
  box, warning box), check his own progress converted, then say the stage is closed.
- Not started: the Transfer sentences (#13; T-01 to T-03), on Jim's word. Leftovers #66, #67,
  #68. Stage 3 must not be started. The GitHub purge ticket is unchanged.
- Later the same day Jim went through "Stage 2 details the lead filled in" and said to leave
  all of them as built; the note is moved to Answered. Nothing is open in DECISIONS-FOR-JIM.md.
- Next: Jim's check on his phone and his word to close the stage; then #13 or #68.

## 2026-12-22: Stage 2 closed (fifth /lead chat)
- Jim said to consider Stage 2 closed. **Stage 2 is closed** (report: docs/evidence/stage-2.md).
- Jim gave the go-ahead for #68 (session summary on phones) as one small slice:
  docs/briefs/p-02-summary-level-on-phones.md.
- **Slice p-02 merged as 07d34aa** (#68 closed). Session summary: Level now sits right after
  Form, its change tags drop under the level name when there is no room, and "(+N looked
  up)" in the Discriminate column has a real space before it. Test-writer: 5 tests, then 1
  more for the rework. Builder: js/practice.js, style.css. Reviewer: PASS round 1; the lead's
  phone check then failed (tags could not wrap, there was no space to break at: a hole in the
  brief), so one rework round, then a fresh reviewer: PASS. Lead: headless Chrome at 412×915
  and 1280×800. `node --test` 445/445, `node validate.mjs` OK. New issue #70 (later).
- Nothing is open in DECISIONS-FOR-JIM.md. The GitHub purge ticket is unchanged.
- Next: the Transfer sentences (#13; slices T-01 to T-03), on Jim's word; show him the
  three-slice plan first. Stage 3 is not designed and must not be started.

## 2026-12-24: Transfer sentences started (fifth /lead chat, continued)
- Jim approved the three-slice plan for #13 and said to run T-01 and carry on to T-02. Still to
  decide before T-03: does he want to read the 109 drafts first, and is the native reviewer
  willing to do another round.
- **Slice t-01 merged as 76a2eab** (#13 stays open). A Transfer sentence marked
  `needs_native_check` is never shown (the bare prompt stays), and `node validate.mjs` now
  checks each anchor's `transfer` list. Test-writer: 19 tests (16 failing first, 3 guards).
  Builder: js/session.js, js/validate.js. Reviewer: PASS, round 1. Lead: headless Chrome on a
  throwaway copy with one checked and one unchecked sentence. `node --test` 464/464. New
  issue #71 (later). Learners see no change: every `transfer` list is still empty.
- **Slice t-02 merged as bf5c74a** (#13 stays open). The review page shows each Transfer sentence
  as its own card (id `<anchor id>-t<position>`), opens on the CHECK cards when there are any,
  and `review-import.mjs` applies the answers to the right sentence. Test-writer: 18 tests, all
  failing first. Builder: review/review-core.js, review/review.js, review/index.html,
  review-import.mjs. Reviewer: PASS, round 1, no findings. Lead: full round trip in headless
  Chrome on a throwaway copy (review page, answers text, import, the app's Transfer step).
  `node --test` 482/482. New issue #72 (later).
- Waiting on Jim (DECISIONS-FOR-JIM.md): is the reviewer willing to do another round, and does he
  want to read the drafts first. Both block T-03 only. The GitHub purge ticket is unchanged.
- Next: T-03 (draft the 109 sentences), best in a fresh /lead chat. Stage 3 must not be started.
- Later the same day Jim answered both: the reviewer is willing, and he wants to read the drafts
  first. The lead drafted all 109 sentences into docs/briefs/t-03-transfer-sentences.md
  (status draft; checked by script: each contains its form once, none repeats an anchor).
- Waiting on Jim: to read the drafts and say which to change. Then T-03 runs (the builder adds
  them to anchors.json as unchecked), then Jim sends the reviewer the review page link.
- Jim read the drafts, said "fine as they are" and to go ahead with T-03.
- **Slice t-03 merged as 564c3fc** (#13 stays open until the answers are imported). anchors.json has
  109 new Transfer sentences, one for each form that had only the bare prompt, all unchecked,
  so learners see no change yet. Test-writer: 6 tests (4 failing first, 2 guards). Builder:
  anchors.json only. Reviewer: PASS, round 1. Lead: compared the entries with the approved
  list by script; review page opens on the 109 CHECK cards of 259. `node --test` 488/488.
  New issue #73 (later).
- Waiting on Jim: send the reviewer https://professorcdp.github.io/ancoras/review/ and bring her
  answers text back. Don't edit `transfer` lists meanwhile. The GitHub purge ticket is unchanged.
- Next: import her answers (`node review-import.mjs <file>`, then `--write`), check the app
  shows the sentences, close #13. This chat has run five slices: start a fresh /lead chat.

## 2026-12-26: Transfer sentences shown before the native check (sixth /lead chat)
- Jim said to treat the 109 new sentences as good for now (the reviewer approved all 150
  anchors last time; he will do the check with her later) and to keep their flags.
  **Decision 0023:** Transfer shows a sentence whether or not it is flagged; the flag now only
  marks it for the review page. Replaces that point of decision 0022. SPEC.md §4 and §6 updated.
- **Slice t-04 merged as 1e38a69** (#13 stays open until her answers are imported). Test-writer:
  replaced the 6 old-rule tests with 10 of the new rule, all failing first. Builder:
  js/session.js, one line removed. Reviewer: PASS, round 1. Lead: Chrome at 412×915, a
  Transfer-only session of dar, trazer and querer: 30 of 30 forms showed a full sentence with
  its English, none the bare prompt; the review page still shows 109 CHECK cards.
  `node --test` 492/492, `node validate.mjs` OK. No new issues. anchors.json unchanged.
- Waiting on Jim (DECISIONS-FOR-JIM.md): the reviewer's answers, whenever he does the check with
  her; whether the repo should be private. Don't edit `transfer` lists meanwhile. The GitHub
  purge ticket is unchanged.
- Next: import her answers when they come, then close #13. Stage 3 must not be started.
- Later the same day Jim answered the repo question: keep it public for now. Moved to Answered
  in DECISIONS-FOR-JIM.md. Only the reviewer's answers are still open there.
