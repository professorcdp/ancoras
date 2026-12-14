# Decisions for Jim

Questions waiting for Jim, collected in one place so he can answer them in a batch instead of being interrupted mid-work. The lead (or the coding chat) adds them; Jim answers in chat, or by writing under the question.

When a question is answered, it moves to "Answered" with the date. A lasting decision is also recorded in the project's decision records.

## Open

<!-- Copy this block for each question. Newest at the bottom.

### [Short question]
**Asked:** YYYY-MM-DD, during [brief or stage]
**Why it matters:** one or two plain sentences.
**Options:**
- A: ...
- B: ...
**Recommended:** A, because ...
**Meanwhile:** what the lead is doing until Jim answers (the safe assumption it's working on, or "this blocks [slice]").
-->

### What should the lead build first, if anything?
**Asked:** 2026-12-12, at the start of the first /lead chat (no stage open)
**Why it matters:** SPEC.md §11 says to stop after M5 and wait for the learner's feedback, and
§12 lists later ideas without stages or exits. The lead can't start a slice until there is a
stage with an exit that can be shown to be true.
**Options:**
- A: A small "phone fixes" stage: #42 (Data page filter buried on phones) first, then #29
  (mastery grid numbers invisible on phones) if practice shows it matters. Exit: both work at
  phone size, shown by tests plus a check in the browser at Pixel size.
- B: Start a §12 feature (more verbs, clitic mode, imperfeito). Needs Jim's practice feedback
  first, then a SPEC.md update with stages and exits.
- C: Build nothing yet; keep practising.
**Recommended:** A with #42 only, because Jim reported it himself, the fix is already agreed
by the advisor, and it doesn't pre-empt the feedback phase.
**Meanwhile:** nothing is being built.

### Go-ahead for #42 (Data page filter on phones)?
**Asked:** 2026-12-12 (carried over from the advisor handover)
**Why it matters:** on a phone the verb filter sits far down the Data page with no way back
to the full list.
**Options:**
- A: Build the proposed fix: filter at the top, filtering both sections, a "× Show all verbs"
  button, pinned on phones.
- B: Leave it for now.
**Recommended:** A.
**Meanwhile:** not started.

### Was the GitHub Support purge request sent?
**Asked:** 2026-12-12 (carried over from the advisor handover)
**Why it matters:** 47 old commit IDs (listed in the runlog, 2026-10-24) may still be
reachable on GitHub until Support purges them; they predate the personal-data scrub.
**Options:**
- A: Sent: note the date here and close the point.
- B: Not sent: the lead walks Jim through sending it.
**Recommended:** B if in doubt.
**Meanwhile:** nothing; this blocks no building.

### Practice feedback so far?
**Asked:** 2026-12-12 (carried over from the advisor handover)
**Why it matters:** it decides #13 (109 of 142 cells use the bare Transfer prompt), #29 and
which §12 idea comes next.
**Options:** free text: what stuck, what annoyed, what's missing.
**Recommended:** a few lines is enough.
**Meanwhile:** #13 and #29 wait.

## Answered

<!-- ### [Short question]
**Answered:** YYYY-MM-DD: Jim's answer, and where it was recorded. -->

### Have the native reviewer's answers arrived (#7)?
**Answered:** 2026-12-14: yes, by email; 150 answers, all OK. Imported the same day (raw text
in review/answers-2026-12-14.txt; runlog 2026-12-14). #7 closed.
