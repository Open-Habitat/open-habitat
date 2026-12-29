import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { chmod, lstat, mkdir, mkdtemp, readFile, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AuthStorage, FileAuthStorageBackend } from './node_modules/@earendil-works/pi-coding-agent/dist/core/auth-storage.js';
import { refreshStoredOAuthCredential } from './node_modules/@earendil-works/pi-ai/dist/auth/resolve.js';

const backend = new URL('./node_modules/@earendil-works/pi-coding-agent/dist/core/auth-storage.js', import.meta.url).href;
const resolveOAuth = new URL('./node_modules/@earendil-works/pi-ai/dist/auth/resolve.js', import.meta.url).href;
const credential = n => JSON.stringify({ fixture: { type: 'oauth', access: `fictional-access-${n}`, refresh: `fictional-refresh-${n}`, expires: n } });
const needsRefresh = cred => cred.expires < 2;

async function oneUseProvider(t) {
  let received, reply, calls = 0;
  const arrived = new Promise(resolve => { received = resolve; });
  const gate = new Promise(resolve => { reply = resolve; });
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (++calls !== 1 || Buffer.concat(chunks).toString() !== 'fictional-refresh-1') {
      res.writeHead(401).end();
      return;
    }
    received();
    await gate;
    res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(JSON.parse(credential(2)).fixture));
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => {
    reply();
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return { arrived, reply, url: `http://127.0.0.1:${server.address().port}`, calls: () => calls };
}

function oauthStub(url) {
  return {
    async refresh(current, signal) {
      const response = await fetch(url, {method:'POST', body:current.refresh, signal});
      if (!response.ok) throw new Error('one-use refresh rejected');
      return response.json();
    },
  };
}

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

test('one-use refresh survives side cancellation and is shared by the main Pi and two other processes', {timeout: 12_000}, async t => {
  const { root, file } = await setup(t);
  const provider = await oneUseProvider(t);
  const controller = new AbortController();
  const store = AuthStorage.create(file);
  const refresh = (store, signal) => refreshStoredOAuthCredential(store, 'fixture', oauthStub(provider.url), needsRefresh, signal);
  const side = refresh(store, controller.signal);
  const sideFinished = side.then(result => result?.refresh, error => { throw error; });
  await provider.arrived;
  const main = refresh(store, new AbortController().signal);
  const workers = ['other conversation', 'schedule'].map(role => {
    const child = spawn(process.execPath, ['--input-type=module','-e', `
      import assert from 'node:assert/strict';
      import { AuthStorage } from ${JSON.stringify(backend)};
      import { refreshStoredOAuthCredential } from ${JSON.stringify(resolveOAuth)};
      const oauthStub = ${oauthStub.toString()};
      const storage = AuthStorage.create(process.argv[1]);
      process.stdout.write('contending\\n');
      const result = await refreshStoredOAuthCredential(storage, 'fixture', oauthStub(process.argv[2]), ${needsRefresh.toString()}, new AbortController().signal);
      assert.equal(result.refresh, 'fictional-refresh-2');
    `,file,provider.url], {cwd:root,env:{HOME:root,TMPDIR:root},stdio:['ignore','pipe','inherit']});
    const ready = once(child.stdout, 'data');
    const complete = once(child, 'close');
    t.after(() => child.kill('SIGKILL'));
    return {ready,complete,role};
  });
  await Promise.all(workers.map(worker => worker.ready));
  assert.equal(await readFile(file,'utf8'),credential(1));
  controller.abort();
  provider.reply();
  assert.equal(await sideFinished, 'fictional-refresh-2');
  assert.equal((await main).refresh, 'fictional-refresh-2');
  for (const worker of workers) assert.deepEqual(await worker.complete, [0,null], worker.role);
  assert.equal(provider.calls(),1);
  assert.equal(JSON.parse(await readFile(file,'utf8')).fixture.refresh,'fictional-refresh-2');
});

test('refusing an unsafe credential file does not spend its refresh token', async t => {
  const { file } = await setup(t);
  await rm(file);
  await mkdir(file);
  const provider = await oneUseProvider(t);
  const store = AuthStorage.create(file);
  await assert.rejects(refreshStoredOAuthCredential(store, 'fixture', oauthStub(provider.url), needsRefresh, new AbortController().signal));
  assert.equal(provider.calls(),0);
  assert.equal((await lstat(file)).isDirectory(),true);
});

test('an owned readable store remains usable and a dangling alias can receive a new sign-in', async t => {
  const { file, alias } = await setup(t);
  await chmod(file,0o640);
  const store = AuthStorage.create(alias);
  assert.equal((await store.read('fixture')).refresh,'fictional-refresh-1');
  await store.modify('fixture', async () => JSON.parse(credential(2)).fixture);
  assert.equal((await lstat(file)).mode & 0o777,0o600);
  await rm(file);
  await store.modify('fixture', async () => JSON.parse(credential(3)).fixture);
  assert.equal(await readFile(alias,'utf8'),JSON.stringify(JSON.parse(credential(3)),null,2));
  assert.equal((await lstat(alias)).isSymbolicLink(),true);
});

test('a relative first-login alias resolves from the real directory', async t => {
  const { root } = await setup(t);
  const actual = join(root,'real','agent');
  await mkdir(actual,{recursive:true});
  await symlink(actual,join(root,'linked-agent'));
  await symlink('../credential.json',join(actual,'auth.json'));
  const store = AuthStorage.create(join(root,'linked-agent','auth.json'));
  await store.modify('fixture',async () => JSON.parse(credential(3)).fixture);
  assert.equal(JSON.parse(await readFile(join(root,'real','credential.json'),'utf8')).fixture.refresh,'fictional-refresh-3');
  await assert.rejects(readFile(join(root,'credential.json')),{code:'ENOENT'});
});

test('new native sign-in waiting on refresh is the final credential', {timeout: 12_000}, async t => {
  const { file, alias } = await setup(t);
  const provider = await oneUseProvider(t);
  const store = AuthStorage.create(file);
  const refreshing = refreshStoredOAuthCredential(store, 'fixture', oauthStub(provider.url), needsRefresh, new AbortController().signal);
  await provider.arrived;
  const reconnected = AuthStorage.create(alias).modify('fixture', async () => JSON.parse(credential(3)).fixture);
  provider.reply();
  assert.equal((await refreshing).refresh,'fictional-refresh-2');
  assert.equal((await reconnected).refresh,'fictional-refresh-3');
  assert.equal((await store.read('fixture')).refresh,'fictional-refresh-3');
  assert.equal(provider.calls(),1);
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
