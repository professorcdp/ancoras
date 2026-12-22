# Stage 2 report: the learning core

**Date:** 2026-12-22. **Stage:** 2 of the roadmap (decision 0020), designed in decision 0022.
**Status:** built and checked on the `stage-2` branch. **Published 2026-12-22** on Jim's
go-ahead (merge 60eb8cf on `main`; the live site's files were compared with the merged code
and match). The rest of this report is as written before publishing. The stage is closed
only when Jim says so.
**Exit, as agreed:** points 1 to 5 of the design built and merged; `node --test` and
`node validate.mjs` pass; a saved-progress file exported from the live version 1 site imports
cleanly into the new one with nothing lost (the file kept as a test fixture, with no personal
details in it); checked in the browser at phone size; an evidence report for Jim.

## What was proven

All eight slices are merged into `stage-2`. On the final code **439 of 439 tests pass** and
the content check reports "anchors.json OK: 15 verbs, 150 anchors, 142 cells covered". Each
visible change was also tried by the lead in Chrome at a phone's screen size (412×915,
touch), on a local server, in a throwaway browser profile, so no real saved progress was
touched.

1. **Levels per form.** Every form now has a level: New, Met, In a phrase, On its own,
   Holding, Contrast-proof. A real session was played: a form shown in Meet and recalled on
   the first try ended "In a phrase"; a first-try Transfer ended "On its own" with today's
   date saved; a wrong first try was saved as one miss and earned nothing; an answer given
   after opening Forms changed nothing. Holding (three days over a week) and Contrast-proof
   (a run of three right Discriminate answers) cannot be reached in one sitting, so they are
   proven by tests only, e.g. "a level 4 form becomes level 5 on its third correct scored
   tap in a row, not on the second". The ir/ser PPS forms and the verbs without a partner
   top out at level 4.
2. **After a miss.** A miss on a form at "On its own" or above keeps the level and marks it
   slipping; a clean Transfer on a later day clears the mark; another miss on a later day
   drops one level. Proven by 44 tests that step through days, including a worked example
   (drop from Holding, then three new days over a week to earn it back). In the browser,
   with made-up slipping forms, two further misses showed "On its own ↓ from Holding" on
   the summary.
3. **What is saved, and old progress.** Misses per step, the dates of recent misses, last
   practiced and last missed are saved per form. **Old progress converts with nothing
   lost:** made-up practice was put into the live site, the live site's own Export button
   was pressed, and the downloaded file was imported into the new version through its
   Import button. All seven forms arrived with the same streak, answer count and dates, at
   the expected levels (two at Holding, three at On its own, two at Met). That exported
   file is byte-for-byte the test file kept in the repo (test/fixtures/progress-v1-export.json),
   and it holds only form names, counts and made-up dates. Also tried: a browser that
   already holds old-format progress. The new version showed it converted at once; after
   one answer the new copy was saved beside it and the old copy was unchanged, byte for byte.
4. **Trouble forms and the grid.** The home grid is colored by level, with a dot on
   slipping forms. Tapping a verb's grid opens a panel of large form buttons; tapping *vim*
   read "Level 4 of 5: Holding, slipping since 2026-12-18 / Right on its own on 3 days,
   last 2026-12-10 / Misses: 1 in Recall, 2 in Transfer, last 2026-12-18 / Last practiced
   2026-12-18". Every button carries the same words as a label for screen readers. With
   made-up progress the "Giving you trouble" box listed two slipping forms, then forms with
   3, 2 and 2 misses in the last 14 days, and left out a form whose misses were all older.
   "Practice these" started a session of exactly those five forms and left the remembered
   selection alone. The summary's last column is now "Level" with what changed ("↑ from
   New"), and "streak" and "mastered" appear nowhere. The "looked up" tag now says which
   try it belongs to.
5. **Guardrail.** With nothing practiced, the vir + ver preset and Start showed "vir and ver
   are easy to mix up, and neither is steady yet in the present or the PPS", and nothing
   started. "Go ahead anyway" started both verbs (20 forms). "Practice vir only" unticked
   ver and started vir alone (10 forms). With ver steady in both tenses there was no
   warning; with ver steady only in the present the warning named only the PPS. "Practice
   these" never shows the warning.

## How each was built

One slice each: the test-writer wrote tests and showed them failing, the builder wrote the
code, a reviewer who had not seen the builder's explanation judged it against the brief, and
the lead checked it. The full record of each is in its brief:
[2-01](../briefs/2-01-progress-v2-format.md) new saved format and conversion,
[2-02](../briefs/2-02-levels-0-to-4.md) levels 0 to 4 and misses,
[2-03](../briefs/2-03-slipping.md) slipping,
[2-04](../briefs/2-04-contrast-proof.md) level 5,
[2-05](../briefs/2-05-grid-by-level.md) the grid,
[2-06](../briefs/2-06-summary-by-level.md) the summary,
[2-07](../briefs/2-07-trouble-forms.md) the trouble list,
[2-08](../briefs/2-08-pair-guardrail.md) the guardrail.

Every reviewer passed its slice on the first round. Three times the builder stopped at an
older test that contradicted the new brief (slices 2-02, 2-06) and did not bend the code; a
fresh test-writer corrected the test each time, and the reviewer judged the corrections
stricter or necessary, not weaker.

## What is not proven

- **Nothing was tried on a real phone or with a screen reader.** The checks used Chrome on
  a laptop set to a phone's screen size, driven by a script. Jim should try it on his Pixel
  once it is live: the grid panel, the trouble box, the warning box.
- **Jim's own saved progress has not been converted yet.** It converts the first time he
  opens the site after publishing. The old copy stays in the browser untouched as a backup,
  and pressing Export on the live site before publishing gives a second one.
- **Holding, Contrast-proof and slipping across days rest on tests**, not on a browser
  check: they need a week of real dates.
- **The on-screen behavior of the home screen and the summary has no automated tests** that
  run it; the tests read the code, the reviewers read it, and the lead tried it once (#63).
- **Several details are the lead's reading of the design**, listed in DECISIONS-FOR-JIM.md
  for Jim to confirm or change: what counts as a miss, how a dropped level is earned back,
  the ir/ser PPS topping out at 4, the grid opening a panel instead of tapping an 11-pixel
  square, the advisor's defaults.
- **An old tab left open** on the old version keeps working on the old copy; answers given
  there after the switch are not carried into the new copy.

## Open issues from this stage

- #66: on a laptop the open level panel is one column wide with a gap beside it (chore, later).
- #67: a screen reader may re-read a form's details after a refresh (chore, later).
- #68: on a phone the summary's Level column starts off-screen until you scroll sideways
  (chore, next).
- Fixed along the way and closed: #64, #65, #69.
- To close when this is published: #50, #51, #52, #53, #29, #28, #40.

## Not done, by design

- **More Transfer sentences (#13)** was set to run alongside and is not needed for this
  exit. It is not started: three slices are planned (hide unchecked sentences and validate
  them; the review page and review-import; drafting the 109 sentences for the native reviewer).
- **Stage 3** is not started and must not be.
