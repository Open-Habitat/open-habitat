import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exceptions, historicalRound, scanSources, scanText } from './side-stripes.mjs';

const scan = css => scanText(css, 'fixture.css', []);
test('rejects physical/logical stripes, longhand widths and sharp inset layers', () => {
  for (const declaration of [
    'border-left: 3px solid red', 'border-right: 2px solid var(--ah-line)',
    'border-left: 1px solid var(--ah-accent)', 'box-shadow: inset 1px 0 0 red',
    'border-inline-start: .2rem solid red', 'border-inline-end-width: 4px',
    'border-left: var(--wide) solid red',
    'box-shadow: inset 3px 0 0 red', 'box-shadow: -2px 0 rgb(1, 2, 3) inset',
    'box-shadow: #123456 inset 3px 0 0',
    'box-shadow: 0 2px 8px black, inset 3px 0 0 var(--tone, red)',
  ]) assert.equal(scan(`@media (width > 10px) { .card { ${declaration}; } }`).length, 1, declaration);
});
test('ordinary borders, resets, dividers and blurred overflow shadows pass', () => {
  for (const declaration of [
    'border-left: 1px solid var(--ah-line)', 'border-right: 0',
    'border-inline-start: none', 'border-left: 0.5px solid var(--ah-line-soft)',
    'border: 2px solid red', 'border-bottom: 3px solid red',
    'box-shadow: inset 1px 0 0 var(--ah-surface)', 'box-shadow: inset 0 3px 0 red',
    'box-shadow: inset -18px 0 14px -14px rgba(16,24,40,.22)',
  ]) assert.deepEqual(scan(`.card { ${declaration}; }`), [], declaration);
});
test('embedded styles, template CSS and inline HTML styles are scanned', () => {
  assert.equal(scan('<style>.card { border-left: 3px solid red; }</style>').length, 1);
  assert.equal(scan('export const css = `.card { border-left: 3px solid red; }`;').length, 1);
  assert.equal(scan('<div style="border-left: 3px solid red">').length, 1);
  assert.deepEqual(scan('/* .card { border-left: 3px solid red; } */'), []);
});
test('exceptions are exact file/selector pairs, with reasons and replacement ownership', () => {
  const css = '.card { border-left: 3px solid red; } .other { border-left: 2px solid red; }';
  assert.equal(scanText(css, 'fixture.css', [['fixture.css', '.card', 'reason']]).length, 1);
  assert.equal(scanText(css, 'other.css', [['fixture.css', '.card', 'reason']]).length, 2);
  assert.equal(new Set(exceptions.map(([p, s]) => `${p}:${s}`)).size, exceptions.length);
  assert.ok(exceptions.every(([, , reason]) => reason.length > 10));
  assert.equal(exceptions.filter(([, , reason]) => reason.includes('replace-remaining-production-side-stripes')).length, 8);
});
test('cutoff excludes only dated historical rounds, including no same-day exemption', () => {
  assert.equal(historicalRound('2026-11-30-old'), true);
  for (const name of ['2026-12-01-new', '2027-01-01-new', 'undated', '2026-99-99-invalid', '2026-02-31-invalid']) {
    assert.equal(historicalRound(name), false, name);
  }
});
test('source discovery checks new/undated rounds and library styles but not historical rounds', () => {
  const root = mkdtempSync(join(process.env.TMPDIR ?? '/var/tmp/agent-scratch', 'stripe-'));
  try {
    for (const dir of ['web/src', 'design-system/prototypes/lib', 'design-system/prototypes/rounds']) {
      mkdirSync(join(root, dir), { recursive: true });
    }
    const sources = [
      'web/src/new.css',
      'design-system/prototypes/lib/new.css',
      'design-system/prototypes/rounds/2026-11-30-old/round.css',
      'design-system/prototypes/rounds/2026-12-01-new/round.mjs',
      'design-system/prototypes/rounds/undated/page.html',
    ];
    for (const file of sources) {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), '.card { border-left: 3px solid red; }');
    }
    assert.equal(scanSources(root).length, 4);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test('production and nonhistorical prototype sources contain no unexcepted stripes', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  assert.deepEqual(scanSources(root), []);
  for (const [file, selector] of exceptions) {
    assert.ok(scanText(readFileSync(join(root, file), 'utf8'), file, [])
      .some(failure => failure.includes(`: ${selector}:`)), `Remove stale exception: ${file}: ${selector}`);
  }
});
