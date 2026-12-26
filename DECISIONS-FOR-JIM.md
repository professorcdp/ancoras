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

### Have the reviewer's answers on the 109 new sentences arrived?
**Asked:** 2026-12-24, after slice T-03 (#13)
**Why it matters:** the new Transfer sentences stay hidden in the app until her answers are
imported. Jim sends her the link https://professorcdp.github.io/ancoras/review/ (it opens on
the 109 new cards); she taps Copy answers and sends him the text.
**Options:**
- A: yes: paste the text into a /lead chat (or save it as a file) and the lead imports it.
- B: not yet.
**Recommended:** import soon after the answers arrive, and don't edit the `transfer` lists in
anchors.json meanwhile (her answers are matched to sentences by position).
**Meanwhile:** nothing is blocked. Since 2026-12-26 the sentences are shown in practice before
her check (decision 0023); their flags stay so her page still opens on the 109 new cards.

### Should the ancoras repo be private?
**Asked:** 2026-12-24, after slice T-03
**Why it matters:** the repo was made public only because the professorcdp organization is on
GitHub's free plan, which won't publish a site from a private repo (decision 0012). Jim's
paid plan is on his personal account and doesn't cover the organization. Making the repo
private with nothing else changed would take the app and the review page offline.
**Options:**
- A: upgrade professorcdp to the Team plan (Jim does this on GitHub's website), then the lead
  makes the repo private and checks the site and review page still load. Same address.
- B: move the repo back to Jim's personal account. No extra cost, but the address changes
  (losing the business name), and learners' saved progress doesn't carry over.
- C: keep it public, as now.
**Recommended:** A if Jim wants it private; in any case not until the reviewer's answers are
imported, so her review page stays up.
**Meanwhile:** the repo stays public; personal details and the reviewer's name stay out of it.

## Answered

### Show the 109 new sentences before the reviewer has checked them?
**Answered:** 2026-12-26: yes, and keep the flags (option A). Jim will do the check with her
later. Recorded in decision 0023; built as slice docs/briefs/t-04-show-unchecked-transfer.md.

### Have you finished reading the 109 draft sentences?
**Answered:** 2026-12-24: yes, "fine as they are", and go ahead with T-03. The list is in
docs/briefs/t-03-transfer-sentences.md.

### Is the native reviewer willing to check about 109 new sentences?
**Answered:** 2026-12-24: yes, she's willing. Jim did not say one round or batches; the lead
plans one round (the page opens on just the new cards and she can stop and come back) unless
he says otherwise.

### Do you want to read the drafts before they go to her?
**Answered:** 2026-12-24: yes. The drafts are in docs/briefs/t-03-transfer-sentences.md; T-03
starts when Jim has read them (see Open).

<!-- ### [Short question]
**Answered:** YYYY-MM-DD: Jim's answer, and where it was recorded. -->

### Stage 2 details the lead filled in
**Asked:** 2026-12-21, while planning Stage 2 (decision 0022, briefs 2-01 onward)
**Why it matters:** the Stage 2 design left some details open. Each one below is the lead's
plain reading. They are cheap to change now and dearer once the stage is live, so please
read them before the stage exit.
**Options:** leave as is, or say which to change.
- **Nothing from Stage 2 goes live until the whole stage is done.** Pushing to `main`
  publishes the site, and the first slice changes how progress is saved. So the slices are
  merged into a branch called `stage-2` (pushed to GitHub as a backup, not published) and
  reach `main` only at the stage exit. Your saved progress is then converted once, by the
  finished rules. The cost: you can't try Stage 2 on your Pixel until the exit.
- **What counts as a miss.** Only the first try of a question (a wrong second try is the same
  slip, not a new one). Misses in Recall, Echo, Discriminate and Transfer all count. In
  Recall and Echo, where a phrase can hold two forms, each form is judged on its own.
- **Dropping a level.** A slipping form that is missed again on a later day drops one level
  and stays slipping, so each further later-day miss drops it again, until a first-try
  Transfer on a later day clears it or it falls below level 3. A dropped level is earned
  again from scratch: Holding needs three new days over a week, counted from after the drop.
- **ir/ser PPS forms top out at level 4**, because Discriminate can never ask about them
  (the forms are identical), so they could never reach level 5.
- **Old saved progress is left in place as a backup.** The new format is saved beside it
  under a new name in the browser; the old one is read once and never touched again.
- **The test file for "old progress imports cleanly"** is exported by the lead from the live
  site using made-up practice in an empty browser profile, so nothing of yours goes into the
  public repo. At the stage exit you also import your own real export file as a final check.
- **"Practice <verb> only"** takes the other verb of the pair out and starts; any other verbs
  you chose stay in. With two pairs warned at once the button names both verbs kept.
- **"Tapping a square" on the home grid (added 2026-12-22, brief 2-05).** The grid's squares
  are 11 pixels wide, too small for a finger. So the small grid stays as the at-a-glance
  picture and the whole grid is one button: tapping it opens a panel under the verb with the
  same forms as large buttons, and tapping one of those says its level, days and misses in
  words.
- **Advisor's defaults** are built as given: a run of 3 for level 5, 4 of 5 forms for a
  foothold, 14 days and 8 forms for the trouble list, unchecked Transfer sentences hidden.
**Recommended:** leave as is.
**Answered:** 2026-12-22: Jim went through them one by one after Stage 2 was published and
said to leave every one as it is. They stand as built (decision 0022). To watch in real
practice: how a level drops and is earned back, the grid panel on the Pixel, and the
advisor's numbers; a change later becomes an issue and a small slice.

### Publish Stage 2 to the live site?
**Answered:** 2026-12-22: yes (option A). Jim exported his progress first. `stage-2` was
merged into `main` as 60eb8cf and pushed; the live site serves the new code. Recorded in the
runlog (2026-12-22) and docs/evidence/stage-2.md. The stage itself is still to be closed by Jim.

### Stage 1 assumptions the lead worked on
**Asked:** 2026-12-20, while planning Stage 1 (briefs 1-01 to 1-05)
**Why it matters:** the roadmap note left a few details open; each one below is small and easy
to change later, so the lead picked the plain reading rather than stop.
**Options:** leave as is, or say which to change.
- **English gloss wording (#47, brief 1-01).** Besides spelling, seven glosses use British
  words. New wording: "that movie" (was film), "over the weekend" (was at the weekend),
  "neighbors", "He was sick" (was ill), "bring the check" (was the bill, in a restaurant),
  "you guys bring the drinks" (was you lot), "give me a ride" (was a lift). Also "tick a
  step" becomes "choose a step" and "come round again" becomes "come around again".
- **Forms button on the home screen (#46, brief 1-03).** A verb row's Forms button shows that
  verb, plus its partner only if the partner is ticked in the picker.
- **Forms panel and anchors that mention another verb (#46).** If a phrase on screen also
  targets a verb that is not in the session (e.g. "He came, saw, and left" in a vir-only
  session), that other verb's forms are not shown.
- **"In the session" (#45, brief 1-02)** means the verb has at least one cell in the session.
- **Back inside practice (#49, brief 1-05, decision 0021).** Three readings:
  (1) Back is a look-back: it shows earlier screens read-only and you come forward again to
  where you were; it never lets you change an answer. (2) If you look back at a screen that
  showed the very form you are about to answer (e.g. the first try's feedback just before
  the second try), that one answer is marked "looked up" and not counted, like opening
  Forms; looking back at other forms changes nothing. (3) The phone's own back gesture and
  the browser's Back button still ask "End this session?"; with this design nothing in #21
  overlaps, so #21 stays open as it is. If you would rather the phone's back gesture looked
  back instead, say so: it is a bigger change to how the session handles history.
**Answered:** 2026-12-20: Jim said the assumptions are fine and closed Stage 1. They stand as
built (decisions 0017, 0018, 0019, 0021). The phone's back gesture stays as it is; #21 stays open.

### Practice feedback so far?
**Answered:** 2026-12-20: Jim gave feedback and agreed a staged roadmap with the advisor.
Recorded in decisions 0017 (Discriminate), 0018 (Forms panel), 0019 (American English) and
0020 (roadmap, stages 1–5); issues #45–#60. Stage 1 is being built; Stage 2 waits for its
design.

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
