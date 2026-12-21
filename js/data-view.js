// Data view (M0): browsable verbs and anchors tables, behind the "Data" link.

import { isObject } from './validate.js';
import { $, el, highlight } from './dom.js';
import { formsGrid } from './forms.js';
import { filterData } from './data-filter.js';

export function renderDataView(data, result) {
  const select = $('verb-filter');
  const clear = $('verb-filter-clear');
  const input = $('text-filter');
  // Options are added once.
  for (const verb of Object.keys(isObject(data.verbs) ? data.verbs : {})) {
    select.append(el('option', { value: verb }, verb));
  }
  const draw = () => {
    const f = filterData(data, { verb: select.value, query: input.value });
    select.value = f.verb;
    clear.hidden = !f.filtered;
    renderVerbs(data, result, f.verbs);
    renderAnchors(f);
    $('verbs-section').hidden = f.verbs.length === 0;
    $('anchors-section').hidden = f.anchors.length === 0;
    $('filter-empty').hidden = f.verbs.length > 0 || f.anchors.length > 0;
  };
  const redraw = () => {
    draw();
    $('data-view').scrollIntoView({ block: 'start' });
  };
  select.addEventListener('change', redraw);
  // Typing redraws only; no scroll jump and the box keeps focus.
  input.addEventListener('input', draw);
  clear.addEventListener('click', () => { select.value = ''; input.value = ''; redraw(); });
  draw();
}

function renderVerbs(data, { covered }, shownVerbs) {
  const uncovered = new Set(Array.isArray(data.uncovered_cells) ? data.uncovered_cells : []);
  const verbs = shownVerbs.map(k => [k, data.verbs[k]]);

  const statusOf = (key, form) => {
    const ids = covered.get(key);
    const status = ids ? 'covered' : uncovered.has(key) ? 'uncovered' : 'gap';
    const title = ids ? `${key}: ${ids.join(', ')}` : `${key}: ${status === 'gap' ? 'no anchor, not listed' : 'in uncovered_cells'}`;
    return { class: status, title };
  };

  $('verbs-table').replaceChildren(
    el('thead', {}, el('tr', {},
      ['Verb', 'Gloss', 'Confusion set', 'PPS pattern', 'Forms'].map(h => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, verbs.map(([verb, v]) =>
      el('tr', {},
        el('th', { scope: 'row', lang: 'pt-PT' }, verb),
        el('td', { 'data-label': 'Gloss' }, v.gloss ?? ''),
        el('td', { 'data-label': 'Confusion set', lang: 'pt-PT' },
          (Array.isArray(v.confusion_set) ? v.confusion_set : []).join(', ') || '—'),
        el('td', { 'data-label': 'PPS pattern' }, v.pps_pattern ?? ''),
        el('td', { 'data-label': 'Forms', lang: 'pt-PT' }, formsGrid(data, verb, { cell: statusOf })),
      ))),
  );
  $('verbs-section').hidden = false;
}

function renderAnchors({ anchors, total }) {
  const targetsOf = a => (Array.isArray(a.targets) ? a.targets : []).filter(isObject);

  const cols = ['Id', 'Kind', 'Portuguese', 'English', 'Targets', 'Flags'];
  const row = a => {
    const targets = targetsOf(a);
    const flags = [
      a.established ? el('span', { class: 'flag est' }, 'established') : null,
      a.needs_native_check ? el('span', { class: 'flag check' }, 'needs native check') : null,
    ];
    return el('tr', {},
      el('td', { 'data-label': cols[0], class: 'id' }, a.id),
      el('td', { 'data-label': cols[1] }, a.kind),
      el('td', { 'data-label': cols[2], lang: 'pt-PT', class: 'pt' },
        highlight(typeof a.pt === 'string' ? a.pt : '', targets.map(t => t.form))),
      el('td', { 'data-label': cols[3] }, a.en),
      el('td', { 'data-label': cols[4], lang: 'pt-PT' },
        el('ul', { class: 'targets' }, targets.map(t =>
          el('li', {}, el('b', {}, t.form), ` ${t.verb} · ${t.tense} · ${t.person}`)))),
      el('td', { 'data-label': cols[5] }, flags),
    );
  };

  $('anchor-count').textContent = `${anchors.length} of ${total}`;
  $('anchors-table').replaceChildren(
    el('thead', {}, el('tr', {}, cols.map(h => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, anchors.map(row)),
  );
  $('anchors-section').hidden = false;
}
