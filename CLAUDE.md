# Âncoras (repo: ancoras; folder: TVFpractice)

## Project notes
- What it is: a static practice web app for European Portuguese verb forms. Full design in
  [SPEC.md](SPEC.md); content in `anchors.json`.
- Language: plain HTML, CSS and JavaScript modules. No build step unless the code needs one
  (then Vite). See SPEC.md §10.
- Run locally: `node serve.mjs` in the project folder. It serves the app on
  http://localhost:4791, prints the address and opens it in the browser (`--no-open` to skip).
  Keep to 4791: the browser stores saved data (last selection; mastery progress from M4) per
  address including the port, so another port starts empty. If 4791 is busy it falls back to
  4792–4811 with a warning saying so. No caching, so edits to anchors.json show on reload.
  (`python3 -m http.server 4791` also works, same port for the same saved data.) Opening the
  HTML file directly won't work: `fetch` of `anchors.json` needs a server.
- `serve.mjs` binds localhost only and refuses paths outside the folder and hidden files.
- **Pushing to `main` publishes the site** (GitHub Pages, no build) at
  https://professorcdp.github.io/ancoras/. The repo (professorcdp/ancoras) is **public**:
  code, history and issues are visible to anyone, so keep secrets and personal details out
  (as always) and run `node --test` and `node validate.mjs` before pushing. Commits use the
  GitHub noreply address (set in this clone's git config). All paths in the app must stay
  relative (the site lives under /ancoras/).
- Test: run `node validate.mjs` in the project folder after any edit to `anchors.json`. It
  prints "anchors.json OK: …" or a list of problems, and exits non-zero on problems. The rules
  live in `js/validate.js` (pure, no DOM), shared with the page's banner.
  Run `node --test` after any code change: it runs every file in `test/` (validator rules,
  form and phrase grading, session building incl. Echo anchor choice, Discriminate items
  and tally, the phase plan with chosen steps and the screen count, the leave-session
  decision, the progress rules, the store and pt-PT voice choice) and checks that the real anchors.json passes. No dependencies.
  Browser-only behaviour (history, confirm()) lives in js/main.js and stays thin: the
  decisions it acts on (`decideLeave`, `planPhases`, `runPhases`) are pure, in js/session.js.
- Layout: `index.html`, `style.css`; `js/main.js` (load, validate, switch views),
  `js/picker.js` (session picker), `js/practice.js` (Meet / Recall / Echo / Discriminate /
  Transfer / summary screens; the typed steps share one input-grade-retry routine),
  `js/data-view.js` (M0 tables at `#data`), `js/forms.js` (the forms grid shared with the
  Data view, and the Forms panel), `js/dom.js` (DOM helpers), `js/store.js` (saved
  progress in localStorage under "ancoras.progress.v2", with the old
  "ancoras.progress" read once and never written, decision 0022; written against a localStorage-like object so
  test/store.test.mjs can use a fake). Pure, tested modules: `js/validate.js`,
  `js/grade.js`, `js/session.js`, `js/progress.js` (mastery rules, decision 0009),
  `js/data-filter.js` (the Data view's verb filter and text search, `filterByVerb`,
  `filterData`, `foldText`; used by `js/data-view.js`), `js/trail.js` (the look-back trail behind
  the Back button inside practice, decision 0021; used by `js/practice.js`).
  `js/audio.js` speaks pt-PT via speechSynthesis (decision 0010; voice choice is pure and
  tested); everything else calls only speak()/stop(), so recorded files can replace it.
  `validate.mjs` is the Node wrapper; `serve.mjs` the local server; `test/` holds the
  `node --test` files.
- **Native-speaker review** (#7, decision 0016): `review/` is a page served by Pages at
  https://professorcdp.github.io/ancoras/review/ (one card per anchor and
  per Transfer sentence, whose id is `<anchor id>-t<position in its transfer list>`, so don't
  reorder a `transfer` list while answers are out; opens on the CHECK cards; OK / CHANGE / FORM;
  answers saved in the reviewer's browser under "ancoras.review.v1"; Copy / Download answers
  as plain text). Shared, tested logic in `review/review-core.js` (test/review.test.mjs).
  To apply her pasted answers: save them to a file, then `node review-import.mjs <file>`
  (dry run: prints applied / skipped / flagged) and `node review-import.mjs <file> --write`
  (saves the raw text verbatim as review/answers-YYYY-MM-DD.txt, commits that file first,
  then applies and validates before writing anchors.json). Never put the reviewer's name in
  the repo or the page.
- Keep to the spec's non-goals (SPEC.md §2). Build milestones in order and stop after M5 for
  learner feedback.
- Never fall back to a pt-BR voice.
- **American English** in everything a learner sees (page text, messages, English glosses in
  `anchors.json`) and in new comments and docs (decision 0019). Changing only an English gloss
  does not send an anchor back for a native check; changing its Portuguese does.

## 2nd brain workflow

### At the start of every session
0. Open by stating this project's stamp in one line, e.g. "This is a BUSINESS project." Read it from the `.claude-account` marker file in the project folder (that marker is what actually routes the folder to the right Claude Max account) and check it agrees with PROJECT.md. If they disagree or the marker is missing, tell Jim and fix it with `claude-stamp personal .` or `claude-stamp business .` (**Where:** VS Code terminal, in the project folder), then ask him to reload the VS Code window before continuing.
1. Read PROJECT.md, the latest 3 entries in the runlog (docs/runlog.md), and the decision records (docs/decisions/). SPEC.md holds the detailed design; consult it for the task at hand.
2. Check open issues: `gh issue list`
3. Give Jim a short summary of where things stand and propose the next step (usually the top "priority: now" issue). Wait for his go-ahead before starting large changes.

### Task tracking (GitHub Issues)
- All work is tracked as GitHub Issues, using the `gh` tool.
- Labels: type (`feature`, `bug`, `chore`, `question`) and priority (`priority: now`, `priority: next`, `priority: later`).
- Reference issues in commit messages ("Fixes #12" when a commit completes one).
- Close an issue when its work is done and committed.
- New work discovered along the way becomes a new issue rather than quietly expanding the current task.

### At the end of every session
1. Add a runlog entry (date, what changed, issues touched, what's next).
2. Update "Current status" in PROJECT.md if it changed.
3. Record significant decisions as new decision records.
4. Commit and push.

### Rules
- Never commit secrets: API keys, passwords, certificates, .p8 keys, .env files.
- Before creating issues or pushing, check `gh auth status` matches the project's stamp.
- The Claude account is chosen by the folder's `.claude-account` marker, never by signing in or out. `claude auth status` shows which account this folder is metered to.

### Building with /lead
- A chat started with `/lead` runs a stage-by-stage build: it writes one brief per slice in
  docs/briefs/ (template: docs/briefs/0000-template.md) and runs the three helpers in
  .claude/agents/ in turn (test-writer, builder, reviewer).
- Questions for Jim go in DECISIONS-FOR-JIM.md, batched, so he can answer them in one go. Any
  chat adds there rather than starting a second list; the runlog's "Waiting on Jim" notes point
  to it.
- Other chats don't edit an open brief, or code on a `slice/...` branch, while a /lead chat is
  working on it.
- Handover notes live in the runlog (docs/runlog.md) and "Current status" in PROJECT.md; the
  lead updates both after each slice.
- Stage 2 (decision 0022) was published to `main` on 2026-12-22 and the `stage-2` branch is
  gone: slice branches start from `main` again. See "Current status" in PROJECT.md.
