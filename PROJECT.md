# Âncoras (repo: ancoras; folder: TVFpractice)

Live: https://professorcdp.github.io/ancoras/ (GitHub Pages from `main`; decisions 0011, 0012)

## Stamp
BUSINESS (folder marker: .claude-account = business; GitHub: professorcdp/ancoras, public; see decision 0012)

## Started
2026-10-06 (inferred from file dates)

## Overview
A narrow practice tool for European Portuguese verb forms that won't stick: the irregular
present and pretérito perfeito simples forms that collide (vir/ver, pôr/poder, ter/estar,
ir/ser), flip between eu and ele (fui/foi, tive/teve), or have odd stems (soube, quis).
It drills short, memorable "anchor" phrases until each form can be recalled on its own.

The full design lives in [SPEC.md](SPEC.md). This file is the one-page summary.

## Expected output
A single-page static web app (plain HTML/CSS/JS), usable on phone and laptop, that reads
`anchors.json` at startup and runs practice sessions through five steps (Meet, Recall, Echo,
Discriminate, Transfer), with a per-verb mastery grid on the home screen.

## Requirements
**Must (v1, from SPEC.md §11):**
- M0: load and validate `anchors.json`, browsable table of verbs and anchors
- M1: session picker, Meet and Transfer steps, grading, accent buttons
- M2: Recall and Echo steps
- M3: Discriminate step
- M4: mastery tracking, status grid, progress export/import
- M5: pt-PT audio via browser speech synthesis
- All content comes from `anchors.json`, editable by hand with no code changes

**Nice to have (after v1, SPEC.md §12):**
- Clitic placement mode, more verbs, pretérito imperfeito, pre-generated audio, SwiftUI version

## Assumptions
- Single learner, one device at a time; progress lives in the browser (`localStorage`) (inferred)
- Run from a local static server for now; static hosting later (inferred)

## Out of scope
See SPEC.md §2: no conjugation engine, syllabus, spaced-repetition scheduler, runtime LLM
calls, accounts/backend/sync/analytics, extra tenses in v1, or speech recognition.

## Open questions
- ~~Native-speaker check of the 100 anchors marked `needs_native_check` (#7)~~ Done 2026-12-14: all 150 anchors reviewed, all OK
- ~~Do `uncovered_cells` need anchors?~~ Resolved 2026-10-23: every cell has an anchor (decision 0013)
- ~~Where to host once it works~~ Resolved 2026-10-10: GitHub Pages (decision 0011); since 2026-10-11 https://professorcdp.github.io/ancoras/ (decision 0012)

## Current status
2026-12-22: v1 (M0–M5), Stage 1 (quick fixes) and **Stage 2 (learning core, decision 0022)
are live** at https://professorcdp.github.io/ancoras/ (BUSINESS, decision 0012). Stage 2 was
merged into `main` as 60eb8cf and published on Jim's go-ahead on 2026-12-22, after he
exported his progress; the live files were compared with the merged code and match. Since then: slice p-02 (#68, the session summary's Level column in view on phones); 488
tests. The `stage-2` branch is deleted: slice branches start from `main` again. Report:
docs/evidence/stage-2.md. **Stage 2 was closed by Jim on 2026-12-22.**
Jim confirmed the lead's Stage 2 readings on 2026-12-22. The Transfer sentences (#13): T-01, T-02 and T-03 merged 2026-12-24. The 109
new sentences are in anchors.json and, since slice T-04 (2026-12-26, decision 0023), shown in practice
although still flagged unchecked; 492 tests. The flags stay for the native reviewer's page; her
answers (DECISIONS-FOR-JIM.md) are imported by the lead with review-import.mjs; then #13 can close;
leftovers #66, #67, #70 (all priority later). Stage 3 is not designed
and must not be started. Browser checks are done by the lead with headless Chrome driven by a
script kept outside the repo. The GitHub Support purge request was sent 2026-12-19 (one
commit address; 25 more IDs to add by replying to the ticket); when GitHub reports it done,
re-check that all 26 commit addresses return 404.
