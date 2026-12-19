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

### What should the lead build first, if anything? / Go-ahead for #42?
**Answered:** 2026-12-14: go ahead with #42 (Data page filter on phones), as proposed in the
issue. Brief: docs/briefs/p-01-data-filter-on-phones.md. Jim also approved updating SPEC.md
§13 to say the native check is done.

### Was the GitHub Support purge request sent?
**Answered:** 2026-12-19: sent, after the lead checked on 2026-12-16 that 26 of the 47 old
commit IDs were still served by GitHub and all 26 still showed the personal data (the other
21 already return 404). Sent through the support portal's "Clear cached views" Virtual Agent:
it accepted one commit URL (115fc0a…) plus a written reason, and created a ticket. The other
25 IDs still have to be added by replying to the ticket. When GitHub reports it done, the lead
re-checks that all 26 commit URLs return 404.
