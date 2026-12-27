import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolve} from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const pkg = resolve(here, 'node_modules/@earendil-works/pi-coding-agent');
const {SettingsManager} = await import(join(pkg, 'dist/index.js'));
const {resolveModelScopeFromModels} = await import(join(pkg, 'dist/core/model-resolver.js'));

async function homeFixture(t) {
  const home = await mkdtemp(join(tmpdir(), 'pi-model-list-'));
  t.after(() => rm(home, {recursive: true, force: true}));
  const dir = join(home, '.pi/agent');
  await mkdir(dir, {recursive: true});
  return {home, dir, file: join(dir, 'settings.json')};
}

test('a model list and its levels round trip through Pi settings in order', async t => {
  const {dir, file} = await homeFixture(t);
  await writeFile(file, JSON.stringify({theme: 'dark'}), {mode: 0o600});
  const writer = SettingsManager.create(dir, dir, {projectTrusted: false});
  assert.deepEqual(writer.drainErrors(), []);
  writer.setEnabledModels(['openai-codex/gpt-6.1-sol', 'claude-bridge/claude-opus-5-5']);
  writer.setModelThinkingLevel('openai-codex', 'gpt-6.1-sol', 'high');
  writer.setModelThinkingLevel('claude-bridge', 'claude-opus-5-5', 'low');
  await writer.flush();
  assert.deepEqual(writer.drainErrors(), []);

  const reader = SettingsManager.create(dir, dir, {projectTrusted: false});
  assert.deepEqual(reader.drainErrors(), []);
  assert.deepEqual(reader.getEnabledModels(), ['openai-codex/gpt-6.1-sol', 'claude-bridge/claude-opus-5-5']);
  assert.equal(reader.getModelThinkingLevel('openai-codex', 'gpt-6.1-sol'), 'high');
  assert.equal(reader.getModelThinkingLevel('claude-bridge', 'claude-opus-5-5'), 'low');
  assert.equal(reader.getGlobalSettings().theme, 'dark');

  const models = [
    {provider: 'claude-bridge', id: 'claude-opus-5-5', name: 'Opus'},
    {provider: 'openai-codex', id: 'gpt-6.1-sol', name: 'Sol'},
  ];
  const scoped = resolveModelScopeFromModels(reader.getEnabledModels(), models);
  assert.deepEqual(scoped.scopedModels.map(s => `${s.model.provider}/${s.model.id}`), [
    'openai-codex/gpt-6.1-sol',
    'claude-bridge/claude-opus-5-5',
  ]);
});

function helperInput(input) {
  return JSON.stringify({
    pair_pattern: '^([a-z0-9][a-z0-9._-]{0,39})/([A-Za-z0-9][A-Za-z0-9._:@/-]{0,159})$',
    providers: ['openai-codex', 'claude-bridge'],
    ...input,
  });
}

function runHelper(home, action, input) {
  const routes = [{provider: 'openai-codex', key_shape: 'sk', pattern: '^sk-[A-Za-z0-9_-]{20,200}$'}];
  return spawnSync(process.execPath, [
    '--import', join(here, 'mock.mjs'), resolve(here, '../pi_models_helper.mjs'),
    join(pkg, 'dist/index.js'), join(pkg, 'package.json'), action, '', JSON.stringify(routes),
  ], {
    input: input === undefined ? undefined : helperInput(input),
    env: {HOME: home, PATH: process.env.PATH, PI_OFFLINE: '1'}, encoding: 'utf8', timeout: 12000,
  });
}

test('the daemon list write keeps a concurrent Pi manager change and every setting', async t => {
  const {home, dir, file} = await homeFixture(t);
  await writeFile(file, JSON.stringify({
    theme: 'dark',
    modelThinkingLevels: {'openai-codex/foreign': 'high'},
  }), {mode: 0o600});
  const pi = SettingsManager.create(dir, dir, {projectTrusted: false});
  assert.deepEqual(pi.drainErrors(), []);
  pi.setTheme('light');
  pi.setModelThinkingLevel('openai-codex', 'other', 'low');
  await pi.flush();
  assert.deepEqual(pi.drainErrors(), []);

  const read = runHelper(home, 'model-list');
  assert.equal(read.status, 0, read.stdout);
  const revision = JSON.parse(read.stdout).model_list_revision;
  const child = runHelper(home, 'model-list-update', {
    revision,
    entries: [{provider: 'openai-codex', model: 'listed', thinking: 'medium'}],
  });
  assert.equal(child.stderr, '');
  assert.equal(child.status, 0, child.stdout);
  const output = JSON.parse(child.stdout);
  assert.equal(output.enabled_models[0], 'openai-codex/listed');
  assert.equal(output.model_thinking_levels['openai-codex/listed'], 'medium');
  assert.equal(output.model_thinking_levels['openai-codex/other'], 'low');
  assert.equal(output.model_thinking_levels['openai-codex/foreign'], 'high');

  const stored = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(stored.enabledModels, ['openai-codex/listed']);
  assert.equal(stored.theme, 'light');
  assert.equal(stored.modelThinkingLevels['openai-codex/foreign'], 'high');
  assert.equal(stored.modelThinkingLevels['openai-codex/listed'], 'medium');
  assert.equal(stored.modelThinkingLevels['openai-codex/other'], 'low');
});

test('a stale revision is refused without changing Pi settings', async t => {
  const {home, dir, file} = await homeFixture(t);
  await writeFile(file, JSON.stringify({
    enabledModels: ['openai-codex/listed'],
    modelThinkingLevels: {'openai-codex/listed': 'medium'},
  }), {mode: 0o600});
  const read = runHelper(home, 'model-list');
  const revision = JSON.parse(read.stdout).model_list_revision;
  const pi = SettingsManager.create(dir, dir, {projectTrusted: false});
  pi.setModelThinkingLevel('openai-codex', 'listed', 'high');
  await pi.flush();
  const before = await readFile(file, 'utf8');
  const stale = runHelper(home, 'model-list-update', {
    revision,
    entries: [{provider: 'openai-codex', model: 'listed', thinking: 'low'}],
  });
  assert.notEqual(stale.status, 0);
  assert.equal(JSON.parse(stale.stdout).error, 'model_list_stale');
  assert.equal(await readFile(file, 'utf8'), before);
});

test('restoring identical settings bytes does not revive an old revision', async t => {
  const {home, file} = await homeFixture(t);
  const original = JSON.stringify({
    enabledModels: ['openai-codex/one', 'openai-codex/two'],
    modelThinkingLevels: {'openai-codex/one': 'medium', 'openai-codex/two': 'high'},
  });
  await writeFile(file, original, {mode: 0o600});
  const read = runHelper(home, 'model-list');
  const revision = JSON.parse(read.stdout).model_list_revision;
  const edit = {revision, entries: [{provider: 'openai-codex', model: 'one', thinking: 'medium'}]};
  const removed = runHelper(home, 'model-list-update', edit);
  assert.equal(removed.status, 0, removed.stdout);
  // Another native writer adds the removed model back in the same position
  // and at the same level. The edit's original request must now be stale.
  await writeFile(file, original);
  const retry = runHelper(home, 'model-list-update', edit);
  assert.equal(JSON.parse(retry.stdout).error, 'model_list_stale');
  assert.equal(await readFile(file, 'utf8'), original);
});

function startHelper(home, action, input, extraArgs = [], extraEnv = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [
      '--import', join(here, 'mock.mjs'), ...extraArgs,
      resolve(here, '../pi_models_helper.mjs'),
      join(pkg, 'dist/index.js'), join(pkg, 'package.json'), action, '', JSON.stringify([{provider: 'openai-codex', key_shape: 'sk', pattern: '^sk-[A-Za-z0-9_-]{20,200}$'}]),
    ], {
      env: {HOME: home, PATH: process.env.PATH, PI_OFFLINE: '1', ...extraEnv},
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.stdin.end(helperInput(input));
    child.on('close', (status) => resolvePromise({status, stdout, stderr}));
  });
}

test('two first writes cannot both pass the empty revision check', async t => {
  const {home, dir, file} = await homeFixture(t);
  const barrier = await mkdtemp(join(tmpdir(), 'pi-model-list-race-'));
  t.after(() => rm(barrier, {recursive: true, force: true}));
  const preload = join(home, 'slow-first-write.mjs');
  await writeFile(preload, `import { registerHooks } from 'node:module';
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.endsWith('/pi-coding-agent/dist/core/settings-manager.js')) return result;
    const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
    return {...result, source: source + \`
import { readdirSync as __raceReaddir } from "node:fs";
{
  const __raceLock = FileSettingsStorage.prototype.withLock;
  FileSettingsStorage.prototype.withLock = function(scope, fn) {
    return __raceLock.call(this, scope, (current) => {
      const next = fn(current);
      const dir = process.env.RACE_BARRIER;
      if (dir && current === undefined && next !== undefined) {
        writeFileSync(dir + "/" + process.pid, "x");
        const until = Date.now() + 5000;
        while (Date.now() < until && __raceReaddir(dir).length < 2) {}
      }
      return next;
    });
  };
}
\`};
  },
});
`, {mode: 0o600});
  const read = runHelper(home, 'model-list');
  const revision = JSON.parse(read.stdout).model_list_revision;
  const args = ['--import', preload];
  const env = {RACE_BARRIER: barrier};
  const first = startHelper(home, 'model-list-update', {
    revision,
    entries: [{provider: 'openai-codex', model: 'gpt-99.2-sol', thinking: 'high'}],
  }, args, env);
  const second = startHelper(home, 'model-list-update', {
    revision,
    entries: [{provider: 'openai-codex', model: 'gpt-99.0-luna', thinking: 'low'}],
  }, args, env);
  const [a, b] = await Promise.all([first, second]);
  const outputs = [JSON.parse(a.stdout), JSON.parse(b.stdout)];
  assert.deepEqual([a.status, b.status].sort(), [0, 1], `${a.stdout} ${b.stdout} ${a.stderr} ${b.stderr}`);
  assert.deepEqual(outputs.filter((o) => o.error).map((o) => o.error), ['model_list_stale']);
  const stored = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(stored.enabledModels.length, 1);
});

test('a running Pi keeps unrelated settings but replaces the list and levels it loaded before the daemon wrote', async t => {
  const {home, dir, file} = await homeFixture(t);
  await writeFile(file, JSON.stringify({
    theme: 'dark',
    enabledModels: ['openai-codex/old'],
    modelThinkingLevels: {'openai-codex/foreign': 'high'},
  }), {mode: 0o600});
  const running = SettingsManager.create(dir, dir, {projectTrusted: false});
  assert.deepEqual(running.drainErrors(), []);

  const read = runHelper(home, 'model-list');
  const written = runHelper(home, 'model-list-update', {
    revision: JSON.parse(read.stdout).model_list_revision,
    entries: [{provider: 'openai-codex', model: 'listed', thinking: 'medium'}],
  });
  assert.equal(written.status, 0, written.stdout);

  running.setTheme('light');
  await running.flush();
  let stored = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(stored.enabledModels, ['openai-codex/listed']);
  assert.equal(stored.modelThinkingLevels['openai-codex/listed'], 'medium');
  assert.equal(stored.theme, 'light');

  running.setModelThinkingLevel('openai-codex', 'other', 'low');
  await running.flush();
  stored = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(stored.modelThinkingLevels['openai-codex/listed'], undefined);
  assert.equal(stored.modelThinkingLevels['openai-codex/other'], 'low');
  assert.deepEqual(stored.enabledModels, ['openai-codex/listed']);

  running.setEnabledModels(running.getEnabledModels());
  await running.flush();
  stored = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(stored.enabledModels, ['openai-codex/old']);
});
