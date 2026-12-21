// Data page verb filter: pure, no DOM. One rule shared by the Verbs and Anchors tables.

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export function filterByVerb(data, verb) {
  const verbsObj = isObj(data) && isObj(data.verbs) ? data.verbs : {};
  const allAnchors = (isObj(data) && Array.isArray(data.anchors) ? data.anchors : []).filter(isObj);
  const applied = typeof verb === 'string' && Object.hasOwn(verbsObj, verb) ? verb : '';
  const filtered = applied !== '';
  const verbs = filtered
    ? [applied]
    : Object.keys(verbsObj).filter(k => isObj(verbsObj[k]));
  const anchors = filtered
    ? allAnchors.filter(a => Array.isArray(a.targets) && a.targets.some(t => isObj(t) && t.verb === applied))
    : allAnchors;
  return { verb: applied, filtered, verbs, anchors, total: allAnchors.length };
}

// Text for comparing: accents and capitals removed, spaces collapsed.
export function foldText(s) {
  if (typeof s !== 'string') return '';
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Verb filter plus text search (pt, en, turns) on both tables.
export function filterData(data, { verb, query } = {}) {
  const base = filterByVerb(data, verb);
  const q = typeof query === 'string' ? query.trim() : '';
  const fq = foldText(q);
  const out = { verb: base.verb, query: q, filtered: base.filtered || fq !== '', total: base.total };
  if (fq === '') return { ...out, verbs: base.verbs, anchors: base.anchors };
  const has = v => foldText(v).includes(fq);
  const anchors = base.anchors.filter(a =>
    has(a.pt) || has(a.en) || (Array.isArray(a.turns) && a.turns.some(has)));
  const targeted = new Set();
  for (const a of anchors) {
    if (Array.isArray(a.targets)) for (const t of a.targets) if (isObj(t)) targeted.add(t.verb);
  }
  const verbsObj = isObj(data) && isObj(data.verbs) ? data.verbs : {};
  const verbs = base.verbs.filter(k => {
    const v = verbsObj[k];
    if (has(k) || targeted.has(k)) return true;
    if (!isObj(v)) return false;
    if (has(v.gloss)) return true;
    const forms = isObj(v.forms) ? v.forms : {};
    return Object.values(forms).some(tense => isObj(tense) && Object.values(tense).some(has));
  });
  return { ...out, verbs, anchors };
}
