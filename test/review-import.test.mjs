// End-to-end tests for review-import.mjs with Transfer sentences (slice t-02, #13).
// The script is copied, with what it needs, into a new temporary folder and run there, so it
// never leaves a raw answers file in the project. The folder is removed afterward.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validate } from '../js/validate.js';

const root = new URL('../', import.meta.url).pathname;

// A throwaway identity for git, given by environment only (no git config is read or written).
const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test Writer', GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'Test Writer', GIT_COMMITTER_EMAIL: 'test@example.invalid',
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
};

function makeCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'ancoras-import-'));
  cpSync(join(root, 'js'), join(dir, 'js'), { recursive: true });
  mkdirSync(join(dir, 'review'));
  cpSync(join(root, 'review/review-core.js'), join(dir, 'review/review-core.js'));
  cpSync(join(root, 'review-import.mjs'), join(dir, 'review-import.mjs'));
  const data = JSON.parse(readFileSync(join(root, 'anchors.json'), 'utf8'));
  const a = data.anchors.find(x => x.id === 'vir-pres-eu-1'); // target: venho
  a.needs_native_check = true;
  a.transfer = [
    'Venho já.', // t1: a plain string, not reviewed
    { pt: 'Venho tarde.', en: 'I come late.', needs_native_check: true }, // t2
    { pt: 'Venho cedo.', en: 'I come early.', needs_native_check: true }, // t3
  ];
  writeFileSync(join(dir, 'anchors.json'), JSON.stringify(data, null, 1));
  const answers = join(dir, 'answers.txt');
  writeFileSync(answers, [
    'ÂNCORAS REVIEW — 2026-12-24 — 3 answers',
    'vir-pres-eu-1 OK',
    'vir-pres-eu-1-t2 OK',
    'vir-pres-eu-1-t3 CHANGE | pt: Venho sempre cedo. | en: I always come early.',
  ].join('\n'));
  return { dir, answers };
}

const run = (dir, args) => spawnSync('node', [join(dir, 'review-import.mjs'), ...args], { cwd: dir, encoding: 'utf8', env: gitEnv });

test('import dry run reports the Transfer answers as applied and changes nothing in anchors.json', () => {
  const { dir, answers } = makeCopy();
  try {
    const before = readFileSync(join(dir, 'anchors.json'), 'utf8');
    const r = run(dir, [answers]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /APPLIED \(3\)/);
    assert.match(r.stdout, /vir-pres-eu-1-t2: OK/);
    assert.match(r.stdout, /vir-pres-eu-1-t3: CHANGE pt en/);
    assert.match(r.stdout, /SKIPPED \(0\)/);
    assert.equal(readFileSync(join(dir, 'anchors.json'), 'utf8'), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('import --write applies both the anchor\'s answer and its Transfer sentences\' answers, and the result validates', () => {
  const { dir, answers } = makeCopy();
  try {
    const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: gitEnv });
    git('init', '-q');
    git('add', '-A');
    git('commit', '-q', '-m', 'start');
    const r = run(dir, [answers, '--write']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const out = JSON.parse(readFileSync(join(dir, 'anchors.json'), 'utf8'));
    const a = out.anchors.find(x => x.id === 'vir-pres-eu-1');
    assert.equal(a.needs_native_check, false);
    assert.equal(a.transfer[0], 'Venho já.');
    assert.deepEqual(a.transfer[1], { pt: 'Venho tarde.', en: 'I come late.', needs_native_check: false });
    assert.deepEqual(a.transfer[2], { pt: 'Venho sempre cedo.', en: 'I always come early.', needs_native_check: false });
    assert.deepEqual(validate(out).problems, []);
    assert.equal(out.anchors.length, 150);
    assert.ok(readdirSync(join(dir, 'review')).some(f => /^answers-.*\.txt$/.test(f)));
    assert.match(git('log', '--format=%s'), /Review answers/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
