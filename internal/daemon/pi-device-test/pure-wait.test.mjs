import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, mkdir, writeFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import companion, { classifyProcessWait, uncoveredRuns } from '../process-extension.mjs';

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
  const child = spawn('/bin/bash', ['-lc', command], { cwd: dir, env, detached: true, stdio: 'ignore' });
  const record = (pid = child.pid) => ({ id: 'proc_aaaa', name: 'wait', command, startTime: Date.now(), status: 'running', pid, cwd: dir });
  // Wait until the shell has expanded and started the native wait.
  for (let n = 0; n < 100; n++) {
    const result = await classifyProcessWait(record(), { ownRuns: runs.filter(r => r.created_by_session.session_id === sessionID) });
    if (result.state !== 'unknown' || !child.pid) return { child, record, result };
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return { child, record, result: await classifyProcessWait(record(), { ownRuns: runs.filter(r => r.created_by_session.session_id === sessionID) }) };
}
async function stop(child) {
  try { process.kill(-child.pid, 'SIGKILL'); } catch {}
  await once(child, 'exit').catch(() => {});
}

test('pure waits are judged from the live tree, not command patterns', async () => {
  const { dir, env } = await fixture();
  try {
    const cases = [
      ['direct', `taskfleet run wait ${ownID} --output json`, 'own'],
      ['wrapped loop', `while true; do taskfleet run wait ${ownID} --output json; [ $? -eq 5 ] || exit $?; sleep 1; done`, 'own'],
      ['wait then work', `taskfleet run wait ${ownID} --output json && ./deploy.sh`, 'work'],
      ['wait and another process', `taskfleet run wait ${ownID} --output json & sleep 60 & wait`, 'work'],
      ['another conversation', `taskfleet run wait ${otherID} --output json`, 'other'],
      ['sleep only', 'sleep 60', 'work'],
    ];
    for (const [name, command, want] of cases) {
      const { child, result } = await startWait(env, dir, command);
      try {
        assert.equal(result.state, want, `${name}: ${JSON.stringify(result)}`);
        if (want === 'own') assert.deepEqual(result.ids, [ownID]);
      } finally { await stop(child); }
    }
    const script = join(dir, 'loop-writes.sh');
    await writeFile(script, `#!/bin/bash\nwhile true; do\n  taskfleet run wait ${ownID} --output json\n  code=$?\n  if [ "$code" -ne 5 ]; then echo done > "${join(dir, 'marker')}"; exit "$code"; fi\ndone\n`);
    await chmod(script, 0o700);
    const { child, result } = await startWait(env, dir, script);
    try { assert.equal(result.state, 'work', 'a loop that writes a file at the end is work'); }
    finally { await stop(child); }
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('reminder coverage counts a pure wrapped wait and not work or another conversation\'s wait', async () => {
  const { dir, env } = await fixture();
  try {
    const wrapped = `while true; do taskfleet run wait ${ownID} --output json; [ $? -eq 5 ] || exit $?; sleep 1; done`;
    let started = await startWait(env, dir, wrapped);
    try {
      const uncovered = await uncoveredRuns({ sessionId: sessionID, cwd: dir, waits: [{ command: wrapped, pid: started.child.pid, status: 'running' }], read: async () => ({ runs }) });
      assert.deepEqual(uncovered.map(r => r.run_id), [own2ID], 'the wrapped wait covers its own run');
    } finally { await stop(started.child); }
    const chained = `taskfleet run wait ${ownID} --output json && ./deploy.sh`;
    started = await startWait(env, dir, chained);
    try {
      const uncovered = await uncoveredRuns({ sessionId: sessionID, cwd: dir, waits: [{ command: chained, pid: started.child.pid, status: 'running' }], read: async () => ({ runs }) });
      assert.deepEqual(uncovered.map(r => r.run_id), [ownID, own2ID], 'work that contains a wait does not cover it as a wait');
    } finally { await stop(started.child); }
    const foreign = `taskfleet run wait ${otherID} --output json`;
    started = await startWait(env, dir, foreign);
    try {
      const uncovered = await uncoveredRuns({ sessionId: sessionID, cwd: dir, waits: [{ command: foreign, pid: started.child.pid, status: 'running' }], read: async () => ({ runs }) });
      assert.deepEqual(uncovered.map(r => r.run_id), [ownID, own2ID], 'another conversation\'s wait is not this conversation\'s wait');
    } finally { await stop(started.child); }
  } finally { await rm(dir, { recursive: true, force: true }); }
});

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

test('companion list and archive_stop treat a wrapped pure wait as a wait and a wait-then-work as work', async () => {
  const { dir, env } = await fixture();
  const home = join(dir, 'home'); await mkdir(home);
  const router = join(dir, 'router');
  const list = { schema_version: 1, data: { runs } };
  await writeFile(router, `#!/bin/sh\ncat <<'JSON'\n${JSON.stringify(list)}\nJSON\n`);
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
    const ownWait = `while true; do taskfleet run wait ${ownID} --ignore-context-notices --check-in 30m --output json; [ $? -eq 4 ] || exit $?; sleep 1; done`;
    let started = await startWait(env, dir, ownWait);
    try {
      records = [{ ...started.record(), wakes: true }];
      let entry;
      for (let i = 0; i < 100; i++) {
        entry = (await request(path, { op: 'list', fresh: true })).data.records[0];
        if (entry.wait === 'own') break;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.equal(entry.wait, 'own');
      assert.deepEqual(entry.run_ids, [ownID]);
      const stopped = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(stopped.data.result, 'stopped');
      assert.deepEqual(kills.map(k => [k.id, k.signal]), [['proc_aaaa', 'SIGKILL']]);
    } finally { await stop(started.child); }

    const chained = `taskfleet run wait ${ownID} --output json && ./deploy.sh`;
    started = await startWait(env, dir, chained);
    try {
      records = [{ ...started.record(), wakes: true }];
      let entry;
      for (let i = 0; i < 100; i++) {
        entry = (await request(path, { op: 'list', fresh: true })).data.records[0];
        if (entry.wait !== '') break;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.equal(entry.wait, '');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(refused.data.processes.map(p => p.id), ['proc_aaaa']);
      kills = [];
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: 'proc_aaaa', token: `pt_${records[0].startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.deepEqual(kills.map(k => [k.id, k.signal]), [['proc_aaaa', 'SIGTERM']]);
    } finally { await stop(started.child); }
  } finally {
    hooks.get('session_shutdown')?.();
    for (const [k, v] of Object.entries(previous)) v === undefined ? delete process.env[k] : process.env[k] = v;
    await rm(dir, { recursive: true, force: true });
  }
});
