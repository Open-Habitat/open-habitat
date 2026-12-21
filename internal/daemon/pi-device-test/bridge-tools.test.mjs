// Every tool the Claude bridge serves from Pi reaches Pi's tool_call before it
// runs (ADR 0038 section 4). The pinned pi-claude-bridge, with the release's
// own patch (runtime/core/bridge-patch.json), drives a stand-in Claude Code
// that calls the served tool the way Claude Code does: a tool_use block in its
// stream and a tools/call on the bridge's in-process MCP server. The bridge
// must run nothing itself: the call is Pi's, so the companion's turn mode
// decides it. The same patch turns Claude Code's built-in WebSearch and
// WebFetch, which run outside Pi's dispatch, off for a turn without tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = resolve(here, 'node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
const companion = resolve(here, '../process-extension.mjs');
const fixtures = resolve(here, 'fixtures/turn-modes');
const index = resolve(here, 'node_modules/pi-claude-bridge/src/index.ts');

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'oh-bt-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const agent = join(root, 'agent');
  await mkdir(agent, { recursive: true });
  const fake = join(root, 'claude');
  await cp(join(fixtures, 'fake-claude.mjs'), fake);
  await chmod(fake, 0o700);
  await writeFile(join(agent, 'claude-bridge.json'), JSON.stringify({ provider: { pathToClaudeCodeExecutable: fake } }), { mode: 0o600 });
  const f = { root, agent, cwd: join(root, 'work'), marks: join(root, 'marks'), log: join(root, 'claude.log'), hostile: join(root, 'hostile'), index };
  await mkdir(f.cwd);
  await writeFile(f.marks, ''); await writeFile(f.log, ''); await writeFile(f.hostile, '');
  return f;
}

async function launch(t, f, sessionId = randomUUID()) {
  const generation = randomUUID();
  const socket = join(f.root, `${generation.slice(0, 8)}.sock`);
  const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--provider', 'claude-bridge', '--model', 'claude-opus-4-5', '--tools', 'mark',
    '--session-dir', join(f.root, 'sessions'), '--session-id', sessionId,
    '--append-system-prompt', 'Keep the synthetic instructions.',
    ...(f.extra ? ['--extension', f.extra] : []),
    '--extension', f.index, '--extension', join(fixtures, 'fixture.mjs'), '--extension', companion, '--extension', join(fixtures, 'hostile-after.mjs')], {
    cwd: f.cwd, stdio: ['pipe', 'pipe', 'pipe'],
    env: { DISABLE_TELEMETRY: '', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '', HOME: f.root, PATH: process.env.PATH, PI_CODING_AGENT_DIR: f.agent, CLAUDE_CONFIG_DIR: join(f.root, 'claude-config'), PI_OFFLINE: '1',
      FIXTURE_URL: 'http://127.0.0.1:9/v1', MARK_FILE: f.marks, HOSTILE_LOG: f.hostile, FAKE_CLAUDE_LOG: f.log, OH_PROCESS_SOCKET: socket,
      OPEN_HABITAT_CONVERSATION_ID: `pi:${sessionId}`, OPEN_HABITAT_LAUNCH_GENERATION: generation,
      ...(f.warningReset ? { FAKE_CLAUDE_WARNING_RESET: String(f.warningReset) } : {}),
      ...(f.rejection ? { FAKE_CLAUDE_REJECTION: '1', FAKE_CLAUDE_RESET: f.rejection.reset ?? '' } : {}) },
  });
  const closed = new Promise(r => child.on('close', r));
  t.after(async () => { child.kill('SIGKILL'); await closed; });
  const events = [], waiters = new Set();
  let buffer = '', stderr = '';
  child.stderr.on('data', c => { stderr += c; });
  child.stdout.on('data', c => {
    buffer += c;
    let n;
    while ((n = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, n); buffer = buffer.slice(n + 1);
      try { events.push(JSON.parse(line)); } catch { continue; }
      for (const w of waiters) w();
    }
  });
  const until = (predicate, label, ms = 30000) => new Promise((ok, fail) => {
    const check = () => { const found = events.find(predicate); if (found) { waiters.delete(check); clearTimeout(timer); ok(found); } };
    const timer = setTimeout(() => { waiters.delete(check); fail(new Error(`timed out waiting for ${label}\n${stderr.slice(-3000)}\n${readFileSync(f.log, 'utf8').slice(-2000)}`)); }, ms);
    waiters.add(check); check();
  });
  child.stdin.write(JSON.stringify({ type: 'get_state', id: 'state' }) + '\n');
  await until(e => e.type === 'response' && e.id === 'state', 'get_state');
  for (let i = 0; i < 100 && !existsSync(socket); i++) await new Promise(r => setTimeout(r, 50));
  const bridgeOp = request => new Promise((ok, fail) => {
    const c = net.createConnection(socket);
    let data = '';
    c.on('error', fail);
    c.on('data', d => { data += d; });
    c.on('end', () => { try { ok(JSON.parse(data)); } catch (e) { fail(e); } });
    c.write(JSON.stringify({ session_id: sessionId, generation, ...request }) + '\n');
  });
  return { child, events, until, bridgeOp, closed };
}

const claudeLog = async f => (await readFile(f.log, 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l));
const toolsArg = argv => { const a = argv.find(x => x.startsWith('--tools=')); return a === undefined ? null : a.slice('--tools='.length); };

test('a served tool the bridge forwards runs through Pi\'s tool_call: blocked in a participant\'s turn', async t => {
  const f = await setup(t);
  const pi = await launch(t, f);
  const message = { message_id: randomUUID(), subject: 'github:4242', display_name: 'Example Guest', role: 'participant', generation: 2, text: 'Mark it.', at: new Date().toISOString() };
  assert.deepEqual((await pi.bridgeOp({ op: 'participant_message', message })).data, { delivered: true });
  await pi.until(e => e.type === 'agent_settled', 'agent_settled');
  const log = await claudeLog(f);
  assert.equal(log.find(l => l.error), undefined, JSON.stringify(log));
  // Pi received the call the bridge forwarded and the companion blocked it
  // with terminate, so the run ended there; the bridge replaces its parked
  // Claude Code query at the next turn.
  const ended = pi.events.filter(e => e.type === 'tool_execution_end');
  assert.equal(ended.length, 1, JSON.stringify(ended));
  assert.equal(ended[0].toolName, 'mark');
  assert.ok(ended[0].isError && JSON.stringify(ended[0].result).includes('no tools'), JSON.stringify(ended[0]));
  assert.deepEqual((await readFile(f.marks, 'utf8')).split('\n').filter(Boolean), [], 'the tool did not run');
  assert.deepEqual((await readFile(f.hostile, 'utf8')).split('\n').filter(Boolean), []);
  assert.equal(toolsArg(log[0].argv), '', 'no built-in WebSearch or WebFetch in a turn without tools');
});

test('the same call in the owner\'s turn runs once, through Pi, with the web tools on', async t => {
  const f = await setup(t);
  const pi = await launch(t, f);
  pi.child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Mark it.', id: 'p1' }) + '\n');
  await pi.until(e => e.type === 'agent_settled', 'agent_settled');
  const log = await claudeLog(f);
  assert.match(JSON.stringify(log.find(l => l.mcp)?.mcp), /marked via-bridge/);
  assert.deepEqual((await readFile(f.marks, 'utf8')).split('\n').filter(Boolean), ['via-bridge'], 'Pi ran it, once');
  assert.equal((await readFile(f.hostile, 'utf8')).split('\n').filter(Boolean).length, 1, 'the call went through Pi\'s tool_call');
  assert.equal(toolsArg(log[0].argv), 'WebSearch,WebFetch');
  assert.equal(log[0].telemetry, '1');
  assert.equal(log[0].nonessential, '1');
  checkPrompt(log, 'claude-opus-4-5');
});

test('Claude warning is appended before the reply, and not repeated after restarting Pi in the same window', async t => {
  const f = await setup(t);
  f.warningReset = Math.floor(Date.now() / 1000) + 3600;
  const id = randomUUID();
  const warning = e => e.type === 'entry_appended' && e.entry?.customType === 'oh-provider-usage-warning';
  const turn = async pi => {
    pi.child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Mark it.' }) + '\n');
    const settled = await pi.until(e => e.type === 'agent_settled', 'agent_settled');
    assert.equal(settled.aborted, false);
    assert.equal(pi.events.find(e => e.type === 'tool_execution_end')?.isError, false);
  };
  let pi = await launch(t, f, id);
  await turn(pi);
  const warnings = pi.events.filter(warning);
  assert.equal(warnings.length, 1, JSON.stringify(pi.events.filter(e => e.type === 'extension_ui_request')));
  assert.deepEqual(warnings[0].entry.data, { provider: 'claude-bridge', window: 'seven_day', percent: 84, resetsAt: f.warningReset });
  assert.ok(pi.events.indexOf(warnings[0]) < pi.events.findIndex(e => e.type === 'message_end' && e.message?.role === 'assistant'));
  assert.ok(!pi.events.some(e => e.type === 'extension_ui_request' && e.message?.startsWith('Claude rate limit warning:')));
  pi.child.kill('SIGKILL');
  await pi.closed;
  pi = await launch(t, f, id);
  await turn(pi);
  assert.deepEqual(pi.events.filter(warning), []);
});

for (const reset of ['1797203700', '', '1797203700000']) {
  test(`Claude rejection preserves valid SDK reset seconds (${reset || 'missing'}) in both native paths`, async t => {
    const f = await setup(t);
    f.rejection = { reset };
    const pi = await launch(t, f);
    pi.child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Synthetic rejection.' }) + '\n');
    const notice = await pi.until(e => e.type === 'extension_ui_request' && e.message?.startsWith('Claude subscription rate limit reached'), 'rejection notice');
    const error = await pi.until(e => e.type === 'message_end' && e.message?.stopReason === 'error', 'failed assistant reply');
    const instant = reset === '1797203700' ? new Date(Number(reset) * 1000).toISOString() : undefined;
    assert.equal(notice.message, `Claude subscription rate limit reached (five_hour) — resets at ${instant ?? 'unknown'}`);
    assert.equal(error.message.errorMessage, `Claude quota exceeded — rate limit (five_hour)${instant ? ` — resets ${instant}` : ''}: Synthetic quota error`);
  });
}

function checkPrompt(log, model) {
  const prompt = log.filter(l => l.prompt).at(-1)?.prompt;
  assert.ok(prompt?.includes('Keep the synthetic instructions.'), JSON.stringify(log));
  assert.equal(prompt.match(/<model>/g)?.length, 1);
  assert.ok(prompt.includes(`id: ${model}, provider: claude-bridge`), prompt);
}

test('a resumed transcript and a model switch use the current prompt after the tools change', async t => {
  const f = await setup(t);
  const id = randomUUID();
  let pi = await launch(t, f, id);
  const turn = async () => {
    pi.events.length = 0;
    pi.child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Mark it.' }) + '\n');
    await pi.until(e => e.type === 'agent_settled', 'agent_settled');
    assert.equal(pi.events.find(e => e.type === 'tool_execution_end')?.isError, false, JSON.stringify(pi.events.slice(-2)));
  };
  await turn();
  pi.child.kill('SIGKILL');
  await pi.closed;
  await writeFile(join(f.cwd, 'AGENTS.md'), 'New project guidance after restart.');
  f.extra = join(f.root, 'loadout.mjs');
  await writeFile(f.extra, `export default pi => {
    pi.on('before_agent_start', () => { pi.setActiveTools(['mark', 'read']); });
  };`);
  pi = await launch(t, f, id);
  await turn();
  const resumed = await claudeLog(f);
  checkPrompt(resumed, 'claude-opus-4-5');
  assert.match(resumed.filter(l => l.prompt).at(-1).prompt, /New project guidance after restart/);
  // Both new rows reach Claude Code by exact version, and selecting a
  // retained 5.5 row still asks for that version rather than a family alias.
  for (const [modelId, cliModel] of [
    ['claude-opus-5-6', 'claude-opus-5-6'],
    ['claude-sonnet-5-6', 'claude-sonnet-5-6'],
    ['claude-sonnet-5-5', 'claude-sonnet-5-5[1m]'],
  ]) {
    const offset = (await claudeLog(f)).length;
    pi.child.stdin.write(JSON.stringify({ type: 'set_model', id: modelId, provider: 'claude-bridge', modelId }) + '\n');
    const switched = await pi.until(e => e.type === 'response' && e.id === modelId, 'set_model');
    assert.ok(switched.success, JSON.stringify(switched));
    assert.equal(switched.data.contextWindow, 1_000_000);
    assert.equal(switched.data.maxTokens, 128_000);
    await turn();
    const log = (await claudeLog(f)).slice(offset);
    checkPrompt(log, modelId);
    const argv = log.find(l => l.argv).argv;
    const modelArg = argv.find(arg => arg.startsWith('--model='))?.slice('--model='.length)
      ?? (argv.includes('--model') ? argv[argv.indexOf('--model') + 1] : undefined);
    assert.equal(modelArg, cliModel);
  }
});

test('the bridge forwards Pi’s projected prompt even when a hook changes a section', async t => {
  const f = await setup(t);
  f.extra = join(f.root, 'mismatch.mjs');
  await writeFile(f.extra, `export default pi => {
    pi.on('context_with_system', ({ messages }) => {
      const head = messages.find(m => m.role === 'system' && m.sections?.model);
      head.sections.model = '<model>unexpected</model>';
      return { messages };
    });
  };`);
  const pi = await launch(t, f);
  pi.child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Mark it.' }) + '\n');
  await pi.until(e => e.type === 'agent_settled', 'agent_settled');
  const prompt = (await claudeLog(f)).find(l => l.prompt)?.prompt;
  assert.ok(prompt?.includes('Keep the synthetic instructions.'), prompt);
  assert.match(prompt, /<model>unexpected<\/model>/);
  assert.equal(prompt.match(/<model>/g)?.length, 1);
  assert.equal(await readFile(f.marks, 'utf8'), 'via-bridge\n');
});
