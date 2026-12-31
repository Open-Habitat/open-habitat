import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, mkdir, writeFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import companion, { liveWaitRuns, uncoveredRuns } from '../process-extension.mjs';

const ownID = '01m531x6y92ggdqcmb1exzmn10';
const own2ID = '01m531x6y92ggdqcmb1exzmn11';
const otherID = '01m531x6y92ggdqcmb1exzmn12';
const sessionID = '11111111-1111-4111-8111-111111111111';
const runs = [
  { run_id: ownID, kind: 'spinoff', status: 'running', title: 'one', created_at: '2026-10-27T10:00:10Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: sessionID } },
  { run_id: own2ID, kind: 'spinoff', status: 'running', title: 'two', created_at: '2026-10-27T10:00:11Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: sessionID } },
  { run_id: otherID, kind: 'spinoff', status: 'running', title: 'other', created_at: '2026-10-27T10:00:12Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: '22222222-2222-4222-8222-222222222222' } },
];

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'oh-pure-wait-'));
  const bin = join(dir, 'taskfleet');
  const source = join(dir, 'taskfleet.c');
  await writeFile(source, '#include <unistd.h>\nint main(void){ sleep(60); return 0; }\n');
  execFileSync('cc', [source, '-o', bin]);
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` };
  return { dir, bin, env };
}
async function startWait(env, dir, command) {
  const child = spawn('/bin/bash', ['-c', command], { cwd: dir, env, detached: true, stdio: 'ignore' });
  const record = (pid = child.pid) => ({ id: 'proc_aaaa', name: 'wait', command, startTime: Date.now(), status: 'running', pid, cwd: dir });
  // Wait for the process fixture to reach the wait, not merely the shell.
  for (let n = 0; n < 100; n++) {
    if ((await liveWaitRuns(child.pid))?.length) return { child, record };
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  await stop(child);
  assert.fail('native wait did not start');
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  process.kill(-child.pid, 'SIGKILL');
  await once(child, 'exit');
}

function request(path, q) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(path);
    socket.setTimeout(10000, () => socket.destroy(new Error('timeout')));
    let input = '';
    socket.on('connect', () => socket.write(JSON.stringify(q) + '\n'));
    socket.on('error', reject);
    socket.on('data', b => { input += b; const n = input.indexOf('\n'); if (n >= 0) { resolve(JSON.parse(input.slice(0, n))); socket.destroy(); } });
  });
}

test('live argv covers a run, but only a direct wait may stop without agreement', async () => {
  const { dir, env } = await fixture();
  const home = join(dir, 'home'); await mkdir(home);
  const router = join(dir, 'router');
  const list = { schema_version: 1, data: { runs } };
  await writeFile(router, `#!/bin/sh\nif [ "$2" = show ] && [ "$3" = helper ]; then\n  printf '%s\\n' '${JSON.stringify({ schema_version: 1, data: runs[0] })}'\nelse\n  printf '%s\\n' '${JSON.stringify(list)}'\nfi\n`);
  await chmod(router, 0o700);
  const path = join(dir, 'p.sock');
  const previous = Object.fromEntries(['OH_PROCESS_SOCKET', 'OH_TASKFLEET_ROUTER', 'HOME', 'PATH'].map(k => [k, process.env[k]]));
  process.env.OH_PROCESS_SOCKET = path;
  process.env.OH_TASKFLEET_ROUTER = router;
  process.env.HOME = home;
  process.env.PATH = env.PATH;
  const hooks = new Map(), bus = new Map();
  const api = { on: (k, f) => hooks.set(k, f), appendEntry() {}, events: {
    on(k, f) { bus.set(k, [...(bus.get(k) ?? []), f]); },
    emit(k, q) { for (const f of bus.get(k) ?? []) f(q); },
  } };
  companion(api);
  let records = [], kills = [];
  api.events.on('processes:request:list', q => q.reply(records));
  api.events.on('processes:command:kill', q => {
    kills.push(q);
    const found = records.find(p => p.id === q.id);
    if (found) found.status = 'killed';
    q.reply({ ok: true });
  });
  try {
    await hooks.get('session_start')({}, { cwd: dir, sessionManager: { _persist() {}, getBranch: () => [], getSessionId: () => sessionID } });
    const wait = `taskfleet run wait ${ownID} --ignore-context-notices --output json`;
    const script = join(dir, 'wait.sh');
    await writeFile(script, `#!/bin/sh\nresult=$(${wait})\nprintf '%s\\n' "$result" | tr -d ' ' \n`);
    await chmod(script, 0o700);
    for (const [command, observed, automatic] of [
      [wait, ownID, true],
      ['taskfleet run wait helper --ignore-context-notices', ownID, true],
      [`while true; do ${wait}; sleep 1; done`, ownID, false],
      [script, ownID, false],
      [`${wait} && printf done`, ownID, false],
      [`taskfleet run wait ${otherID} --ignore-context-notices`, otherID, true],
    ]) {
      const started = await startWait(env, dir, command);
      try {
        records = [started.record()];
        kills = [];
        const entry = (await request(path, { op: 'list', for_archive: true })).data.records[0];
        assert.equal(entry.auto_wait, automatic, command);
        assert.deepEqual(entry.run_ids, [observed], command);
        const uncovered = await uncoveredRuns({ sessionId: sessionID, cwd: dir, waits: records, read: async () => ({ runs }) });
        assert.deepEqual(uncovered.map(r => r.run_id), observed === ownID ? [own2ID] : [ownID, own2ID], command);
        const denied = await request(path, { op: 'archive_stop', processes: [] });
        if (automatic) {
          assert.equal(denied.data.result, 'stopped');
          assert.equal(denied.data.stopped[0].auto_wait, true);
          assert.deepEqual(kills.map(k => k.signal), ['SIGKILL']);
        } else {
          assert.equal(denied.data.result, 'refused');
          assert.deepEqual(kills, []);
          const agreed = await request(path, { op: 'archive_stop', processes: [{ id: 'proc_aaaa', token: `pt_${records[0].startTime}` }] });
          assert.equal(agreed.data.result, 'stopped');
          assert.equal(agreed.data.stopped[0].auto_wait, false);
          assert.deepEqual(kills.map(k => k.signal), ['SIGTERM']);
        }
        await request(path, { op: 'archive_release' });
      } finally { await stop(started.child); }
    }

    const started = await startWait(env, dir, wait);
    try {
      records = [started.record()];
      kills = [];
      const config = join(home, '.config', 'open-habitat');
      await mkdir(config, { recursive: true });
      const owners = join(config, 'run-owners.json');
      await writeFile(router, '#!/bin/sh\nexit 1\n');
      for (const ownerRecord of [
        JSON.stringify({ schema_version: 1, runs: { [ownID]: { conversation: 'pi:22222222-2222-4222-8222-222222222222' } } }),
        '{ unreadable',
        null,
      ]) {
        if (ownerRecord === null) await rm(owners);
        else await writeFile(owners, ownerRecord);
        records = [started.record()];
        assert.equal((await request(path, { op: 'list', for_archive: true })).data.records[0].auto_wait, true);
        assert.equal((await request(path, { op: 'archive_stop', processes: [] })).data.result, 'stopped');
        await request(path, { op: 'archive_release' });
      }
      assert.deepEqual(kills.map(k => k.signal), ['SIGKILL', 'SIGKILL', 'SIGKILL']);
    } finally { await stop(started.child); }

  } finally {
    hooks.get('session_shutdown')?.();
    for (const [k, v] of Object.entries(previous)) v === undefined ? delete process.env[k] : process.env[k] = v;
    await rm(dir, { recursive: true, force: true });
  }
});
