# 0021. Back inside practice is a look-back, not an undo

- **Date:** 2026-12-20
- **Status:** accepted for building (Jim asked for the control with the advisor, #49; the details
  marked "lead's reading" are in DECISIONS-FOR-JIM.md for him to confirm or change)

## Context
Jim asked for a Back control inside the practice steps "that re-shows the previous screen and
replays its audio, with no re-grading and no effect on progress", folding in #21 where it
overlaps.

## Decision
- **A look-back trail.** Each practice screen, as it is left, is kept as a read-only copy: what
  was shown, what the learner typed or tapped, and the feedback. "‹ Back" shows the previous
  copy and plays its audio again; Back again goes further; "Forward ›" comes back, ending on
  the live screen exactly as it was left (a half-typed answer is still there).
- **Nothing in a copy can be answered.** No grading happens, nothing is recorded, and the
  session's order and counts do not change.
- **Looking back at the same form counts as looking it up** (lead's reading). If an answer is
  still pending and the learner looks back at a screen that showed that same cell (e.g. the
  feedback of the first try, just before the second try), the pending attempt is marked
  "looked up", exactly like opening the Forms panel (decision 0015): graded as usual, not
  counted toward mastery. Looking back at screens about other cells changes nothing.
- **The browser's own Back button is unchanged** (lead's reading): it still asks "End this
  session?". The trail lives inside the page and adds no browser history entries, so nothing
  in #21 (no warning on reload; Forward after Back lands on a dead entry; suppressed dialogs)
  overlaps with it. #21 stays open as it is.
- **No Back on the summary.** A finished session is not reopened.

## Consequences
- The copies are kept in memory for the length of a session only.
- Whether the phone's back gesture should look back instead of asking to end the session is
  an open question for Jim; it would mean reworking the session's history handling (#21).
