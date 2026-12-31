import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { lstat, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('./node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js', import.meta.url));
const lockfile = pathToFileURL(createRequire(cli).resolve('proper-lockfile')).href;
const readyBudget = 8_000; // well below the 30s stale interval

// Widen each old async gap without mocking mkdir/rmdir or changing the clock.
// A real SIGTERM delivered inside the synchronous variant must wait until JS
// returns to the event loop, after the lock is registered or has been removed.
const checkpoints = `
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
const [operation, when] = process.env.CHECKPOINT.split(':');
for (const name of [operation, operation + 'Sync']) {
  const original = fs[name];
  fs[name] = function (path, ...args) {
    if (!String(path).endsWith('/models-store.json.lock')) return original.call(this, path, ...args);
    function stop() {
      process.stderr.write('stop-checkpoint\\n');
      process.kill(process.pid, 'SIGTERM');
    }
    function reportContention(err) {
      if (when === 'contended' && err?.code === 'EEXIST') process.stderr.write('lock-contended\\n');
    }
    if (when === 'before') stop();
    if (name.endsWith('Sync')) {
      try {
        const result = original.call(this, path, ...args);
        if (when === 'after') stop();
        return result;
      } catch (err) {
        reportContention(err);
        throw err;
      }
    }
    const callback = args.pop();
    return original.call(this, path, ...args, (err, ...values) => {
      if (when === 'contended') {
        reportContention(err);
        return callback(err, ...values);
      }
      if (!err && when === 'after') stop();
      setTimeout(callback, 1000, err, ...values);
    });
  };
}
syncBuiltinESMExports();
`;

async function setup(t) {
  const home = await mkdtemp(join(tmpdir(), 'oh-startup-lock-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const agent = join(home, 'agent');
  const store = join(agent, 'models-store.json');
  await mkdir(agent);
  await writeFile(join(agent, 'auth.json'), '{"openai":{"type":"api_key","key":"fixture-key"}}', { mode: 0o600 });
  const preload = join(home, 'stop.mjs');
  await writeFile(preload, checkpoints);
  return { home, agent, store, preload, lock: store + '.lock' };
}

function start(t, args, { home, agent }, env = {}) {
  const child = spawn(process.execPath, args, {
    cwd: home, env: { HOME: home, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: '1', ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  child.stdin.on('error', () => {}); // a stopped Pi may not read queued RPC input
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const exited = once(child, 'close');
  const deadline = setTimeout(() => child.kill('SIGKILL'), readyBudget);
  exited.then(() => clearTimeout(deadline));
  t.after(async () => { child.kill('SIGKILL'); await exited; });
  return { child, exited, stderr: () => stderr };
}

function rpc(t, fixture, checkpoint) {
  const prefixed = checkpoint ? ['--import', fixture.preload] : [];
  const launched = performance.now();
  const proc = start(t, [...prefixed, cli, '--mode', 'rpc', '--no-session', '--no-extensions', '--no-skills', '--provider', 'openai', '--model', 'gpt-4o'],
    fixture, checkpoint ? { CHECKPOINT: checkpoint } : {});
  const lines = createInterface({ input: proc.child.stdout });
  const ready = (async () => {
    for await (const line of lines) {
      const row = JSON.parse(line);
      if (row.id === 'ready') {
        assert.equal(row.success, true, line);
        return performance.now() - launched;
      }
    }
    return undefined;
  })();
  proc.child.stdin.write('{"id":"ready","type":"get_state"}\n');
  return { ...proc, ready };
}

async function stops(proc) {
  proc.child.kill('SIGTERM');
  const result = await proc.exited;
  assert.ok(result[0] === 0 || result[0] === 143 || result[1] === 'SIGTERM', `${result}: ${proc.stderr()}`);
}

test('a replacement pinned Pi starts promptly after orderly stops across startup', { timeout: 90_000 }, async t => {
  for (const stage of [0, 40, 100, 'mkdir:before', 'mkdir:after', 'utimes:after', 'rmdir:before', 'ready']) {
    await t.test(String(stage), async t => {
      const fixture = await setup(t);
      const checkpoint = typeof stage === 'string' && stage !== 'ready';
      const first = rpc(t, fixture, checkpoint ? stage : undefined);
      if (checkpoint) {
        const result = await first.exited;
        assert.match(first.stderr(), /stop-checkpoint/);
        assert.ok(result[0] === 0 || result[0] === 143 || result[1] === 'SIGTERM', `${result}: ${first.stderr()}`);
      } else {
        if (stage === 'ready') assert.notEqual(await first.ready, undefined);
        else await sleep(stage);
        await stops(first);
      }
      const replacement = rpc(t, fixture);
      const elapsed = await replacement.ready;
      assert.notEqual(elapsed, undefined, `replacement did not answer: ${replacement.stderr()}`);
      t.diagnostic(`replacement answered in ${Math.round(elapsed)}ms`);
      await stops(replacement);
      await assert.rejects(lstat(fixture.lock), { code: 'ENOENT' });
    });
  }
});

test('a stopped Pi and its replacement respect a separate unmodified lock holder', { timeout: 15_000 }, async t => {
  const fixture = await setup(t);
  const holder = start(t, ['--input-type=module', '-e', `
    import lockfile from ${JSON.stringify(lockfile)};
    const release = await lockfile.lock(process.argv[1], { realpath: false, stale: 30_000 });
    console.log('locked');
    await new Promise(resolve => process.stdin.once('data', resolve));
    await release();
    process.stdin.destroy();
  `, fixture.store], fixture);
  const holderLines = createInterface({ input: holder.child.stdout });
  assert.equal(await Promise.race([once(holderLines, 'line').then(([line]) => line), holder.exited]), 'locked', holder.stderr());
  const original = await lstat(fixture.lock);
  const first = rpc(t, fixture, 'mkdir:before');
  await first.exited;
  assert.match(first.stderr(), /stop-checkpoint/);
  const replacement = rpc(t, fixture, 'mkdir:contended');
  // Hold until the replacement actually tries to take the live lock, not
  // until an elapsed-time guess says it should have reached acquisition.
  const contended = (async () => {
    for await (const line of createInterface({ input: replacement.child.stderr })) {
      if (line === 'lock-contended') return true;
    }
    return false;
  })();
  assert.equal(await Promise.race([contended, replacement.ready.then(() => false)]), true, replacement.stderr());
  assert.equal((await lstat(fixture.lock)).ino, original.ino);
  holder.child.stdin.end('release\n');
  assert.deepEqual(await holder.exited, [0, null], holder.stderr());
  const elapsed = await replacement.ready;
  assert.notEqual(elapsed, undefined, replacement.stderr());
  t.diagnostic(`replacement answered in ${Math.round(elapsed)}ms including live contention`);
  await stops(replacement);
});
