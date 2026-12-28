// Executable proof for continued schedules, not product behaviour.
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
import { omitted, note } from './fixtures/schedule-memory.mjs';

const pathHere = relative => fileURLToPath(new URL(relative, import.meta.url));
const cli = pathHere('./node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
const proof = pathHere('./fixtures/schedule-memory.mjs');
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
  const sessions = join(root, 'sessions');
  const report = join(root, 'bridge.json');
  await Promise.all([cwd, agent, claude].map(p => mkdir(p)));
  const shutdown = [];
  t.after(async () => {
    for (const stop of shutdown.reverse()) await stop();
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
  if (auto) sm.appendCompaction(note, keep, 68_000);
  return { root, cwd, agent, claude, session: sm.getSessionFile(), report, shutdown };
}

function launch(f, extra) {
  const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-themes',
    '--session', f.session, '--provider', 'fixture', '--model', 'fixture-model', '--tools', 'mark', '--extension', proof,
    ...(extra.MEMORY_BRIDGE_PROOF ? ['--extension', pathHere('./fixtures/schedule-memory-bridge.ts')] : [])], {
    cwd: f.cwd, stdio: ['pipe', 'pipe', 'pipe'],
    env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: f.root, PI_CODING_AGENT_DIR: f.agent, CLAUDE_CONFIG_DIR: f.claude, PI_OFFLINE: '1', MEMORY_CLEAN: '1', ...extra },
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
  f.shutdown.push(async () => { child.kill('SIGKILL'); await closed; });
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
  return { frames, until, stderr: () => stderr, rpc: async command => {
    const request = String(++id);
    child.stdin.write(JSON.stringify({ ...command, id: request }) + '\n');
    const response = await until(e => e.type === 'response' && e.id === request);
    assert.equal(response.success, true, JSON.stringify(response) + stderr);
    return response;
  } };
}

async function settings(f, port = 9) {
  const model = { id: 'fixture-model', name: 'Fixture', reasoning: false, input: ['text'], contextWindow: 12_000, maxTokens: 2048,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
  await writeFile(join(f.agent, 'models.json'), JSON.stringify({ providers: { fixture: { api: 'openai-completions', baseUrl: `http://127.0.0.1:${port}/v1`, apiKey: 'fixture-key', models: [model] } } }));
  await writeFile(join(f.agent, 'settings.json'), JSON.stringify({ compaction: { enabled: true, reserveTokens: 2_000, keepRecentTokens: 1_000 } }));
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

test('Pi compacts automatically between a scheduled tool call and its final reply, retaining the note', { timeout: 20_000 }, async t => {
  const f = await fixture(t, true);
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    const finish = requests.length === 1 ? 'tool_calls' : 'stop';
    const delta = finish === 'tool_calls' ? { tool_calls: [{ index: 0, id: 'call_today', type: 'function', function: { name: 'mark', arguments: '{}' } }] }
      : { content: 'Day 4 report: blue drawer confirmed.' };
    if (process.env.OH_REPLY_DELAY_MS) await new Promise(resolve => setTimeout(resolve, Number(process.env.OH_REPLY_DELAY_MS)));
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const [chunk, reason] of [[delta, null], [{}, finish]]) {
      res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', model: 'fixture-model', choices: [{ index: 0, delta: chunk, finish_reason: reason }] })}\n\n`);
    }
    res.end('data: [DONE]\n\n');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  f.shutdown.push(() => { server.closeAllConnections(); server.close(); });
  await settings(f, server.address().port);
  const pi = launch(f, { MEMORY_AUTO: '1', MEMORY_TOOL_TEXT: liveResult });
  await pi.rpc({ type: 'prompt', message: scheduled });
  await pi.until(e => e.type === 'agent_settled');
  const structural = pi.frames.filter(e => ['tool_execution_end', 'compaction_start', 'compaction_end', 'agent_settled'].includes(e.type));
  assert.deepEqual(structural.map(e => e.type), ['tool_execution_end', 'compaction_start', 'compaction_end', 'agent_settled'], pi.stderr());
  assert.equal(structural[1].reason, 'threshold');
  assert.equal(structural[2].aborted, false, JSON.stringify(pi.frames.filter(e => ['compaction_end', 'extension_error'].includes(e.type))));
  assert.equal(structural[2].result?.details?.proof, 'automatic', JSON.stringify(pi.frames.filter(e => ['compaction_end', 'extension_error'].includes(e.type))));
  assert.equal(requests.length, 2, 'no extra model call for the fixture note');
  const [before, after] = requests.map(r => r.messages);
  assert.ok(before.some(m => m.content === recentReport), 'recent assistant words are unchanged before pressure');
  assert.ok(before.some(m => m.role === 'tool' && m.content === omitted));
  assert.doesNotMatch(JSON.stringify(requests), /OLD_SPOKE_DATA/);
  assert.doesNotMatch(JSON.stringify(after), /Day 3 report: waffle/);
  for (const messages of [before, after]) {
    assert.equal(JSON.stringify(messages).split(note).length, 2, 'exactly one copy of the note');
    assert.ok(messages.some(m => m.role === 'user' && (m.content === scheduled || m.content?.some?.(b => b.text === scheduled))));
    for (let i = 0; i < messages.length; i++) {
      const ids = messages[i].tool_calls?.map(c => c.id) ?? [];
      if (ids.length) assert.deepEqual(messages.slice(i + 1, i + 1 + ids.length).map(m => [m.role, m.tool_call_id]), ids.map(id => ['tool', id]));
    }
  }
  assert.ok(after.some(m => m.role === 'tool' && m.content === liveResult));
  assert.ok(pi.frames.some(e => e.type === 'message_end' && e.message?.content?.some?.(b => b.text === 'Day 4 report: blue drawer confirmed.')));
  const onDisk = await records(f.session);
  assert.ok(onDisk.some(e => e.message?.content?.some?.(b => b.text === recentReport)), 'unchanged raw history');
  assert.equal(onDisk.filter(e => e.type === 'compaction').length, 2);
  const reloaded = SessionManager.open(f.session).buildSessionContext().messages;
  assert.equal(JSON.stringify(reloaded).split(note).length, 2, 'the persisted note survives reload without the fixture hook');
  assert.doesNotMatch(JSON.stringify(reloaded), /OLD_SPOKE_DATA|Day 3 report: waffle/);
});
