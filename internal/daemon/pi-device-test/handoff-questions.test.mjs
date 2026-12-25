import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import companion from '../process-extension.mjs';

test('handoff question move writes the successor opens and source closes idempotently', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'oh-handoff-questions-'));
  const previous = {
    socket: process.env.OH_PROCESS_SOCKET,
    id: process.env.OPEN_HABITAT_CONVERSATION_ID,
    generation: process.env.OPEN_HABITAT_LAUNCH_GENERATION,
  };
  const sessionId = '11111111-1111-4111-8111-111111111111';
  const generation = '33333333-3333-4333-8333-333333333333';
  const handoff = '44444444-4444-4444-8444-444444444444';
  const from = '22222222-2222-4222-8222-222222222222';
  const socketPath = join(dir, 'bridge.sock');
  process.env.OH_PROCESS_SOCKET = socketPath;
  process.env.OPEN_HABITAT_CONVERSATION_ID = `pi:${sessionId}`;
  process.env.OPEN_HABITAT_LAUNCH_GENERATION = generation;
  const hooks = new Map();
  const branch = [];
  companion({
    on: (name, handler) => hooks.set(name, handler),
    events: { on() {}, emit() {} },
    appendEntry: (customType, data) => branch.push({ type: 'custom', customType, data, id: `entry-${branch.length}`, timestamp: '2026-12-17T10:00:00Z' }),
    sendMessage() { assert.fail('moving questions must not prompt the model'); },
  });
  const request = q => new Promise((resolve, reject) => {
    const socket = net.createConnection(socketPath);
    let data = '';
    socket.setTimeout(2000, () => socket.destroy(new Error('bridge timeout')));
    socket.on('error', reject);
    socket.on('connect', () => socket.write(JSON.stringify(q) + '\n'));
    socket.on('data', chunk => { data += chunk; });
    socket.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
  });
  t.after(async () => {
    hooks.get('session_shutdown')?.();
    if (previous.socket === undefined) delete process.env.OH_PROCESS_SOCKET; else process.env.OH_PROCESS_SOCKET = previous.socket;
    if (previous.id === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID; else process.env.OPEN_HABITAT_CONVERSATION_ID = previous.id;
    if (previous.generation === undefined) delete process.env.OPEN_HABITAT_LAUNCH_GENERATION; else process.env.OPEN_HABITAT_LAUNCH_GENERATION = previous.generation;
    await rm(dir, { recursive: true, force: true });
  });
  await hooks.get('session_start')({}, { sessionManager: { _persist() {}, getBranch: () => branch, getSessionId: () => sessionId } });
  const question = { entry_key: 'q1', opened_at: '2026-12-16T10:00:00Z', text: 'Which day?', options: ['Tuesday', 'Wednesday'], details: 'Pick one.', effects: ['', 'Midweek.'], recommended: 1, ready: [{ question: 'Can both work?', answer: 'Yes.' }], offers: [`v${'a'.repeat(26)}`] };
  const opened = await request({ op: 'handoff_questions_open', session_id: sessionId, generation, handoff_id: handoff, from, questions: [question] });
  assert.deepEqual(opened, { ok: true, data: { written: true, keys: ['q1'] } });
  assert.equal(branch.length, 1);
  assert.equal(branch[0].customType, 'oh-open-question');
  assert.equal(branch[0].data.action, 'open');
  assert.equal(branch[0].data.entry_key, 'q1');
  assert.equal(branch[0].data.moved_from, from);
  assert.equal(branch[0].data.handoff_id, handoff);
  assert.deepEqual(branch[0].data.options, question.options);
  assert.equal(branch[0].data.details, question.details);
  assert.deepEqual(branch[0].data.ready, question.ready);
  assert.deepEqual(branch[0].data.offers, question.offers);
  // A retry after a lost reply does not duplicate the open record.
  const repeated = await request({ op: 'handoff_questions_open', session_id: sessionId, generation, handoff_id: handoff, from, questions: [question] });
  assert.deepEqual(repeated, { ok: true, data: { written: true, keys: ['q1'] } });
  assert.equal(branch.length, 1);
  const closed = await request({ op: 'handoff_questions_close', session_id: sessionId, generation, handoff_id: handoff, moved_to: from, questions: [{ entry_key: 'q1' }] });
  assert.deepEqual(closed, { ok: true, data: { written: true, keys: ['q1'] } });
  assert.equal(branch.length, 2);
  assert.equal(branch[1].data.action, 'close');
  assert.equal(branch[1].data.entry_key, 'q1');
  assert.equal(branch[1].data.moved_to, from);
  assert.equal(branch[1].data.reason, 'moved');
  const again = await request({ op: 'handoff_questions_close', session_id: sessionId, generation, handoff_id: handoff, moved_to: from, questions: [{ entry_key: 'q1' }] });
  assert.deepEqual(again, { ok: true, data: { written: true, keys: [] } });
  assert.equal(branch.length, 2);
});
