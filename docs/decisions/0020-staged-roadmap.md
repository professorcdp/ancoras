# 0020. Staged roadmap after v1

- **Date:** 2026-12-20
- **Status:** accepted (decided by Jim with the advisor, after Jim's practice feedback)

## Context
v1 (M0–M5) was finished and SPEC §11 said to stop for the learner's feedback. Jim gave it on
2026-12-20 and agreed an order for what comes next.

## Decision
- **Stage 1, quick fixes** (built with /lead, smallest first): Discriminate only when both
  verbs of a pair are in the session (#45, decision 0017); the Forms panel shows only the
  session's verbs (#46, decision 0018); American English (#47, decision 0019); text search on
  the Data page (#48); a Back control inside practice steps, with #21 where it overlaps (#49).
  **Exit:** `node --test` and `node validate.mjs` pass, each item has been checked in the
  browser at phone size, the runlog entry is written, and it is pushed.
- **Stage 2, learning core:** mastery levels, superseding decision 0009 (#50); misses saved
  per form (#51); a trouble-forms view, including #29, #28 and #40 (#52); a soft guardrail
  before confusable pairs (#53); more Transfer sentences (#13). **Not started until the
  advisor and Jim have designed it.**
- **Stage 3, ready for testers:** a feedback button switched on by the invitation link (#54);
  an opt-in practice summary (#55). No automatic collection, and no fork of the app.
- **Stage 4:** the pretérito imperfeito (#56), then the imperative (#57).
- **Stage 5:** the learner's own phrases (#58), rewards (#59), calendar reminders (#60).

## Consequences
- SPEC §12's list ("Planned, not in v1") still stands as a description of ideas; this record
  sets the order. Clitic placement and more verbs are not in stages 1–5.
- Each later stage needs its design written into SPEC.md, with an exit that can be shown to
  be true, before /lead builds it.
