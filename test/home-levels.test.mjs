// Tests for brief 2-05: the home grid by level, read from the source of js/picker.js and
// style.css (as test/trail.test.mjs does). Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const picker = read('../js/picker.js');
const css = read('../style.css');

// The text of the import statement(s) that bring names in from progress.js / session.js.
const importsFrom = (src, file) =>
  [...src.matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]\\./${file}['"]`, 'g'))].map(m => m[1]).join(',');

test('the picker imports the new level helpers and no longer imports cellStatus or groupMastered', () => {
  const fromProgress = importsFrom(picker, 'progress.js');
  for (const name of ['levelOf', 'isSlipping', 'formDetails', 'formLabel', 'summarizeForms']) {
    assert.match(fromProgress, new RegExp(`\\b${name}\\b`), `${name} not imported from progress.js`);
  }
  const fromSession = importsFrom(picker, 'session.js');
  for (const name of ['topLevel', 'tenseComplete']) {
    assert.match(fromSession, new RegExp(`\\b${name}\\b`), `${name} not imported from session.js`);
  }
  assert.doesNotMatch(picker, /\bcellStatus\b/);
  assert.doesNotMatch(picker, /\bgroupMastered\b/);
});

test('squares get an lv<level> class and a slipping class, from levelOf and isSlipping', () => {
  assert.match(picker, /levelOf\(/);
  assert.match(picker, /isSlipping\(/);
  assert.match(picker, /lv\$\{/);
  assert.match(picker, /['"`]slipping['"`]|\bslipping\b[^\n]*\bsq\b|\bsq\b[^\n]*\bslipping\b/);
});

test('the small grid is no longer aria-hidden and sits inside one button with aria-expanded and a "Levels for" label', () => {
  assert.doesNotMatch(picker, /minigrid[^\n]*aria-hidden/);
  assert.doesNotMatch(picker, /aria-hidden/);
  assert.match(picker, /aria-expanded/);
  assert.match(picker, /Levels for \$\{/);
  assert.match(picker, /summarizeForms\(/);
});

test('square titles for mouse users are built with formLabel; form buttons use formLabel for aria-label', () => {
  assert.match(picker, /title:[^\n]*formLabel\(|formLabel\([^\n]*\)[^\n]*title|const\s+\w*[tT]itle\w*\s*=\s*formLabel\(/);
  assert.match(picker, /aria-label['"]?:\s*[^\n]*formLabel\(|aria-label['"]?:\s*\w+/);
  assert.match(picker, /formLabel\(/);
  assert.match(picker, /formDetails\(/);
  assert.match(picker, /topLevel\(/);
});

test('the details element has role="status", and the hint is word for word', () => {
  assert.match(picker, /role['"]?:\s*['"]status['"]/);
  assert.ok(picker.includes('Tap a form to see its level, days and misses.'));
});

test('the Steps note is the new text word for word and the old one is gone', () => {
  assert.ok(picker.includes(
    "Every step feeds a form's level: Meet (Met), Recall and Echo (In a phrase), Transfer (On its own, Holding), " +
    'Discriminate (Contrast-proof). Recall uses the Meet phrase even when Meet is off.') ||
    picker.includes(
    'Every step feeds a form\'s level: Meet (Met), Recall and Echo (In a phrase), Transfer (On its own, Holding), ' +
    'Discriminate (Contrast-proof). Recall uses the Meet phrase even when Meet is off.') ||
    picker.includes(
    "Every step feeds a form\\'s level: Meet (Met), Recall and Echo (In a phrase), Transfer (On its own, Holding), " +
    'Discriminate (Contrast-proof). Recall uses the Meet phrase even when Meet is off.'));
  assert.ok(!picker.includes('Progress is recorded in Discriminate and Transfer'));
});

test('the "✓ tense" badge uses tenseComplete and its title says every form at its top level', () => {
  assert.match(picker, /tenseComplete\(/);
  assert.ok(picker.includes('every form at its top level'));
  assert.ok(!picker.includes('every covered cell mastered'));
});

test('only one panel is open at a time, a second tap closes it, and refresh redraws an open panel', () => {
  // an "open verb" is tracked in one place (not one flag per verb)
  assert.match(picker, /\bopen\w*\b\s*=\s*(null|undefined)|let\s+\w*[oO]pen\w*/);
  // tapping the same verb again closes: a comparison against the open verb, then reset
  assert.match(picker, /===\s*verb|\bverb\s*===/);
  const refresh = picker.match(/const refresh = \(\) => \{[\s\S]*?\n  \};/);
  assert.ok(refresh, 'refresh() not found');
  assert.match(refresh[0], /[pP]anel/, 'refresh() does not redraw the open panel');
});

test('form buttons in the panel carry lang="pt-PT" on the form text', () => {
  // The home screen already has 3 lang="pt-PT" uses (verb, preset chip, tense name); the panel adds one.
  const uses = picker.match(/lang['"]?:\s*['"]pt-PT['"]/g) ?? [];
  assert.ok(uses.length >= 4, `only ${uses.length} lang="pt-PT" uses; the panel's form text needs its own`);
  const i = picker.search(/formLabel\(/);
  assert.ok(i >= 0, 'formLabel is not used');
  const near = picker.slice(Math.max(0, i - 2500), i + 2500);
  assert.match(near, /lang['"]?:\s*['"]pt-PT['"]/, 'no lang="pt-PT" near the panel code');
});

test('no learner-facing text on the home screen says mastered, learning or streak', () => {
  // Strings in quotes/backticks only; the old words may not remain in code names like cellStatus.
  const strings = [...picker.matchAll(/'((?:[^'\\\n]|\\.)*)'|`([^`]*)`/g)].map(m => m[1] ?? m[2]);
  for (const s of strings.filter(x => /\s/.test(x))) { // class names like 'mastered-tag' are not text
    assert.doesNotMatch(s, /mastered|learning|streak/i, `home text still says: ${s}`);
  }
  assert.doesNotMatch(picker, /class:\s*['"`]sq (new|learning|mastered)/);
});

test('the legend names the six levels, slipping and uncovered', () => {
  assert.match(picker, /LEVELS/);
  assert.match(picker, /legend/);
  assert.ok(/slipping/.test(picker) && /uncovered/.test(picker));
});

// ---- style.css ----
test('style.css defines .sq.lv0 to .sq.lv5 and .sq.slipping', () => {
  for (let n = 0; n <= 5; n++) assert.match(css, new RegExp(`\\.sq\\.lv${n}\\b`), `.sq.lv${n} missing`);
  assert.match(css, /\.sq\.slipping/);
});

test('six level color variables are defined in the light block and in both dark blocks', () => {
  // Find the variable names used by .sq.lv0 ... .sq.lv5 and check each is defined 3 times.
  const names = [];
  for (let n = 0; n <= 5; n++) {
    const rule = css.match(new RegExp(`\\.sq\\.lv${n}\\b[^{]*\\{([^}]*)\\}`));
    assert.ok(rule, `.sq.lv${n} has no rule`);
    const v = rule[1].match(/var\((--[\w-]+)\)/);
    assert.ok(v, `.sq.lv${n} does not use a color variable`);
    names.push(v[1]);
  }
  assert.equal(new Set(names).size, 6, 'the six levels must use six different variables');
  for (const name of names) {
    const defs = css.split(new RegExp(`^\\s*${name}\\s*:`, 'm')).length - 1;
    assert.ok(defs >= 3, `${name} is defined ${defs} time(s); need light + two dark blocks`);
  }
});

test('the slipping mark is a shape, not only a color', () => {
  const rules = [...css.matchAll(/\.sq\.slipping[^{]*\{([^}]*)\}/g)].map(m => m[1]).join(' ');
  assert.match(rules, /content|box-shadow|border-|outline|clip-path|radial-gradient|linear-gradient/);
});

test('form buttons in the panel are at least 40 px high', () => {
  const m = [...css.matchAll(/[^{}]*\{[^}]*min-height:\s*(\d+)px[^}]*\}/g)]
    .filter(x => /form|panel|lvbtn|level/i.test(x[0].split('{')[0]) && Number(x[1]) >= 40);
  assert.ok(m.length > 0, 'no panel/form button rule with min-height of at least 40px');
});

test('.mastered-tag stays in style.css (the home "✓ tense" badge uses it); .reset-tag went in brief 2-06', () => {
  assert.match(css, /\.mastered-tag/);
});

// ---- Brief 2-07: "Giving you trouble" and "Practice these" on the home screen ----
test('trouble section: the heading and the button text are word for word', () => {
  assert.ok(picker.includes('Giving you trouble'));
  assert.ok(picker.includes('Practice these'));
});

test('trouble section: the picker uses troubleForms and troubleReason from progress.js', () => {
  const fromProgress = importsFrom(picker, 'progress.js');
  for (const name of ['troubleForms', 'troubleReason']) {
    assert.match(fromProgress, new RegExp(`\\b${name}\\b`), `${name} not imported from progress.js`);
    assert.match(picker, new RegExp(`${name}\\(`), `${name} not called`);
  }
});

test('trouble section: "Practice these" calls onStart with keys and steps, and never save(', () => {
  const at = picker.indexOf('Practice these');
  assert.ok(at >= 0);
  assert.match(picker, /onStart\(\s*\{[^}]*\bkeys\b[^}]*\}\s*\)/s);
  assert.match(picker, /onStart\(\s*\{[^}]*\bsteps\b[^}]*\}\s*\)/s);
  // the code around the button (its handler) must not remember the selection
  const around = picker.slice(Math.max(0, at - 900), at + 900);
  assert.doesNotMatch(around, /\bsave\(/);
});

test('trouble section: it is drawn from refresh() and uses localDate() for today', () => {
  const m = picker.match(/const refresh = \(\) => \{([\s\S]*?)\n  \};/);
  assert.ok(m, 'refresh not found');
  assert.match(m[1], /[Tt]rouble/);
  assert.match(picker, /localDate\(/);
});

test('trouble section: nothing is rendered when the list is empty', () => {
  assert.match(picker, /troubleForms\([^\n]*\)[\s\S]{0,400}(\.length\s*(===?\s*0|<\s*1)|!\s*\w+\.length)/);
});

test('trouble section: the button is still disabled by ok and by no step chosen (brief 2-08 moved this into startBlocker)', () => {
  // Updated for brief 2-08: the earlier check looked 1200 characters around the label for the
  // words disabled and ok; the disabling now goes through startBlocker({ ok, cells, steps, screens }).
  const m = picker.match(/const syncPractice = \(\) => \{([\s\S]*?)\n  \};/);
  assert.ok(m, 'syncPractice not found');
  assert.match(m[1], /disabled/);
  assert.match(m[1], /\bok\b/);
  assert.match(m[1], /steps/);
});

test('trouble section: rows use the sq lv<level> swatch with slipping, a pt-PT form, and style.css styles the section', () => {
  const at = picker.indexOf('Giving you trouble');
  const around = picker.slice(Math.max(0, at - 1500), at + 2500);
  assert.match(around, /lv\$\{/);
  assert.match(around, /slipping/);
  assert.match(around, /pt-PT/);
  assert.match(css, /trouble/i);
});

// ---- Brief 2-08: the guardrail warning box and "Practice these" with nothing to practice (#69) ----
// The handler of the "Practice these" button, up to its closing line.
const practiceHandler = () => {
  const m = picker.match(/practiceThese\.onclick\s*=\s*\(\)\s*=>\s*\{[\s\S]*?\n  \};/);
  assert.ok(m, 'the "Practice these" handler was not found');
  return m[0];
};

test('guardrail box: the picker imports guardrail, guardrailText and guardrailDrops from session.js', () => {
  const fromSession = importsFrom(picker, 'session.js');
  for (const name of ['guardrail', 'guardrailText', 'guardrailDrops']) {
    assert.match(fromSession, new RegExp(`\\b${name}\\b`), `${name} not imported from session.js`);
    assert.match(picker, new RegExp(`\\b${name}\\(`), `${name} not called`);
  }
});

test('guardrail box: Start no longer calls onStart(read()) directly, it goes through guardrail(', () => {
  assert.doesNotMatch(picker, /class:\s*['"]primary['"],\s*onclick:\s*\(\)\s*=>\s*onStart\(read\(\)\)/);
  assert.match(picker, /guardrail\(\s*data\s*,\s*progress\.get\(\)/);
  // onStart(read()) may still happen, but not as the whole of the Start button's handler
  assert.doesNotMatch(picker, /const start = el\('button'[^\n]*onclick:\s*\(\)\s*=>\s*onStart\(read\(\)\)/);
});

test('guardrail box: it has role="alert", the heading, the sentence and the two buttons word for word', () => {
  assert.match(picker, /role['"]?:\s*['"]alert['"]/);
  assert.ok(picker.includes('Before you mix these'));
  assert.ok(picker.includes('It usually goes better to get one steady on its own first.'));
  assert.ok(picker.includes('Go ahead anyway'));
  assert.match(picker, /\.keepLabel\b|keepLabel/);
});

test('guardrail box: the keep button unticks the dropped verbs and runs the normal update', () => {
  assert.match(picker, /guardrailDrops\(/);
  assert.match(picker, /boxes\.verbs\.get\([^)]*\)[^\n]*\.checked\s*=\s*false|\.checked\s*=\s*false/);
  // after unticking, update() runs and Start's own state decides whether to start
  const at = picker.indexOf('guardrailDrops(');
  const near = picker.slice(at, at + 900);
  assert.match(near, /update\(\)/);
  assert.match(near, /start\.disabled|disabled/);
});

test('guardrail box: any checkbox change and any preset / All / None button hides the box', () => {
  assert.match(picker, /hidden\s*=\s*true|\.hidden\s*=|replaceChildren\(\)/);
  const upd = picker.match(/function update\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(upd, 'update() not found');
  assert.match(upd[1], /[hH]ide\w*\(|[wW]arn\w*\.(hidden|replaceChildren)|[bB]ox\w*\.(hidden|replaceChildren)/,
    'update() (run on every checkbox change and by setVerbs) does not hide the warning box');
  const sv = picker.match(/function setVerbs\([^)]*\) \{([\s\S]*?)\n  \}/);
  assert.ok(sv && /update\(\)/.test(sv[1]), 'setVerbs must run update()');
});

test('guardrail box: "Practice these" never calls guardrail(', () => {
  assert.doesNotMatch(practiceHandler(), /guardrail/);
  assert.match(practiceHandler(), /onStart\(/);
});

test('#69: "Practice these" is blocked through startBlocker and screenCount, and shows the message', () => {
  const m = picker.match(/const syncPractice = \(\) => \{([\s\S]*?)\n  \};/);
  assert.ok(m, 'syncPractice not found');
  assert.match(m[1], /startBlocker\(/);
  assert.match(m[1], /screenCount\(/);
  assert.match(m[1], /\.message\b/);
  assert.match(m[1], /buildCells\(/);
  assert.match(m[1], /troubleKeys|keys/);
});

test('#69: the Steps checkboxes and refresh() recompute the "Practice these" state', () => {
  const upd = picker.match(/function update\(\) \{([\s\S]*?)\n  \}/);
  assert.match(upd[1], /syncPractice\(\)/);
  const m = picker.match(/const refresh = \(\) => \{([\s\S]*?)\n  \};/);
  assert.match(m[1], /[Tt]rouble\(|syncPractice\(/);
});

test('guardrail box: style.css styles the warning box', () => {
  assert.match(css, /guard|warn-box|alert/i);
});
