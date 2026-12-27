import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import companion from '../process-extension.mjs';

test('only the foreground owner prompt can append one native Show offer', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'oh-show-'));
  const session_id = '11111111-1111-4111-8111-111111111111';
  const generation = '22222222-2222-4222-8222-222222222222';
  const id = '33333333-3333-4333-8333-333333333333';
  const sock = path.join(dir, 'bridge.sock');
  Object.assign(process.env, { OH_PROCESS_SOCKET: sock, OPEN_HABITAT_CONVERSATION_ID: `pi:${session_id}`, OPEN_HABITAT_LAUNCH_GENERATION: generation });
  const hooks = {};
  const records = [];
  const branch = [];
  let idle = true;
  const ctx = {
    isIdle: () => idle,
    sessionManager: { _persist() {}, getSessionId: () => session_id, getBranch: () => branch, getLeafId: () => branch.at(-1)?.id },
  };
  companion({
    on: (name, f) => (hooks[name] ??= []).push(f),
    events: { on() {}, emit() {} },
    appendEntry: (type, data) => records.push({ type, data }),
  });
  const run = async (name, event = {}) => {
    for (const f of hooks[name] ?? []) await f(event, ctx);
  };
  let child, invocation;
  t.after(async () => {
    child?.kill();
    await run('session_shutdown');
    await rm(dir, { recursive: true, force: true });
  });
  await run('session_start');
  const ask = q => new Promise((resolve, reject) => {
    const conn = net.createConnection(sock);
    let buffer = '';
    conn.setTimeout(1500, () => conn.destroy(new Error('bridge timeout')));
    conn.on('error', reject);
    conn.on('connect', () => conn.write(JSON.stringify({ session_id, generation, ...q }) + '\n'));
    conn.on('data', chunk => { buffer += chunk; });
    conn.on('end', () => {
      try { const result = JSON.parse(buffer); assert.equal(result.ok, true); resolve(result.data); }
      catch (err) { reject(err); }
    });
  });
  const begin = () => globalThis[Symbol.for('open-habitat:show-bash-ticket')]();
  const offer = (extra = {}) => ask({ op: 'show_offer', id, ticket: invocation?.ticket, target: 'attach-file', pid: child?.pid ?? process.pid, ...extra });
  const refused = { reason: 'owner_turn_required' };
  const prompt = 'Where do I attach a file?';
  const digest = createHash('sha256').update(prompt).digest('hex');
  const stage = () => ask({ op: 'show_stage', rpc_id: id, digest, expires_ms: Date.now() + 1500 });

  // Even RPC input is not proof by itself: agent letters and some schedules
  // also arrive that way. A wake or participant custom message does not count.
  await run('input', { source: 'rpc', text: prompt });
  await run('before_agent_start', { messageType: 'user', prompt });
  idle = false;
  assert.deepEqual(await offer(), refused);
  await run('agent_settled');
  idle = true;
  assert.deepEqual(await stage(), { staged: true });
  await run('input', { source: 'rpc', text: prompt });
  await run('before_agent_start', { messageType: 'custom', message: { customType: 'oh-wake' } });
  idle = false;
  assert.deepEqual(await offer(), refused);
  await run('agent_settled');

  idle = true;
  assert.deepEqual(await stage(), { staged: true });
  await run('input', { source: 'rpc', text: prompt });
  await run('before_agent_start', { messageType: 'user', prompt });
  idle = false;
  branch.push({ type: 'message', id: 'system-one', message: { role: 'system' } });
  branch.push({ type: 'message', id: 'user-one', message: { role: 'user' } });
  branch.push({ type: 'message', id: 'answer-one', message: { role: 'assistant' } });
  invocation = begin();
  const used = invocation.ticket;
  assert.match(used, /^[0-9a-f]{32}$/);
  child = spawn('sleep', ['30'], { detached: true, env: { ...process.env, OPEN_HABITAT_SHOW_TICKET: used } });
  await once(child, 'spawn');
  assert.deepEqual(await offer({ pid: process.pid }), refused, 'not a foreground child');
  assert.deepEqual(await offer({ session_id: id }), refused, 'not another conversation');
  assert.deepEqual(await offer({ target: 'body *' }), refused, 'not a selector');
  assert.deepEqual(await offer(), { prompt: 'user-one' });
  assert.deepEqual(await offer(), { reason: 'show_already_offered' });
  assert.deepEqual(records, [{ type: 'oh-agent-show', data: { id, target: 'attach-file', prompt: 'user-one' } }]);
  invocation.end();
  assert.deepEqual(await offer({ ticket: used }), refused, 'finished bash cannot carry its ticket forward even while the turn lives');
  await run('agent_settled');
  assert.deepEqual(await offer({ ticket: used }), refused, 'ended turn cannot carry its permission forward');
});
