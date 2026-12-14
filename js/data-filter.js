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
