import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { lstat, mkdtemp, readFile, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { FileAuthStorageBackend } from './node_modules/@earendil-works/pi-coding-agent/dist/core/auth-storage.js';

const backend = new URL('./node_modules/@earendil-works/pi-coding-agent/dist/core/auth-storage.js', import.meta.url).href;
const credential = n => JSON.stringify({ fixture: { type: 'oauth', access: `fictional-access-${n}`, refresh: `fictional-refresh-${n}`, expires: n } });

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'oh-auth-store-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'auth.json');
  await writeFile(file, credential(1), { mode: 0o600 });
  const alias = join(root, 'credential-alias.json');
  await symlink(file, alias);
  return { root, file, alias };
}

// Move the lock's mtime, not the test deadline, to expose the incompatible
// 10s reader and 30s writer policies without waiting for a real refresh.
test('sync readers cannot steal a live refresh lock through an alias', async t => {
  const { file, alias } = await setup(t);
  const store = new FileAuthStorageBackend(file);
  const reader = new FileAuthStorageBackend(alias);
  await store.withLockAsync(async () => {
    const old = new Date(Date.now() - 11_000);
    await utimes(`${file}.lock`, old, old);
    assert.throws(() => reader.withLock(() => assert.fail('refresh lock lost')), { code: 'ELOCKED' });
    return { next: credential(2) };
  });
  assert.equal(await readFile(alias, 'utf8'), credential(2));
  assert.equal((await lstat(alias)).isSymbolicLink(), true);
  assert.equal((await lstat(file)).mode & 0o777, 0o600);
});

test('kill at the durable-file boundary never truncates the canonical store', async t => {
  const { root, file, alias } = await setup(t);
  const program = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import { FileAuthStorageBackend } from ${JSON.stringify(backend)};
    const original = fs.renameSync;
    fs.renameSync = (...args) => {
      if (process.env.STAGE === 'after') original(...args);
      process.kill(process.pid, 'SIGKILL');
    };
    syncBuiltinESMExports();
    await new FileAuthStorageBackend(process.argv[1]).withLockAsync(async () => ({ next: process.argv[2] }));
  `;
  for (const [phase, expected] of [['before', 1], ['after', 2]]) {
    // proper-lockfile cannot release a SIGKILL'd lock. For the next phase
    // expire this known-dead fixture lock rather than changing lock timings.
    if (phase === 'after') {
      const old = new Date(Date.now() - 31_000);
      await utimes(`${file}.lock`, old, old);
    }
    const child = spawn(process.execPath, ['--input-type=module', '-e', program, alias, credential(2)], {
      cwd: root, env: { HOME: root, TMPDIR: root, STAGE: phase }, stdio: ['ignore', 'ignore', 'inherit'],
    });
    const [exit, signal] = await once(child, 'close');
    assert.equal(exit, null);
    assert.equal(signal, 'SIGKILL');
    assert.equal(await readFile(file, 'utf8'), credential(expected));
    assert.equal((await lstat(alias)).isSymbolicLink(), true);
  }
});
