// Executable proof for continued schedules, not product behaviour.
// To exercise kernel ENOSPC, run the 'subsequent ordinary turn' cases in a
// networkless container with OH_TEST_SESSION_TMPFS pointing at its private
// writable 1 MiB tmpfs (for example Podman --tmpfs /data:rw,size=1m).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SessionManager } from '@earendil-works/pi-coding-agent';
import { getSessionPath } from 'cc-session-io';
import { correction, omitted, note } from './fixtures/schedule-memory.mjs';

const pathHere = relative => fileURLToPath(new URL(relative, import.meta.url));
const cli = pathHere('./node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
const proof = pathHere('./fixtures/schedule-memory.mjs');
const sessionTmpfs = process.env.OH_TEST_SESSION_TMPFS;
const oldResult = 'OLD_SPOKE_DATA: red rim';
const recentReport = 'Day 3 report: waffle'.concat(' repaired'.repeat(3100));
const liveResult = 'CURRENT_TOOL_DATA: '.concat(' spoke'.repeat(2700));
const scheduled = 'Day 4 scheduled prompt';
const stamp = Date.UTC(2026, 0, 4, 7);
const text = s => ({ type: 'text', text: s });
const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
const call = (id, name = 'mark') => ({ type: 'toolCall', id, name, arguments: {} });

async function fixture(t, auto) {
  const root = await mkdtemp(join(tmpdir(), 'oh-schedule-memory-'));
  const cwd = join(root, 'work');
  const agent = join(root, 'agent');
  const claude = join(root, 'claude');
  const sessions = sessionTmpfs ? await mkdtemp(join(sessionTmpfs, 'sessions-')) : join(root, 'sessions');
  const report = join(root, 'bridge.json');
  await Promise.all([cwd, agent, claude].map(p => mkdir(p)));
  const shutdown = [];
  t.after(async () => {
    for (const stop of shutdown.reverse()) await stop();
    if (sessionTmpfs) await rm(sessions, { recursive: true, force: true });
    await rm(root, { recursive: true, force: true });
  });
  const sm = SessionManager.create(cwd, sessions);
  const assistant = (content, stopReason) => sm.appendMessage({ role: 'assistant', content,
    api: 'openai-completions', provider: 'fixture', model: 'fixture-model', usage, stopReason, timestamp: stamp });
  const user = content => sm.appendMessage({ role: 'user', content, timestamp: stamp });
  user('Day 1: the key was moved.');
  assistant([text('Day 1: the key move was recorded.')], 'stop');
  const keep = user('Day 3: check the workshop.');
  assistant([call('call_old')], 'toolUse');
  sm.appendMessage({ role: 'toolResult', toolCallId: 'call_old', toolName: 'mark', content: [text(oldResult)], isError: false, timestamp: stamp });
  assistant([text(auto ? recentReport : 'Day 3 report: leave the wheel on the stand.')], 'stop');
  return { root, cwd, agent, claude, session: sm.getSessionFile(), report, shutdown, keep };
}

function launch(f, extra, model = 'fixture-model') {
  const child = spawn(process.execPath, [...(extra.MEMORY_FAULT ? ['--import', pathHere('./fixtures/schedule-memory-write-fault.mjs')] : []), cli, '--mode', 'rpc', '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-themes',
    '--session', f.session, '--provider', 'fixture', '--model', model, '--tools', 'mark',
    '--extension', pathHere('../process-extension.mjs'), '--extension', proof,
    ...(extra.MEMORY_BRIDGE_PROOF ? ['--extension', pathHere('./fixtures/schedule-memory-bridge.ts')] : []),
    ...(extra.MEMORY_PRODUCT ? ['--extension', pathHere('./fixtures/managed-schedule-admission.mjs')] : [])], {
    cwd: f.cwd, stdio: ['pipe', 'pipe', 'pipe'],
    env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: f.root, PI_CODING_AGENT_DIR: f.agent, CLAUDE_CONFIG_DIR: f.claude,
      PI_OFFLINE: '1', MEMORY_CLEAN: '1', MEMORY_SESSION_FILE: f.session, OH_TEST_SESSION_TMPFS: sessionTmpfs ?? '', ...extra },
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const frames = [];
  const lines = createInterface({ input: child.stdout });
  const wake = new Set();
  lines.on('line', line => {
    try { frames.push(JSON.parse(line)); } catch { stderr += `\n${line}`; }
    for (const check of wake) check();
  });
  const closed = new Promise(resolve => child.once('close', resolve));
  const stop = async () => { child.kill('SIGKILL'); await closed; };
  f.shutdown.push(stop);
  const until = async predicate => {
    let check;
    try {
      return await Promise.race([new Promise(resolve => {
        check = () => { const frame = frames.find(predicate); if (frame) resolve(frame); };
        wake.add(check);
        check();
      }), closed.then(code => { throw new Error(`Pi exited ${code}: ${stderr}`); })]);
    } finally { wake.delete(check); }
  };
  let id = 0;
  return { frames, until, stop, stderr: () => stderr, rpc: async (command, success = true) => {
    const request = String(++id);
    child.stdin.write(JSON.stringify({ ...command, id: request }) + '\n');
    const response = await until(e => e.type === 'response' && e.id === request);
    assert.equal(response.success, success, JSON.stringify(response) + stderr);
    return response;
  } };
}

async function settings(f, port = 9, keepRecentTokens = 1_000) {
  const model = { id: 'fixture-model', name: 'Fixture', reasoning: false, input: ['text'], contextWindow: 12_000, maxTokens: 2048,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
  await writeFile(join(f.agent, 'models.json'), JSON.stringify({ providers: { fixture: { api: 'openai-completions', baseUrl: `http://127.0.0.1:${port}/v1`, apiKey: 'fixture-key', models: [model, { ...model, id: 'fallback-model' }] } } }));
  await writeFile(join(f.agent, 'settings.json'), JSON.stringify({ compaction: { enabled: true, reserveTokens: 2_000, keepRecentTokens } }));
}
const records = async path => (await readFile(path, 'utf8')).trim().split('\n').map(line => JSON.parse(line));

test('Claude mirror comparison replaces a prior result without breaking the tool pair', { timeout: 20_000 }, async t => {
  const f = await fixture(t, false);
  await settings(f);
  const pi = launch(f, { MEMORY_CLEAN: '', MEMORY_BRIDGE_PROOF: f.report });
  await pi.rpc({ type: 'get_state' });
  const r = JSON.parse(await readFile(f.report, 'utf8').catch(error => {
    throw new Error(`${error.message}\n${pi.stderr()}\n${JSON.stringify(pi.frames)}`);
  }));
  assert.equal(r.clean, r.initial, 'unchanged history reuses the mirror');
  assert.deepEqual(r.comparison, { commonPrefix: 4, cutCount: 3, equal: false }, 'cannot keep a prefix that ends in an outstanding tool call');
  assert.equal(r.created, true);
  assert.notEqual(r.edited, r.initial);
  const old = await records(getSessionPath(r.initial, f.cwd, f.claude));
  const edited = await records(getSessionPath(r.edited, f.cwd, f.claude));
  assert.match(JSON.stringify(old), /OLD_SPOKE_DATA/);
  assert.doesNotMatch(JSON.stringify(edited), /OLD_SPOKE_DATA/);
  const blocks = edited.flatMap(r => Array.isArray(r.message?.content) ? r.message.content : []);
  const [tool] = blocks.filter(b => b.type === 'tool_use');
  const results = blocks.filter(b => b.type === 'tool_result');
  assert.equal(results.length, 1);
  assert.equal(results[0].tool_use_id, tool.id);
  assert.match(JSON.stringify(results[0]), /Earlier tool output omitted/);
  assert.match(JSON.stringify(edited), /Day 3 report: leave the wheel on the stand/);
  assert.match(await readFile(f.session, 'utf8'), /OLD_SPOKE_DATA/);
});

async function checkpoint(pi, base, cut, summary, revision) {
  const offset = pi.frames.length;
  await pi.rpc({ type: 'prompt', message: `/proof-checkpoint ${JSON.stringify({ base, cut, summary, revision })}` });
  const reply = await pi.until(e => pi.frames.indexOf(e) >= offset && e.type === 'extension_ui_request' && e.method === 'notify');
  return JSON.parse(reply.message);
}

async function revisions(f) {
  const pi = launch(f, { MEMORY_CHECKPOINT_PROOF: '1' });
  const refusal = await pi.rpc({ type: 'compact' }, false);
  assert.match(refusal.error, /^Nothing to compact/);
  const first = await checkpoint(pi, null, f.keep, note, 1);
  assert.ok(first.id, JSON.stringify(first));
  const old = SessionManager.open(f.session).buildSessionContext().messages;
  assert.ok(old.some(m => m.role === 'compactionSummary' && m.summary === note));
  assert.doesNotMatch(JSON.stringify(old), /Day 1:/);
  assert.match(JSON.stringify(old), /Day 3: check the workshop/);
  const second = await checkpoint(pi, first.id, f.keep, correction, 2);
  assert.ok(second.id, JSON.stringify(second));
  const stale = await checkpoint(pi, first.id, f.keep, 'stale revision', 3);
  assert.deepEqual(stale, { error: 'stale base checkpoint', leaf: second.id });
  const raw = await records(f.session);
  const checkpoints = raw.filter(e => e.type === 'compaction');
  assert.equal(checkpoints.length, 2);
  const [cut, revised] = checkpoints;
  assert.equal(revised.parentId, cut.id);
  assert.equal(cut.firstKeptEntryId, f.keep);
  assert.equal(revised.firstKeptEntryId, f.keep);
  assert.deepEqual(revised.details, { proof: 'exact', revision: 2 });
  assert.ok(raw.some(e => e.message?.role === 'user' && e.message.content === 'Day 1: the key was moved.'));
  const corrected = SessionManager.open(f.session).buildSessionContext().messages;
  assert.deepEqual(corrected.filter(m => m.role !== 'compactionSummary'), old.filter(m => m.role !== 'compactionSummary'));
  assert.deepEqual(corrected.filter(m => m.role === 'compactionSummary').map(m => m.summary), [correction]);
  return { pi, initial: first.id, corrected: second.id };
}

for (const fault of ['failed', 'torn']) {
  test(`${fault} native checkpoint save leaves the prior cut authoritative`, { timeout: 20_000 }, async t => {
    const f = await fixture(t, false);
    await settings(f, 9, 100_000);
    const savedRevisions = await revisions(f);
    await savedRevisions.pi.stop();
    const base = savedRevisions.corrected;
    const pi = launch(f, { MEMORY_CLEAN: '', MEMORY_CHECKPOINT_PROOF: '1', MEMORY_FAULT: fault });
    const prior = (await pi.rpc({ type: 'get_messages' })).data.messages;
    const before = await readFile(f.session, 'utf8');
    const failure = await checkpoint(pi, base, f.keep, 'FAULT: workshop note', 3);
    assert.deepEqual(failure, { error: 'synthetic native append failure', leaf: base });
    assert.deepEqual((await pi.rpc({ type: 'get_messages' })).data.messages, prior);
    const after = await readFile(f.session, 'utf8');
    assert.equal(after, before, 'failed checkpoint does not change any on-disk bytes');
    const saved = await checkpoint(pi, base, f.keep, 'Owner correction: the key is with the mechanic.', 3);
    assert.ok(saved.id, JSON.stringify(saved));
    await pi.stop();
    await records(f.session); // Unlike Pi's loader, this rejects any invalid line.
    const sm = SessionManager.open(f.session);
    assert.equal(sm.getEntry(saved.id).parentId, base);
    assert.deepEqual(sm.buildSessionContext().messages.filter(m => m.role === 'compactionSummary').map(m => m.summary),
      ['Owner correction: the key is with the mechanic.']);
  });
}

const workshopReply = 'Day 4 report: blue drawer confirmed.';
async function serveWorkshop(f, { firstReply } = {}) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    const finish = requests.length === 1 && !firstReply ? 'tool_calls' : 'stop';
    const delta = finish === 'tool_calls'
      ? { tool_calls: ['call_today', 'call_sibling'].map((id, index) => ({ index, id, type: 'function', function: { name: 'mark', arguments: '{}' } })) }
      : { content: requests.length === 1 && firstReply ? firstReply : workshopReply };
    const jitter = Number(process.env.OH_REPLY_DELAY_MS ?? 0);
    if (jitter) await new Promise(resolve => setTimeout(resolve, Math.floor(Math.random() * jitter)));
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const [chunk, reason] of [[delta, null], [{}, finish]]) {
      res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', model: 'fixture-model', choices: [{ index: 0, delta: chunk, finish_reason: reason }] })}\n\n`);
    }
    res.end('data: [DONE]\n\n');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  f.shutdown.push(() => { server.closeAllConnections(); server.close(); });
  return { requests, port: server.address().port };
}

for (const role of ['user', 'assistant', 'toolResult']) {
  test(`torn ${role} append does not corrupt a subsequent ordinary turn`, { timeout: 20_000 }, async t => {
    const f = await fixture(t, false);
    const marker = 'Failed workshop entry: ';
    const payload = marker + 'x'.repeat(32_768);
    const { port } = await serveWorkshop(f, { firstReply: role === 'assistant' ? payload : undefined });
    await settings(f, port, 100_000);
    const before = await readFile(f.session, 'utf8');
    const pi = launch(f, { MEMORY_CLEAN: '', MEMORY_FAULT: 'torn', MEMORY_FAULT_TEXT: marker, MEMORY_FAULT_ROLE: role, MEMORY_TOOL_TEXT: payload });
    await pi.rpc({ type: 'prompt', message: role === 'user' ? payload : 'Check the fixture tool.' });
    await pi.until(e => e.type === 'agent_settled');
    const failure = pi.frames.find(e => e.type === 'message_end' && e.message?.role === 'assistant' && e.message.stopReason === 'error');
    // A successful prompt RPC only acknowledges admission. Persistence
    // failure arrives as a turn error, even if message_end already streamed.
    assert.match(failure?.message.errorMessage ?? '', sessionTmpfs ? /ENOSPC/ : /synthetic native append failure/);
    const after = await readFile(f.session, 'utf8');
    assert.ok(after.startsWith(before), 'last whole prefix is unchanged');
    assert.ok(!after.includes(marker), 'failed entry is absent on disk');
    const offset = pi.frames.length;
    const next = 'Next workshop question.';
    await pi.rpc({ type: 'prompt', message: next });
    await pi.until(e => e.type === 'agent_settled' && pi.frames.indexOf(e) >= offset);
    await pi.stop();
    await records(f.session);
    if (sessionTmpfs) {
      const report = pi.stderr().match(/native append: ENOSPC, [1-9]\d* partial bytes/);
      assert.ok(report, pi.stderr());
      t.diagnostic(report[0]);
    }
    const branch = SessionManager.open(f.session).getBranch();
    const saved = branch.findIndex(e => e.message?.role === 'user' && e.message.content?.some?.(b => b.text === next));
    assert.ok(saved >= 0, 'next prompt survived reopen');
    assert.ok(branch.slice(saved + 1).some(e => e.message?.role === 'assistant' && e.message.content?.some(b => b.text === workshopReply)),
      'next reply survived reopen');
  });
}

test('A direct append supplies the corrected note to the next request without a restart', { timeout: 20_000 }, async t => {
  const f = await fixture(t, false);
  const { requests, port } = await serveWorkshop(f);
  await settings(f, port, 100_000);
  const { pi } = await revisions(f);
  await pi.rpc({ type: 'prompt', message: scheduled });
  await pi.until(e => e.type === 'agent_settled');
  assert.equal(requests.length, 2);
  for (const { messages } of requests) {
    assert.equal(JSON.stringify(messages).split(correction).length, 2);
    assert.ok(!JSON.stringify(messages).includes(note));
    assert.ok(messages.some(m => m.content === 'Day 3 report: leave the wheel on the stand.'));
  }
});

test('managed start uses the live guarded writer and the attempt’s actual Pi completion route', { timeout: 20_000 }, async t => {
  const f = await fixture(t, false);
  const seeded = await records(f.session);
  const older = seeded.find(e => e.message?.role === 'user');
  older.message.content += ' workshop'.repeat(3700);
  const anchor = seeded.findIndex(e => e.id === f.keep);
  for (const e of seeded.slice(1, anchor)) e.timestamp = '2025-12-29T08:00:00Z';
  const { requests, port } = await serveWorkshop(f, { firstReply: JSON.stringify({ rows: [{ text: 'The key was moved.', refs: [older.id] }] }) });
  await writeFile(f.session, seeded.map(e => JSON.stringify(e) + '\n').join(''));
  await settings(f, port);
  const pi = launch(f, { MEMORY_CLEAN: '', MEMORY_PRODUCT: '1' }, 'fallback-model');
  await pi.rpc({ type: 'get_state' });
  const run = async args => {
    const offset = pi.frames.length;
    await pi.rpc({ type: 'prompt', message: `/fixture-managed-memory ${JSON.stringify(args)}` });
    const reply = await pi.until(e => pi.frames.indexOf(e) >= offset && e.type === 'extension_ui_request' && e.method === 'notify');
    return JSON.parse(reply.message);
  };
  const prepared = await run({ continuing: true, occurrence: 'fixture-occ-4', prompt: scheduled, now: stamp, zone: 'UTC',
    growthSamples: [], questions: [], earlierSpans: [{ start: f.keep, end: seeded.at(-1).id }] });
  assert.equal(prepared.state, 'condensed', JSON.stringify(prepared));
  assert.equal(prepared.model, 'fixture/fallback-model');
  assert.equal(prepared.cleaned, 1);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'fallback-model');
  assert.equal(requests[0].tools, undefined);
  assert.doesNotMatch(JSON.stringify(requests[0]), /OLD_SPOKE_DATA|wheel on the stand/);
  const sm = SessionManager.open(f.session);
  const saved = sm.getEntry(prepared.checkpoint);
  assert.equal(saved.firstKeptEntryId, f.keep);
  const patched = await run({ base: saved.id, changes: [{ id: saved.details.rows[0].id, text: correction }] });
  assert.equal(patched.state, 'revised');
  await pi.rpc({ type: 'prompt', message: scheduled });
  await pi.until(e => e.type === 'agent_settled');
  assert.equal(requests.length, 2);
  const sent = JSON.stringify(requests[1].messages);
  assert.match(sent, /green cabinet/);
  assert.match(sent, /Day 3 report: leave the wheel on the stand/);
  assert.match(sent, /Earlier scheduled tool output omitted/);
  assert.doesNotMatch(sent, /OLD_SPOKE_DATA|The key was moved/);
  assert.match(await readFile(f.session, 'utf8'), /OLD_SPOKE_DATA/);
});

for (const fault of ['cancelled', 'failed', 'torn']) {
  test(`${fault} automatic compaction does not replace the live or reopened checkpoint`, { timeout: 20_000 }, async t => {
    const f = await fixture(t, true);
    const { requests, port } = await serveWorkshop(f);
    await settings(f, port, 100_000);
    const { pi: writer, initial, corrected } = await revisions(f);
    await writer.stop();
    await settings(f, port);
    const pi = launch(f, { MEMORY_AUTO: '1', MEMORY_TOOL_TEXT: liveResult,
      ...(fault === 'cancelled' ? { MEMORY_AUTO_CANCEL: '1' } : { MEMORY_FAULT: fault }),
    });
    await pi.rpc({ type: 'prompt', message: scheduled });
    const failed = await pi.until(e => e.type === 'compaction_end');
    if (fault === 'cancelled') {
      assert.equal(failed.aborted, true);
      assert.equal(failed.errorMessage, undefined);
    } else {
      assert.match(failed.errorMessage, /synthetic native append failure/);
    }
    assert.equal(failed.result, undefined);
    await pi.until(e => e.type === 'agent_settled');
    assert.equal(requests.length, 2, 'Pi can still call the model after an unsuccessful threshold cut');
    for (const request of requests) {
      assert.equal(JSON.stringify(request.messages).split(correction).length, 2);
      assert.doesNotMatch(JSON.stringify(request.messages), /FAULT: workshop note/);
    }
    await pi.stop();
    const onDisk = await records(f.session);
    assert.deepEqual(onDisk.filter(e => e.type === 'compaction').map(e => e.id), [initial, corrected]);
    const sm = SessionManager.open(f.session);
    assert.equal(sm.getBranch().findLast(e => e.type === 'compaction').id, corrected);
    const { messages } = sm.buildSessionContext();
    assert.equal(messages.find(m => m.role === 'compactionSummary').summary, correction);
    assert.ok(messages.some(m => m.role === 'assistant' && m.content?.some(b => b.text === workshopReply)),
      'the same turn’s post-failure reply survives reopening');
  });
}

test('Corrected checkpoint survives restart, fallback, Claude rebuild and compaction inside a turn', { timeout: 20_000 }, async t => {
  const f = await fixture(t, true);
  const { requests, port } = await serveWorkshop(f);
  await settings(f, port, 100_000);
  const { pi: writer, initial, corrected } = await revisions(f);
  await writer.stop();
  await settings(f, port);
  const pi = launch(f, { MEMORY_AUTO: '1', MEMORY_TOOL_TEXT: liveResult, MEMORY_BRIDGE_PROOF: f.report, MEMORY_BRIDGE_BASE: initial });
  await pi.rpc({ type: 'set_model', provider: 'fixture', modelId: 'fallback-model' });
  await verifyBridgeRevision(f, pi, note, correction);
  const finalized = (await pi.rpc({ type: 'get_messages' })).data.messages;
  assert.deepEqual(finalized.filter(m => m.role === 'compactionSummary').map(m => m.summary), [correction]);
  await pi.rpc({ type: 'prompt', message: scheduled });
  await pi.until(e => e.type === 'agent_settled');
  const structural = pi.frames.filter(e => ['tool_execution_end', 'compaction_start', 'compaction_end', 'agent_settled'].includes(e.type));
  assert.deepEqual(structural.map(e => e.type), ['tool_execution_end', 'tool_execution_end', 'compaction_start', 'compaction_end', 'agent_settled'], pi.stderr());
  const [, , startCompaction, endCompaction] = structural;
  assert.equal(startCompaction.reason, 'threshold');
  assert.equal(endCompaction.aborted, false, JSON.stringify(pi.frames.filter(e => ['compaction_end', 'extension_error'].includes(e.type))));
  assert.equal(endCompaction.result?.details?.proof, 'automatic', JSON.stringify(pi.frames.filter(e => ['compaction_end', 'extension_error'].includes(e.type))));
  assert.equal(requests.length, 2, 'no extra model call for the fixture note');
  assert.ok(requests.every(r => r.model === 'fallback-model'));
  const [before, after] = requests.map(r => r.messages);
  assert.ok(before.some(m => m.content === recentReport), 'recent assistant words are unchanged before pressure');
  assert.ok(before.some(m => m.role === 'tool' && m.content === omitted));
  assert.doesNotMatch(JSON.stringify(requests), /OLD_SPOKE_DATA/);
  assert.doesNotMatch(JSON.stringify(after), /Day 3 report: waffle/);
  for (const messages of [before, after]) {
    assert.equal(JSON.stringify(messages).split(correction).length, 2, 'exactly one copy of the corrected note');
    assert.ok(!JSON.stringify(messages).includes(note), 'the superseded note is not in the request');
    assert.ok(messages.some(m => m.role === 'user' && (m.content === scheduled || m.content?.some?.(b => b.text === scheduled))));
    for (let i = 0; i < messages.length; i++) {
      const ids = messages[i].tool_calls?.map(c => c.id) ?? [];
      if (ids.length) assert.deepEqual(messages.slice(i + 1, i + 1 + ids.length).map(m => [m.role, m.tool_call_id]), ids.map(id => ['tool', id]));
    }
  }
  assert.deepEqual(after.filter(m => m.role === 'tool').map(m => [m.tool_call_id, m.content]), [
    ['call_today', liveResult], ['call_sibling', 'Sibling tool result: a brass valve.'],
  ]);
  assert.ok(pi.frames.some(e => e.type === 'message_end' && e.message?.content?.some?.(b => b.text === 'Day 4 report: blue drawer confirmed.')));
  const onDisk = await records(f.session);
  assert.ok(onDisk.some(e => e.message?.content?.some?.(b => b.text === recentReport)), 'unchanged raw history');
  const checkpoints = onDisk.filter(e => e.type === 'compaction');
  assert.equal(checkpoints.length, 3);
  const start = onDisk.find(e => e.message?.role === 'user' && e.message.content?.some?.(b => b.text === scheduled));
  assert.equal(checkpoints[2].firstKeptEntryId, start?.id);
  assert.deepEqual(checkpoints[2].details, { proof: 'automatic', revision: 2 });
  await pi.stop();
  await rm(f.report);
  const restored = launch(f, { MEMORY_CLEAN: '', MEMORY_BRIDGE_PROOF: f.report, MEMORY_BRIDGE_BASE: corrected }, 'fallback-model');
  const reloaded = (await restored.rpc({ type: 'get_messages' })).data.messages;
  assert.equal(JSON.stringify(reloaded).split(correction).length, 2, 'the persisted note survives reload without the auto hook');
  assert.doesNotMatch(JSON.stringify(reloaded), /OLD_SPOKE_DATA|Day 3 report: waffle/);
  await verifyBridgeRevision(f, restored, 'Day 3 report: waffle', correction, true);
});

async function verifyBridgeRevision(f, pi, displaced, expected, afterAuto = false) {
  const r = JSON.parse(await readFile(f.report, 'utf8').catch(error => {
    throw new Error(`${error.message}\n${pi.stderr()}\n${JSON.stringify(pi.frames.filter(e => e.type === 'extension_error'))}`);
  }));
  assert.equal(r.clean, r.initial, 'unchanged history reuses the mirror');
  assert.equal(r.comparison.equal, false);
  assert.equal(r.created, true);
  assert.notEqual(r.edited, r.initial);
  const prior = JSON.stringify(await records(getSessionPath(r.initial, f.cwd, f.claude)));
  const edited = await records(getSessionPath(r.edited, f.cwd, f.claude));
  const data = JSON.stringify(edited);
  assert.ok(prior.includes(displaced));
  assert.ok(!data.includes(displaced));
  assert.equal(data.split(expected).length, 2);
  if (afterAuto) {
    const blocks = edited.flatMap(r => Array.isArray(r.message?.content) ? r.message.content : []);
    const uses = blocks.filter(b => b.type === 'tool_use');
    const results = blocks.filter(b => b.type === 'tool_result');
    assert.equal(uses.length, 2);
    assert.deepEqual(results.map(r => r.tool_use_id), uses.map(u => u.id));
    assert.ok(JSON.stringify(results[0]).includes(liveResult));
    assert.match(JSON.stringify(results[1]), /Sibling tool result: a brass valve/);
    assert.ok(!data.includes(note));
  }
}
