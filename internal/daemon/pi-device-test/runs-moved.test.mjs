import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import companion, { branchFacts, runsMovedMessage } from '../process-extension.mjs';

const request = (path, q) => new Promise((resolve, reject) => {
  const socket = net.createConnection(path);
  socket.setTimeout(5000, () => socket.destroy(new Error('timeout')));
  let input = '';
  socket.on('connect', () => socket.write(JSON.stringify(q) + '\n'));
  socket.on('error', reject);
  socket.on('data', b => { input += b; const n = input.indexOf('\n'); if (n >= 0) { resolve(JSON.parse(input.slice(0, n))); socket.destroy(); } });
});

test('runs-moved message names the runs and destination for the agent and the view', () => {
  const message = runsMovedMessage({
    id: 'abc123', to: 'pi:22222222-2222-4222-8222-222222222222', to_title: 'Next phase',
    runs: [{ run_id: '01m53wnktnxb4w2xgdd79a66de', title: 'Worker' }],
    stopped_processes: [{ id: 'proc_aaaa', startTime: 100 }],
  });
  assert.equal(message.customType, 'oh-runs-moved');
  assert.equal(message.display, true);
  assert.equal(message.details.id, 'abc123');
  assert.equal(message.details.to, 'pi:22222222-2222-4222-8222-222222222222');
  assert.equal(message.details.to_title, 'Next phase');
  assert.deepEqual(message.details.runs, [{ run_id: '01m53wnktnxb4w2xgdd79a66de', title: 'Worker' }]);
  assert.deepEqual(message.details.stopped_processes, [{ id: 'proc_aaaa', startTime: 100 }]);
  assert.match(message.content, /01m53wnktnxb4w2xgdd79a66de "Worker"/);
  assert.match(message.content, /pi:22222222-2222-4222-8222-222222222222/);
  assert.match(message.content, /Do not wait for them, answer them or land them/);
});

test('runs_moved writes a non-triggering custom message once', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'oh-runs-moved-op-'));
  const path = join(dir, 'p.sock');
  const sessionId = '11111111-1111-4111-8111-111111111111';
  const generation = '33333333-3333-4333-8333-333333333333';
  const previous = {
    socket: process.env.OH_PROCESS_SOCKET,
    id: process.env.OPEN_HABITAT_CONVERSATION_ID,
    generation: process.env.OPEN_HABITAT_LAUNCH_GENERATION,
  };
  process.env.OH_PROCESS_SOCKET = path;
  process.env.OPEN_HABITAT_CONVERSATION_ID = `pi:${sessionId}`;
  process.env.OPEN_HABITAT_LAUNCH_GENERATION = generation;
  const hooks = new Map(), branch = [], sent = [];
  const api = {
    on: (name, handler) => hooks.set(name, handler),
    events: { on() {}, emit() {} },
    appendEntry() { assert.fail('line must be a model-visible custom message'); },
    sendMessage(message, options) {
      sent.push([message, options]);
      if (message.details?.id === 'nobranch') return;
      branch.push({ type: 'custom_message', customType: message.customType, display: message.display, content: message.content, details: message.details });
    },
  };
  companion(api);
  t.after(async () => {
    hooks.get('session_shutdown')?.();
    if (previous.socket === undefined) delete process.env.OH_PROCESS_SOCKET; else process.env.OH_PROCESS_SOCKET = previous.socket;
    if (previous.id === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID; else process.env.OPEN_HABITAT_CONVERSATION_ID = previous.id;
    if (previous.generation === undefined) delete process.env.OPEN_HABITAT_LAUNCH_GENERATION; else process.env.OPEN_HABITAT_LAUNCH_GENERATION = previous.generation;
    await rm(dir, { recursive: true, force: true });
  });
  await hooks.get('session_start')({}, { sessionManager: { _persist() {}, getBranch: () => branch, getSessionId: () => sessionId } });
  const q = {
    op: 'runs_moved', session_id: sessionId, generation, id: 'abc123',
    to: 'pi:22222222-2222-4222-8222-222222222222',
    runs: [{ run_id: '01m53wnktnxb4w2xgdd79a66de', title: 'Worker' }],
  };
  const wrote = await request(path, q);
  assert.deepEqual(wrote, { ok: true, data: { written: true } });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1], { triggerTurn: false });
  assert.equal(sent[0][0].customType, 'oh-runs-moved');
  assert.equal(sent[0][0].display, true);
  const again = await request(path, q);
  assert.deepEqual(again, { ok: true, data: { written: true, reason: 'already_written' } });
  assert.equal(sent.length, 1);
  const failed = await request(path, { ...q, id: 'nobranch' });
  assert.deepEqual(failed, { ok: true, data: { written: false, reason: 'native_write_failed' } });
  const empty = await request(path, { ...q, id: 'emptystops', stopped_processes: [] });
  assert.deepEqual(empty, { ok: true, data: { written: true } });
  const nullStops = await request(path, { ...q, id: 'nullstops', stopped_processes: null });
  assert.equal(nullStops.ok, false, 'a later chunk must send an empty array, never null');
});

test('branchFacts clears only waits named by stopped_processes', () => {
  const start = (id, command, startTime) => ({
    type: 'message', id: `start-${id}`,
    message: {
      role: 'toolResult', toolName: 'process', content: [],
      details: {
        action: 'start', process: { id, name: 'wait', command, startTime },
        notify: { onSuccess: 'turn', onFailure: 'turn' },
      },
    },
  });
  const line = (details) => ({
    type: 'custom_message', id: 'moved1', customType: 'oh-runs-moved', display: true,
    content: '[Open Habitat] moved', details: { schema_version: 1, id: 'm1', ...details },
  });
  const moved = '01m53wnktnxb4w2xgdd79a66de';
  const kept = '01m531x6y92ggdqcmb1exzmn00';
  const first = branchFacts([
    start('proc_aaaa', `taskfleet run wait ${moved}`, 100),
    start('proc_bbbb', `taskfleet run wait ${moved} ${kept}`, 200),
    line({ to: 'pi:22222222-2222-4222-8222-222222222222', runs: [{ run_id: moved }], stopped_processes: [{ id: 'proc_aaaa', startTime: 100 }] }),
  ]);
  assert.deepEqual(first.open.map(p => p.id), ['proc_bbbb']);
  const second = branchFacts([
    start('proc_aaaa', `taskfleet run wait ${moved}`, 100),
    line({ to: 'pi:22222222-2222-4222-8222-222222222222', runs: [{ run_id: moved }] }),
  ]);
  assert.deepEqual(second.open.map(p => p.id), ['proc_aaaa'], 'a line without stopped_processes does not assume an unknown process ended');
  const facts = branchFacts([
    { type: 'message', id: 'u1', timestamp: '2026-12-25T09:00:00Z', message: { role: 'user', content: 'hi' } },
    { ...line({ to: 'pi:22222222-2222-4222-8222-222222222222', runs: [{ run_id: moved }] }), timestamp: '2026-12-25T10:00:00Z' },
  ]);
  assert.equal(Date.parse('2026-12-25T09:00:00Z'), facts.activityAt, 'the moved-runs line does not count as conversation activity');
});

test('archive_stop waits_only stops just the agreed waits and leaves work and other waits alone', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'oh-stop-waits-'));
  const path = join(dir, 'p.sock');
  const previous = process.env.OH_PROCESS_SOCKET;
  process.env.OH_PROCESS_SOCKET = path;
  const hooks = new Map(), bus = new Map();
  const api = {
    on: (k, f) => hooks.set(k, f), appendEntry() {},
    events: {
      on(k, f) { bus.set(k, [...(bus.get(k) ?? []), f]); },
      emit(k, q) { for (const f of bus.get(k) ?? []) f(q); },
    },
  };
  companion(api);
  const now = Date.now();
  const records = [
    { id: 'proc_a11a', name: 'moved', command: 'taskfleet run wait 01m531x6y92ggdqcmb1exzmn10 --output json', startTime: now, status: 'running' },
    { id: 'proc_b22b', name: 'mixed', command: 'taskfleet run wait 01m531x6y92ggdqcmb1exzmn10 01m531x6y92ggdqcmb1exzmn11 --output json', startTime: now + 1, status: 'running' },
    { id: 'proc_c33c', name: 'server', command: 'npm run dev', startTime: now + 2, status: 'running' },
  ];
  const kills = [];
  api.events.on('processes:request:list', q => q.reply(records));
  api.events.on('processes:command:kill', q => {
    kills.push(q);
    const found = records.find(p => p.id === q.id);
    if (found) found.status = 'killed';
    q.reply({ ok: true });
  });
  try {
    await hooks.get('session_start')({}, { sessionManager: { _persist() {}, getBranch: () => [] } });
    const stopped = await request(path, {
      op: 'archive_stop', waits_only: true,
      processes: [{ id: 'proc_a11a', token: `pt_${now}` }],
    });
    assert.equal(stopped.data.result, 'stopped');
    assert.deepEqual(stopped.data.stopped.map(p => p.id), ['proc_a11a']);
    assert.deepEqual(kills.map(k => [k.id, k.signal]), [['proc_a11a', 'SIGKILL']]);
    assert.equal(records.find(p => p.id === 'proc_b22b').status, 'running');
    assert.equal(records.find(p => p.id === 'proc_c33c').status, 'running');
    // The archive fence is not set: the old Pi may still start processes.
    assert.equal(await hooks.get('tool_call')({ toolName: 'process', input: { action: 'start' } }, { cwd: dir }), undefined);
  } finally {
    hooks.get('session_shutdown')();
    if (previous === undefined) delete process.env.OH_PROCESS_SOCKET; else process.env.OH_PROCESS_SOCKET = previous;
    await rm(dir, { recursive: true, force: true });
  }
});
