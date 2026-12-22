// Mastery progress (SPEC §8, decision 0009). Pure: no DOM or storage, tested by
// test/progress.test.mjs. Progress is plain JSON:
//   { version: 2, cells: { "vir.pps.eu": { level, streak, days: ["2026-10-09", …], events, run,
//     slipping, holdFrom, misses, missDates, last, lastMiss } } }  (version 1 had only streak, days, events)
// streak  consecutive correct answers on the bare-form steps (scored Discriminate taps and
//         every Transfer attempt); any miss, including "almost", resets it to 0.
// days    distinct local dates on which Transfer's FIRST attempt was correct
//         (SPEC's sessions_correct = days.length).
// events  how many scored answers the cell has had (0 = never practiced: 'new').

import { CORRECT } from './grade.js';

export const VERSION = 2;
export const HOLD_DAYS = 3;
export const HOLD_SPAN = 7;
export const CONTRAST_RUN = 3;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isCount = n => Number.isInteger(n) && n >= 0;

export function emptyProgress() {
  return { version: VERSION, cells: {} };
}

// Local calendar date "YYYY-MM-DD" (not UTC: a late-evening session counts as that day).
export function localDate(d = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function blankRecord() {
  return {
    level: 0, streak: 0, days: [], events: 0, run: 0, slipping: null, holdFrom: null,
    misses: { recall: 0, echo: 0, discriminate: 0, transfer: 0 },
    missDates: [], last: null, lastMiss: null,
  };
}

export function cellRecord(progress, key) {
  return progress?.cells?.[key] ?? blankRecord();
}

// Days between two "YYYY-MM-DD" dates, counted on the calendar (no clock-change effects).
function dayNumber(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

// Holding: among the dates strictly after `from` (all when null), at least HOLD_DAYS different
// ones, and the last at least HOLD_SPAN calendar days after the first.
export function isHolding(days, from = null) {
  const list = [...new Set(days)].filter(d => from == null || d > from).sort();
  if (list.length < HOLD_DAYS) return false;
  return dayNumber(list[list.length - 1]) - dayNumber(list[0]) >= HOLD_SPAN;
}

// Convert a valid version 1 progress object to version 2. The input is not changed.
export function migrateV1(progress) {
  const cells = {};
  for (const [key, rec] of Object.entries(progress.cells)) {
    const days = rec.days.slice();
    const level = isHolding(days) ? 4 : days.length ? 3 : rec.events > 0 ? 1 : 0;
    cells[key] = {
      ...blankRecord(), level, streak: rec.streak, days, events: rec.events,
      last: days.length ? days[days.length - 1] : null,
    };
  }
  return { version: VERSION, cells };
}

// Does this event count toward mastery? Only the bare-form steps, for Discriminate only
// items about the cell's own form (decision 0008 amendment), and never a looked-up attempt
// (decision 0015). Recall and Echo never do.
export function isScored(event) {
  // An attempt made after opening the Forms panel is graded and shown as usual but never
  // feeds progress: it neither builds nor resets the streak and adds no day (decision 0015).
  if (event?.lookedUp === true) return false;
  if (event?.step === 'transfer') return true;
  if (event?.step === 'discriminate') return event.counts === true;
  return false;
}

export const LEVELS = ['New', 'Met', 'In a phrase', 'On its own', 'Holding', 'Contrast-proof'];

// The form's stored level (0 when it has no record).
export function levelOf(progress, key) {
  return progress?.cells?.[key]?.level ?? 0;
}

// True when the form is marked slipping (a miss at level 3 or above, not yet cleared).
export function isSlipping(progress, key) {
  return typeof progress?.cells?.[key]?.slipping === 'string';
}

export const TROUBLE_DAYS = 14;
export const TROUBLE_MISSES = 2;
export const TROUBLE_MAX = 8;

// The "Giving you trouble" list (decision 0022 §4): slipping forms first (latest mark first),
// then non-slipping forms with TROUBLE_MISSES or more misses in the last TROUBLE_DAYS days
// (most misses first, then latest last miss, then key); at most TROUBLE_MAX. `has` (optional)
// keeps only keys still in the content file. The input is not changed.
export function troubleForms(progress, today, has = null) {
  const now = dayNumber(today);
  const items = [];
  for (const [key, rec] of Object.entries(progress?.cells ?? {})) {
    if (has && !has(key)) continue;
    const dates = Array.isArray(rec?.missDates) ? rec.missDates : [];
    const misses = dates.filter(d => typeof d === 'string' && DATE.test(d) &&
      now - dayNumber(d) >= 0 && now - dayNumber(d) < TROUBLE_DAYS).length;
    const slipping = typeof rec?.slipping === 'string' ? rec.slipping : null;
    if (slipping || misses >= TROUBLE_MISSES) {
      items.push({ key, slipping, misses, lastMiss: typeof rec?.lastMiss === 'string' ? rec.lastMiss : '' });
    }
  }
  const byKey = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const latest = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
  items.sort((a, b) => {
    if (Boolean(a.slipping) !== Boolean(b.slipping)) return a.slipping ? -1 : 1;
    if (a.slipping) return latest(a.slipping, b.slipping) || byKey(a, b);
    return b.misses - a.misses || latest(a.lastMiss, b.lastMiss) || byKey(a, b);
  });
  return items.slice(0, TROUBLE_MAX).map(({ key, slipping, misses }) => ({ key, slipping, misses }));
}

export function troubleReason(item) {
  return item.slipping ? 'slipping' : `${item.misses} misses in the last ${TROUBLE_DAYS} days`;
}

const STEPS = ['meet', 'recall', 'echo', 'discriminate', 'transfer'];
const MAX_MISS_DATES = 20;

// Apply one answer (decision 0022): { key, step, result, firstAttempt, counts, lookedUp }.
// Returns a new progress object; the input is not changed. `today` is "YYYY-MM-DD".
export function applyEvent(progress, event, today) {
  if (typeof event?.key !== 'string' || event.lookedUp === true || !STEPS.includes(event.step)) return progress;
  if (event.step === 'discriminate' && event.counts !== true) return progress;
  const old = cellRecord(progress, event.key);
  const { step } = event;
  const correct = event.result === CORRECT;
  const first = event.firstAttempt === true;
  const rec = {
    ...old, days: old.days.slice(), misses: { ...old.misses }, missDates: old.missDates.slice(),
    last: today, level: Math.max(old.level, 1),
  };
  let miss = false;
  if (step === 'recall' || step === 'echo') {
    if (first) {
      if (correct) rec.level = Math.max(rec.level, 2);
      else miss = true;
    }
  } else if (step === 'transfer') {
    rec.streak = correct ? old.streak + 1 : 0;
    rec.events = old.events + 1;
    if (first) {
      if (correct) {
        if (old.slipping && today > old.slipping) rec.slipping = null;
        if (!rec.days.includes(today)) rec.days = [...rec.days, today].sort();
        rec.level = Math.max(rec.level, isHolding(rec.days, rec.holdFrom) ? 4 : 3);
      } else miss = true;
    }
  } else if (step === 'discriminate') {
    rec.streak = correct ? old.streak + 1 : 0;
    rec.events = old.events + 1;
    rec.run = correct ? old.run + 1 : 0;
    miss = !correct;
  }
  if (miss) {
    rec.misses[step] = (rec.misses[step] ?? 0) + 1;
    rec.missDates = [...rec.missDates, today].sort().slice(-MAX_MISS_DATES);
    rec.lastMiss = today;
    const L = old.level;
    if (L >= 3) {
      if (!old.slipping) rec.slipping = today;
      else if (today > old.slipping) {
        rec.level = L - 1;
        if (L === 5) rec.run = 0;
        if (L === 4) rec.holdFrom = today;
        rec.slipping = rec.level >= 3 ? today : null;
      }
    }
  }
  if (rec.level === 4 && rec.run >= CONTRAST_RUN && rec.slipping === null) rec.level = 5;
  return { ...progress, version: VERSION, cells: { ...progress.cells, [event.key]: rec } };
}

// What a session changed on one form: short strings, level change first, then slipping.
export function levelChanges(before, after) {
  const out = [];
  if (after.level > before.level) out.push(`↑ from ${LEVELS[before.level]}`);
  else if (after.level < before.level) out.push(`↓ from ${LEVELS[before.level]}`);
  if (after.slipping && !before.slipping) out.push('slipping');
  else if (before.slipping && !after.slipping) out.push('no longer slipping');
  return out;
}

// The four plain-words lines about one form (the home screen's details). `top` is 4 or 5.
export function formDetails(rec, top) {
  const days = rec.days ?? [];
  const names = [['recall', 'Recall'], ['echo', 'Echo'], ['discriminate', 'Discriminate'], ['transfer', 'Transfer']];
  const level = `Level ${rec.level} of ${top}: ${LEVELS[rec.level]}` +
    (rec.slipping ? `, slipping since ${rec.slipping}` : '');
  const own = days.length
    ? `Right on its own on ${days.length} day${days.length === 1 ? '' : 's'}, last ${[...days].sort().at(-1)}`
    : 'Not yet right on its own';
  const parts = names.filter(([k]) => rec.misses?.[k] > 0).map(([k, n]) => `${rec.misses[k]} in ${n}`);
  const misses = parts.length
    ? `Misses: ${parts.join(', ')}${rec.lastMiss ? `, last ${rec.lastMiss}` : ''}`
    : 'No misses';
  return [level, own, misses, rec.last ? `Last practiced ${rec.last}` : 'Never practiced'];
}

export function formLabel(name, rec, top) {
  return `${name}: ${formDetails(rec, top).join('. ')}.`;
}

// `list`: [{ level, top, slipping }]. One sentence for the "Levels for <verb>" label.
export function summarizeForms(list) {
  const done = list.filter(f => f.level >= f.top).length;
  const slipping = list.filter(f => f.slipping).length;
  return `${done} of ${list.length} forms at their top level` + (slipping ? `, ${slipping} slipping` : '');
}

const isDate = d => typeof d === 'string' && DATE.test(d);
const isDateOrNull = d => d === null || isDate(d);
const MISS_STEPS = ['recall', 'echo', 'discriminate', 'transfer'];

function checkV1(value) {
  const cells = {};
  for (const [key, rec] of Object.entries(value.cells)) {
    if (!isObj(rec)) return { ok: false, error: `cell ${key} is not an object` };
    if (!isCount(rec.streak)) return { ok: false, error: `cell ${key}: streak must be a whole number ≥ 0` };
    if (!isCount(rec.events)) return { ok: false, error: `cell ${key}: events must be a whole number ≥ 0` };
    if (!Array.isArray(rec.days) || !rec.days.every(isDate)) {
      return { ok: false, error: `cell ${key}: days must be a list of "YYYY-MM-DD" dates` };
    }
    cells[key] = { streak: rec.streak, days: [...new Set(rec.days)].sort(), events: rec.events };
  }
  return { ok: true, progress: migrateV1({ version: 1, cells }) };
}

function checkV2(value) {
  const cells = {};
  for (const [key, rec] of Object.entries(value.cells)) {
    const bad = (field, what) => ({ ok: false, error: `cell ${key}: ${field} must be ${what}` });
    if (!isObj(rec)) return { ok: false, error: `cell ${key} is not an object` };
    if (!Number.isInteger(rec.level) || rec.level < 0 || rec.level > 5) return bad('level', 'a whole number 0 to 5');
    for (const f of ['streak', 'events', 'run']) {
      if (!isCount(rec[f])) return bad(f, 'a whole number ≥ 0');
    }
    if (!Array.isArray(rec.days) || !rec.days.every(isDate)) return bad('days', 'a list of "YYYY-MM-DD" dates');
    for (const f of ['slipping', 'holdFrom', 'last', 'lastMiss']) {
      if (!isDateOrNull(rec[f])) return bad(f, 'null or a "YYYY-MM-DD" date');
    }
    if (!isObj(rec.misses) || !MISS_STEPS.every(s => isCount(rec.misses[s]))) {
      return bad('misses', 'an object with whole numbers ≥ 0 for recall, echo, discriminate and transfer');
    }
    if (!Array.isArray(rec.missDates) || !rec.missDates.every(isDate)) return bad('missDates', 'a list of "YYYY-MM-DD" dates');
    cells[key] = {
      level: rec.level, streak: rec.streak, days: [...new Set(rec.days)].sort(), events: rec.events,
      run: rec.run, slipping: rec.slipping, holdFrom: rec.holdFrom,
      misses: Object.fromEntries(MISS_STEPS.map(s => [s, rec.misses[s]])),
      missDates: [...rec.missDates].sort().slice(-MAX_MISS_DATES),
      last: rec.last, lastMiss: rec.lastMiss,
    };
  }
  return { ok: true, progress: { version: VERSION, cells } };
}

// Check a value read from storage or an imported file (version 1 or 2). Returns
// { ok: true, progress, from } (a clean version 2 copy; `from` is the version found) or
// { ok: false, error } with a short reason.
export function validateProgress(value) {
  if (!isObj(value)) return { ok: false, error: 'not a progress file (expected a JSON object)' };
  if (value.version !== 1 && value.version !== 2) {
    return { ok: false, error: `unsupported version ${JSON.stringify(value.version)} (expected 1 or 2)` };
  }
  if (!isObj(value.cells)) return { ok: false, error: '"cells" is missing or not an object' };
  const r = value.version === 1 ? checkV1(value) : checkV2(value);
  return r.ok ? { ...r, from: value.version } : r;
}
