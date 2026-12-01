// node --test design-system/prototypes/build-round.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync} from 'node:fs';
import {join, basename} from 'node:path';
import {spawnSync} from 'node:child_process';
import {here} from './round-config.mjs';

test('shared build keeps the offline contract and rejects hidden pickers before writing output', () => {
  const dir = mkdtempSync(join(here, 'rounds', 'test-build-'));
  const name = basename(dir);
  const out = join(here, 'dist', name);
  const run = () => spawnSync(process.execPath, [join(here, 'build-round.mjs'), `rounds/${name}`], {cwd:dir, encoding:'utf8', timeout:30000});
  try {
    writeFileSync(join(dir, 'round.tsx'), `
      import './round.css';
      import text from './sample.txt?raw';
      import worker from './missing-worker?url';
      import {upper} from './AccountKeys';
      import {lower} from './accountKeys';
      export const title = 'One < Two & Three';
      document.getElementById('root')!.textContent = text + upper + lower + worker;
    `);
    writeFileSync(join(dir, 'sample.txt'), 'raw fixture payload');
    writeFileSync(join(dir, 'AccountKeys.tsx'), `export const upper = 'UPPER';`);
    writeFileSync(join(dir, 'accountKeys.ts'), `export const lower = 'lower';`);
    writeFileSync(join(dir, 'round.css'), '.proto-picker { display: none; }');
    let result = run();
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /picker must not be hidden/);
    assert.equal(existsSync(out), false, 'failed preflight must not publish output');
    writeFileSync(join(dir, 'round.css'), '@font-face { font-family: Fixture; src: url(data:font/woff2;base64,AAAA); } body { color: black; }');
    result = run();
    assert.equal(result.status, 0, result.stderr);
    const offline = readFileSync(join(out, 'offline.html'), 'utf8');
    const index = readFileSync(join(out, 'index.html'), 'utf8');
    assert.match(offline, /<title>One &lt; Two &amp; Three<\/title>/);
    assert.match(offline, /@font-face/);
    assert.doesNotMatch(index, /@font-face/);
    assert.match(offline, /raw fixture payload/);
    assert.match(offline, /UPPER/);
    assert.match(offline, /lower/);
    const inputs = JSON.parse(readFileSync(join(out, 'build-inputs.json'), 'utf8'));
    assert.ok(inputs.some(p => p.endsWith('AccountKeys.tsx')));
    assert.ok(inputs.some(p => p.endsWith('accountKeys.ts')));
    assert.ok(inputs.some(p => p.endsWith('sample.txt')));
  } finally {
    rmSync(dir, {recursive:true, force:true});
    rmSync(out, {recursive:true, force:true});
  }
});
