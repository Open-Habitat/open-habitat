// The site's AI rule at the start of a run, in the pinned Pi: the run ends
// before any provider request, the conversation says why, and a run that has
// started finishes even if the rule changes under it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { routeRule } from '../ai-rule-extension.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = resolve(here, 'node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');

test('a check that cannot run, or answers nonsense, refuses the run', async () => {
  const model = { provider: 'openai', id: 'example' };
  const run = (error, stdout) => (_file, args, options, done) => {
    assert.deepEqual(args, ['pi-turn-rule', '/* key owner */', 'openai', 'example']);
    assert.deepEqual(Object.keys(options.env), ['HOME']);
    done(error, stdout);
  };
  assert.equal(await routeRule(model, run(null, '{}')), undefined);
  assert.equal((await routeRule(model, run(null, '{"message":"Paused."}'))).message, 'Paused.');
  for (const failed of [
    await routeRule(model, run(new Error('ENOENT'), '')),
    await routeRule(model, run(null, 'not json')),
  ]) {
    assert.ok(failed.message);
    assert.deepEqual(failed.refusal, { provider: 'openai', model: 'example', reason: 'unavailable' });
  }
});

test('a single failed check is retried, and a Finnish person reads the refusal in Finnish', async () => {
  const model = { provider: 'openai', id: 'example' };
  let calls = 0;
  const flaky = (_file, _args, _options, done) => {
    calls++;
    if (calls === 1) return done(new Error('EAGAIN'), '');
    done(null, '{}');
  };
  assert.equal(await routeRule(model, flaky), undefined);
  assert.equal(calls, 2, 'the failed check was tried again before refusing');
  const source = (await readFile(resolve(here, '../ai-rule-extension.mjs'), 'utf8'))
    .replace("'/* language */'", "'fi'");
  const dir = await mkdtemp(join(tmpdir(), 'oh-air-fi-'));
  try {
    const file = join(dir, 'ai-rule-extension.mjs');
    await writeFile(file, source);
    const { routeRule: fiRule } = await import(pathToFileURL(file).href);
    const fail = (_file, _args, _options, done) => done(new Error('EAGAIN'), '');
    assert.match((await fiRule(model, fail)).message, /ei voinut tarkistaa sivuston sääntöjä/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a paused run asks no model, says why, and a started one finishes', async t => {
  const root = await mkdtemp(join(tmpdir(), 'oh-air-'));
  const rule = join(root, 'rule'), host = join(root, 'host');
  await writeFile(rule, '{}');
  // Stands in for the host binary: answers what the test last wrote.
  await writeFile(host, `#!/bin/sh\nexec /bin/cat ${rule}\n`, { mode: 0o700 });
  const source = await readFile(resolve(here, '../ai-rule-extension.mjs'), 'utf8');
  const extension = join(root, 'ai-rule-extension.mjs');
  await writeFile(extension, source.replace('/* host binary */', host));
  let requests = 0, onRequest;
  const server = http.createServer((req, res) => {
    req.resume().on('end', async () => {
      requests++;
      await onRequest?.();
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const chunk = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 0, model: 'fixture-model', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
      chunk({ role: 'assistant', content: 'Done.' }); chunk({}, 'stop');
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  await mkdir(join(root, 'work')); await mkdir(join(root, 'agent'));
  const sessionId = randomUUID(), sessions = join(root, 'sessions');
  const child = spawn(process.execPath, [cli, '--mode', 'rpc', '--provider', 'fixture', '--model', 'fixture-model', '--session-dir', sessions, '--session-id', sessionId,
    '--extension', join(here, 'fixtures/turn-modes/fixture.mjs'), '--extension', extension], {
    cwd: join(root, 'work'), stdio: ['pipe', 'pipe', 'inherit'],
    env: { HOME: root, PATH: '/usr/bin:/bin', PI_CODING_AGENT_DIR: join(root, 'agent'), PI_OFFLINE: '1', FIXTURE_URL: `http://127.0.0.1:${server.address().port}/v1`, MARK_FILE: join(root, 'marks') },
  });
  t.after(async () => { child.kill('SIGKILL'); await new Promise(r => child.once('close', r)); server.close(); await rm(root, { recursive: true, force: true }); });
  const events = []; let buffer = '', wake = () => {};
  child.stdout.on('data', c => {
    buffer += c;
    for (let n; (n = buffer.indexOf('\n')) >= 0; buffer = buffer.slice(n + 1)) { try { events.push(JSON.parse(buffer.slice(0, n))); } catch {} }
    wake();
  });
  const until = async predicate => { while (!predicate()) await new Promise(r => { wake = r; }); };
  const settled = () => events.filter(e => e.type === 'agent_settled').length;
  const prompt = async message => {
    const before = settled();
    child.stdin.write(JSON.stringify({ type: 'prompt', id: randomUUID(), message }) + '\n');
    await until(() => settled() > before);
  };
  const branch = () => readFileSync(join(sessions, readdirSync(sessions, { recursive: true }).map(String).find(n => n.endsWith('.jsonl'))), 'utf8').trim().split('\n').map(l => JSON.parse(l));

  // The rule narrows while the first run waits for its reply.
  onRequest = () => writeFile(rule, '{"message":"Paused by the site.","refusal":{"provider":"fixture","reason":"provider"}}');
  await prompt('First');
  onRequest = undefined;
  assert.equal(requests, 1);
  assert.equal(branch().findLast(e => e.message?.role === 'assistant').message.stopReason, 'stop');

  // An extension's own run is what the daemon cannot see coming.
  await prompt('/ext-send');
  assert.equal(requests, 1);
  const notice = branch().find(e => e.customType === 'oh-ai-rule');
  assert.equal(notice.content, 'Paused by the site.');
  assert.equal(notice.display, true);
  const entries = branch();
  const abort = entries.find(e => e.message?.role === 'assistant' && e.message.stopReason === 'aborted');
  assert.ok(abort, 'Pi saved the aborted reply after the refusal');
  assert.ok(entries.indexOf(abort) > entries.indexOf(notice), 'the aborted reply follows the refusal');

  await writeFile(rule, '{}');
  await prompt('Again');
  assert.equal(requests, 2);
  assert.equal(branch().findLast(e => e.message?.role === 'assistant').message.stopReason, 'stop');
});
