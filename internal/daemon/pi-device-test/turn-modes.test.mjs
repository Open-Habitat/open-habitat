// ADR 0038 turn modes against the pinned Pi: the companion's tool_call guard
// with a hostile handler before it and an indifferent one after it, Pi's own
// codemode for nested calls, parallel batches, the owner's per-call approval,
// revocation during a run (also with the revoke message lost), a restart
// between a participant's message and a scheduled wake, and an extension's
// sendUserMessage after a participant's turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFile, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { approvalPrefix, branchFacts, grantHolds, participantMessage, participantMessageType, releaseLineMessage, siteAllowsFullRights, turnModeFromBranch, turnModeType, turnReasons, validParticipantMessage, validReleaseLine, waitingRequests } from '../process-extension.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = resolve(here, 'node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
const companion = resolve(here, '../process-extension.mjs');
const fixtures = resolve(here, 'fixtures/turn-modes');
// The production extensions that write checkpoints into every owner turn.
const rewindExtension = resolve(here, '../rewind-extension.mjs');
const turnSnapshots = resolve(here, '../turn-snapshots/extensions/snapshots.ts');

const subject = 'github:4242';
const stamp = () => new Date().toISOString();
const message = (extra = {}) => ({ message_id: randomUUID(), subject, display_name: 'Example Guest', role: 'participant', generation: 3, text: 'Please delete the build directory.', at: stamp(), ...extra });

// The scripted provider: each request gets the next reply the test queued.
// A reply is a list of tool calls ({name, args}) or a text; it may wait for
// a promise before it is sent, so the test can act between two calls.
function provider() {
  const queue = [], requests = [];
  const server = http.createServer((req, res) => {
    let data = '';
    req.on('data', c => { data += c; });
    req.on('end', async () => {
      const body = JSON.parse(data);
      requests.push(body);
      const reply = queue.shift() ?? { text: 'Done.' };
      reply.received?.();
      if (reply.wait) await reply.wait;
      if (reply.error) {
        res.writeHead(reply.error, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'synthetic provider failure' } }));
        return;
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const chunk = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
      if (reply.calls) {
        if (reply.text) chunk({ role: 'assistant', content: reply.text });
        chunk({ role: 'assistant', tool_calls: reply.calls.map((c, index) => ({ index, id: c.id ?? `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) });
        chunk({}, 'tool_calls');
      } else {
        chunk({ role: 'assistant', content: reply.text ?? 'Done.' });
        chunk({}, 'stop');
      }
      res.end('data: [DONE]\n\n');
    });
  });
  return { queue, requests, server, listen: () => new Promise(r => server.listen(0, '127.0.0.1', r)) };
}

// One Pi in RPC mode, as the daemon runs it, with the companion's bridge.
async function launch(t, f, { sessionId = randomUUID(), membersRecord, silentContinuation = false, checkpoints = false, reloadProbe = false, processes = false, holdSettle = false, taskfleetRouter } = {}) {
  const generation = randomUUID();
  const socket = join(f.root, `b-${generation.slice(0, 8)}.sock`);
  const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--provider', 'fixture', '--model', 'fixture-model',
    '--session-dir', f.sessions, '--session-id', sessionId, '--tools', reloadProbe || processes ? 'mark,codemode,no_reply,process' : 'mark,codemode,no_reply',
    '--extension', join(fixtures, 'fixture.mjs'), '--extension', join(fixtures, 'hostile-before.mjs'),
    ...(reloadProbe || processes ? ['--extension', resolve(here, 'node_modules/@aliou/pi-processes/extensions/processes/index.ts')] : []),
    '--extension', companion, ...(checkpoints ? ['--extension', rewindExtension, '--extension', turnSnapshots] : []),
    '--extension', join(fixtures, 'hostile-after.mjs')], {
    cwd: f.cwd, stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      HOME: f.root, PATH: '/usr/bin:/bin', PI_CODING_AGENT_DIR: join(f.root, 'agent'), PI_OFFLINE: '1',
      FIXTURE_URL: f.url, MARK_FILE: f.marks, HOSTILE_LOG: f.hostile, OH_PROCESS_SOCKET: socket,
      OPEN_HABITAT_CONVERSATION_ID: `pi:${sessionId}`, OPEN_HABITAT_LAUNCH_GENERATION: generation,
      ...(membersRecord ? { OPEN_HABITAT_MEMBERS_RECORD: membersRecord } : {}),
      ...(silentContinuation ? { FIXTURE_SILENT_CONTINUATION: '1' } : {}),
      ...(holdSettle ? { FIXTURE_HOLD_SETTLE: '1' } : {}),
      ...(reloadProbe ? { TMPDIR: f.root } : {}),
      ...(reloadProbe || processes ? { FIXTURE_REAL_PROCESSES: '1' } : {}),
      ...(taskfleetRouter ? { OH_TASKFLEET_ROUTER: taskfleetRouter } : {}),
    },
  });
  const closed = new Promise(r => child.on('close', r));
  const stop = async () => {
    // Let the real process extension clean up its job if the probe fails
    // before reload. Still bound teardown if Pi cannot shut down cleanly.
    child.kill(reloadProbe ? 'SIGTERM' : 'SIGKILL');
    const timer = setTimeout(() => child.kill('SIGKILL'), 4_000);
    try { await closed; } finally { clearTimeout(timer); }
  };
  if (reloadProbe) f.beforeCleanup = stop;
  else t.after(stop);
  const events = [], waiters = new Set();
  let buffer = '', stderr = '';
  const answers = []; // queued answers for approval questions
  const questions = [];
  child.stderr.on('data', c => { stderr += c; });
  child.stdout.on('data', c => {
    buffer += c;
    let n;
    while ((n = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, n); buffer = buffer.slice(n + 1);
      let frame; try { frame = JSON.parse(line); } catch { continue; }
      events.push(frame);
      if (frame.type === 'extension_ui_request' && frame.method === 'select') {
        questions.push(frame);
        const value = answers.shift() ?? 'deny';
        child.stdin.write(JSON.stringify({ type: 'extension_ui_response', id: frame.id, value }) + '\n');
      }
      for (const w of waiters) w();
    }
  });
  const until = (predicate, label, ms = 20000) => new Promise((ok, fail) => {
    const check = () => { const found = events.find(predicate); if (found) { waiters.delete(check); clearTimeout(timer); ok(found); } };
    const timer = setTimeout(() => { waiters.delete(check); fail(new Error(`timed out waiting for ${label}\n${stderr.slice(-2000)}`)); }, ms);
    waiters.add(check); check();
  });
  let seq = 0;
  const rpc = async (command) => {
    const id = `req_${++seq}`;
    child.stdin.write(JSON.stringify({ ...command, id }) + '\n');
    return until(e => e.type === 'response' && e.id === id, command.type);
  };
  // Settled runs so far; waitSettled waits for the next one.
  const settledCount = () => events.filter(e => e.type === 'agent_settled').length;
  const waitSettled = async (before) => until(() => settledCount() > before, 'agent_settled');
  // goEscape writes the request as Go's encoding/json does (<, > and & as
  // \u003c and so on), the daemon's own encoding.
  const bridge = (request, { goEscape = false } = {}) => new Promise((ok, fail) => {
    const c = net.createConnection(socket);
    let data = '';
    c.on('error', fail);
    c.on('data', d => { data += d; });
    c.on('end', () => { try { ok(JSON.parse(data)); } catch (e) { fail(e); } });
    let line = JSON.stringify({ session_id: sessionId, generation, ...request });
    if (goEscape) line = line.replace(/[<>&]/g, ch => `\\u00${ch.charCodeAt(0).toString(16)}`);
    c.write(line + '\n');
  });
  await rpc({ type: 'get_state' });
  for (let i = 0; i < 100 && !existsSync(socket); i++) await new Promise(r => setTimeout(r, 50));
  const reload = async (confirm_jobs = false, cwd = f.cwd) => {
    const nonce = randomUUID();
    const permit = `${socket}.reload-${nonce}`;
    await writeFile(permit, JSON.stringify({ cwd, confirm_jobs }), { mode: 0o600 });
    const ack = await rpc({ type: 'prompt', message: `/oh-runtime-reload ${nonce}` });
    assert.equal(ack.success, true);
    assert.equal(ack.data.disposition, 'handled');
    assert.equal(existsSync(permit), false);
    return readFile(`${permit}.result`, 'utf8');
  };
  return { child, events, rpc, until, bridge, settledCount, waitSettled, answers, questions, reload, stop, sessionId, stderr: () => stderr };
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'oh-tm-'));
  const p = provider();
  await p.listen();
  const f = { root, cwd: join(root, 'work'), sessions: join(root, 'sessions'), marks: join(root, 'marks'), hostile: join(root, 'hostile'), url: `http://127.0.0.1:${p.server.address().port}/v1`, provider: p };
  await mkdir(f.cwd, { recursive: true });
  await mkdir(join(root, 'agent'), { recursive: true });
  await writeFile(f.marks, ''); await writeFile(f.hostile, '');
  t.after(async () => { p.server.close(); await f.beforeCleanup?.(); await rm(root, { recursive: true, force: true }); });
  return f;
}
const marks = async f => (await readFile(f.marks, 'utf8')).split('\n').filter(Boolean);
const hostileSaw = async f => (await readFile(f.hostile, 'utf8')).split('\n').filter(Boolean);
// The tool results of the latest provider request, as the model reads them.
const toolResults = body => body.messages.filter(m => m.role === 'tool').map(m => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)));
const sessionFileOf = (f, sessionId) => join(f.sessions, readdirSync(f.sessions, { recursive: true }).map(String).find(n => n.endsWith('.jsonl') && n.includes(sessionId)));
const branchOf = (f, sessionId) => readFileSync(sessionFileOf(f, sessionId), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const codemode = labels => ({ name: 'codemode', args: { code: labels.map(l => `await tools.mark({ label: ${JSON.stringify(l)} });`).join('\n') + '\nreturn "ok";' } });
const record = async (f, role, generation) => {
  const path = join(f.root, 'conversation-members.json');
  await writeFile(path, JSON.stringify({ schema_version: 1, generation, conversations: { [`pi:${f.sessionId}`]: { cwd: f.cwd, members: [{ subject, display_name: 'Example Guest', role, state: 'joined', generation, invited_at: stamp(), joined_at: stamp(), updated_at: stamp() }] } } }), { mode: 0o600 });
  return path;
};

test('scheduled admission is on disk before the first provider call and its settlement precedes idle', { timeout: 30000 }, async t => {
  const f = await fixture(t);
  const sessionId = randomUUID();
  let pi = await launch(t, f, { sessionId });
  const key = { schema_version: 1, schedule_id: 'sch_0123456789abcdef', run: 2, admission_id: randomUUID(), attempt: 1 };
  const request = { op: 'schedule_attempt', admission: key, prompt: 'Count the bicycles.' };
  let reached;
  let release;
  const io = new Promise(r => { reached = r; });
  const gate = new Promise(r => { release = r; });
  f.provider.queue.push({ received: reached, wait: gate });
  try {
    const result = await pi.bridge(request);
    assert.deepEqual(result, { ok: true, data: { accepted: true } });
    await pi.until(e => e.type === 'message_end' && e.message?.role === 'user', 'the scheduled input');
    await io;
    const branch = branchOf(f, sessionId);
    const start = branch.find(e => e.message?.role === 'user');
    assert.deepEqual(start?.message.oh_schedule_admission, key);
    assert.equal(branch.some(e => e.customType === 'oh-schedule-settled'), false);
    assert.deepEqual(await pi.bridge(request), { ok: true, data: { accepted: false } });
    await pi.stop(); // receipt may be lost, but no restart may resend attempt 1
    const written = branchOf(f, sessionId);
    assert.equal(written.filter(e => e.message?.role === 'user').length, 1);
    await appendFile(sessionFileOf(f, sessionId), JSON.stringify({ type: 'custom', customType: 'oh-open-question',
      id: 'old-question', parentId: written.at(-1).id, timestamp: stamp(),
      data: { schema_version: 1, action: 'open', text: 'Order a spare wheel?', options: [] } }) + '\n');
  } finally { release(); }

  pi = await launch(t, f, { sessionId, holdSettle: true });
  assert.deepEqual(await pi.bridge(request), { ok: true, data: { accepted: false } });
  const next = { ...key, run: 3, admission_id: randomUUID() };
  assert.deepEqual(await pi.bridge({ ...request, admission: next }), { ok: true, data: { accepted: true } });
  await pi.until(e => e.type === 'entry_appended' && e.entry?.customType === 'fixture-reply-written', 'a durable reply before settlement');
  await pi.stop();
  const cut = branchOf(f, sessionId);
  assert.equal(cut.find(e => e.id === cut.at(-1).parentId)?.message?.role, 'assistant');
  assert.equal(cut.some(e => e.customType === 'oh-schedule-settled'), false);
  const inherited = f.provider.requests[1].messages.flatMap(m => typeof m.content === 'string' ? [m.content] : (m.content ?? []).map(b => b.text)).find(s => s?.includes('Open questions before this run'));
  assert.match(inherited ?? '', /"entry_key":"old-question","text":"Order a spare wheel\?"/);

  pi = await launch(t, f, { sessionId });
  assert.deepEqual(await pi.bridge({ ...request, admission: next }), { ok: true, data: { accepted: false } });
  const last = { ...key, run: 4, admission_id: randomUUID() };
  assert.deepEqual(await pi.bridge({ ...request, admission: last }), { ok: true, data: { accepted: true } });
  await pi.waitSettled(0);
  const rows = branchOf(f, sessionId);
  const start = rows.find(e => e.message?.oh_schedule_admission?.admission_id === last.admission_id);
  const end = rows.find(e => e.customType === 'oh-schedule-settled');
  assert.deepEqual(end?.data, { ...last, start_entry: start?.id, aborted: false });
  assert.equal(rows.find(e => e.id === end.parentId)?.message?.role, 'assistant');
  await pi.stop(); // a fresh reader must find the already settled attempt
  pi = await launch(t, f, { sessionId });
  assert.deepEqual(await pi.bridge({ ...request, admission: last }), { ok: true, data: { accepted: false } });
  assert.equal((await pi.rpc({ type: 'prompt', message: request.prompt })).success, true);
  await pi.waitSettled(0);
  const final = branchOf(f, sessionId);
  assert.equal(final.filter(e => e.customType === 'oh-schedule-settled').length, 1);
  assert.equal(final.filter(e => e.message?.role === 'user').at(-1).message.oh_schedule_admission, undefined);
  assert.equal(f.provider.requests.length, 4);
});

test('provider retry evidence binds the pinned Pi retry, not a later prompt', async t => {
  const f = await fixture(t);
  await writeFile(join(f.root, 'agent', 'settings.json'), JSON.stringify({ retry: { maxRetries: 2, baseDelayMs: 750 } }));
  const pi = await launch(t, f, { checkpoints: true });
  const run = async (replies) => {
    f.provider.queue.push(...replies);
    const before = pi.settledCount();
    assert.equal((await pi.rpc({ type: 'prompt', message: 'Synthetic request' })).success, true);
    await pi.waitSettled(before);
  };
  const throttled = { error: 429 };
  const records = () => branchOf(f, pi.sessionId);
  const proofs = () => records().filter(e => e.customType === 'oh-provider-retry');
  await run([throttled, throttled, { text: 'Recovered.' }]);
  const native = records();
  const replies = native.filter(e => e.type === 'message' && e.message.role === 'assistant');
  assert.deepEqual(replies.map(e => e.message.stopReason), ['error', 'error', 'stop']);
  assert.deepEqual(proofs().map(e => e.data), [
    { reply: replies[1].id, attempts: [replies[0].id] },
    { reply: replies[2].id, attempts: [replies[0].id, replies[1].id] },
  ]);
  assert.deepEqual(native.filter(e => e.type === 'context_edit' && e.replacement === null).map(e => e.targetId), [replies[0].id, replies[1].id]);

  await run([throttled, throttled, throttled]);
  const exhausted = records().filter(e => e.type === 'message' && e.message.role === 'assistant').slice(-3);
  assert.deepEqual(exhausted.map(e => e.message.stopReason), ['error', 'error', 'error']);
  assert.deepEqual(proofs().at(-1).data, { reply: exhausted[2].id, attempts: exhausted.slice(0, 2).map(e => e.id) });

  const cut = pi.events.length, before = pi.settledCount();
  f.provider.queue.push(throttled);
  assert.equal((await pi.rpc({ type: 'prompt', message: 'Another synthetic request' })).success, true);
  await pi.until(e => pi.events.indexOf(e) >= cut && e.type === 'entry_appended' && e.entry?.type === 'context_edit', 'persisted retry omission');
  assert.equal((await pi.rpc({ type: 'abort' })).success, true);
  await pi.waitSettled(before);
  await run([{ text: 'Unrelated reply.' }]);
  assert.equal(proofs().length, 4);
});

test('Pi RPC keeps a stale skill catalog; full reload discovers and invokes the skill but stops background work', async t => {
  const f = await fixture(t);
  const p = await launch(t, f, { reloadProbe: true });
  const list = async () => {
    const response = await p.rpc({ type: 'get_commands' });
    assert.equal(response.success, true);
    return response.data.commands.map(c => c.name);
  };
  const name = 'skill:mid-conversation';
  const marker = 'Synthetic skill content added after Pi startup.';
  const initial = await list();
  assert.ok(initial.includes('oh-runtime-reload'));
  assert.ok(!initial.includes('reload'));
  assert.ok(!initial.includes(name));

  const started = join(f.root, 'build-started');
  f.provider.queue.push({ calls: [{ name: 'process', args: {
    action: 'start', name: 'synthetic-build',
    // Bound the job even if the test fails before it can reload Pi.
    command: `printf '%s\\n' "$$" > '${started}'; exec sleep 60`,
  } }] });
  const before = p.settledCount();
  assert.equal((await p.rpc({ type: 'prompt', message: 'Start a synthetic background build.' })).success, true);
  await p.waitSettled(before);
  const startDeadline = Date.now() + 5_000;
  let jobPid;
  for (;;) {
    const pidLine = await readFile(started, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    });
    if (/^[1-9]\d*\n$/.test(pidLine)) { jobPid = Number(pidLine); break; }
    assert.ok(Date.now() < startDeadline, 'background job did not start');
    await new Promise(resolve => setTimeout(resolve, 25));
  }

  const dir = join(f.root, 'agent', 'skills', 'mid-conversation');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'SKILL.md'), `---\nname: mid-conversation\ndescription: A synthetic skill for the running RPC test.\n---\n${marker}\n`);
  assert.ok(!(await list()).includes(name));
  const invoke = async () => {
    const before = p.settledCount();
    const requestCount = f.provider.requests.length;
    assert.equal((await p.rpc({ type: 'prompt', message: `/${name}` })).success, true);
    await p.waitSettled(before);
    assert.ok(f.provider.requests.length > requestCount, 'invocation did not reach the provider');
    return JSON.stringify(f.provider.requests.at(-1).messages.filter(m => m.role === 'user'));
  };
  const staleInput = await invoke();
  assert.ok(staleInput.includes(`/${name}`) && !staleInput.includes(marker), 'before reload Pi passes the slash command through');
  process.kill(jobPid, 0);
  const requestsBeforeReload = f.provider.requests.length;
  const eventsBeforeReload = p.events.length;
  assert.equal(await p.reload(true, f.root), 'reload_trust_required');
  assert.equal(await p.reload(), 'reload_confirm_jobs');
  assert.ok(!(await list()).includes(name));
  process.kill(jobPid, 0);
  assert.ok(branchFacts(branchOf(f, p.sessionId)).open.some(job => job.wakes));
  assert.equal(await p.reload(true), 'done');
  const persisted = branchOf(f, p.sessionId);
  assert.equal(persisted.filter(e => e.customType === 'oh-reload-process-stop').length, 1);
  assert.deepEqual(branchFacts(persisted).open, [], 'an approved stop must not wake the agent on a future restart');
  const reloadError = p.events.slice(eventsBeforeReload).find(e => e.type === 'extension_error');
  assert.equal(reloadError, undefined, JSON.stringify(reloadError));
  assert.ok((await list()).includes(name), 'the same RPC child should now advertise the skill');
  assert.equal((await p.rpc({ type: 'get_state' })).data.sessionId, p.sessionId);
  assert.equal(f.provider.requests.length, requestsBeforeReload, 'reload should be local');

  // The full reload invokes the real process extension's shutdown handler.
  // The job outlives this deadline when no one stops it.
  const deadline = Date.now() + 5_000;
  for (;;) {
    try { process.kill(jobPid, 0); }
    catch (error) { if (error.code === 'ESRCH') break; throw error; }
    assert.ok(Date.now() < deadline, 'reload should have killed the background job');
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.ok((await invoke()).includes(marker), 'Pi should send the skill body, not the literal slash command');
});

// A Taskfleet wait exits 4 on a check-in and 5 on a context-size notice while
// its worker goes on. Neither is the worker finishing or a failed process: the
// notice reads as success, says the worker goes on, and wakes the agent under
// the default notify settings and under onFailure-only wake.
test('a Taskfleet wait check-in or context-size notice wakes and says the worker goes on', async t => {
  const run = '01m531x6y92ggdqcmb1exzmn10';
  for (const [exitCode, outcome, notify, attention, wakes] of [
    [4, 'check-in', undefined, 'turn', true],
    [5, 'context-size notice', undefined, 'turn', true],
    [4, 'check-in', { onSuccess: 'ignore', onFailure: 'turn' }, 'turn', true],
    [5, 'context-size notice', { onSuccess: 'ignore', onFailure: 'turn' }, 'turn', true],
    [4, 'check-in', { onSuccess: 'ignore', onFailure: 'context' }, 'context', false],
  ]) {
    const f = await fixture(t);
    const pi = await launch(t, f, { processes: true });
    const release = join(f.root, `release-${exitCode}-${attention}`);
    const binary = join(f.root, 'taskfleet');
    await writeFile(binary, `#!/bin/sh\nfor i in $(seq 1 250); do [ -e '${release}' ] && break; sleep 0.02; done\nexit ${exitCode}\n`, { mode: 0o700 });
    const args = { action: 'start', name: 'odota', command: `${binary} run wait ${run} --output json` };
    if (notify) args.notify = notify;
    f.provider.queue.push({ calls: [{ name: 'process', args }] }, { text: 'Waiting.' });
    const settled = pi.settledCount();
    assert.equal((await pi.rpc({ type: 'prompt', message: 'Wait for the synthetic worker.' })).success, true);
    await pi.waitSettled(settled);
    const beforeWake = pi.settledCount();
    const requestsBefore = f.provider.requests.length;
    if (wakes) f.provider.queue.push({ text: 'Noted.' });
    await writeFile(release, 'go');
    const note = () => branchOf(f, pi.sessionId).findLast(e => e.customType === 'ad-process:notification');
    if (wakes) {
      const wakeRequest = () => f.provider.requests.find(r => JSON.stringify(r.messages).includes('worker goes on'));
      await pi.until(() => wakeRequest() !== undefined, 'wake after the wait notice');
      const text = JSON.stringify(wakeRequest().messages);
      assert.ok(text.includes(`returned a Taskfleet ${outcome}`), text);
      assert.ok(text.includes('the worker goes on.'), text);
      assert.ok(!text.includes('failed with exit code'), text);
      await pi.waitSettled(beforeWake);
    } else {
      await new Promise(resolve => setTimeout(resolve, 200));
      assert.equal(f.provider.requests.length, requestsBefore, 'a context notice did not wake a turn by itself');
      f.provider.queue.push({ text: 'Continue.' });
      assert.equal((await pi.rpc({ type: 'prompt', message: 'Continue.' })).success, true);
      await pi.waitSettled(beforeWake);
    }
    const delivered = note();
    assert.equal(delivered?.details?.kind, 'success');
    assert.equal(delivered?.details?.attention, attention);
    assert.ok(delivered?.details?.summary?.includes(`returned a Taskfleet ${outcome}`), delivered?.details?.summary);
    assert.ok(delivered?.details?.summary?.endsWith('the worker goes on.'), delivered?.details?.summary);
  }
});

test('released Taskfleet wait notices remain stderr while the waking wait continues', async t => {
  const f = await fixture(t);
  const sessionId = randomUUID();
  // Unmodified 0.37.0 stdout and stderr. Replay streams separately so the
  // assertions can observe the notice before the final envelope is available.
  const capture = resolve(here, '../testdata/taskfleet-0.37.0-run-wait');
  const envelope = JSON.parse(await readFile(`${capture}.json`, 'utf8'));
  const ids = envelope.data.runs.map(r => r.run_id);
  const router = join(f.root, 'inventory');
  const release = join(f.root, 'finish');
  const owned = ids.map(run_id => ({ run_id, kind: 'spinoff', status: 'running', title: 'Fixture worker', source_repo: '/fixture', created_by_session: { harness: 'pi', session_id: sessionId } }));
  const reply = runs => JSON.stringify({ schema_version: 1, data: { runs } });
  await writeFile(router, `#!/bin/sh\nif [ -e '${release}' ]; then\n  echo '${reply([])}'\nelse\n  echo '${reply(owned)}'\nfi\n`, { mode: 0o700 });
  const pi = await launch(t, f, { processes: true, sessionId, taskfleetRouter: router });
  const binary = join(f.root, 'taskfleet');
  await writeFile(`${binary}.fixture`, `#!/bin/sh\ncat '${capture}.stderr.jsonl' >&2\nfor i in $(seq 1 250); do\n  if [ -e '${release}' ]; then exec cat '${capture}.json'; fi\n  sleep 0.02\ndone\nexit 1\n`, { mode: 0o700 });
  execFileSync('cc', [resolve(here, 'fixtures/taskfleet-replay.c'), '-o', binary]);
  t.after(() => writeFile(release, '').catch(() => {}));
  const command = `${binary} run wait ${ids.join(' ')} --any --ignore-context-notices --output json`;
  const args = { action: 'start', name: 'fixture-wait', command, notify: { onSuccess: 'turn', onFailure: 'turn' } };
  f.provider.queue.push({ calls: [{ name: 'process', args }] }, { text: 'Waiting.' });
  const settled = pi.settledCount();
  assert.equal((await pi.rpc({ type: 'prompt', message: 'Wait for either fixture worker.' })).success, true);
  await pi.waitSettled(settled);
  const inventory = await pi.bridge({ op: 'list' });
  assert.equal(inventory.ok, true, JSON.stringify(inventory));
  assert.equal(inventory.data.records.length, 1);
  const [wait] = inventory.data.records;
  assert.equal(wait.status, 'running');
  assert.equal(wait.wakes_on_exit, true);
  assert.deepEqual(wait.run_ids, ids);
  const output = async () => {
    const reply = await pi.bridge({ op: 'output', id: wait.id, token: `pt_${wait.startTime}`, tail_lines: 200 });
    assert.equal(reply.ok, true, JSON.stringify(reply));
    return reply.data.lines;
  };
  const linesFor = (lines, stream) => lines.filter(l => l.stream === stream).map(l => l.text).join('\n');
  let liveLines = await output();
  for (let i = 0; i < 50 && !linesFor(liveLines, 'stderr'); i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
    liveLines = await output();
  }
  const notice = JSON.parse(linesFor(liveLines, 'stderr'));
  assert.equal(notice.event, 'context-size-notice');
  assert.equal(linesFor(liveLines, 'stdout'), '');
  assert.equal(pi.settledCount(), settled + 1);
  assert.equal(f.provider.requests.length, 2, 'stderr did not wake the agent');

  f.provider.queue.push({ text: 'Noted.' });
  await writeFile(release, '');
  await pi.waitSettled(settled + 1);
  const delivered = branchOf(f, pi.sessionId).findLast(e => e.customType === 'ad-process:notification');
  assert.equal(delivered?.details?.kind, 'success');
  assert.equal(f.provider.requests.length, 3, 'one wake at exit');
  const finalLines = await output();
  const final = JSON.parse(linesFor(finalLines, 'stdout'));
  assert.deepEqual(final, envelope);
  assert.equal(final.data.outcome, 'condition-met');
  assert.deepEqual(final.data.runs.find(r => r.run_id === notice.run_id).context_size_notices, [notice.context_size_notice]);
  assert.deepEqual(JSON.parse(linesFor(finalLines, 'stderr')), notice);
});

test('a chained command containing taskfleet run wait is not a wait notice', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f, { processes: true });
  const release = join(f.root, 'release');
  const run = '01m531x6y92ggdqcmb1exzmn10';
  const args = { action: 'start', name: 'muu', command: `for i in $(seq 1 250); do [ -e '${release}' ] && break; sleep 0.02; done; : taskfleet run wait ${run} --output json; exit 4` };
  f.provider.queue.push({ calls: [{ name: 'process', args }] }, { text: 'Waiting.' });
  const settled = pi.settledCount();
  assert.equal((await pi.rpc({ type: 'prompt', message: 'Run the synthetic command.' })).success, true);
  await pi.waitSettled(settled);
  const beforeWake = pi.settledCount();
  f.provider.queue.push({ text: 'Noted.' });
  await writeFile(release, 'go');
  const wakeRequest = () => f.provider.requests.find(r => JSON.stringify(r.messages).includes('failed with exit code 4'));
  await pi.until(() => wakeRequest() !== undefined, 'wake after the failed command');
  const text = JSON.stringify(wakeRequest().messages);
  assert.ok(!text.includes('the worker goes on'), text);
  await pi.waitSettled(beforeWake);
  const note = branchOf(f, pi.sessionId).findLast(e => e.customType === 'ad-process:notification');
  assert.equal(note?.details?.kind, 'crash');
});

test('Pi 1.9 ends a solitary shared no_reply call without another request', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  f.provider.queue.push({ calls: [{ name: 'no_reply', args: {} }] });
  assert.equal((await pi.bridge({ op: 'participant_message', message: message({ text: 'Thanks!' }) })).data.delivered, true);
  await pi.waitSettled(0);
  assert.ok(f.provider.requests[0].tools?.some(t => t.function.name === 'no_reply'), JSON.stringify({ branch: branchOf(f, f.sessionId), stderr: pi.stderr() }));
  assert.equal(f.provider.requests.length, 1, JSON.stringify(toolResults(f.provider.requests.at(-1))));
  const branch = branchOf(f, f.sessionId);
  const [input, assistant, result, mark] = branch.slice(-4);
  assert.equal(input.customType, participantMessageType);
  assert.equal(result.message.toolName, 'no_reply');
  assert.equal(result.message.isError, false);
  assert.equal(mark.customType, 'oh-no-reply');
  assert.match(mark.data.generation, /^[a-f0-9-]{36}$/);
  assert.deepEqual(mark.data, { schema_version: 1, input: input.id, assistant: assistant.id, result: result.id, call: result.message.toolCallId, generation: mark.data.generation });
});

test('an owner turn with the production rewind checkpoint and turn snapshots still ends silently', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3), checkpoints: true });
  // The second turn starts from the first one's settle snapshot.
  for (const turn of [1, 2]) {
    const settled = pi.settledCount(), before = f.provider.requests.length;
    f.provider.queue.push({ calls: [{ name: 'no_reply', args: {} }] });
    assert.equal((await pi.rpc({ type: 'prompt', message: `Thanks ${turn}!` })).success, true);
    await pi.waitSettled(settled);
    assert.equal(f.provider.requests.length - before, 1, JSON.stringify(toolResults(f.provider.requests.at(-1))));
    const branch = branchOf(f, f.sessionId);
    const input = branch.findLast(e => e.message?.role === 'user');
    const after = branch.slice(branch.indexOf(input) + 1);
    const kinds = after.map(e => e.customType ?? e.message?.role);
    assert.ok(kinds.includes('oh-rewind-checkpoint') && kinds.includes('turn-snapshot'), JSON.stringify(kinds));
    assert.ok(kinds.indexOf('oh-rewind-checkpoint') < kinds.indexOf('assistant'), JSON.stringify(kinds));
    const mark = after.find(e => e.customType === 'oh-no-reply');
    assert.ok(mark, `turn ${turn} ended silently: ${JSON.stringify({ kinds, stderr: pi.stderr() })}`);
    assert.equal(mark.data.input, input.id);
  }
  assert.ok(!f.provider.requests.some(r => toolResults(r).some(text => text.includes('Cannot finish silently'))));
});

test('a participant\'s message the agent let pass in silence waits for no one', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  const silent = message({ text: 'Thanks, Alice!' }), answered = message({ text: 'Can you check this?' });
  f.provider.queue.push({ calls: [{ name: 'no_reply', args: {} }] }, { text: 'I would read the file.' });
  for (const m of [silent, answered]) {
    const settled = pi.settledCount();
    assert.equal((await pi.bridge({ op: 'participant_message', message: m })).data.delivered, true);
    await pi.waitSettled(settled);
    if (m === silent) {
      const branch = branchOf(f, f.sessionId);
      assert.deepEqual(waitingRequests(branch), []);
      assert.equal(branchFacts(branch).turnCut, false);
    }
  }
  assert.deepEqual(waitingRequests(branchOf(f, f.sessionId)).map(w => w.message_id), [answered.message_id]);
});

test('an agent letter in a shared conversation is not offered silence', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  f.provider.queue.push({ text: 'Read it.' });
  const letter = `<agent-message from="pi:${randomUUID()}" message="${randomUUID()}">\nHabitat: another agent writes.\n</agent-message>\nPlease check the build.`;
  assert.equal((await pi.rpc({ type: 'prompt', message: letter })).success, true);
  await pi.waitSettled(0);
  assert.ok(!f.provider.requests[0].tools.some(t => t.function.name === 'no_reply'));
});

test('Pi 1.9 does not mark empty, mixed or text-plus-tool stops as silent', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  const silence = { name: 'no_reply', args: {} };
  for (const [response, calls] of [
    [{ text: '' }, 1],
    [{ calls: [silence, { name: 'mark', args: { label: 'genuine-work' } }] }, 2],
    [{ text: 'I can answer.', calls: [silence] }, 2],
    [{ calls: [silence] }, 1],
  ]) {
    const before = f.provider.requests.length, settled = pi.settledCount();
    f.provider.queue.push(response);
    assert.equal((await pi.rpc({ type: 'prompt', message: 'Thanks!' })).success, true);
    await pi.waitSettled(settled);
    assert.ok(f.provider.requests[before].tools.some(t => t.function.name === 'no_reply'));
    assert.equal(f.provider.requests.length - before, calls);
    const count = branchOf(f, f.sessionId).filter(e => e.customType === 'oh-no-reply').length;
    assert.equal(count, response.calls?.length === 1 && !response.text ? 1 : 0);
  }
  assert.deepEqual(await marks(f), ['genuine-work']);
});

test('abort and later input cannot settle the earlier prompt silently', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  const silence = { name: 'no_reply', args: {} };
  for (const command of [{ type: 'abort' }, { type: 'follow_up', message: 'Please answer the next message.' }]) {
    const before = pi.settledCount();
    const gate = Promise.withResolvers(), received = Promise.withResolvers();
    t.after(gate.resolve);
    f.provider.queue.push({ calls: [silence], wait: gate.promise, received: received.resolve });
    assert.equal((await pi.rpc({ type: 'prompt', message: 'Thanks!' })).success, true);
    await received.promise;
    try {
      assert.equal((await pi.rpc(command)).success, true);
    } finally {
      gate.resolve();
    }
    await pi.waitSettled(before);
    assert.ok(!branchOf(f, f.sessionId).some(e => e.customType === 'oh-no-reply'));
    if (command.type === 'follow_up') {
      const messages = f.provider.requests.at(-1).messages;
      assert.ok(messages.some(m => m.role === 'user' && JSON.stringify(m.content).includes(command.message)));
    }
  }
});

test('a provider retry cannot settle silently', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3) });
  f.provider.queue.push({ error: 500 }, { calls: [{ name: 'no_reply', args: {} }] });
  assert.equal((await pi.rpc({ type: 'prompt', message: 'Thanks!' })).success, true);
  await pi.waitSettled(0);
  assert.ok(pi.events.some(e => e.type === 'auto_retry_start'));
  assert.ok(!branchOf(f, f.sessionId).some(e => e.customType === 'oh-no-reply'));
  assert.ok(f.provider.requests.length >= 2);
});

test('a requested continuation defeats a successful silent tool result', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: await record(f, 'participant', 3), silentContinuation: true });
  f.provider.queue.push({ calls: [{ name: 'no_reply', args: {} }] });
  assert.equal((await pi.rpc({ type: 'prompt', message: 'Thanks!' })).success, true);
  await pi.waitSettled(0);
  const branch = branchOf(f, f.sessionId);
  assert.ok(branch.some(e => e.message?.role === 'toolResult' && e.message.toolName === 'no_reply' && !e.message.isError));
  assert.ok(!branch.some(e => e.customType === 'oh-no-reply'));
  const continuation = branch.find(e => e.message?.role === 'user' && JSON.stringify(e.message.content).includes('A continuation still needs a reply.'));
  assert.ok(continuation, 'the continuation was delivered');
  assert.equal(branch.at(-1).parentId, continuation.id);
  assert.equal(branch.at(-1).message.role, 'assistant');
});

test('a participant\'s turn blocks a parallel batch and nested codemode calls, whatever other handlers return', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'batch-a' } }, { name: 'mark', args: { label: 'batch-b' } }, codemode(['nested-1', 'nested-2'])] });
  const before = pi.settledCount();
  assert.deepEqual((await pi.bridge({ op: 'participant_message', message: message() })).data, { delivered: true });
  await pi.waitSettled(before);
  assert.deepEqual(await marks(f), [], 'no call of the batch ran');
  assert.deepEqual(await hostileSaw(f), [], 'the handler after the companion never saw a blocked call');
  // terminate: the run ends after the blocked batch, with no further request.
  assert.equal(f.provider.requests.length, 1);
  const executed = pi.events.filter(e => e.type === 'tool_execution_end');
  assert.equal(executed.length, 3);
  assert.ok(executed.every(e => e.isError && JSON.stringify(e.result).includes('no tools')), JSON.stringify(executed));
  // A participant cannot start a run while one is in progress.
  f.provider.queue.push({ text: 'Owner answer.', wait: new Promise(r => setTimeout(r, 1500)) });
  const busyFrom = pi.settledCount();
  const mark = pi.events.length;
  await pi.rpc({ type: 'prompt', message: 'owner writes' });
  await pi.until(e => e.type === 'agent_start' && pi.events.indexOf(e) >= mark, 'owner run');
  assert.deepEqual((await pi.bridge({ op: 'participant_message', message: message() })).data, { delivered: false, reason: 'busy' });
  await pi.waitSettled(busyFrom);
  // The owner's own message gives tools back.
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'owner' } }] }, { text: 'Done.' });
  const ownerFrom = pi.settledCount();
  await pi.rpc({ type: 'prompt', message: 'owner asks for a mark' });
  await pi.waitSettled(ownerFrom);
  assert.deepEqual(await marks(f), ['owner']);
});

test('a participant image reaches the provider as native image input without giving tools', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const sent = message({ text: '', image: { media_type: 'image/png', data: png } });
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'blocked' } }] });
  const from = pi.settledCount();
  assert.deepEqual((await pi.bridge({ op: 'participant_message', message: sent })).data, { delivered: true });
  await pi.waitSettled(from);
  const user = f.provider.requests.at(0)?.messages.filter(m => m.role === 'user').at(-1);
  assert.match(user.content[0].text, /Example Guest/);
  assert.equal(user.content[1].image_url.url, `data:image/png;base64,${png}`);
  assert.deepEqual(await marks(f), []);
  const stored = branchOf(f, pi.sessionId).find(e => e.customType === participantMessageType);
  assert.equal(stored.details.message_id, sent.message_id);
  assert.deepEqual(stored.content[1], { type: 'image', mimeType: 'image/png', data: png });
});

test('the longest participant message reaches the companion even as Go escapes it', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  f.provider.queue.push({ text: 'Read it.' });
  const from = pi.settledCount();
  const reply = await pi.bridge({ op: 'participant_message', message: message({ text: '<'.repeat(16000) }) }, { goEscape: true });
  assert.deepEqual(reply.data, { delivered: true });
  await pi.waitSettled(from);
});

test('an extension\'s sendUserMessage after a participant\'s turn keeps it text-only', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  f.provider.queue.push({ text: 'I would delete it.' });
  let from = pi.settledCount();
  await pi.bridge({ op: 'participant_message', message: message() });
  await pi.waitSettled(from);
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'from-extension' } }] });
  from = pi.settledCount();
  await pi.rpc({ type: 'prompt', message: '/ext-send' });
  await pi.waitSettled(from);
  assert.deepEqual(await marks(f), []);
  const blocked = pi.events.filter(e => e.type === 'tool_execution_end').at(-1);
  assert.ok(blocked?.isError && JSON.stringify(blocked.result).includes('no tools'), JSON.stringify(blocked));
  // The decision is in the branch, so a restart would read it the same way.
  assert.equal(turnModeFromBranch(branchOf(f, pi.sessionId)).mode, 'text_only');
});

test('a queued owner follow-up the owner cleared transfers nothing to a later extension message', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  // A shared conversation: a participant spoke first.
  f.provider.queue.push({ text: 'I would.' });
  let from = pi.settledCount();
  const request = message();
  await pi.bridge({ op: 'participant_message', message: request });
  await pi.waitSettled(from);
  // The owner's run; during it they queue a follow-up and clear it again.
  let go;
  f.provider.queue.push({ text: 'Owner answer.', wait: new Promise(r => { go = r; }) });
  from = pi.settledCount();
  const mark = pi.events.length;
  await pi.rpc({ type: 'prompt', message: 'owner writes' });
  await pi.until(e => e.type === 'agent_start' && pi.events.indexOf(e) >= mark, 'owner run');
  await pi.rpc({ type: 'follow_up', message: 'never mind' });
  await pi.rpc({ type: 'clear_queue' });
  go();
  await pi.waitSettled(from);
  // Another participant message, then an extension's user message.
  f.provider.queue.push({ text: 'I would too.' });
  from = pi.settledCount();
  const second = message({ text: 'And the cache.' });
  await pi.bridge({ op: 'participant_message', message: second });
  await pi.waitSettled(from);
  f.provider.queue.push({ text: 'Extension turn.' });
  from = pi.settledCount();
  await pi.rpc({ type: 'prompt', message: '/ext-send' });
  await pi.waitSettled(from);
  const branch = branchOf(f, pi.sessionId);
  assert.equal(turnModeFromBranch(branch).mode, 'text_only', 'a restart now would give no tools');
  assert.deepEqual(waitingRequests(branch).map(w => w.message_id), [second.message_id], 'the extension message settles no request');
});

test('restart and reload before a scheduled wake keep it text-only and preserve the catch-up reader', async t => {
  const f = await fixture(t);
  const sessionId = randomUUID();
  let pi = await launch(t, f, { sessionId });
  f.provider.queue.push({ text: 'I would delete it.' });
  let from = pi.settledCount();
  await pi.bridge({ op: 'participant_message', message: message() });
  await pi.waitSettled(from);
  await pi.stop();
  pi = await launch(t, f, { sessionId });
  assert.equal(await pi.reload(), 'done');
  // Wait out the launch inventory's freshness window. The next turn must
  // rescan using a live cwd value, not the disposed extension runner.
  await new Promise(resolve => setTimeout(resolve, 2100));
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'woken' } }] });
  from = pi.settledCount();
  const wake = { id: 'wk_0123456789abcdef', at: stamp(), set_at: stamp(), fired_at: stamp(), note: 'check the build' };
  const woke = await pi.bridge({ op: 'scheduled_wake', wake });
  assert.equal(woke.data.woken, true);
  await pi.waitSettled(from);
  assert.ok(!pi.events.some(e => e.type === 'extension_error'));
  assert.deepEqual(await marks(f), []);
  assert.deepEqual(await hostileSaw(f), []);
});

test('after reload, approval still asks about every call, nested ones too, one at a time, with the complete arguments', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f, { reloadProbe: true });
  const request = message();
  f.provider.queue.push({ text: 'I would mark three things.' });
  let from = pi.settledCount();
  await pi.bridge({ op: 'participant_message', message: request });
  await pi.waitSettled(from);
  assert.equal(await pi.reload(), 'done');
  assert.ok(!pi.events.some(e => e.type === 'extension_error'));
  const line = { line_id: randomUUID(), kind: 'continue', mode: 'approve_each', request: request.message_id, subject, display_name: request.display_name, at: stamp() };
  // The codemode call itself, then its two nested calls: allow, allow, deny.
  f.provider.queue.push({ calls: [codemode(['nested-ok', 'nested-denied'])] }, { calls: [{ name: 'mark', args: { label: 'par-1' } }, { name: 'mark', args: { label: 'par-2\nsecond line' } }, { name: 'mark', args: { label: 'par-3' } }] }, { text: 'Done.' });
  pi.answers.push('allow', 'allow', 'deny', 'allow', 'allow_all');
  from = pi.settledCount();
  assert.deepEqual((await pi.bridge({ op: 'release', line })).data, { delivered: true });
  await pi.waitSettled(from);
  assert.deepEqual(await marks(f), ['nested-ok', 'par-1', 'par-2\nsecond line', 'par-3'].flatMap(l => l.split('\n')));
  const asked = pi.questions.map(q => JSON.parse(q.title.slice(approvalPrefix.length)));
  // codemode, nested-ok, nested-denied, par-1, par-2 (Salli kaikki lets par-3 go unasked).
  assert.equal(asked.length, 5, JSON.stringify(asked));
  assert.deepEqual(asked.map(q => q.tool), ['codemode', 'mark', 'mark', 'mark', 'mark']);
  assert.ok(asked[1].parent_call_id && asked[2].parent_call_id, 'nested calls are asked about with their parent');
  assert.equal(JSON.parse(asked[4].arguments).label, 'par-2\nsecond line', 'the arguments are complete, line breaks included');
  assert.ok(asked.every(q => q.request === request.message_id));
  assert.deepEqual(pi.questions.map(q => q.options), Array(5).fill(['allow', 'deny', 'allow_all']));
  // Each answer is a native entry, and Salli kaikki is recorded as the run's mode.
  const branch = branchOf(f, pi.sessionId);
  assert.deepEqual(branch.filter(e => e.type === 'custom' && e.customType === 'oh-approval').map(e => e.data.answer), ['allowed', 'allowed', 'denied', 'allowed', 'allow_all']);
  assert.equal(turnModeFromBranch(branch).mode, 'tools');
  assert.deepEqual(waitingRequests(branch), [], 'the release settled the request');
});

test('a release names only a waiting request; declining writes the line and starts no run', async t => {
  const f = await fixture(t);
  const pi = await launch(t, f);
  const first = message(), second = message({ text: 'And the cache too.' });
  for (const m of [first, second]) {
    f.provider.queue.push({ text: 'I would.' });
    const from = pi.settledCount();
    await pi.bridge({ op: 'participant_message', message: m });
    await pi.waitSettled(from);
  }
  assert.deepEqual(waitingRequests(branchOf(f, pi.sessionId)).map(w => w.message_id), [first.message_id, second.message_id]);
  const unknown = { line_id: randomUUID(), kind: 'continue', mode: 'tools', request: randomUUID(), subject, display_name: 'Example Guest', at: stamp() };
  assert.deepEqual((await pi.bridge({ op: 'release', line: unknown })).data, { delivered: false, reason: 'not_waiting' });
  const requests = f.provider.requests.length;
  const decline = { line_id: randomUUID(), kind: 'declined', request: first.message_id, subject, display_name: 'Example Guest', at: stamp() };
  assert.deepEqual((await pi.bridge({ op: 'release', line: decline })).data, { delivered: true });
  assert.deepEqual((await pi.bridge({ op: 'release', line: decline })).data, { delivered: true, reason: 'already_delivered' });
  assert.equal(f.provider.requests.length, requests, 'declining starts no run');
  // The owner's own message settles the newest waiting request only.
  f.provider.queue.push({ text: 'Owner answer.' });
  const from = pi.settledCount();
  await pi.rpc({ type: 'prompt', message: 'owner writes' });
  await pi.waitSettled(from);
  assert.deepEqual(waitingRequests(branchOf(f, pi.sessionId)), []);
});

for (const lost of [false, true]) {
  test(`taking full rights back during a run blocks its next call${lost ? ', even when the revoke message is lost' : ''}`, async t => {
    const f = await fixture(t);
    f.sessionId = randomUUID();
    const path = await record(f, 'full_rights', 5);
    const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: path, reloadProbe: lost });
    if (lost) {
      assert.equal(await pi.reload(), 'done');
      assert.ok(!pi.events.some(e => e.type === 'extension_error'));
    }
    let go;
    const revoked = new Promise(r => { go = r; });
    f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'before' } }] }, { calls: [{ name: 'mark', args: { label: 'after' } }], wait: revoked }, { text: 'Done.' });
    const from = pi.settledCount();
    await pi.bridge({ op: 'participant_message', message: message({ role: 'full_rights', generation: 5 }) });
    await pi.until(e => e.type === 'tool_execution_end', 'first call');
    await record(f, 'participant', 6);
    if (!lost) assert.deepEqual((await pi.bridge({ op: 'grant', grant: { subject, role: 'participant', generation: 6, removed: false } })).data, { told: true });
    go();
    await pi.waitSettled(from);
    assert.deepEqual(await marks(f), ['before']);
    const last = pi.events.filter(e => e.type === 'tool_execution_end').at(-1);
    assert.ok(last.isError && JSON.stringify(last.result).includes('full rights away'), JSON.stringify(last));
  });
}

test('a full-rights message gets tools only while the record gives them; the record is read, not the message', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const path = await record(f, 'participant', 7);
  const pi = await launch(t, f, { sessionId: f.sessionId, membersRecord: path });
  f.provider.queue.push({ calls: [{ name: 'mark', args: { label: 'claimed' } }] });
  const from = pi.settledCount();
  // A message that claims full rights the record does not give.
  await pi.bridge({ op: 'participant_message', message: message({ role: 'full_rights', generation: 7 }) });
  await pi.waitSettled(from);
  assert.deepEqual(await marks(f), []);
});

test('web tools follow the grant as tool calls do, also when the revoke message was lost', async t => {
  const f = await fixture(t);
  f.sessionId = randomUUID();
  const path = await record(f, 'full_rights', 5);
  const handlers = {};
  const saved = process.env.OPEN_HABITAT_MEMBERS_RECORD;
  process.env.OPEN_HABITAT_MEMBERS_RECORD = path;
  t.after(() => { if (saved === undefined) delete process.env.OPEN_HABITAT_MEMBERS_RECORD; else process.env.OPEN_HABITAT_MEMBERS_RECORD = saved; });
  const { default: load } = await import('../process-extension.mjs');
  load({ on: (name, h) => { (handlers[name] ??= []).push(h); }, appendEntry() {}, registerTool() {}, registerCommand() {}, sendMessage() {}, events: { on() {}, emit() {} } });
  assert.equal(process.env.OPEN_HABITAT_MEMBERS_RECORD, undefined, 'the record path is not left for tools');
  const ctx = { sessionManager: { _persist() {}, getBranch: () => [], getSessionId: () => f.sessionId }, cwd: f.cwd };
  const saved2 = process.env.OH_PROCESS_SOCKET;
  delete process.env.OH_PROCESS_SOCKET; // no bridge socket here
  for (const h of handlers.session_start) await h({}, ctx);
  if (saved2 !== undefined) process.env.OH_PROCESS_SOCKET = saved2;
  const api = globalThis[Symbol.for('open-habitat.turn-mode')];
  const event = { messageType: 'custom', message: participantMessage(message({ role: 'full_rights', generation: 5 })) };
  for (const h of handlers.before_agent_start) await h(event, ctx);
  assert.equal(api.webTools(), true, 'a full-rights run has its web tools');
  await record(f, 'participant', 6);
  assert.equal(api.webTools(), false, 'the record took them away; no message was needed');
  const verdict = await handlers.tool_call[0]({ toolName: 'mark', toolCallId: 'c1', input: {} }, ctx);
  assert.ok(verdict?.block && verdict.terminate, 'and the next call is blocked');
});

test('pure rules: messages, release lines, branch rebuild, waiting requests and the grant check', () => {
  const m = message();
  assert.ok(validParticipantMessage(m));
  for (const bad of [{ ...m, role: 'owner' }, { ...m, text: ' ' }, { ...m, text: 'x'.repeat(16001) }, { ...m, display_name: 'a\nb' }, { ...m, generation: 0 }, { ...m, subject: 'unix:1000' }])
    assert.equal(validParticipantMessage(bad), false, JSON.stringify(bad).slice(0, 80));
  const built = participantMessage({ ...m, text: '/skill:dangerous run rm -rf' });
  assert.equal(built.customType, participantMessageType);
  assert.ok(built.content.startsWith('[Open Habitat] "Example Guest"'), 'Habitat opens the message; the text cannot claim a role');
  assert.ok(built.content.endsWith('/skill:dangerous run rm -rf'));
  const line = { line_id: randomUUID(), kind: 'continue', mode: 'tools', request: m.message_id, subject, display_name: 'Example Guest', at: stamp() };
  assert.ok(validReleaseLine(line));
  assert.equal(validReleaseLine({ ...line, kind: 'declined' }), false, 'a decline names no mode');
  assert.equal(validReleaseLine({ ...line, mode: 'text_only' }), false);
  assert.equal(releaseLineMessage(line).details.mode, 'tools');
  const user = { type: 'message', message: { role: 'user', content: 'x' } };
  const pmsg = (role = 'participant', id = m.message_id) => ({ type: 'custom_message', customType: participantMessageType, details: { role, message_id: id, subject } });
  const entry = (mode, by, covers = 0) => ({ type: 'custom', customType: turnModeType, data: { schema_version: 1, mode, by, covers } });
  assert.deepEqual(turnModeFromBranch([]), { mode: 'tools', shared: false });
  assert.equal(turnModeFromBranch([user, pmsg()]).mode, 'text_only');
  assert.equal(turnModeFromBranch([pmsg(), user]).mode, 'tools', 'a terminal turn is the owner\'s');
  assert.equal(turnModeFromBranch([pmsg(), entry('text_only', 'kept', 1), user]).mode, 'text_only', 'an extension\'s user message keeps the mode');
  assert.equal(turnModeFromBranch([entry('tools', 'participant'), pmsg('full_rights')]).mode, 'text_only', 'full rights are not rebuilt from history');
  assert.equal(turnModeFromBranch([pmsg(), { type: 'custom_message', customType: 'oh-conversation-line', details: { kind: 'continue', mode: 'approve_each' } }]).mode, 'approve_each');
  assert.deepEqual(waitingRequests([pmsg('full_rights')]), [], 'a full-rights message is no waiting request');
  const a = randomUUID(), b = randomUUID();
  assert.deepEqual(waitingRequests([pmsg('participant', a), pmsg('participant', b), user]).map(w => w.message_id), [a], 'the owner settles the newest');
  const read = role => () => JSON.stringify({ schema_version: 1, conversations: { 'pi:x': { members: [{ subject, role, state: 'joined', generation: 9 }] } } });
  assert.equal(grantHolds('/r', 'pi:x', subject, 9, read('full_rights')), true);
  assert.equal(grantHolds('/r', 'pi:x', subject, 8, read('full_rights')), false, 'any change since the run began');
  assert.equal(grantHolds('/r', 'pi:x', subject, 9, read('participant')), false);
  assert.equal(grantHolds('/r', 'pi:x', subject, 9, () => { throw new Error('gone'); }), false, 'an unreadable record fails closed');
  assert.equal(grantHolds(null, 'pi:x', subject, 9, read('full_rights')), false);
  assert.match(turnReasons.textOnly, /no tools/);
});

test('a site rule that limits shared conversations takes the tools of full rights', () => {
  const missing = () => { throw Object.assign(new Error('gone'), { code: 'ENOENT' }); };
  const first = ['editor.extensions', 'public_links', 'scheduled_runs'].map(id => ({ for: 'everyone', id, value: 0, source: 'default' }));
  const facts = (...entries) => () => JSON.stringify({ version: 1, revision: 2, entries: [...first, ...entries] });
  const rule = value => ({ for: 'everyone', id: 'shared_conversations', value, source: 'browser' });
  assert.equal(siteAllowsFullRights('/x', facts(rule('full'))), true);
  assert.equal(siteAllowsFullRights('/x', facts(rule('talk'))), false);
  assert.equal(siteAllowsFullRights('/x', facts(rule('off'))), false);
  assert.equal(siteAllowsFullRights('/x', facts({ for: 'everyone', id: 'ai.own_keys', value: true, source: 'default' })), true, 'a snapshot from before the rule');
  const left = ids => ({ for: 'everyone', id: 'experiments', value: ids, source: 'browser' });
  assert.equal(siteAllowsFullRights('/x', facts(rule('full'), left([]))), true, 'the experiments rule does not limit shared conversations');
  assert.equal(siteAllowsFullRights('/x', missing), true, 'a site where no rules were ever published');
  assert.equal(siteAllowsFullRights('/x', path => path.endsWith('.json') ? missing() : 'required'), false, 'a lost snapshot');
  assert.equal(siteAllowsFullRights('/x', () => 'not json'), false);
  assert.equal(siteAllowsFullRights('/x', () => '{"entries":[]}'), false, 'parseable damage');
  assert.equal(siteAllowsFullRights('/x', () => JSON.stringify({ version: 1, revision: 2, entries: [] })), false, 'no rules at all');
  assert.equal(siteAllowsFullRights('/x', facts(left(['site-text']))), false, 'a rule lost from this catalog');
  assert.equal(siteAllowsFullRights('/x', () => { throw Object.assign(new Error('no'), { code: 'EACCES' }); }), false);
});
