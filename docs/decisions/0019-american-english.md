# 0019. American English

- **Date:** 2026-12-20
- **Status:** accepted (decided by Jim with the advisor, from practice feedback; #47)

## Context
The app's text and English glosses mixed British spelling and wording ("Practise", "film",
"at the weekend", "neighbours"). The learner and the expected testers read American English.

## Decision
- **American English** in everything a learner sees: page text, messages, and the English
  glosses in `anchors.json`. New comments and documents follow it too; old records are not
  rewritten.
- **Changing only an English gloss does not send an anchor back for a native check.**
  `needs_native_check` is about the Portuguese; the reviewer approved the Portuguese, and it
  is untouched. An anchor whose Portuguese (`pt`, `turns`, target forms) changes still starts
  unchecked again (SPEC §13).

## Consequences
The gloss edits of 2026-12-20 leave all 150 anchors checked. The CLAUDE.md project notes
carry the rule.
