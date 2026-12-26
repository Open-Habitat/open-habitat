// Probe: can Pi 1.11.0 leave old tool output out of a continued conversation?
// Self-contained, synthetic, loopback stubbed providers only.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile, copyFile, appendFile, readdir, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = existsSync(join(here, 'internal')) ? here : resolve(here, '../..');
const cliCandidates = [
  process.env.PI_BUNDLE,
  join(repo, 'runtime/core/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js'),
  join(repo, 'internal/daemon/pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js'),
].filter(Boolean);
const cli = cliCandidates.find(p => existsSync(p));
if (!cli) { console.error('Pi bundle not found; run scripts/prepare-pi-test-deps.sh or set PI_BUNDLE'); process.exit(2); }
const workRoot = process.argv[2] || await mkdtemp(join(tmpdir(), 'oh-cleanup-probe-'));
await mkdir(workRoot, { recursive: true });
const HEAVY = 45000;
const MARK = 'HEAVY_OUTPUT_';

// ---------------------------------------------------------------------------
// Synthetic baseline session: three daily heavy runs of a bicycle workshop.
// ---------------------------------------------------------------------------
async function generateBaseline(dir) {
  const home = join(dir, 'home'), cwd = join(dir, 'work'), agent = join(home, '.pi', 'agent'), sessions = join(home, 'sessions');
  for (const d of [cwd, agent, sessions]) await mkdir(d, { recursive: true });
  const requests = [], queue = [];
  const server = http.createServer((req, res) => {
    let data = ''; req.on('data', c => data += c); req.on('end', () => {
      const body = JSON.parse(data); requests.push(body);
      const reply = queue.shift() ?? { text: 'Done.' };
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const usage = { prompt_tokens: Math.ceil(JSON.stringify(body.messages).length / 4), completion_tokens: 80, total_tokens: 0 };
      usage.total_tokens = usage.prompt_tokens + usage.completion_tokens;
      const chunk = (delta, finish = null, extra = {}) => res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: finish === null && !delta ? [] : [{ index: 0, delta, finish_reason: finish }], ...extra })}\n\n`);
      if (reply.calls) {
        chunk({ role: 'assistant', tool_calls: reply.calls.map((c, i) => ({ index: i, id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) });
        chunk({}, 'tool_calls');
      } else {
        chunk({ role: 'assistant', content: reply.text });
        chunk({}, 'stop');
      }
      res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: [], usage })}\n\n`);
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/v1`;
  const ext = join(dir, 'fixture.mjs');
  await writeFile(ext, `export default function(pi){
  pi.registerProvider('fixture-completions', { baseUrl: process.env.FIXTURE_URL, api: 'openai-completions', apiKey: 'synthetic', authHeader: true,
    models: [{ id: 'fixture-model', name: 'fixture-model', reasoning: false, input: ['text'], cost: { input:0, output:0, cacheRead:0, cacheWrite:0 }, contextWindow: 200000, maxTokens: 4096 }] });
  pi.registerTool({ name:'heavy', label:'Heavy', description:'Return heavy synthetic output.',
    parameters:{type:'object',properties:{label:{type:'string'}},required:['label'],additionalProperties:false},
    async execute(_id,{label}){ const line='x'.repeat(120)+'\\n'; return { content:[{type:'text', text:'${MARK}'+label+'\\n'+line.repeat(Math.ceil(${HEAVY}/121))}], details:{} }; } });
}`);
  const batch = (day, letters) => ({ calls: letters.map(l => ({ id: `call_${day}_${l}`, name: 'heavy', args: { label: `run${day}_${l}` } })) });
  const pushRun = day => queue.push(batch(day, ['a', 'b']), batch(day, ['c', 'd']), { text: `Report for day ${day}: reviewed today's mail and open matters. Question Q${day}: order 49 bikes for day ${day}?` });
  pushRun(1); pushRun(2); queue.push({ text: 'Understood: the person confirmed 49 bikes instead of 46.' }); pushRun(3);
  const sessionFile = join(sessions, `baseline.jsonl`);
  const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--provider', 'fixture-completions', '--model', 'fixture-model', '--session', sessionFile,
    '--tools', 'heavy', '--no-skills', '--no-prompt-templates', '--no-context-files', '--extension', ext], {
    cwd, stdio: ['pipe', 'pipe', 'pipe'], env: { HOME: home, PATH: '/usr/bin:/bin', PI_CODING_AGENT_DIR: agent, PI_OFFLINE: '1', FIXTURE_URL: url },
  });
  const rpc = makeRpc(child);
  await rpc.ready();
  for (const text of ['Scheduled run 1: bike workshop morning review', 'Scheduled run 2: bike workshop morning review', 'Person: please use 49 bikes, not 46.', 'Scheduled run 3: bike workshop morning review']) {
    await rpc.prompt(text);
  }
  const stats = await rpc.call({ type: 'get_session_stats' });
  await rpc.close();
  server.close();
  return { path: sessionFile, cwd, stats: stats.data.contextUsage };
}

// ---------------------------------------------------------------------------
// RPC helper and scripted strict providers.
// ---------------------------------------------------------------------------
function makeRpc(child) {
  let buf = '', stderr = '';
  const events = [], waiters = new Set();
  child.stderr.on('data', c => { stderr += c; });
  child.stdout.on('data', c => {
    buf += c; let n;
    while ((n = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, n); buf = buf.slice(n + 1);
      let f; try { f = JSON.parse(line); } catch { continue; }
      events.push(f); for (const w of waiters) w();
    }
  });
  const until = (pred, label, ms = 30000) => new Promise((ok, fail) => {
    const check = () => { const f = events.find(pred); if (f) { waiters.delete(check); clearTimeout(t); ok(f); } };
    const t = setTimeout(() => { waiters.delete(check); fail(new Error(`timeout waiting for ${label}\n${stderr.slice(-2000)}`)); }, ms);
    waiters.add(check); check();
  });
  let seq = 0;
  const call = async cmd => {
    const id = `r${++seq}`; const start = Date.now();
    child.stdin.write(JSON.stringify({ ...cmd, id }) + '\n');
    const response = await until(e => e.type === 'response' && e.id === id, cmd.type);
    return { ...response, ms: Date.now() - start };
  };
  const settledCount = () => events.filter(e => e.type === 'agent_settled').length;
  const prompt = async (text, before = settledCount()) => {
    const response = await call({ type: 'prompt', message: text });
    if (!response.success) throw new Error(`prompt failed: ${JSON.stringify(response)}`);
    await until(() => settledCount() > before, 'agent_settled');
    return response;
  };
  const ready = async () => {
    for (let i = 0; i < 50; i++) {
      try { await call({ type: 'get_state' }); return; } catch { await new Promise(r => setTimeout(r, 100)); }
    }
    throw new Error('Pi RPC not ready\n' + stderr);
  };
  const close = async () => {
    child.stdin.end();
    await new Promise(r => { const t = setTimeout(() => { child.kill('SIGKILL'); r(); }, 3000); child.on('close', () => { clearTimeout(t); r(); }); });
  };
  return { child, call, prompt, ready, close, until, events, settledCount, stderr: () => stderr };
}

function estimate(body, api) {
  if (api === 'anthropic-messages') return Math.ceil((JSON.stringify(body.messages).length + JSON.stringify(body.system ?? '').length) / 4);
  if (api === 'openai-responses') return Math.ceil((JSON.stringify(body.input).length + JSON.stringify(body.instructions ?? '').length) / 4);
  return Math.ceil(JSON.stringify(body.messages).length / 4);
}
function validateCompletions(body) {
  const pending = new Set();
  for (const m of body.messages) {
    if (m.role === 'assistant') {
      if (pending.size) return `unanswered tool calls before assistant: ${[...pending].join(',')}`;
      for (const c of m.tool_calls ?? []) pending.add(c.id);
    } else if (m.role === 'tool') {
      if (!pending.has(m.tool_call_id)) return `orphan tool result ${m.tool_call_id}`;
      pending.delete(m.tool_call_id);
    } else if (pending.size) {
      return `unanswered tool calls before ${m.role}: ${[...pending].join(',')}`;
    }
  }
  return pending.size ? `unanswered tool calls at end: ${[...pending].join(',')}` : null;
}
function validateAnthropic(body) {
  const pending = new Set();
  for (const m of body.messages ?? []) {
    if (m.role === 'assistant') {
      if (pending.size) return `unanswered tool_use before assistant: ${[...pending].join(',')}`;
      for (const b of m.content ?? []) {
        if (b.type === 'thinking') {
          const match = /^Synthetic thought for ([0-9a-f]+)$/.exec(b.thinking ?? '');
          if (!match || b.signature !== `sig_synthetic_${match[1]}`) return `bad thinking signature for ${b.thinking}`;
        }
        if (b.type === 'tool_use') pending.add(b.id);
      }
    } else if (m.role === 'user') {
      const results = (m.content ?? []).filter(b => b.type === 'tool_result').map(b => b.tool_use_id);
      if (pending.size) {
        const got = new Set(results);
        if (![...pending].every(id => got.has(id)) || got.size !== pending.size) return `tool_result mismatch: expected ${[...pending].join(',')} got ${results.join(',')}`;
        pending.clear();
      } else if (results.length) {
        return `orphan tool_result ${results.join(',')}`;
      }
    } else if (pending.size) return `unanswered tool_use before ${m.role}`;
  }
  return pending.size ? `unanswered tool_use at end: ${[...pending].join(',')}` : null;
}
function validateResponses(body) {
  const pending = new Set();
  for (const item of body.input ?? []) {
    if (item.type === 'function_call' || item.type === 'custom_tool_call') {
      // A single assistant turn may issue several parallel calls before their outputs.
      pending.add(item.call_id);
    } else if (item.type === 'function_call_output' || item.type === 'custom_tool_call_output') {
      if (!pending.has(item.call_id)) return `orphan call output ${item.call_id}`;
      pending.delete(item.call_id);
    } else if (item.type === 'reasoning') {
      if (!item.encrypted_content) return 'reasoning item without encrypted_content';
      if (pending.size) return `unanswered call before reasoning: ${[...pending].join(',')}`;
    } else if (pending.size) {
      return `unanswered call before ${item.type ?? item.role}: ${[...pending].join(',')}`;
    }
  }
  return pending.size ? `unanswered call at end: ${[...pending].join(',')}` : null;
}

async function startProvider(api, initialQueue = []) {
  const queue = [...initialQueue], requests = [];
  const server = http.createServer((req, res) => {
    let data = ''; req.on('data', c => data += c); req.on('end', () => {
      const body = JSON.parse(data || '{}');
      const raw = JSON.stringify(body);
      const isSummary = raw.includes('conversation to summarize') || raw.includes('earlier context from an ongoing conversation') || raw.includes('<previous-summary>') || raw.includes('Turn prefix summarization');
      const validation = api === 'anthropic-messages' ? validateAnthropic(body) : api === 'openai-responses' ? validateResponses(body) : validateCompletions(body);
      requests.push({ api, path: req.url, body, bytes: data.length, validation, tokens: estimate(body, api), summary: isSummary });
      if (validation) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { type: 'invalid_request_error', message: validation } }));
        return;
      }
      const reply = isSummary ? { text: '## Goal\nSynthetic summary from Pi default compaction.' } : (queue.shift() ?? { text: `Day 4 report: reviewed mail and open matters. Question Q4: confirm 49 bikes?` });
      const inputTokens = estimate(body, api);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      if (api === 'openai-completions') {
        const usage = { prompt_tokens: inputTokens, completion_tokens: 90, total_tokens: inputTokens + 90 };
        const chunk = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
        if (reply.calls) {
          chunk({ role: 'assistant', tool_calls: reply.calls.map((c, i) => ({ index: i, id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) });
          chunk({}, 'tool_calls');
        } else {
          chunk({ role: 'assistant', content: reply.text });
          chunk({}, 'stop');
        }
        res.write(`data: ${JSON.stringify({ id: 'synthetic', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: [], usage })}\n\n`);
        res.end('data: [DONE]\n\n');
      } else if (api === 'anthropic-messages') {
        const message = { id: 'msg_probe', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: inputTokens, output_tokens: 1 } };
        const send = (event, obj) => res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...obj })}\n\n`);
        send('message_start', { message });
        send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
        send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: reply.text } });
        send('content_block_stop', { index: 0 });
        send('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 90 } });
        send('message_stop', {});
        res.end();
      } else {
        const text = reply.text; const item = { id: 'msg_probe', type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text, annotations: [], logprobs: [] }] };
        const response = { id: 'resp_probe', object: 'response', status: 'completed', model: body.model, output: [item], usage: { input_tokens: inputTokens, output_tokens: 90, total_tokens: inputTokens + 90, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } };
        const send = (event, obj) => res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...obj })}\n\n`);
        send('response.created', { response: { ...response, status: 'in_progress', output: [], usage: null } });
        send('response.output_item.added', { output_index: 0, item: { ...item, status: 'in_progress', content: [] } });
        send('response.output_text.delta', { item_id: 'msg_probe', output_index: 0, content_index: 0, delta: text, logprobs: [] });
        send('response.output_item.done', { output_index: 0, item });
        send('response.completed', { response });
        res.end();
      }
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/v1`, requests, queue, close: () => server.close() };
}

// ---------------------------------------------------------------------------
// Extension that registers synthetic providers/tool and performs a strategy.
// ---------------------------------------------------------------------------
function extensionSource() {
  return `
import { appendFileSync, readFileSync } from 'node:fs';
const mode = process.env.PROBE_MODE;
const log = (obj) => appendFileSync(process.env.PROBE_LOG, JSON.stringify(obj) + '\\n');
const HEAVY = ${HEAVY}, MARK = '${MARK}';
export default function(pi) {
  const base = process.env.PROBE_URL;
  const win = Number(process.env.PROBE_WINDOW || 200000);
  pi.registerProvider('fixture-completions', { baseUrl: base, api: 'openai-completions', apiKey: 'synthetic', authHeader: true,
    models: [{ id: 'fixture-model', name: 'fixture-model', reasoning: false, input: ['text'], cost: { input:0, output:0, cacheRead:0, cacheWrite:0 }, contextWindow: win, maxTokens: 4096 }] });
  pi.registerProvider('fixture-anthropic', { baseUrl: base, api: 'anthropic-messages', apiKey: 'synthetic', authHeader: true,
    models: [{ id: 'claude-fixture', name: 'claude-fixture', reasoning: true, input: ['text'], cost: { input:0, output:0, cacheRead:0, cacheWrite:0 }, contextWindow: win, maxTokens: 4096 }] });
  pi.registerProvider('fixture-openai', { baseUrl: base, api: 'openai-responses', apiKey: 'synthetic', authHeader: true,
    models: [{ id: 'gpt-fixture', name: 'gpt-fixture', reasoning: true, input: ['text'], cost: { input:0, output:0, cacheRead:0, cacheWrite:0 }, contextWindow: win, maxTokens: 4096 }] });
  pi.registerTool({ name:'heavy', label:'Heavy', description:'Return heavy synthetic output.',
    parameters:{type:'object',properties:{label:{type:'string'}},required:['label'],additionalProperties:false},
    async execute(_id,{label}){ const line='x'.repeat(120)+'\\n'; return { content:[{type:'text', text: MARK+label+'\\n'+line.repeat(Math.ceil(HEAVY/121))}], details:{} }; } });

  let cutoff = 0;
  const replacement = (target) => ({ content: [{ type: 'text', text: '[earlier tool output omitted from model context; entry ' + target + ' remains in history]' }] });

  function applyEdits(ctx) {
    const sm = ctx.sessionManager;
    const branch = sm.getBranch();
    const edited = new Set(branch.filter(e => e.type === 'context_edit').map(e => e.targetId));
    let appended = 0;
    for (const e of branch) {
      if (e.type !== 'message') continue;
      const role = e.message?.role;
      if (role === 'toolResult' && !edited.has(e.id)) {
        const repl = mode.includes('omit') ? null : replacement(e.id);
        sm.appendContextEdit(e.id, repl);
        appended++;
      } else if (mode.includes('pairs') && role === 'assistant' && e.message.content?.some(b => b.type === 'toolCall') && !edited.has(e.id)) {
        sm.appendContextEdit(e.id, null); appended++;
      }
    }
    log({ event: 'edits', mode, appended, hasAppendContextEdit: typeof sm.appendContextEdit === 'function' });
  }

  if (mode.startsWith('edit-session-start')) pi.on('session_start', (_e, ctx) => applyEdits(ctx));
  if (mode.startsWith('edit-before-agent')) pi.on('before_agent_start', (_e, ctx) => applyEdits(ctx));
  if (mode.startsWith('filter')) {
    pi.on('session_start', () => { cutoff = Date.now(); log({ event: 'cutoff', cutoff }); });
    pi.on('context', (event) => {
      const before = event.messages.length;
      let filtered = 0;
      const out = [];
      for (const m of event.messages) {
        if (m.role === 'toolResult' && m.timestamp < cutoff) {
          filtered++;
          if (mode.includes('omit')) continue;
          out.push({ ...m, content: [{ type: 'text', text: '[earlier tool output omitted from model context]' }] });
        } else out.push(m);
      }
      log({ event: 'context', before, filtered, after: out.length, timestamp: Date.now() });
      return filtered ? { messages: out } : undefined;
    });
  }

  if (mode.startsWith('compact')) {
    pi.on('session_before_compact', (event) => {
      const lines = [];
      const seen = new Set();
      const prev = event.preparation.previousSummary;
      if (prev) lines.push(prev);
      for (const e of event.branchEntries) {
        if (e.type !== 'message' || seen.has(e.id)) continue;
        const m = e.message; if (!m) continue;
        if (m.role === 'user') {
          const t = typeof m.content === 'string' ? m.content : m.content.filter(b => b.type === 'text').map(b => b.text).join('\\n');
          if (t.trim() && !t.trim().startsWith('<compaction')) { lines.push('[Person/Schedule] ' + t); seen.add(e.id); }
        } else if (m.role === 'assistant') {
          const t = m.content.filter(b => b.type === 'text').map(b => b.text).join('\\n');
          if (t.trim()) { lines.push('[Assistant] ' + t); seen.add(e.id); }
        }
      }
      const summary = 'Earlier conversation kept as text only; tool output and tool calls were omitted.\\n\\n' + lines.join('\\n\\n');
      log({ event: 'compaction', summaryChars: summary.length, entries: event.branchEntries.length, tokensBefore: event.preparation.tokensBefore });
      return { compaction: { summary, firstKeptEntryId: null, tokensBefore: event.preparation.tokensBefore, details: { probe: true } } };
    });
    pi.registerCommand('probe-compact', { description: 'compact now', handler: async (_args, ctx) => {
      ctx.compact({ onComplete: (r) => log({ event: 'compactComplete', r }), onError: (e) => log({ event: 'compactError', message: e.message }) });
    }});
  }
  if (mode.includes('branch')) pi.registerCommand('probe-branch', { description: 'branch', handler: async (args, ctx) => {
    const result = await ctx.navigateTree(args.trim(), { summarize: false });
    log({ event: 'branched', args: args.trim(), result });
  }});
}`;
}

// ---------------------------------------------------------------------------
// Run one scenario.
// ---------------------------------------------------------------------------
function summarizeRequest(r, prev) {
  const core = r.api === 'anthropic-messages' ? r.body.messages : r.api === 'openai-responses' ? r.body.input : r.body.messages;
  const coreText = JSON.stringify(core);
  const rawOld = (coreText.match(/HEAVY_OUTPUT_run[123]_[a-d]/g) ?? []).length;
  const newRun = (coreText.match(/HEAVY_OUTPUT_run4_[a-z]/g) ?? []).length;
  const reasoningItems = r.api === 'openai-responses' ? core.filter(x => x.type === 'reasoning').length : 0;
  const thinkingBlocks = r.api === 'anthropic-messages' ? core.flatMap(m => m.content ?? []).filter(b => b.type === 'thinking').length : 0;
  let prefixStable = true, prefixAt = -1;
  if (prev) {
    const prevCore = prev.api === 'anthropic-messages' ? prev.body.messages : prev.api === 'openai-responses' ? prev.body.input : prev.body.messages;
    const n = Math.min(prevCore.length, core.length);
    for (let i = 0; i < n; i++) {
      if (JSON.stringify(prevCore[i]) !== JSON.stringify(core[i])) { prefixStable = false; prefixAt = i; break; }
    }
    if (prefixStable && core.length < prevCore.length) { prefixStable = false; prefixAt = core.length; }
    if (prev.api !== r.api || JSON.stringify(prev.body.tools ?? null) !== JSON.stringify(r.body.tools ?? null) || JSON.stringify(prev.body.system ?? prev.body.instructions ?? null) !== JSON.stringify(r.body.system ?? r.body.instructions ?? null)) {
      prefixStable = false; prefixAt = -2;
    }
  }
  return { api: r.api, path: r.path, bytes: r.bytes, tokens: r.tokens, validation: r.validation, summary: r.summary, oldHeavyOccurrences: rawOld, newRunHeavyOccurrences: newRun, reasoningItems, thinkingBlocks, coreCount: core.length, prefixStable, prefixAt };
}

async function scenario(name, opts, base) {
  const dir = join(workRoot, 'scenarios', name);
  await mkdir(dir, { recursive: true });
  const home = join(dir, 'home'), agent = join(home, '.pi', 'agent'), sessions = join(dir, 'sessions');
  for (const d of [agent, sessions, base.cwd]) await mkdir(d, { recursive: true });
  const sessionFile = join(sessions, 'probe.jsonl');
  await copyFile(base.path, sessionFile);
  const logFile = join(dir, 'probe.log');
  await writeFile(logFile, '');
  const ext = join(dir, 'probe-ext.mjs');
  await writeFile(ext, extensionSource());
  const provider = await startProvider(opts.api, opts.queue ?? []);
  const spawnPi = async (mode) => {
    const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--provider', opts.provider, '--model', opts.model,
      '--session', sessionFile, '--tools', 'heavy', '--no-skills', '--no-prompt-templates', '--no-context-files', '--extension', ext], {
      cwd: base.cwd, stdio: ['pipe', 'pipe', 'pipe'],
      env: { HOME: home, PATH: '/usr/bin:/bin', PI_CODING_AGENT_DIR: agent, PI_OFFLINE: '1', PROBE_URL: provider.url, PROBE_WINDOW: String(opts.window ?? 200000), PROBE_MODE: mode, PROBE_LOG: logFile },
    });
    const rpc = makeRpc(child);
    await rpc.ready();
    return { child, rpc };
  };
  let { child, rpc } = await spawnPi(opts.mode ?? 'none');
  const result = { name, mode: opts.mode ?? 'none', api: opts.api, window: opts.window ?? 200000 };
  try {
    result.started = true;
    if (opts.beforeAction) result.beforeAction = await opts.beforeAction({ rpc, sessionFile, child, provider });
    if (opts.compactFirst) {
      const c = await rpc.call({ type: 'compact' });
      result.compactCall = { success: c.success, ms: c.ms, error: c.error, data: c.data };
      if (c.success) {
        // wait compaction_end event too
        try { await rpc.until(e => e.type === 'compaction_end', 'compaction_end', 5000); } catch {}
      }
    }
    if (opts.branchTarget) {
      const before = rpc.events.length;
      await rpc.call({ type: 'prompt', message: `/probe-branch ${opts.branchTarget}` });
      // wait for log branched
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline) {
        const lines = (await readFile(logFile, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
        if (lines.some(l => l.event === 'branched')) break;
        await new Promise(r => setTimeout(r, 50));
      }
      result.branched = true;
    }
    if (opts.setModel) {
      const m = await rpc.call({ type: 'set_model', provider: opts.setModel.provider, modelId: opts.setModel.modelId });
      result.setModel = { success: m.success, error: m.error };
    }
    if (opts.beforePrompt) result.beforePrompt = await opts.beforePrompt({ rpc, sessionFile, child, provider });
    {
      const s = await rpc.call({ type: 'get_session_stats' });
      result.beforePromptContext = s.data?.contextUsage ?? null;
    }
    if (opts.prompt) {
      const replies = opts.day4Replies ?? [{ text: 'Day 4 report: reviewed mail and open matters. Question Q4: confirm 49 bikes?' }];
      provider.queue.push(...replies);
      const before = rpc.settledCount();
      const p = await rpc.prompt(opts.prompt, before);
      result.promptResponse = { success: p.success, disposition: p.data?.disposition, ms: p.ms };
    }
    if (opts.afterPrompt) result.afterPrompt = await opts.afterPrompt({ rpc, sessionFile, child, dir, logFile, provider });
    if (opts.compactAfterPrompt) {
      const c = await rpc.call({ type: 'compact' });
      result.compactAfterCall = { success: c.success, ms: c.ms, error: c.error, data: c.data };
      if (c.success) { try { await rpc.until(e => e.type === 'compaction_end', 'compaction_end_after', 5000); } catch {} }
    }
    if (opts.restartAfterPrompt) {
      const firstStats = await rpc.call({ type: 'get_session_stats' });
      result.firstPhaseContext = firstStats.data?.contextUsage ?? null;
      await rpc.close();
      result.firstPhaseRequestCount = provider.requests.length;
      ({ child, rpc } = await spawnPi(opts.restartAfterPrompt.mode));
      const pre = await rpc.call({ type: 'get_session_stats' });
      result.restartBeforePromptContext = pre.data?.contextUsage ?? null;
      provider.queue.push({ text: opts.restartAfterPrompt.reply ?? 'Day 5 report after restart.' });
      const before = rpc.settledCount();
      await rpc.prompt(opts.restartAfterPrompt.prompt ?? 'Scheduled run 5: bike workshop morning review', before);
      result.restarted = true;
    }
    const stats = await rpc.call({ type: 'get_session_stats' });
    result.contextUsage = stats.data?.contextUsage ?? stats.data?.contextUsage;
    result.stats = stats.data ? { contextUsage: stats.data.contextUsage, tokens: stats.data.tokens } : null;
    result.requests = provider.requests.map((r, i) => ({ ...summarizeRequest(r, i ? provider.requests[i - 1] : null), phase: result.firstPhaseRequestCount !== undefined && i >= result.firstPhaseRequestCount ? 'restart' : 'first' }));
    result.providerRequestCount = provider.requests.length;
    result.session = await inspectSession(sessionFile);
    result.log = (await readFile(logFile, 'utf8')).trim().split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return { raw: l }; } });
  } catch (e) {
    result.error = String(e.message || e);
    result.stderr = rpc.stderr().slice(-1500);
    result.requests = provider.requests.map((r, i) => summarizeRequest(r, i ? provider.requests[i - 1] : null));
    result.session = await inspectSession(sessionFile).catch(() => null);
  } finally {
    await rpc.close().catch(() => {});
    provider.close();
  }
  return result;
}

async function inspectSession(sessionFile) {
  const raw = await readFile(sessionFile, 'utf8');
  const entries = raw.trim().split('\n').map(l => JSON.parse(l));
  const types = {}; for (const e of entries.slice(1)) types[e.type] = (types[e.type] ?? 0) + 1;
  const edits = entries.filter(e => e.type === 'context_edit');
  const compactions = entries.filter(e => e.type === 'compaction');
  return {
    bytes: raw.length,
    entries: entries.length - 1,
    types,
    contextEditCount: edits.length,
    contextEditNull: edits.filter(e => e.replacement === null).length,
    contextEditReplace: edits.filter(e => e.replacement !== null).length,
    compactionCount: compactions.length,
    rawOldHeavyOutputs: (raw.match(/HEAVY_OUTPUT_run[123]_[a-d]/g) ?? []).length ? new Set(raw.match(/HEAVY_OUTPUT_run[123]_[a-d]/g)).size : 0,
    rawNewHeavyOutputs: new Set(raw.match(/HEAVY_OUTPUT_run4_[a-z]/g) ?? []).size,
    lastEntry: (() => { const e = entries[entries.length - 1]; return { type: e.type, role: e.message?.role, summaryChars: e.summary?.length }; })(),
    compactionSummary: compactions.length ? compactions.at(-1).summary.slice(0, 500) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Build transformed sessions for Anthropic and OpenAI Responses thinking.
// ---------------------------------------------------------------------------
async function transformedBaseline(base, kind) {
  const raw = await readFile(base.path, 'utf8');
  const entries = raw.trim().split('\n').map(l => JSON.parse(l));
  const out = entries.map(e => {
    if (e.type === 'session') return { ...e, id: randomUUID() };
    if (e.type === 'model_change') return { ...e, provider: kind === 'anthropic' ? 'fixture-anthropic' : 'fixture-openai', modelId: kind === 'anthropic' ? 'claude-fixture' : 'gpt-fixture' };
    if (e.type !== 'message' || !e.message) return e;
    const m = e.message;
    if (kind === 'anthropic' && m.role === 'assistant') {
      const thinking = { type: 'thinking', thinking: `Synthetic thought for ${e.id}`, thinkingSignature: `sig_synthetic_${e.id}` };
      const content = m.content.map(b => b.type === 'toolCall' ? { ...b, id: b.id } : b);
      return { ...e, message: { ...m, provider: 'fixture-anthropic', api: 'anthropic-messages', model: 'claude-fixture', content: [thinking, ...content] } };
    }
    if (kind === 'responses' && m.role === 'assistant') {
      const signature = JSON.stringify({ type: 'reasoning', id: `rs_${e.id}`, summary: [{ type: 'summary_text', text: `Synthetic reasoning for ${e.id}` }], encrypted_content: `enc_${e.id}` });
      const thinking = { type: 'thinking', thinking: `Synthetic reasoning for ${e.id}`, thinkingSignature: signature };
      const content = m.content.map(b => {
        if (b.type !== 'toolCall') return b;
        const id = b.id.includes('|') ? b.id : `${b.id}|fc_${b.id}`;
        return { ...b, id };
      });
      return { ...e, message: { ...m, provider: 'fixture-openai', api: 'openai-responses', model: 'gpt-fixture', content: [thinking, ...content] } };
    }
    if (m.role === 'toolResult' && kind === 'responses' && !m.toolCallId.includes('|')) {
      return { ...e, message: { ...m, toolCallId: `${m.toolCallId}|fc_${m.toolCallId}` } };
    }
    return e;
  });
  const dir = join(workRoot, 'baselines', kind);
  await mkdir(dir, { recursive: true });
  const path = join(dir, 'baseline.jsonl');
  await writeFile(path, out.map(e => JSON.stringify(e)).join('\n') + '\n');
  return { ...base, path };
}

// ---------------------------------------------------------------------------
// Scenarios.
// ---------------------------------------------------------------------------
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const results = [];
const run = async (name, opts, base) => {
  if (only && !only.has(name)) return;
  process.stderr.write(`running ${name}...\n`);
  const r = await scenario(name, opts, base);
  results.push(r);
  await mkdir(join(workRoot, 'results'), { recursive: true });
  await writeFile(join(workRoot, 'results', 'probe-results.json'), JSON.stringify(results, null, 2));
  process.stderr.write(`  ${r.error ? 'ERROR ' + r.error : 'ok'} requests=${r.providerRequestCount} context=${JSON.stringify(r.contextUsage)} edits=${r.session?.contextEditCount} compactions=${r.session?.compactionCount} rawOld=${r.session?.rawOldHeavyOutputs}\n`);
};

const baseC = await generateBaseline(join(workRoot, 'baseline-completions'));
const baseA = await transformedBaseline(baseC, 'anthropic');
const baseR = await transformedBaseline(baseC, 'responses');
await mkdir(join(workRoot, 'results'), { recursive: true });
await writeFile(join(workRoot, 'results', 'baselines.json'), JSON.stringify({ completions: baseC, anthropic: baseA, responses: baseR }, null, 2));

const day4Replies = [
  { calls: [{ id: 'call_4_a', name: 'heavy', args: { label: 'run4_a' } }, { id: 'call_4_b', name: 'heavy', args: { label: 'run4_b' } }] },
  { calls: [{ id: 'call_4_c', name: 'heavy', args: { label: 'run4_c' } }] },
  { text: 'Day 4 report: reviewed mail and confirmed 49 bikes. Question Q4: delivery on Friday?' },
];
const PROMPT = 'Scheduled run 4: bike workshop morning review';

// Control and main candidates on completions.
await run('baseline', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'none', prompt: PROMPT, day4Replies }, baseC);
await run('edit-session-replace', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies }, baseC);
await run('edit-session-omit', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-omit', prompt: PROMPT, day4Replies }, baseC);
await run('edit-before-agent-replace', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-before-agent-replace', prompt: PROMPT, day4Replies }, baseC);
await run('edit-pairs-omit', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-omit-pairs', prompt: PROMPT, day4Replies }, baseC);
await run('filter-replace', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace', prompt: PROMPT, day4Replies }, baseC);
await run('filter-omit', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-omit', prompt: PROMPT, day4Replies }, baseC);
await run('compact-custom', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom', compactFirst: true, prompt: PROMPT, day4Replies }, baseC);

// Provider shape: Claude thinking signatures and GPT Responses reasoning items, same model.
await run('anthropic-baseline', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'none', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('anthropic-edit-replace', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('anthropic-edit-omit', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'edit-session-start-omit', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('anthropic-edit-omit-pairs', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'edit-session-start-omit-pairs', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('anthropic-filter-replace', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'filter-replace', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('anthropic-compact', { api: 'anthropic-messages', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'compact-custom', compactFirst: true, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for Claude.' }] }, baseA);
await run('responses-baseline', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'none', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);
await run('responses-edit-replace', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);
await run('responses-edit-omit', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'edit-session-start-omit', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);
await run('responses-edit-omit-pairs', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'edit-session-start-omit-pairs', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);
await run('responses-filter-replace', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'filter-replace', prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);
await run('responses-compact', { api: 'openai-responses', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'compact-custom', compactFirst: true, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report for GPT.' }] }, baseR);

// Model switches.
await run('switch-anthropic-to-completions-edit', { api: 'openai-completions', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'edit-session-start-replace', setModel: { provider: 'fixture-completions', modelId: 'fixture-model' }, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report after switch to GPT completions.' }] }, baseA);
await run('switch-responses-to-anthropic-edit', { api: 'anthropic-messages', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'edit-session-start-replace', setModel: { provider: 'fixture-anthropic', modelId: 'claude-fixture' }, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report after switch to Claude.' }] }, baseR);

// Auto-compaction threshold: raw projection triggers unless cleanup changes projection.
await run('edit-window100k', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace', window: 100000, prompt: PROMPT, day4Replies }, baseC);
await run('filter-window100k', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace', window: 100000, prompt: PROMPT, day4Replies }, baseC);
await run('compact-window100k', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom', window: 100000, compactFirst: true, prompt: PROMPT, day4Replies }, baseC);

// Branch before cleanup and model/restart survival.
const day3ReportId = (() => {
  const ls = readFileSync(baseC.path, 'utf8').trim().split('\n').map(JSON.parse);
  const text = m => typeof m.content === 'string' ? m.content : (m.content ?? []).filter(b => b.type === 'text').map(b => b.text).join('');
  return ls.filter(e => e.type === 'message' && e.message?.role === 'assistant' && text(e.message).startsWith('Report for day 3')).at(-1).id;
})();
await run('edit-branch-before', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace-derived-branch', branchTarget: day3ReportId, prompt: PROMPT, day4Replies }, baseC);
await run('compact-branch-before', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom-branch', compactFirst: true, branchTarget: day3ReportId, prompt: PROMPT, day4Replies }, baseC);
await run('filter-branch-before', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace-branch', branchTarget: day3ReportId, prompt: PROMPT, day4Replies }, baseC);

// Later compaction after cleanup.
await run('edit-later-compact', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies, compactAfterPrompt: true }, baseC);
await run('compact-later', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom', compactFirst: true, prompt: PROMPT, day4Replies, compactAfterPrompt: true }, baseC);
await run('filter-later-compact', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace', prompt: PROMPT, day4Replies, compactAfterPrompt: true }, baseC);

// Branch after cleanup (branch point is the day-4 user message, a child of cleanup entries).
const branchAfter = async ({ rpc, sessionFile, provider, logFile }) => {
  const ls = readFileSync(sessionFile, 'utf8').trim().split('\n').map(JSON.parse);
  const text = m => typeof m.content === 'string' ? m.content : (m.content ?? []).filter(b => b.type === 'text').map(b => b.text).join('');
  const id = ls.filter(e => e.type === 'message' && e.message?.role === 'user' && text(e.message).includes('Scheduled run 4')).at(-1).id;
  const beforeBranch = (await readFile(logFile, 'utf8')).trim().split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return {}; } }).filter(l => l.event === 'branched').length;
  await rpc.call({ type: 'prompt', message: `/probe-branch ${id}` });
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const lines = (await readFile(logFile, 'utf8')).trim().split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return {}; } });
    if (lines.filter(l => l.event === 'branched').length > beforeBranch) break;
    await new Promise(r => setTimeout(r, 50));
  }
  provider.queue.push({ text: 'Day 5 report after branching from the cleaned conversation.' });
  const before = rpc.settledCount();
  await rpc.prompt('Scheduled run 5: bike workshop morning review', before);
  return { branchedTo: id, day5: true };
};
await run('edit-branch-after', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace-branch', prompt: PROMPT, day4Replies, afterPrompt: branchAfter }, baseC);
await run('compact-branch-after', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom-branch', compactFirst: true, prompt: PROMPT, day4Replies, afterPrompt: branchAfter }, baseC);
await run('filter-branch-after', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace-branch', prompt: PROMPT, day4Replies, afterPrompt: branchAfter }, baseC);

// Restart after cleanup.
await run('restart-edit-persists', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies, restartAfterPrompt: { mode: 'none' } }, baseC);
await run('restart-edit-reclean', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'edit-session-start-replace', prompt: PROMPT, day4Replies, restartAfterPrompt: { mode: 'edit-session-start-replace' } }, baseC);
await run('restart-filter', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'filter-replace', prompt: PROMPT, day4Replies, restartAfterPrompt: { mode: 'filter-replace' } }, baseC);
await run('restart-compact', { api: 'openai-completions', provider: 'fixture-completions', model: 'fixture-model', mode: 'compact-custom', compactFirst: true, prompt: PROMPT, day4Replies, restartAfterPrompt: { mode: 'none' } }, baseC);

// Model switches for the non-persistent and compaction forms.
await run('switch-anthropic-to-completions-filter', { api: 'openai-completions', provider: 'fixture-anthropic', model: 'claude-fixture', mode: 'filter-replace', setModel: { provider: 'fixture-completions', modelId: 'fixture-model' }, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report after filter switch.' }] }, baseA);
await run('switch-responses-to-anthropic-compact', { api: 'anthropic-messages', provider: 'fixture-openai', model: 'gpt-fixture', mode: 'compact-custom', compactFirst: true, setModel: { provider: 'fixture-anthropic', modelId: 'claude-fixture' }, prompt: PROMPT, day4Replies: [{ text: 'Day 4 report after compaction switch.' }] }, baseR);

await writeFile(join(workRoot, 'results', 'probe-results.json'), JSON.stringify(results, null, 2));
console.log(`Results: ${join(workRoot, 'results', 'probe-results.json')}`);
for (const r of results) {
  const day4 = r.requests?.filter(q => q.phase === 'first' && !q.summary) ?? [];
  const summaries = r.requests?.filter(q => q.summary) ?? [];
  console.log([
    r.name.padEnd(46),
    r.error ? `ERROR ${r.error.slice(0, 60)}` : 'ok',
    `reqs=${r.providerRequestCount}`,
    `before=${r.beforePromptContext?.tokens ?? 'null'}`,
    `first=${day4[0]?.tokens ?? '-'}`,
    `oldOcc=${day4.map(q => q.oldHeavyOccurrences).join('/') || '-'}`,
    `summary=${summaries.map(q => String(q.tokens)).join('/') || '-'}`,
    `prefix=${day4.map(q => q.prefixStable ? 1 : 0).join('') || '-'}`,
    `val=${day4.some(q => q.validation) ? 'FAIL' : 'ok'}`,
    `edits=${r.session?.contextEditCount ?? 0}`,
    `comp=${r.session?.compactionCount ?? 0}`,
    `rawOld=${r.session?.rawOldHeavyOutputs ?? 0}`,
    `after=${r.contextUsage?.tokens ?? 'null'}`,
  ].join(' '));
}
