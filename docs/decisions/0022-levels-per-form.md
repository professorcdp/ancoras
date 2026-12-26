# 0022. Levels per form, slipping, trouble forms and the pair guardrail (Stage 2)

- **Date:** 2026-12-21
- **Status:** accepted (designed by Jim with the advisor, 2026-12-21; supersedes 0009. Points
  marked "lead's reading" fill gaps the design left open and are listed in
  DECISIONS-FOR-JIM.md for Jim to confirm or change)

## Context
Decision 0009 gave each form three states (new / in progress / mastered) from one streak and
a count of days. Jim's practice feedback (2026-12-20) asked for more: finer levels, a record
of what is missed, a view of the forms giving trouble, and a gentle check before mixing a
confusable pair. Decision 0020 made this Stage 2 (#50, #51, #52, #53, #13; also #29, #28, #40).

## Decision

### 1. Levels per form (#50)
| Level | Name | Earned by |
|---|---|---|
| 0 | New | never practiced |
| 1 | Met | shown in Meet, or any scored answer |
| 2 | In a phrase | Recall or Echo right on the first try, not looked up |
| 3 | On its own | Transfer right on the first try, not looked up |
| 4 | Holding | level 3 evidence on 3 different days, with at least 7 days between the first and the last |
| 5 | Contrast-proof | pair verbs only: at level 4, and a run of 3 correct scored Discriminate answers for that form |

- A form's level is the highest it has earned. Steps the learner switched off (decision 0014)
  are not required: level 3 does not need level 2 first.
- Verbs without a partner top out at 4. **Lead's reading:** so does a pair verb's form that
  Discriminate can never ask a scored question about, which today is the whole ir/ser PPS
  (the forms are identical; the "never ask which verb" rule stays).
- A verb+tense is **complete** when every form is at its top level.
- "Scored" keeps its meaning from decisions 0008 and 0015: a Transfer attempt, or a
  Discriminate tap about the form's own form; never an answer given after looking it up.
- **Lead's reading:** in Recall and Echo the phrase can hold several target forms. What
  counts for a form is the grade of **that form** inside the typed phrase, not the grade of
  the whole phrase.

### 2. After a miss: keep the level, flag it (Jim's choice)
- A **miss** is a wrong or "almost" answer that was not looked up. **Lead's reading:** only
  the first try of an item can be a miss (a wrong retry is the same slip, not a second one);
  in Discriminate every scored tap is its own item. Misses in any graded step count.
- A miss on a form at level 3 or above keeps the level and marks the form **slipping**.
- A first-try correct Transfer on a later day clears the mark.
- A further miss on a later day, while still slipping, drops the form one level. **Lead's
  reading:** it stays slipping (so each further later-day miss drops it again) until a
  later-day first-try Transfer clears it, or until it falls below level 3, where the mark
  goes. A dropped level has to be earned again with new evidence: back to 5 needs a new run
  of 3; back to 4 needs three new days of level 3 evidence spanning 7 days, counted from
  after the drop; back to 3 needs one first-try Transfer. The stored days are never deleted.

### 3. What is saved (#51)
Per form: the level; `days` (dates with level 3 evidence, as before); the Discriminate run;
the slipping date; the date holding evidence counts from after a drop; misses per step
(recall, echo, discriminate, transfer); the dates of the latest misses (one per miss, the
last 20 kept, for "misses in the last 14 days"); last practiced and last missed dates. The
old `streak` and `events` stay and keep being updated, so nothing is lost.

- Format `version: 2`. A version 1 value (storage or an export file) is converted: events > 0
  gives level 1; any day gives level 3; days that satisfy Holding give level 4; everything
  else starts empty. Level 5 cannot be read from version 1 data and has to be earned.
- **Lead's reading:** version 2 is saved under a new key, "ancoras.progress.v2". The old
  "ancoras.progress" value is read once to convert it and is never written or removed, so it
  stays as a backup and an old tab still running the old code cannot damage the new data.
- Import accepts version 1 and version 2 files; Export writes version 2.
- Rules stay pure and tested (js/progress.js); storage in js/store.js. The safety rules of
  0009's amendment stay (re-read before each save, keep a damaged value, warn when storage
  is blocked).

### 4. Trouble forms (#52, #29, #28, #40)
- Home screen: a short "Giving you trouble" list: slipping forms first (most recently marked
  first), then forms with 2 or more misses in the last 14 days (most misses first); at most
  8. A "Practice these" button starts a session of exactly those forms with the steps
  currently chosen; it does not change the remembered selection.
- The grid shows the level by color, with a mark for slipping. Tapping a square shows the
  level, days and misses in words; the squares are real buttons with labels, so screen
  readers can read them (#29).
- The session summary shows each form's level after the session and what changed (level
  gained, slipping, dropped) in place of the streak and "streak reset" (#28). The "looked
  up" tag sits on the attempt it applies to (#40). #40's design question is settled by
  point 2: a looked-up answer is never a miss and never evidence; the retry after it scores
  normally but, not being a first try, can neither earn a level nor count as a miss.

### 5. Guardrail before confusable pairs (#53; Jim's choice: a warning that can be overridden)
- Judged per tense. A verb has a **foothold** in a tense when at least 4 of its 5 forms in
  that tense are at level 3 or above.
- If the selection holds both verbs of a pair in a tense where neither has a foothold, a
  plain warning shows before starting, with "Practice <verb> only" (the verb with more
  progress there; if equal, the first of the pair) and "Go ahead anyway". The pair presets
  stay and give the same warning. "Practice these" is exempt.
- **Lead's reading:** "Practice <verb> only" takes the other verb of the pair out of the
  selection and starts; other chosen verbs stay. If two pairs are warned at once the button
  names both verbs kept.

### 6. More Transfer sentences (#13)
One new fill-in sentence for each of the 109 forms that fall back to the bare prompt, in the
anchors' `transfer` lists. New Portuguese is unchecked: the review page and review-import
are extended so the native reviewer checks these the same way, and an unchecked transfer
sentence is never shown to learners (the bare prompt stays until it is checked). Runs
alongside; not needed for the stage exit.
**Changed 2026-12-26 by decision 0023:** unchecked Transfer sentences are now shown; the flag
only marks them for the review page.

### Advisor's defaults (built as given; Jim has not confirmed them)
The run of 3 for level 5; "4 of 5 forms" for a foothold; 14 days and 8 forms for the trouble
list; hiding unchecked transfer sentences.

### Stage exit
Points 1 to 5 built and merged; `node --test` and `node validate.mjs` pass; a saved-progress
file exported from the live version 1 site imports cleanly into the new one with nothing lost
(the file kept as a test fixture, with no personal details in it); checked in the browser at
phone size; evidence report for Jim. Stage 3 is not started.

**Lead's reading:** Stage 2 is built on a `stage-2` branch and reaches `main` (and so the
live site) only at the stage exit, so nobody's saved progress is converted by half-built rules.

## Consequences
- "Mastered" is gone; the grid now answers "am I allowed to move on?" with levels, and a
  verb+tense is complete at its top level.
- The level is now stored, not derived, because a drop cannot be worked out from the
  evidence alone. Changing a threshold later will not re-grade existing progress by itself.
- Holding takes at least a week by design; nothing in the app schedules practice (decision
  0003 stands).
- Progress still lives in one browser on one address (#37).
