# 0018. The Forms panel shows only the verbs in the session

- **Date:** 2026-12-20
- **Status:** accepted (decided by Jim with the advisor, from practice feedback; #46). Amends 0015.

## Context
Decision 0015 showed a verb's whole confusion set in the Forms panel, so a learner practicing
only *vir* was shown *ver* next to it every time: a verb they had chosen to leave out.

## Decision
During a session and on its summary, the Forms panel shows only verbs that are in the
session. A verb's confusable partner appears only if it was selected too. This also applies
to an anchor that targets a verb outside the session (a contrast line or an echo pair): that
verb's block is not shown.

On the home screen, a verb row's Forms button shows that verb, plus its partner only if the
partner is ticked in the picker (the lead's reading of "only if it was selected"; noted in
DECISIONS-FOR-JIM.md).

Everything else in 0015 is unchanged: where the button is, what is highlighted, and that a
peek before answering makes the attempt "looked up".

## Consequences
The collision is visible side by side only when the learner chose both verbs, which is also
when Discriminate now runs (decision 0017).
