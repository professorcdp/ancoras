// Session building (SPEC §5, §6). Pure: no DOM or storage, tested by test/session.test.mjs.
// A session is a list of cells; each cell gets a Meet anchor and a Transfer item.

import { isObject, cellKey, formRegex } from './validate.js';
import { CORRECT } from './grade.js';
import { levelOf } from './progress.js';

const list = x => (Array.isArray(x) ? x : []);
const verbsOf = data => (isObject(data?.verbs) ? data.verbs : {});

// The picker's selection. `steps` are the phases to run (decision 0014): all on by default.
export function defaultSelection(data) {
  return {
    verbs: [],
    tenses: Object.keys(isObject(data?.tenses) ? data.tenses : {}),
    persons: list(data?.persons).slice(),
    steps: PHASES.slice(),
  };
}

// Keep only known values; fall back to the defaults if the stored value is malformed.
export function restoreSelection(data, stored) {
  const fallback = defaultSelection(data);
  if (!isObject(stored)) return fallback;
  const keep = (key, known) =>
    Array.isArray(stored[key]) ? known.filter(k => stored[key].includes(k)) : fallback[key];
  return {
    verbs: keep('verbs', Object.keys(verbsOf(data))),
    tenses: keep('tenses', fallback.tenses),
    persons: keep('persons', fallback.persons),
    steps: keep('steps', fallback.steps), // missing or malformed (e.g. saved before #18): all on
  };
}

// One preset per group of verbs linked by confusion_set (vir+ver, ir+ser, ...), in data order.
export function presets(data) {
  const verbs = verbsOf(data);
  const seen = new Set();
  const groups = [];
  for (const start of Object.keys(verbs)) {
    if (seen.has(start) || !list(verbs[start]?.confusion_set).length) continue;
    const group = [];
    const stack = [start];
    while (stack.length) {
      const v = stack.pop();
      if (seen.has(v) || !(v in verbs)) continue;
      seen.add(v);
      group.push(v);
      stack.push(...list(verbs[v]?.confusion_set));
    }
    const order = Object.keys(verbs);
    groups.push(group.sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  }
  return groups;
}

// cell key -> anchors targeting it, in file order.
export function anchorsByCell(data) {
  const map = new Map();
  for (const a of list(data?.anchors)) {
    if (!isObject(a)) continue;
    for (const t of list(a.targets)) {
      if (!isObject(t)) continue;
      const key = cellKey(t.verb, t.tense, t.person);
      if (!map.has(key)) map.set(key, []);
      if (!map.get(key).includes(a)) map.get(key).push(a);
    }
  }
  return map;
}

// The selected verb × tense × person combinations that have a form and at least one anchor.
// Combinations with a form but no anchor (uncovered cells) are counted in `skipped` (#8).
export function buildCells(data, selection, byCell = anchorsByCell(data)) {
  const verbs = verbsOf(data);
  const cells = [];
  let skipped = 0;
  if (Array.isArray(selection.keys)) {
    // "Practice these": exactly these forms, in this order; unusable keys are left out.
    for (const key of new Set(selection.keys)) {
      const [verb, tense, person, ...rest] = typeof key === 'string' ? key.split('.') : [];
      if (!person || rest.length || !Object.hasOwn(verbs, verb)) continue;
      const form = verbs[verb]?.forms?.[tense]?.[person];
      const anchors = byCell.get(key) ?? [];
      if (typeof form === 'string' && anchors.length) cells.push({ key, verb, tense, person, form, anchors });
    }
    return { cells, skipped };
  }
  for (const verb of Object.keys(verbs)) {
    if (!selection.verbs.includes(verb)) continue;
    for (const tense of selection.tenses) {
      for (const person of selection.persons) {
        const form = verbs[verb]?.forms?.[tense]?.[person];
        if (typeof form !== 'string') continue;
        const key = cellKey(verb, tense, person);
        const anchors = byCell.get(key) ?? [];
        if (!anchors.length) skipped++;
        else cells.push({ key, verb, tense, person, form, anchors });
      }
    }
  }
  return { cells, skipped };
}

// Meet anchor: an established one if there is one, otherwise the first in file order.
export function pickMeetAnchor(anchors) {
  return anchors.find(a => a.established === true) ?? anchors[0];
}

// Echo anchor (SPEC §6 step 3, decision 0006): an echo anchor whose answer turn contains the
// cell's form as a whole word. Prefer the Meet anchor if it qualifies, else the first in file
// order. Undefined if none: the cell skips Echo (e.g. a tu form only in the question).
export function pickEchoAnchor(cell, meet) {
  const qualifies = a => a?.kind === 'echo' && Array.isArray(a.turns) && a.turns.length === 2 &&
    a.turns.every(t => typeof t === 'string') &&
    formRegex(cell.form).test(a.turns[1].normalize('NFC'));
  if (meet && cell.anchors.includes(meet) && qualifies(meet)) return meet;
  return cell.anchors.find(qualifies);
}

// The targets of an anchor whose form appears in `text` (e.g. an echo anchor's answer
// turn), one per cell, in target order.
export function targetsIn(anchor, text) {
  const t = String(text).normalize('NFC');
  const seen = new Set();
  return list(anchor?.targets).filter(isObject).filter(x => {
    const key = cellKey(x.verb, x.tense, x.person);
    if (seen.has(key) || typeof x.form !== 'string' || !formRegex(x.form).test(t)) return false;
    seen.add(key);
    return true;
  });
}

// The target forms of an anchor that appear in `text`, without repeats.
export function formsIn(anchor, text) {
  return [...new Set(targetsIn(anchor, text).map(x => x.form))];
}

export const TENSE_SHORT = { pres: 'present', pps: 'PPS' };
export const tenseLabel = t => TENSE_SHORT[t] ?? t;

// A cue naming the cells being graded, with `first` (the session's cell) leading:
// one cell "tu · vir · present"; same verb and tense "tu + eu · vir · present";
// same person and tense "eu · vir + ver · PPS"; otherwise full cues joined by " + ".
export function describeCells(targets, first) {
  const cells = [];
  for (const t of [first, ...list(targets)].filter(isObject)) {
    if (!cells.some(c => c.verb === t.verb && c.tense === t.tense && c.person === t.person)) {
      cells.push({ verb: t.verb, tense: t.tense, person: t.person });
    }
  }
  const same = k => cells.every(c => c[k] === cells[0][k]);
  const join = k => [...new Set(cells.map(c => c[k]))].join(' + ');
  if (cells.length <= 1 || (same('verb') && same('tense'))) {
    return `${join('person')} · ${cells[0]?.verb} · ${tenseLabel(cells[0]?.tense)}`;
  }
  if (same('person') && same('tense')) return `${cells[0].person} · ${join('verb')} · ${tenseLabel(cells[0].tense)}`;
  return cells.map(c => `${c.person} · ${c.verb} · ${tenseLabel(c.tense)}`).join(' + ');
}

// Transfer sentence (SPEC §6 step 5): another anchor for the same cell, then an entry from
// the cell's anchors' `transfer` lists (a string, or {pt, en}), then a bare prompt.
// Sentences that don't contain the form as a whole word can't be blanked, so are skipped.
export function pickTransfer(cell, meet, rng = Math.random) {
  const has = text => typeof text === 'string' && formRegex(cell.form).test(text.normalize('NFC'));
  const others = cell.anchors.filter(a => a !== meet && has(a.pt));
  if (others.length) {
    const a = others[Math.floor(rng() * others.length)];
    return { source: 'anchor', pt: a.pt, en: a.en, id: a.id };
  }
  for (const a of [meet, ...cell.anchors.filter(a => a !== meet)]) {
    for (const entry of list(a.transfer)) {
      if (isObject(entry) && entry.needs_native_check) continue; // unchecked: never shown (decision 0022)
      const pt = typeof entry === 'string' ? entry : entry?.pt;
      if (has(pt)) return { source: 'transfer', pt, en: isObject(entry) ? entry.en : undefined };
    }
  }
  return { source: 'bare' };
}

// Split `text` around whole-word occurrences of `form`:
// ["Ele ", {form: "veio"}, " ontem."]. The page renders the parts as blanks or marks.
export function splitOnForm(text, form) {
  const t = text.normalize('NFC');
  const parts = [];
  let last = 0;
  for (const m of t.matchAll(formRegex(form, 'giu'))) {
    parts.push(t.slice(last, m.index), { form: m[0] });
    last = m.index + m[0].length;
  }
  parts.push(t.slice(last));
  return parts.filter(p => p !== '');
}

function shuffle(items, rng) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Shuffle, then a swap pass so neighbours differ in cell and, where possible, in verb.
// `prev` is the item shown just before this list (e.g. the last Meet before Transfer).
export function orderCells(cells, rng = Math.random, prev = null) {
  const a = shuffle(cells, rng);
  const clash = (x, y) => y && (x.key === y.key || x.verb === y.verb);
  for (let i = 0; i < a.length; i++) {
    const before = i === 0 ? prev : a[i - 1];
    if (!clash(a[i], before)) continue;
    let j = a.findIndex((c, k) => k > i && !clash(c, before));
    if (j === -1 && a[i].key === before.key) j = a.findIndex((c, k) => k > i && c.key !== before.key);
    if (j !== -1) [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// After a graded answer (Recall, Echo or Transfer; decision 0007): a miss (wrong or almost)
// on the first attempt sends the cell to the back of the queue once. Returns the new queue; the answered item is already removed.
export function requeue(queue, item, result) {
  if (result !== CORRECT && item.attempt === 1) return [...queue, { ...item, attempt: 2 }];
  return queue;
}

// One summary row per cell: 'first' (right first time), 'retry' (right on the retry) or
// 'missed', plus whether any attempt was 'almost'.
export function summarize(cells, results) {
  return cells.map(cell => {
    const r = results.get(cell.key) ?? [];
    const status = r[0] === CORRECT ? 'first' : r[1] === CORRECT ? 'retry' : 'missed';
    return { cell, status, attempts: r, almost: r.includes('almost') };
  });
}

// The phases of a session, in order (SPEC §6; decisions 0005, 0007, 0008), each with the
// cells it covers. Phases with no cells are left out: Echo needs an echo anchor (`cell.echo`),
// Discriminate needs items (`cell.discriminate`). So are phases the learner switched off
// (`enabled`, decision 0014).
export const PHASES = ['meet', 'recall', 'echo', 'discriminate', 'transfer'];
export function planPhases(cells, enabled = PHASES) {
  const covers = {
    meet: () => true,
    recall: () => true,
    echo: c => Boolean(c.echo),
    discriminate: c => list(c.discriminate).length > 0,
    transfer: () => true,
  };
  return PHASES
    .filter(name => enabled.includes(name))
    .map(name => ({ name, cells: cells.filter(covers[name]) }))
    .filter(p => p.cells.length);
}

// Give each cell what the phase plan needs: its Meet anchor, Echo anchor and Discriminate
// items. (Recall uses the Meet anchor even when Meet is switched off.)
export function prepareCells(data, cells, rng = Math.random) {
  const inSession = sessionVerbsOf(cells);
  return cells.map(cell => {
    const meet = pickMeetAnchor(cell.anchors);
    return { ...cell, meet, echo: pickEchoAnchor(cell, meet), discriminate: discriminateItemsFor(data, cell, rng, inSession) };
  });
}

// About how many screens a session takes before retries: one per cell in Meet, Recall and
// Transfer, one per Echo cell, one per Discriminate item.
export function screenCount(data, cells, steps = PHASES) {
  return planPhases(prepareCells(data, cells), steps).reduce((n, p) =>
    n + (p.name === 'discriminate' ? p.cells.reduce((m, c) => m + c.discriminate.length, 0) : p.cells.length), 0);
}

// Run the phases one after another: run(phase, prev, next) shows a phase starting after
// `prev` (the last cell shown) and calls next(lastCellShown) when done; then done(last).
export function runPhases(phases, run, done, prev = null) {
  const step = (i, last) => (i >= phases.length ? done(last) : run(phases[i], last, l => step(i + 1, l)));
  step(0, prev);
}

// Leaving a practice session (Back, the End button, the title link). Pass `confirmed` once
// the learner has answered the question. Returns:
//   { action: 'ask' }                                   ask first (session unfinished)
//   { action: 'leave', popHistory }                     go home; popHistory: also pop the
//                                                       session's history entry (not Back,
//                                                       which already popped it)
//   { action: 'stay', restoreHistory }                  keep the session; restoreHistory: put
//                                                       back the entry Back popped
export function decideLeave({ via, inProgress, confirmed }) {
  if (inProgress && confirmed === undefined) return { action: 'ask' };
  if (!inProgress || confirmed) return { action: 'leave', popHistory: via !== 'back' };
  return { action: 'stay', restoreHistory: via === 'back' };
}

// Discriminate (SPEC §6 step 4, decision 0008): about 5 tap items per cell whose verb has a
// confusion set, of two kinds:
//   'verb'  "Which verb?": show a form, pick the infinitive. The form is the cell's own or the
//           same tense+person form of a confusable verb. Never used for a form that also
//           appears anywhere in another set verb's paradigm (all of ir/ser PPS, vimos …).
//   'form'  "Which form?": cue person + verb + gloss + tense, pick among the same tense+person
//           forms of the set's verbs. Not possible when two of those forms are identical.
// Kinds alternate; if only one kind is possible, all items are that kind; if neither, the
// cell gets no items. Options are shuffled and hold the right answer exactly once.
// `counts` (decision 0008, amended for #23): only items about the cell's OWN form count
// toward its mastery: its 'form' items and 'verb' items showing its own form. 'verb' items
// showing a confusable verb's form are practice, scored for no cell.
export const DISCRIMINATE_ITEMS = 5;

const formKey = f => String(f).normalize('NFC').toLowerCase();

// The distinct verbs of a list of cells, in first-seen order (decision 0017).
export function sessionVerbsOf(cells) {
  return Array.isArray(cells) ? [...new Set(cells.map(c => c?.verb))] : [];
}

// Only verbs that are in the session (`sessionVerbs`) take part (decision 0017); without
// that list there are no items.
export function discriminateItemsFor(data, cell, rng = Math.random, sessionVerbs) {
  if (!Array.isArray(sessionVerbs)) return [];
  const verbs = verbsOf(data);
  const set = [cell.verb, ...list(verbs[cell.verb]?.confusion_set).filter(v => sessionVerbs.includes(v))]
    .filter((v, i, a) => v in verbs && a.indexOf(v) === i);
  if (set.length < 2) return [];
  const formAt = v => verbs[v]?.forms?.[cell.tense]?.[cell.person];
  const paradigm = v => Object.values(isObject(verbs[v]?.forms) ? verbs[v].forms : {})
    .flatMap(ps => Object.values(isObject(ps) ? ps : {})).map(formKey);
  const sharedWithOther = (form, v) => set.some(w => w !== v && paradigm(w).includes(formKey(form)));

  // Kind 'verb' candidates: (form, verb) pairs at this tense+person, unambiguous in the set.
  const verbItems = set
    .filter(v => typeof formAt(v) === 'string' && !sharedWithOther(formAt(v), v))
    .map(v => ({ form: formAt(v), answer: v }));
  // Kind 'form' is possible when the set's forms at this tense+person are all different.
  const choices = set.filter(v => typeof formAt(v) === 'string').map(formAt);
  const formOk = choices.length >= 2 && new Set(choices.map(formKey)).size === choices.length;

  const kinds = verbItems.length && formOk ? ['verb', 'form'] : verbItems.length ? ['verb'] : formOk ? ['form'] : [];
  if (!kinds.length) return [];
  const items = [];
  for (let i = 0; i < DISCRIMINATE_ITEMS; i++) {
    const kind = kinds[i % kinds.length];
    if (kind === 'verb') {
      const pick = verbItems[Math.floor(i / kinds.length) % verbItems.length];
      items.push({
        kind, key: cell.key, counts: pick.answer === cell.verb,
        form: pick.form, answer: pick.answer, options: shuffle(set, rng),
      });
    } else {
      items.push({
        kind, key: cell.key, counts: true, verb: cell.verb, gloss: verbs[cell.verb]?.gloss, tense: cell.tense,
        person: cell.person, answer: formAt(cell.verb), options: shuffle(choices, rng),
      });
    }
  }
  return items;
}

// The highest level a form can reach: 5 when Discriminate could ask a scored question about
// it with its whole confusion set in the session, else 4. Does not depend on chance.
export function topLevel(data, verb, tense, person) {
  const v = verbsOf(data)[verb];
  if (typeof v?.forms?.[tense]?.[person] !== 'string') return 4;
  const cell = { key: cellKey(verb, tense, person), verb, tense, person };
  const items = discriminateItemsFor(data, cell, () => 0, [verb, ...list(v.confusion_set)]);
  return items.some(i => i.counts === true) ? 5 : 4;
}

// True when the verb has forms in the tense and every one is at its top level or above.
export function tenseComplete(data, progress, verb, tense) {
  const forms = verbsOf(data)[verb]?.forms?.[tense];
  const persons = isObject(forms) ? Object.keys(forms) : [];
  return persons.length > 0 && persons.every(p =>
    levelOf(progress, cellKey(verb, tense, p)) >= topLevel(data, verb, tense, p));
}

// One note for a typed item from one flag per attempt (first try, then the retry if any).
export function lookedUpNote(flags) {
  const f = list(flags);
  if (!f.some(Boolean)) return null;
  if (f.length === 1) return 'looked up';
  return f[0] && f[1] ? 'looked up on both tries' : f[0] ? 'looked up on the first try' : 'looked up on the retry';
}

// Discriminate tally per cell from the taps in a session ({ key, counts, right, lookedUp } each):
// key -> { scored, practice, lookedUp: { right, total } }. A looked-up tap is counted only in
// the lookedUp bucket.
export function tallyDiscriminate(taps) {
  const out = new Map();
  for (const t of list(taps)) {
    if (!out.has(t.key)) {
      out.set(t.key, { scored: { right: 0, total: 0 }, practice: { right: 0, total: 0 }, lookedUp: { right: 0, total: 0 } });
    }
    const bucket = out.get(t.key)[t.lookedUp ? 'lookedUp' : t.counts ? 'scored' : 'practice'];
    bucket.total++;
    if (t.right) bucket.right++;
  }
  return out;
}

// Interleave several lists of items so that no two neighbours come from the same list (cell)
// when that's possible: always take from the list with most items left that differs from the
// last one taken (ties broken at random). `prevKey` is the cell shown just before.
export function interleave(lists, keyOf, rng = Math.random, prevKey = null) {
  const pools = lists.map(l => l.slice()).filter(l => l.length);
  const out = [];
  let last = prevKey;
  while (pools.length) {
    const ok = pools.filter(p => keyOf(p[0]) !== last);
    const from = ok.length ? ok : pools;
    const most = Math.max(...from.map(p => p.length));
    const top = from.filter(p => p.length === most);
    const pool = top[Math.floor(rng() * top.length)];
    const item = pool.shift();
    out.push(item);
    last = keyOf(item);
    if (!pool.length) pools.splice(pools.indexOf(pool), 1);
  }
  return out;
}

// Why Start can't be pressed, or null if it can (#34). `ok` is false when anchors.json has
// problems (the banner explains those, so no message here).
export function startBlocker({ ok, cells, steps, screens }) {
  if (!ok) return { reason: 'data', message: '' };
  if (!cells) return { reason: 'no-cells', message: '' };
  if (!steps) return { reason: 'no-steps', message: '(choose at least one step)' };
  if (!screens) {
    return {
      reason: 'no-screens',
      message: '(nothing to practice: none of these cells has the chosen steps — Echo needs a ' +
        'question-and-answer anchor, Discriminate both verbs of a confusable pair)',
    };
  }
  return null;
}

// What the Forms panel shows for a screen (decision 0015): the verbs to show, each as its own
// block, and the cells to highlight. `cells` are the cell(s) being practiced or shown (e.g. an
// echo pair's targets). The first cell's verb comes first, then its confusion set, then any
// other verb among the cells; with `sessionVerbs` (an array) only those verbs are kept, and
// without it no confusion-set partner is added (decision 0018). Nothing is highlighted when `highlight` is false (the picker).
export function formsFocus(data, cells, { highlight = true, sessionVerbs } = {}) {
  const verbs = verbsOf(data);
  const shown = list(cells).filter(c => isObject(c) && c.verb in verbs);
  const order = [];
  const add = v => { if (v in verbs && !order.includes(v)) order.push(v); };
  const limited = Array.isArray(sessionVerbs);
  if (shown.length) {
    add(shown[0].verb);
    if (limited) list(verbs[shown[0].verb]?.confusion_set).forEach(add);
    shown.forEach(c => add(c.verb));
  }
  const kept = limited ? order.filter(v => sessionVerbs.includes(v)) : order;
  const keys = highlight ? shown.filter(c => kept.includes(c.verb)).filter(c => c.tense && c.person).map(c => cellKey(c.verb, c.tense, c.person)) : [];
  return { verbs: kept, highlight: new Set(keys) };
}

// The event to record for a typed answer. In Recall and Echo what counts for a form is the
// grade of that form inside the phrase, not the whole phrase (decision 0022 §1).
export function answerEvent(cell, step, outcome, { firstAttempt, lookedUp } = {}) {
  let result = outcome?.result;
  if (step === 'recall' || step === 'echo') {
    const fold = x => String(x ?? '').normalize('NFC').toLowerCase();
    const own = (outcome?.forms ?? []).find(f => fold(f.form) === fold(cell.form));
    if (own) result = own.grade;
  }
  return { key: cell.key, step, result, firstAttempt, lookedUp };
}

// ---- Guardrail before confusable pairs (decision 0022 §5) ----

// A verb has a foothold in a tense when at least this many of its forms there are at level 3+.
export const FOOTHOLD_FORMS = 4;

const formsOfTense = (data, verb, tense) => {
  const f = verbsOf(data)[verb]?.forms?.[tense];
  return isObject(f) ? Object.keys(f) : [];
};

export function hasFoothold(data, progress, verb, tense) {
  const persons = formsOfTense(data, verb, tense);
  const k = persons.filter(p => levelOf(progress, cellKey(verb, tense, p)) >= 3).length;
  return persons.length > 0 && k >= Math.min(FOOTHOLD_FORMS, persons.length);
}

// Warnings for a session's cells: { pair: [first, second], tenses, keep }, one per pair.
export function guardrail(data, progress, cells) {
  const inSession = list(cells);
  if (!inSession.length) return [];
  const verbs = verbsOf(data);
  const order = Object.keys(verbs);
  const tenseKeys = isObject(data?.tenses) ? Object.keys(data.tenses) : [];
  const warnings = [];
  for (const first of order) {
    for (const second of list(verbs[first]?.confusion_set)) {
      if (order.indexOf(second) <= order.indexOf(first)) continue;
      if (!list(verbs[second]?.confusion_set).includes(first)) continue;
      const tenses = tenseKeys.filter(t =>
        inSession.some(c => c.verb === first && c.tense === t) &&
        inSession.some(c => c.verb === second && c.tense === t) &&
        !hasFoothold(data, progress, first, t) && !hasFoothold(data, progress, second, t));
      if (!tenses.length) continue;
      const sum = verb => tenses.reduce((total, t) => total +
        formsOfTense(data, verb, t).reduce((s, p) => s + levelOf(progress, cellKey(verb, t, p)), 0), 0);
      warnings.push({ pair: [first, second], tenses, keep: sum(second) > sum(first) ? second : first });
    }
  }
  return warnings;
}

export function guardrailText(warnings) {
  const ws = list(warnings);
  const names = ws.map(w => w.keep);
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join('');
  return {
    lines: ws.map(w => `${w.pair[0]} and ${w.pair[1]} are easy to mix up, and neither is steady yet in the ` +
      `${w.tenses.map(tenseLabel).join(' or the ')}.`),
    keepLabel: `Practice ${joined} only`,
  };
}

export function guardrailDrops(warnings) {
  return list(warnings).map(w => (w.keep === w.pair[0] ? w.pair[1] : w.pair[0]));
}
