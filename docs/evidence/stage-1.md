# Stage 1 report: quick fixes

**Date:** 2026-12-20. **Stage:** 1 of the roadmap in decision 0020.
**Closed:** 2026-12-20. Jim read this report, confirmed the assumptions listed below, and
closed the stage.
**Exit, as agreed:** `node --test` and `node validate.mjs` pass, each item has been checked in
the browser at phone size, the runlog entry is written, and it is pushed.

## What was proven

All five items are built, merged and published. The automated checks pass on the final
code: **205 of 205 tests**, and the content check reports "anchors.json OK: 15 verbs, 150
anchors, 142 cells covered". Each item was also tried by the lead in Chrome set to a phone
screen (412×915, touch), on the local server, in a separate browser profile so no real
saved progress was touched.

1. **American English (#47).** The home heading reads "Practice", the Data page link "←
   Practice", the finish button "Practice again". Seven English glosses were reworded
   (movie, over the weekend, neighbors, sick, the check, you guys, a ride). No Portuguese
   changed: a fingerprint of all the Portuguese text is the same before and after, and all
   150 anchors still count as checked by the native speaker.
2. **Discriminate needs both verbs (#45).** A session with only *vir* was run through every
   screen: it had Meet, Recall, Echo and Transfer and no Discriminate; the summary shows "—"
   in that column. A *vir* + *ver* session had 20 Discriminate screens. Choosing Discriminate
   as the only step for *vir* alone cannot be started, and the page says why.
3. **Forms panel shows only the session's verbs (#46).** In a *vir*-only session the panel
   showed *vir* alone on every screen and on the summary, even on "Vim, vi e venci", which
   also mentions *ver*. In a *vir* + *ver* session it showed both. On the home screen a
   verb's Forms button shows its partner only when the partner is ticked.
4. **Text search on the Data page (#48).** Typing "ja" found 7 of 150 anchors with "Já
   venho!" first; "movie" found one; *vir* plus "porto" found one; "zzz" showed "No
   matches." The box keeps the cursor while typing, the bar stays at the top of the phone
   screen when scrolling, and "× Show all" restores everything.
5. **Back inside practice (#49).** "‹ Back" re-showed the previous screen exactly as it was
   left, with the typed answer and its feedback, unable to be answered again, and asked the
   browser to speak its audio again. "Forward ›" returned to the live screen with a
   half-typed answer still in the box. Saved progress was byte-for-byte the same before and
   after looking back. After a correct Discriminate tap, Back cannot be pressed until the
   next item appears, so a session cannot get stuck.

## How each was built

Each item was one slice: the test-writer wrote tests and showed them failing, the builder
wrote the code, a reviewer who had not seen the builder's explanation judged it against
the brief, and the lead checked it in the browser. The full record of each is in its brief:
[1-01](../briefs/1-01-american-english.md), [1-02](../briefs/1-02-discriminate-needs-both-verbs.md),
[1-03](../briefs/1-03-forms-panel-session-verbs.md), [1-04](../briefs/1-04-data-text-search.md),
[1-05](../briefs/1-05-back-inside-practice.md).

Two slices needed a second round, and both problems were caught before merging:
- **1-04:** the reviewer found that the search crashed if a verb's entry in the content file
  was broken and that verb was chosen. Fixed; a fresh reviewer passed it.
- **1-05:** the lead's browser check found that looking back could mark an answer "looked up"
  even when the screen looked at had never shown that form. The rule in the brief was too
  broad. Fixed; a fresh reviewer passed it and the check was repeated.

## What is not proven

- **Nothing was tried on a real phone.** The checks used Chrome on a laptop set to a phone's
  screen size. Jim should try the five changes on his Pixel, in particular whether the
  keyboard comes back up after "Forward ›" and how the Data page's bar feels with the
  keyboard open.
- **The audio replay was not heard.** The check counted that the page asked the browser to
  speak; it did not listen.
- **The on-screen behaviour of Back has no automated tests.** Only its bookkeeping does (13
  tests). The rest rests on two reviewers reading the code and on the lead's browser check.
- **Several details are the lead's reading of the request**, listed in DECISIONS-FOR-JIM.md
  for Jim to confirm or change: the reworded glosses; the home screen's Forms button; that
  Back is a look-back and not an undo; that looking back at the same form counts as
  "looked up"; and that the phone's own back gesture still asks to end the session.

## Open issues from this stage

- #61: in a look-back view, keyboard focus is dropped (chore, later).
- #62: a screen reader may re-read old feedback in a look-back view (bug, later).
- #63: no automated test loads the practice, picker or main files, so a typing slip in them
  would not be caught by the suite (chore, later).
- #21 is unchanged: nothing in it overlapped with the Back control as built.
- #44 is unchanged: a broken verb entry still crashes the Data page's Verbs table when chosen.

## Not started

Stage 2 (#50–#53 and #13): the advisor and Jim design it first.
