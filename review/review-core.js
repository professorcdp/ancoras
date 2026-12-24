// Native-speaker review: the parts shared by the review page (review/review.js) and the
// import script (review-import.mjs). Pure: no DOM, no files. Tested by test/review.test.mjs.
// Decision 0016.
//
// Answers file, one line per answered anchor (anything else is never written):
//   ÂNCORAS REVIEW — 2026-10-26 — 3 answers
//   vir-pres-tu-1 OK
//   poder-pps-tu-1 CHANGE | pt: Não pudeste vir ontem? | en: … | note: …
//   ser-pps-ele-1 FORM | note: …

import { containsForm, ECHO_SEPARATOR } from '../js/validate.js';
import { targetsIn } from '../js/session.js';

export const VERDICTS = ['OK', 'CHANGE', 'FORM'];
export const HEADER = 'ÂNCORAS REVIEW';
const FIELDS = ['pt', 'en', 'note'];

const oneLine = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const same = (a, b) => String(a ?? '').normalize('NFC') === String(b ?? '').normalize('NFC');

// Has the anchor's Portuguese changed since this answer was given? Then the answer is stale:
// it is shown as "Updated" and never copied (EPspokenfrequency decision 0009).
export function isStale(answer, anchor) {
  return !same(answer?.givenOn, anchor?.pt);
}

// A usable answer: has a verdict and isn't stale.
export function isAnswered(answer, anchor) {
  return Boolean(answer && VERDICTS.includes(answer.verdict) && anchor && !isStale(answer, anchor));
}

// One answer as a line. Corrected Portuguese/English go in only if they differ from the
// current text (prefilled fields she left alone are not "filled"); the note if non-empty.
export function formatLine(anchor, answer) {
  const parts = [`${anchor.id} ${answer.verdict}`];
  if (answer.verdict === 'CHANGE') {
    if (oneLine(answer.pt) && !same(oneLine(answer.pt), anchor.pt)) parts.push(`pt: ${oneLine(answer.pt)}`);
    if (oneLine(answer.en) && !same(oneLine(answer.en), anchor.en)) parts.push(`en: ${oneLine(answer.en)}`);
  }
  if (oneLine(answer.note)) parts.push(`note: ${oneLine(answer.note)}`);
  return parts.join(' | ');
}

// The whole answers text: a header, then one line per answered, current anchor, in file
// order. Unanswered and stale answers never travel.
export function formatAnswers(anchors, answers, date) {
  const lines = anchors.filter(a => isAnswered(answers?.[a.id], a)).map(a => formatLine(a, answers[a.id]));
  return [`${HEADER} — ${date} — ${lines.length} answer${lines.length === 1 ? '' : 's'}`, ...lines].join('\n');
}

// Parse an answers text. Fields are split on " | " only where the next text starts a known
// field ("pt: ", "en: ", "note: "), so a "|" inside a comment survives.
export function parseAnswers(text) {
  const answers = [];
  const errors = [];
  String(text ?? '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.normalize('NFC').trim();
    if (!line || line.startsWith(HEADER)) return;
    const m = line.match(/^(\S+)\s+(OK|CHANGE|FORM)(?:\s+\|\s+(.*))?$/u);
    if (!m) {
      errors.push({ line: i + 1, text: raw, reason: 'not "<id> OK|CHANGE|FORM [| field: …]"' });
      return;
    }
    const answer = { id: m[1], verdict: m[2] };
    if (m[3] !== undefined) {
      for (const chunk of m[3].split(/\s+\|\s+(?=(?:pt|en|note):\s)/u)) {
        const f = chunk.match(/^(pt|en|note):\s*(.*)$/su);
        if (!f) {
          errors.push({ line: i + 1, text: raw, reason: `unknown field "${chunk.slice(0, 20)}"` });
          return;
        }
        answer[f[1]] = f[2].trim();
      }
    }
    if (answers.some(a => a.id === answer.id)) {
      errors.push({ line: i + 1, text: raw, reason: `${answer.id} answered twice; the first answer is kept` });
      return;
    }
    answers.push(answer);
  });
  return { answers, errors };
}

// Split an echo pair's Portuguese into its two turns, or null if it isn't exactly two.
export function splitEcho(pt) {
  const turns = String(pt).split(ECHO_SEPARATOR).map(t => t.trim());
  return turns.length === 2 && turns.every(Boolean) ? turns : null;
}

// What one answer does to its anchor. Returns { status: 'applied' | 'skipped' | 'flagged',
// anchor (the new anchor when applied), reason }. Never changes the input.
//   OK     → needs_native_check false (established untouched)
//   CHANGE → new pt (an echo pair is re-split into turns) and en if given, needs_native_check
//            false; skipped if any target form is no longer in the new pt as a whole word
//   FORM   → no change; flagged for Jim
export function applyAnswer(anchor, answer) {
  if (!anchor) return { status: 'skipped', reason: `unknown anchor id "${answer.id}"` };
  if (answer.verdict === 'OK') {
    return { status: 'applied', anchor: { ...anchor, needs_native_check: false }, reason: 'OK' };
  }
  if (answer.verdict === 'FORM') {
    return { status: 'flagged', reason: `FORM${answer.note ? `: ${answer.note}` : ''}` };
  }
  const pt = answer.pt ? answer.pt.normalize('NFC') : anchor.pt;
  const next = { ...anchor, pt, needs_native_check: false };
  if (answer.en) next.en = answer.en;
  const missing = (anchor.targets ?? []).map(t => t.form).filter(f => !containsForm(pt, f));
  if (missing.length) {
    return { status: 'skipped', reason: `target form${missing.length > 1 ? 's' : ''} ${missing.map(f => `"${f}"`).join(', ')} no longer in the new Portuguese` };
  }
  if (anchor.kind === 'echo') {
    const turns = splitEcho(pt);
    if (!turns) return { status: 'skipped', reason: `echo pair must be "question${ECHO_SEPARATOR}answer"` };
    next.turns = turns;
    next.pt = turns.join(ECHO_SEPARATOR);
  }
  return { status: 'applied', anchor: next, reason: `CHANGE${answer.pt ? ' pt' : ''}${answer.en ? ' en' : ''}` };
}

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// Every reviewable Transfer entry as { owner (index in anchors), item }. Entries count toward
// the position (N, from 1) whether or not they are listed; only objects with a non-blank pt are.
function transferItems(anchors) {
  const out = [];
  if (!Array.isArray(anchors)) return out;
  anchors.forEach((anchor, owner) => {
    if (!isObj(anchor) || !Array.isArray(anchor.transfer)) return;
    anchor.transfer.forEach((entry, i) => {
      if (!isObj(entry) || typeof entry.pt !== 'string' || !entry.pt.trim()) return;
      out.push({
        owner, entry, position: i,
        item: {
          id: `${anchor.id}-t${i + 1}`, kind: 'transfer', pt: entry.pt,
          en: typeof entry.en === 'string' ? entry.en : '',
          needs_native_check: Boolean(entry.needs_native_check),
          established: false, targets: targetsIn(anchor, entry.pt),
        },
      });
    });
  });
  return out;
}

// The things to review, in file order: each anchor, then one item per reviewable Transfer entry.
export function reviewItems(anchors) {
  if (!Array.isArray(anchors)) return [];
  const extra = transferItems(anchors);
  const out = [];
  anchors.forEach((anchor, i) => {
    if (!isObj(anchor)) return;
    out.push(anchor);
    for (const t of extra) if (t.owner === i) out.push(t.item);
  });
  return out;
}

// Find what an answer is about (an anchor, or a Transfer item) and apply it. Returns
// { status, reason, index?, anchor? }. Never changes its input.
export function applyToAnchors(anchors, answer) {
  const list = Array.isArray(anchors) ? anchors : [];
  const index = list.findIndex(a => isObj(a) && a.id === answer.id);
  if (index >= 0) {
    const r = applyAnswer(list[index], answer);
    return r.status === 'applied' ? { ...r, index } : r;
  }
  const found = transferItems(list).find(t => t.item.id === answer.id);
  if (!found) return { status: 'skipped', reason: `unknown anchor id "${answer.id}"` };
  const r = applyAnswer(found.item, answer);
  if (r.status !== 'applied') return r;
  const transfer = list[found.owner].transfer.slice();
  transfer[found.position] = { ...found.entry, pt: r.anchor.pt, en: r.anchor.en, needs_native_check: false };
  return { status: 'applied', reason: r.reason, index: found.owner, anchor: { ...list[found.owner], transfer } };
}

// The progress line and bar fraction. Items marked CHECK, if any, are what counts.
export function reviewProgress(items, answers) {
  const done = item => isAnswered(answers?.[item.id], item);
  const all = items.length;
  const n = items.filter(done).length;
  const check = items.filter(i => i.needs_native_check === true);
  if (!check.length) return { text: `${n} of ${all} answered`, fraction: all ? n / all : 0 };
  const c = check.filter(done).length;
  return { text: `${c} of ${check.length} marked CHECK answered (${n} of ${all} in all)`, fraction: c / check.length };
}

// The filter the page opens on.
export function defaultFilter(items) {
  return items.some(i => i.needs_native_check === true) ? 'check' : 'all';
}
