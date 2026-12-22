// Session picker (SPEC §5): verbs (with confusion-set presets), tenses, persons, live count,
// plus each verb's level grid (SPEC §8) and export / import / reset of saved progress.
// The last selection is remembered in localStorage.

import { isObject, cellKey } from './validate.js';
import { $, el } from './dom.js';
import {
  anchorsByCell, buildCells, presets, restoreSelection, tenseLabel, screenCount, startBlocker, PHASES,
  formsFocus, topLevel, tenseComplete, guardrail, guardrailText, guardrailDrops,
} from './session.js';
import { openFormsPanel } from './forms.js';

const STEP_LABELS = { meet: 'Meet', recall: 'Recall', echo: 'Echo', discriminate: 'Discriminate', transfer: 'Transfer' };
import {
  cellRecord, levelOf, isSlipping, formDetails, formLabel, summarizeForms, LEVELS, localDate, validateProgress, troubleForms, troubleReason,
} from './progress.js';
import {
  audioAvailable, voiceNames, currentVoiceName, setPreferredVoice, onVoicesChanged, speak, NO_VOICE,
} from './audio.js';

const THEME_KEY = 'ancoras.theme';
const THEMES = [['system', 'Follow system'], ['light', 'Light'], ['dark', 'Dark']];

// Theme override (the inline script in index.html applies the saved one on load).
function storedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}
function setTheme(theme) {
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  try {
    if (theme === 'light' || theme === 'dark') localStorage.setItem(THEME_KEY, theme);
    else localStorage.removeItem(THEME_KEY);
  } catch {
    // Not remembered; the choice still applies until the page is closed.
  }
}


const STORAGE_KEY = 'ancoras.selection';

function loadStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function save(selection) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Storage blocked (private window etc.): the picker still works, it just won't remember.
  }
}

// `ok` is false when anchors.json has validator problems: Start stays disabled.
// `progress` is the store (js/store.js). Returns { refresh } to redraw the mastery grids.
export function renderPicker(data, { ok, onStart, progress }) {
  const verbs = isObject(data.verbs) ? data.verbs : {};
  const tenses = isObject(data.tenses) ? data.tenses : {};
  const persons = Array.isArray(data.persons) ? data.persons : [];
  const notes = isObject(data.person_notes) ? data.person_notes : {};
  const byCell = anchorsByCell(data);
  const selection = restoreSelection(data, loadStored());

  const boxes = { verbs: new Map(), tenses: new Map(), persons: new Map(), steps: new Map() };
  const checkbox = (group, value, ...label) => {
    const input = el('input', { type: 'checkbox', value, onchange: update });
    input.checked = selection[group].includes(value);
    boxes[group].set(value, input);
    return el('label', { class: 'check' }, input, el('span', {}, ...label));
  };

  const count = el('span', { class: 'cell-count' });
  const skipped = el('span', { class: 'skipped' });
  const start = el('button', { type: 'button', class: 'primary', onclick: () => onPressStart() }, 'Start');
  // The warning before mixing a confusable pair too early (advice, never a lock).
  const guardBox = el('div', { class: 'guard-box', role: 'alert', hidden: true });
  const hideGuard = () => {
    guardBox.hidden = true;
    guardBox.replaceChildren();
  };
  function onPressStart() {
    const cells = buildCells(data, read(), byCell).cells;
    const warnings = guardrail(data, progress.get(), cells);
    if (!warnings.length) {
      onStart(read());
      return;
    }
    const { lines, keepLabel } = guardrailText(warnings);
    const drops = guardrailDrops(warnings);
    const keepBtn = el('button', {
      type: 'button',
      onclick: () => {
        for (const verb of drops) {
          const box = boxes.verbs.get(verb);
          if (box) box.checked = false;
        }
        update(); // count, saved selection and Start's state follow; this also hides the box
        if (!start.disabled) onStart(read());
      },
    }, keepLabel);
    const goBtn = el('button', {
      type: 'button', class: 'quiet',
      onclick: () => {
        hideGuard();
        onStart(read());
      },
    }, 'Go ahead anyway');
    guardBox.replaceChildren(
      el('p', { class: 'guard-title' }, el('b', {}, 'Before you mix these')),
      ...lines.map(line => el('p', {}, line)),
      el('p', {}, 'It usually goes better to get one steady on its own first.'),
      el('div', { class: 'guard-actions' }, keepBtn, goBtn));
    guardBox.hidden = false;
  }
  const note = ok ? null : el('p', { class: 'start-note' },
    'Start is off until anchors.json is fixed: see the problems above, the ',
    el('a', { href: '#data' }, 'Data'), ' page, or run ', el('code', {}, 'node validate.mjs'), '.');

  function read() {
    const pick = group => [...boxes[group]].filter(([, b]) => b.checked).map(([v]) => v);
    return { verbs: pick('verbs'), tenses: pick('tenses'), persons: pick('persons'), steps: pick('steps') };
  }

  function update() {
    hideGuard();
    const sel = read();
    save(sel);
    const result = buildCells(data, sel, byCell);
    const n = result.cells.length;
    const screens = n && sel.steps.length ? screenCount(data, result.cells, sel.steps) : 0;
    count.textContent = `${n} cell${n === 1 ? '' : 's'}` + (n ? ` · ~${screens} screen${screens === 1 ? '' : 's'}` : '');
    skipped.textContent = result.skipped
      ? `(${result.skipped} uncovered cell${result.skipped === 1 ? '' : 's'} skipped)` : '';
    const blocked = startBlocker({ ok, cells: n, steps: sel.steps.length, screens });
    if (blocked?.message) skipped.textContent = blocked.message;
    start.disabled = Boolean(blocked);
    syncPractice();
  }

  function setVerbs(list) {
    for (const [v, b] of boxes.verbs) b.checked = list.includes(v);
    update();
  }

  // Level grid per verb: one row per tense, one square per person, colored by level.
  // Tapping the grid opens a panel under the verb with large form buttons; tapping a form
  // says its level, days and misses in words. Redrawn by refresh() (after a session, import or reset).
  const grids = new Map(); // verb -> { grid, badges, gridBtn, host }
  const topCache = new Map(); // cell key -> top level (4 or 5); the data does not change
  const topOf = (verb, t, person) => {
    const key = cellKey(verb, t, person);
    if (!topCache.has(key)) topCache.set(key, topLevel(data, verb, t, person));
    return topCache.get(key);
  };
  const coveredForms = verb => {
    const forms = isObject(verbs[verb]?.forms) ? verbs[verb].forms : {};
    return Object.keys(tenses).flatMap(t => persons.map(person => {
      const form = isObject(forms[t]) ? forms[t][person] : undefined;
      const key = cellKey(verb, t, person);
      if (typeof form !== 'string' || !byCell.has(key)) return null;
      return { t, person, form, key, top: topOf(verb, t, person) };
    }).filter(Boolean));
  };
  const formName = (verb, f) => `${verb} · ${tenseLabel(f.t)} · ${f.person} (${f.form})`;
  const squareClass = (p, key) => `sq lv${levelOf(p, key)}${isSlipping(p, key) ? ' slipping' : ''}`;

  let openVerb = null; // the one verb whose panel is open
  let openKey = null; // the form tapped in that panel
  function drawPanel() {
    for (const [verb, g] of grids) {
      g.gridBtn.setAttribute('aria-expanded', String(verb === openVerb));
      if (verb !== openVerb) {
        g.host.replaceChildren();
        continue;
      }
      const p = progress.get();
      const forms = coveredForms(verb);
      const details = el('div', { class: 'form-details', role: 'status' });
      const show = f => {
        openKey = f.key;
        const name = formName(verb, f);
        details.replaceChildren(el('p', {}, el('b', {}, name)),
          ...formDetails(cellRecord(progress.get(), f.key), f.top).map(line => el('p', {}, line)));
        for (const [key, b] of buttons) b.setAttribute('aria-pressed', String(key === f.key));
      };
      const buttons = new Map();
      const groups = Object.keys(tenses).map(t => {
        const mine = forms.filter(f => f.t === t);
        if (!mine.length) return null;
        return el('div', {},
          el('h4', {}, tenseLabel(t)),
          el('div', { class: 'form-btns' }, mine.map(f => {
            const rec = cellRecord(p, f.key);
            const b = el('button', {
              type: 'button', class: 'form-btn', 'aria-pressed': 'false',
              'aria-label': formLabel(formName(verb, f), rec, f.top),
              onclick: () => show(f),
            }, el('span', { class: squareClass(p, f.key) }),
              el('span', {}, f.person, ' ', el('b', { lang: 'pt-PT' }, f.form)));
            buttons.set(f.key, b);
            return b;
          })));
      });
      details.append(el('p', { class: 'muted' }, 'Tap a form to see its level, days and misses.'));
      g.host.replaceChildren(el('div', { class: 'level-panel' }, ...groups, details));
      const again = forms.find(f => f.key === openKey);
      if (again) show(again);
    }
  }
  function toggleGrid(verb) {
    openVerb = openVerb === verb ? null : verb;
    openKey = null;
    drawPanel();
  }
  function drawGrid(verb) {
    const { grid, badges, gridBtn } = grids.get(verb);
    const p = progress.get();
    const forms = isObject(verbs[verb]?.forms) ? verbs[verb].forms : {};
    const done = [];
    const covered = [];
    grid.replaceChildren(...Object.keys(tenses).flatMap(t => persons.map(person => {
      const form = isObject(forms[t]) ? forms[t][person] : undefined;
      const key = cellKey(verb, t, person);
      if (typeof form !== 'string') return el('span', { class: 'sq none', title: `${verb} · ${tenseLabel(t)} · ${person}: no form` });
      if (!byCell.has(key)) return el('span', { class: 'sq uncovered', title: `${key} (${form}): uncovered, not practiced in v1` });
      const top = topOf(verb, t, person);
      const rec = cellRecord(p, key);
      covered.push({ level: rec.level, top, slipping: Boolean(rec.slipping) });
      return el('span', {
        class: squareClass(p, key),
        title: formLabel(formName(verb, { t, person, form }), rec, top),
      });
    })));
    gridBtn.setAttribute('aria-label', `Levels for ${verb}: ${summarizeForms(covered)}`);
    for (const t of Object.keys(tenses)) {
      if (tenseComplete(data, p, verb, t)) done.push(t);
    }
    badges.replaceChildren(...done.map(t => el('span', { class: 'mastered-tag', title: `${verb} ${tenseLabel(t)}: every form at its top level` }, `✓ ${tenseLabel(t)}`)));
  }
  const verbRow = (verb, v) => {
    const grid = el('span', { class: 'minigrid', style: `--cols: ${persons.length}` });
    const badges = el('span', { class: 'badges' });
    const gridBtn = el('button', {
      type: 'button', class: 'grid-btn', 'aria-expanded': 'false', onclick: () => toggleGrid(verb),
    }, grid);
    const host = el('div', { class: 'panel-host' });
    grids.set(verb, { grid, badges, gridBtn, host });
    const formsBtn = el('button', {
      type: 'button', class: 'forms-btn small-btn', 'aria-haspopup': 'dialog', 'aria-label': `Forms of ${verb}`,
      onclick: () => openFormsPanel(data, formsFocus(data, [{ verb }], { highlight: false, sessionVerbs: [verb, ...read().verbs] })),
    }, 'Forms');
    return el('div', { class: 'verb-item' },
      el('div', { class: 'verb-row' },
        checkbox('verbs', verb, el('b', { lang: 'pt-PT' }, verb), ' ',
          el('span', { class: 'muted' }, isObject(v) ? v.gloss ?? '' : ''), ' ', badges),
        el('span', { class: 'row-end' }, formsBtn, gridBtn)),
      host);
  };
  // The trouble list: slipping forms, then forms missed twice or more lately. Not shown when
  // empty. Its button starts exactly those forms with the steps now chosen; it is exempt
  // from the guardrail and never touches the remembered selection or the checkboxes.
  const trouble = el('fieldset', { class: 'trouble' });
  const practiceThese = el('button', { type: 'button', class: 'primary' }, 'Practice these');
  // Disabled when anchors.json has problems (ok false) or no step is chosen; also run by update().
  // Also disabled when its session would have no screens (#69); the blocker's message shows beside it.
  const practiceNote = el('span', { class: 'small muted' });
  const syncPractice = () => {
    const steps = [...boxes.steps].filter(([, b]) => b.checked).map(([v]) => v);
    const cells = buildCells(data, { keys: troubleKeys }, byCell).cells;
    const screens = cells.length && steps.length ? screenCount(data, cells, steps) : 0;
    const blocked = startBlocker({ ok, cells: cells.length, steps: steps.length, screens });
    practiceThese.disabled = Boolean(blocked);
    practiceNote.textContent = blocked?.message ?? '';
  };
  let troubleKeys = [];
  practiceThese.onclick = () => {
    const steps = [...boxes.steps].filter(([, b]) => b.checked).map(([v]) => v);
    onStart({ keys: troubleKeys, steps });
  };
  function drawTrouble() {
    const list = troubleForms(progress.get(), localDate(), key => byCell.has(key));
    troubleKeys = list.map(item => item.key);
    if (!list.length) {
      trouble.hidden = true;
      trouble.replaceChildren();
      return;
    }
    trouble.hidden = false;
    trouble.replaceChildren(
      el('legend', {}, 'Giving you trouble'),
      el('ul', { class: 'trouble-list' }, list.map(item => {
        const [verb, t, person] = item.key.split('.');
        const form = verbs[verb]?.forms?.[t]?.[person];
        return el('li', {},
          el('span', { class: squareClass(progress.get(), item.key) }),
          el('b', { lang: 'pt-PT' }, form ?? item.key),
          el('span', { class: 'muted' }, ` ${verb} · ${tenseLabel(t)} · ${person} · `),
          el('span', {}, troubleReason(item)));
      })),
      el('div', { class: 'start-row' }, practiceThese, practiceNote));
    syncPractice();
  }
  const saveNote = el('p', { class: 'muted small' });
  const refresh = () => {
    for (const verb of grids.keys()) drawGrid(verb);
    drawPanel(); // redraw the open panel, if any
    drawTrouble();
    const failing = progress.problems().some(p => p.kind !== 'damaged');
    saveNote.textContent = failing
      ? 'Not being saved in this browser (see the warning above). Export progress to keep a copy.'
      : 'Saved in this browser after every answer. Export to keep a copy or move it to another device.';
    saveNote.className = failing ? 'small warn-text' : 'muted small';
  };

  const legend = el('p', { class: 'legend grid-legend' },
    LEVELS.flatMap((name, n) => [el('span', { class: `sq lv${n}` }), ` ${name} `]),
    el('span', { class: 'sq lv3 slipping' }), ' slipping ', el('span', { class: 'sq uncovered' }), ' uncovered',
    el('span', { class: 'muted' }, ` · grid rows: ${Object.keys(tenses).map(tenseLabel).join(' / ')}; columns: ${persons.join(' ')}`));

  // Export / import / reset of saved progress.
  const status = el('p', { class: 'muted small progress-status', 'aria-live': 'polite' });
  const fileInput = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      status.textContent = `Not imported: ${file.name} isn't valid JSON.`;
      return;
    }
    const checked = validateProgress(parsed);
    if (!checked.ok) {
      status.textContent = `Not imported: ${checked.error}.`;
      return;
    }
    if (!confirm('Replace your saved progress with this file?')) return;
    progress.replace(checked.progress);
    refresh();
    status.textContent = `Imported ${file.name}.`;
  });
  const exportProgress = () => {
    const blob = new Blob([JSON.stringify(progress.get(), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `ancoras-progress-${localDate()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Exported.';
  };
  const resetProgress = () => {
    if (!confirm('Reset all your saved progress? This can\'t be undone (export first to keep a copy).')) return;
    progress.reset();
    refresh();
    status.textContent = 'Progress reset.';
  };

  // Audio line (decision 0010): pick among pt-PT voices, or say once that audio is off.
  // Voices can arrive after the page loads, so it is redrawn when the list changes.
  const audioLine = el('div', { class: 'audio-line small' });
  const drawAudio = () => {
    if (!audioAvailable()) {
      audioLine.replaceChildren(el('span', { class: 'warn-text' }, NO_VOICE));
      return;
    }
    const select = el('select', { name: 'voice', 'aria-label': 'Voice' },
      voiceNames().map(name => el('option', { value: name }, name)));
    select.value = currentVoiceName() ?? '';
    select.addEventListener('change', () => {
      setPreferredVoice(select.value);
      speak('Vim, vi e venci.'); // let the learner hear the voice they picked
    });
    audioLine.replaceChildren(el('span', {}, 'Audio voice (European Portuguese):'), select);
  };
  onVoicesChanged(drawAudio);
  drawAudio();

  const themeSelect = el('select', { name: 'theme', 'aria-label': 'Theme' },
    THEMES.map(([value, label]) => el('option', { value }, label)));
  themeSelect.value = storedTheme();
  themeSelect.addEventListener('change', () => setTheme(themeSelect.value));
  const themeLine = el('div', { class: 'audio-line small' }, el('span', {}, 'Theme:'), themeSelect);

  const presetButtons = presets(data).map(group =>
    el('button', { type: 'button', class: 'chip', lang: 'pt-PT', onclick: () => setVerbs(group) },
      group.join(' + ')));

  $('picker').replaceChildren(el('div', {},
    el('h2', {}, 'Practice'),
    legend,
    trouble,
    el('fieldset', {},
      el('legend', {}, 'Verbs'),
      el('div', { class: 'chips' },
        presetButtons,
        el('button', { type: 'button', class: 'chip quiet', onclick: () => setVerbs(Object.keys(verbs)) }, 'All'),
        el('button', { type: 'button', class: 'chip quiet', onclick: () => setVerbs([]) }, 'None')),
      el('div', { class: 'verbs-grid' }, Object.entries(verbs).map(([verb, v]) => verbRow(verb, v)))),
    el('fieldset', {},
      el('legend', {}, 'Tenses'),
      el('div', { class: 'checks' }, Object.entries(tenses).map(([t, name]) =>
        checkbox('tenses', t, el('b', {}, t), ' ', el('span', { class: 'muted', lang: 'pt-PT' }, name))))),
    el('fieldset', {},
      el('legend', {}, 'Persons'),
      el('div', { class: 'checks' }, persons.map(p =>
        checkbox('persons', p, el('b', { lang: 'pt-PT' }, p),
          notes[p] ? el('span', { class: 'muted' }, ` (${notes[p]})`) : null)))),
    el('fieldset', {},
      el('legend', {}, 'Steps'),
      el('div', { class: 'checks' }, PHASES.map(step => checkbox('steps', step, el('b', {}, STEP_LABELS[step])))),
      el('p', { class: 'muted small steps-note' },
        "Every step feeds a form's level: Meet (Met), Recall and Echo (In a phrase), Transfer (On its own, Holding), Discriminate (Contrast-proof). Recall uses the Meet phrase even when Meet is off.")),
    el('div', { class: 'start-row' }, start, el('span', {}, count, ' ', skipped)),
    guardBox,
    note,
    el('fieldset', { class: 'progress-box' },
      el('legend', {}, 'Progress and settings'),
      saveNote,
      el('div', { class: 'chips' },
        el('button', { type: 'button', onclick: exportProgress }, 'Export progress'),
        el('button', { type: 'button', onclick: () => fileInput.click() }, 'Import progress'),
        el('button', { type: 'button', class: 'quiet', onclick: resetProgress }, 'Reset progress'),
        fileInput),
      status,
      audioLine,
      themeLine),
  ));
  update();
  refresh();
  return { refresh };
}
