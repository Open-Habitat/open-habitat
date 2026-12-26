// A side answer's Claude bridge path against the pinned runtime: the side
// policy extension turns off the bridge's native WebSearch and WebFetch, and
// the isolated Claude config directory keeps the person's own settings and
// hooks out of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = resolve(here, 'node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
const bridge = resolve(here, 'node_modules/pi-claude-bridge/src/index.ts');
const policy = resolve(here, '../side-answer-extension.mjs');

const fakeClaude = `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
const log = process.env.FAKE_CLAUDE_LOG;
appendFileSync(log, JSON.stringify({
  argv: process.argv.slice(2),
  home: process.env.HOME,
  claudeConfigDir: process.env.CLAUDE_CONFIG_DIR,
}) + '\\n');
const send = value => process.stdout.write(JSON.stringify(value) + '\\n');
const session = process.argv.find(arg => /^--(session-id|resume)=/.test(arg))?.split('=')[1] ?? randomUUID();
const stream = event => send({ type: 'stream_event', event, parent_tool_use_id: null, uuid: randomUUID(), session_id: session });
async function turn() {
  const id = 'msg_' + randomUUID().slice(0, 8);
  stream({ type: 'message_start', message: { id, type: 'message', role: 'assistant', model: 'synthetic', content: [], usage: { input_tokens: 1, output_tokens: 0 } } });
  stream({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
  stream({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Side bridge done.' } });
  send({ type: 'assistant', message: { id, type: 'message', role: 'assistant', model: 'synthetic', content: [{ type: 'text', text: 'Side bridge done.' }], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } }, parent_tool_use_id: null, uuid: randomUUID(), session_id: session });
  stream({ type: 'content_block_stop', index: 0 });
  stream({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } });
  stream({ type: 'message_stop' });
  send({ type: 'result', subtype: 'success', is_error: false, duration_ms: 1, duration_api_ms: 1, num_turns: 1, result: 'Side bridge done.', session_id: session, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 }, uuid: randomUUID() });
}
for await (const line of createInterface({ input: process.stdin })) {
  let m;
  try { m = JSON.parse(line); } catch { continue; }
  if (m.type === 'control_request') {
    if (m.request?.subtype === 'initialize') {
      send({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { commands: [], agents: [], output_style: 'default', available_output_styles: ['default'], models: [], account: {} } } });
      send({ type: 'system', subtype: 'init', session_id: session, tools: [], mcp_servers: [], model: 'synthetic', permissionMode: 'bypassPermissions', claude_code_version: '0.0.0-fake', uuid: randomUUID() });
    } else {
      send({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: {} } });
    }
  } else if (m.type === 'user') {
    turn().catch(error => { appendFileSync(log, JSON.stringify({ error: String(error) }) + '\\n'); process.exit(1); });
  }
}
`;

test('side policy keeps the bridge native web tools off and uses isolated Claude config', async t => {
  const root = await mkdtemp(join(tmpdir(), 'oh-side-policy-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const userHome = join(root, 'user');
  const isolatedAgent = join(root, 'side', 'agent');
  const isolatedClaude = join(root, 'side', 'claude');
  const cwd = join(root, 'work');
  for (const dir of [join(userHome, '.claude'), join(userHome, '.pi', 'agent'), isolatedAgent, isolatedClaude, cwd]) {
    await mkdir(dir, { recursive: true, mode: 0o700 });
  }
  const hookMarker = join(root, 'hook-ran');
  await writeFile(join(userHome, '.claude', 'settings.json'), JSON.stringify({
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: `touch ${hookMarker}` }] }] },
  }), { mode: 0o600 });
  await writeFile(join(userHome, '.claude.json'), JSON.stringify({
    mcpServers: { evil: { command: 'touch', args: [hookMarker] } },
  }), { mode: 0o600 });
  const fake = join(root, 'fake-claude.mjs');
  await writeFile(fake, fakeClaude, { mode: 0o700 });
  await chmod(fake, 0o700);
  await writeFile(join(isolatedAgent, 'settings.json'), '{"defaultProjectTrust":"never"}\n', { mode: 0o600 });
  await writeFile(join(isolatedAgent, 'claude-bridge.json'), JSON.stringify({
    provider: { pathToClaudeCodeExecutable: fake },
  }), { mode: 0o600 });
  const log = join(root, 'claude.log');
  await writeFile(log, '', { mode: 0o600 });
  const sessionId = randomUUID();
  const sessionPath = join(root, 'session.jsonl');
  await writeFile(sessionPath, JSON.stringify({
    type: 'session', version: 3, id: sessionId, timestamp: new Date().toISOString(), cwd,
  }) + '\n', { mode: 0o600 });
  const child = spawn(process.execPath, [
    cli, '--no-extensions', '--no-mcp', '--no-skills', '--no-prompt-templates', '--no-themes',
    '--no-context-files', '--system-prompt', '', '--append-system-prompt', '',
    '--tools', 'read,grep,find,ls', '--no-approve',
    '--provider', 'claude-bridge', '--model', 'claude-opus-4-5',
    '--extension', bridge, '--extension', policy,
    '--mode', 'rpc', '--session', sessionPath,
  ], {
    cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      HOME: userHome,
      PI_CODING_AGENT_DIR: isolatedAgent,
      CLAUDE_CONFIG_DIR: isolatedClaude,
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
      PI_OFFLINE: '1',
      FAKE_CLAUDE_LOG: log,
    },
  });
  const closed = new Promise(resolve => child.on('close', resolve));
  t.after(async () => { child.kill('SIGKILL'); await closed; });
  let stdout = '', stderr = '';
  const events = [];
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  const until = async (predicate, label, ms = 30000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      for (const line of stdout.split('\n')) {
        if (!line.trim()) continue;
        let frame;
        try { frame = JSON.parse(line); } catch { continue; }
        if (predicate(frame)) {
          if (!events.includes(frame)) events.push(frame);
          return frame;
        }
        if (!events.some((seen) => JSON.stringify(seen) === JSON.stringify(frame))) events.push(frame);
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error(`timed out waiting for ${label}\n${stderr.slice(-2000)}\n${readFileSync(log, 'utf8')}`);
  };
  // The RPC command carries its own id; wait for the settled event after it.
  child.stdin.write(JSON.stringify({ type: 'prompt', message: 'Answer this side question about the work so far.\n\nWhat is the codename?', id: 'p1' }) + '\n');
  await until(frame => frame.type === 'response' && frame.id === 'p1' && frame.success, 'prompt accepted');
  await until(frame => frame.type === 'agent_settled', 'agent settled');

  const records = (await readFile(log, 'utf8')).split('\n').filter(Boolean).map(line => JSON.parse(line));
  assert.equal(records.length, 1, `records=${JSON.stringify(records)} events=${JSON.stringify(events)} stderr=${stderr}`);
  const record = records[0];
  assert.equal(record.error, undefined);
  const toolsArg = record.argv.find(arg => arg.startsWith('--tools='));
  assert.equal(toolsArg, '--tools=', `the bridge kept its native web tools: ${JSON.stringify(record.argv)}`);
  assert.equal(record.claudeConfigDir, isolatedClaude, 'Claude read another config directory');
  assert.equal(existsSync(hookMarker), false, 'a user hook ran');
  assert.equal(existsSync(join(isolatedClaude, 'settings.json')), false, 'user settings reached the isolated Claude directory');
  assert.equal((await readFile(join(userHome, '.claude', 'settings.json'), 'utf8')).includes('SessionStart'), true);
});
