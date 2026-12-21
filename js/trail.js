// The look-back trail inside practice (decision 0021). Pure: no DOM. A trail is
// { records: [...], at: null | number }; `at` is null on the live screen, else the index of the
// record being looked at. Every function returns a new value and never changes its arguments.

export const emptyTrail = () => ({ records: [], at: null });

export const trailPush = (trail, record) => ({ ...trail, records: [...trail.records, record] });

export function trailBack(trail) {
  const n = trail.records.length;
  if (!n) return { ...trail };
  if (trail.at === null) return { ...trail, at: n - 1 };
  return trail.at > 0 ? { ...trail, at: trail.at - 1 } : { ...trail };
}

export function trailForward(trail) {
  if (trail.at === null) return { ...trail };
  return { ...trail, at: trail.at < trail.records.length - 1 ? trail.at + 1 : null };
}

export const trailReturn = trail => ({ ...trail, at: null });

export function trailView(trail) {
  if (trail.at === null) return null;
  return { record: trail.records[trail.at], index: trail.at, total: trail.records.length, canBack: trail.at > 0 };
}

export const canLookBack = trail => trail.records.length > 0 && (trail.at === null || trail.at > 0);

// True when the screen (record.keys) showed a cell the pending item (keys) is about.
export function lookBackPeeks(record, keys) {
  const a = record?.keys;
  if (!Array.isArray(a) || !a.length || !Array.isArray(keys) || !keys.length) return false;
  return a.some(k => typeof k === 'string' && keys.includes(k));
}
