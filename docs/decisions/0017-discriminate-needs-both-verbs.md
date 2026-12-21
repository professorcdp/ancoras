# 0017. Discriminate runs only when both verbs of a pair are in the session

- **Date:** 2026-12-20
- **Status:** accepted (decided by Jim with the advisor, from practice feedback; #45). Amends 0008.

## Context
Decision 0008 ran Discriminate for every cell whose verb has a non-empty `confusion_set`. So
a session with only *vir* still asked vir/ver questions, showing forms of a verb the learner
had not chosen and had not met in that session.

## Decision
Discriminate runs for a cell only when its verb **and at least one verb of its confusion set**
are both in the session. "In the session" means the verb has at least one cell in it. The
items are built only from the set's verbs that are in the session. Everything else in 0008
(the two kinds of item, what counts toward mastery, about 5 items per cell) is unchanged.

## Consequences
- A single-verb session has no Discriminate step: the summary shows "—" in that column, and
  mastery for those cells then rests on Transfer alone.
- Choosing Discriminate as the only step for one verb of a pair gives nothing to practice,
  so Start is off, with a message saying both verbs of a pair are needed.
- The presets (vir+ver, ir+ser, ter+estar, pôr+poder) behave as before.
