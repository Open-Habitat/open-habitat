import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile, spawnSync} from 'node:child_process';
import {mkdtemp, mkdir, writeFile, readFile, rm, stat, chmod} from 'node:fs/promises';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import routes from '../../../runtime/core/providerregistry/routes.json' with {type:'json'};

const here = fileURLToPath(new URL('.', import.meta.url));
const pkg = resolve(here, 'node_modules/@earendil-works/pi-coding-agent');
const args = (action, selected = '') => ['--import', join(here, 'mock.mjs'), resolve(here, '../pi_models_helper.mjs'),
  join(pkg, 'dist/index.js'), join(pkg, 'package.json'), action, selected, JSON.stringify(routes.filter(r => r.key_shape))];
const options = (home, extra) => ({env: {HOME: home, PATH: process.env.PATH, PI_OFFLINE: '1',
  OH_BACKGROUND_POLICY: new URL('../background-model.mjs', import.meta.url).href, ...extra}, encoding: 'utf8', timeout: 12000});
function run(home, action, selected, extra) {
  const child = spawnSync(process.execPath, args(action, selected), options(home, extra));
  assert.equal(child.status, 0, child.stdout + child.stderr);
  return JSON.parse(child.stdout);
}

test('Claude sign-in initializes native Opus/medium, reads do not, and saved choices survive sign-in', async () => {
  const home = await mkdtemp(join(tmpdir(), 'claude-default-'));
  const dir = join(home, '.pi/agent');
  const path = join(dir, 'settings.json');
  try {
    await mkdir(dir, {recursive: true});
    const initial = {theme: 'dark', extensions: ['/synthetic/extension']};
    await writeFile(path, JSON.stringify(initial), {mode: 0o600});
    assert.equal(run(home, 'list').default_model, null);
    assert.deepEqual(JSON.parse(await readFile(path)), initial);
    const result = run(home, 'initialize-claude');
    assert.equal(result.default_provider, 'claude-bridge');
    assert.equal(result.default_model, 'claude-opus-5-6');
    assert.equal(result.background_models['claude-bridge'], 'claude-sonnet-5-6');
    for (const id of ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-opus-5-5', 'claude-sonnet-5-5']) {
      const model = result.models.find(m => m.provider === 'claude-bridge' && m.id === id);
      assert.equal(model?.context_window, 1_000_000, id);
    }
    assert.equal(result.default_thinking, 'medium');
    const initialized = JSON.parse(await readFile(path));
    assert.equal(initialized.theme, 'dark');
    assert.equal(initialized.openHabitat.defaultModel.managed, 'claude-opus-5-6');
    assert.equal(initialized.modelThinkingLevels['claude-bridge/claude-opus-5-6'], 'medium');
    assert.ok(initialized.extensions.includes('/synthetic/extension'));
    assert.ok(initialized.extensions.some(p => p.endsWith('/pi-claude-bridge/src/index.ts')));
    for (const saved of [initialized,
      {...initial, defaultProvider: 'claude-bridge', defaultModel: 'claude-opus-5-5', defaultThinkingLevel: 'high'},
      {...initial, defaultProvider: 'openai-codex', defaultModel: 'gpt-5.5', defaultThinkingLevel: 'off'},
      {...initial, defaultModel: 'custom-model'},
      {...initial, defaultProvider: 'anthropic'}]) {
      const bytes = JSON.stringify(saved);
      await writeFile(path, bytes);
      run(home, 'initialize-claude');
      assert.equal(await readFile(path, 'utf8'), bytes, 'saved choice must remain byte-for-byte unchanged');
    }
    await writeFile(path, JSON.stringify({...initial, defaultThinkingLevel: 'high'}));
    assert.equal(run(home, 'initialize-claude').default_thinking, 'high');
    await assert.rejects(readFile(join(home, '.claude/.credentials.json')), {code: 'ENOENT'});
  } finally { await rm(home, {recursive: true, force: true}); }
});

const previous = 'claude-opus-5-5';
const next = 'claude-opus-5-6';
const bridge = 'claude-bridge';
const pair = id => `${bridge}/${id}`;
const metadata = managed => ({defaultModel: {managed}, recap: {thinking: 'low'}});
const base = {
  theme: 'dark', defaultProvider: bridge, defaultModel: previous, defaultThinkingLevel: 'low',
  modelThinkingLevels: {[pair(previous)]: 'high', 'example/unrelated': 'medium'},
  enabledModels: ['example/*:off', pair(previous)],
};

async function account(t, initial) {
  const home = await mkdtemp(join(tmpdir(), 'claude-follow-'));
  t.after(() => rm(home, {recursive: true, force: true}));
  const path = join(home, '.pi/agent/settings.json');
  const cred = join(home, '.claude/.credentials.json');
  const supported = join(home, '.fixture-claude-models.json');
  await mkdir(join(home, '.pi/agent'), {recursive: true});
  await mkdir(join(home, '.claude'));
  await writeFile(path, JSON.stringify(initial), {mode: 0o600});
  await chmod(path, 0o640);
  await writeFile(cred, '{"claudeAiOauth":{"accessToken":"SYNTHETIC"}}', {mode: 0o600});
  await writeFile(supported, JSON.stringify([{value: 'opus', resolvedModel: next}, {value: 'claude-sonnet-5-6'}]));
  const {dev, ino, ctimeNs, mtimeNs} = await stat(cred, {bigint: true});
  const authorized = {OH_CLAUDE_DEFAULT_CREDENTIAL: `${dev}:${ino}:${ctimeNs}:${mtimeNs}`, OH_PI_PROVIDER: bridge,
    OH_CLAUDE_DEFAULT_SDK: join(here, 'node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs'),
    OH_CLAUDE_DEFAULT_BIN: join(here, 'fixtures/claude-catalog.mjs'), ANTHROPIC_API_KEY: 'must-not-inherit'};
  const request = async (action, selected, extra) => {
    try {
      const {stdout} = await promisify(execFile)(process.execPath, args(action, selected), options(home, {...authorized, ...extra}));
      return JSON.parse(stdout);
    } catch (error) {
      if (error.code === 1 && error.stdout) return JSON.parse(error.stdout);
      throw error;
    }
  };
  return {home, path, cred, supported, request, saved: async () => JSON.parse(await readFile(path, 'utf8'))};
}

test('concurrent starts record one move; undo is conditional and makes the old model personal', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  const otherChoices = new Map([
    [join(a.home, '.pi/agent/sessions/synthetic/history.jsonl'), JSON.stringify({type: 'model_change', provider: bridge, modelId: previous}) + '\n'],
    [join(a.home, 'project/.pi/settings.json'), JSON.stringify({defaultProvider: bridge, defaultModel: previous})],
    [join(a.home, '.local/state/open-habitat/schedules.json'), JSON.stringify({schedules: [{model: pair(previous)}]})],
  ]);
  for (const [file, contents] of otherChoices) {
    await mkdir(resolve(file, '..'), {recursive: true});
    await writeFile(file, contents, {mode: 0o600});
  }
  const responses = await Promise.all(Array.from({length: 4}, () => a.request('follow-default')));
  const notice = responses[0].default_update;
  assert.deepEqual(notice, {id: notice.id, kind: 'moved', from: previous, to: next, can_undo: true});
  for (const response of responses) {
    assert.equal(response.default_model, next);
    assert.equal(response.default_thinking, 'high');
    assert.deepEqual(response.default_update, notice);
  }
  const saved = await a.saved();
  assert.equal(saved.theme, base.theme);
  assert.deepEqual(saved.openHabitat.recap, metadata(previous).recap);
  assert.deepEqual(saved.enabledModels, [...base.enabledModels, pair(next)]);
  assert.deepEqual(saved.modelThinkingLevels, {...base.modelThinkingLevels, [pair(next)]: 'high'});
  assert.equal((await stat(a.path)).mode & 0o777, 0o640);
  const undo = await Promise.all([a.request('undo-default', notice.id), a.request('undo-default', notice.id)]);
  assert.equal(undo.filter(result => result.default_model === previous).length, 1);
  assert.equal(undo.filter(result => result.error === 'default_update_stale').length, 1);
  const after = await a.request('follow-default');
  assert.equal(after.default_model, previous);
  assert.equal(after.default_thinking, 'high');
  assert.equal(after.default_update, undefined);
  assert.deepEqual((await a.saved()).openHabitat.defaultModel, {dismissed: [next]});
  for (const [file, contents] of otherChoices) assert.equal(await readFile(file, 'utf8'), contents);
});

test('a legacy default can be adopted in one action without losing the list to a stale notice', async t => {
  const a = await account(t, base);
  // Match the native stale-field bug without touching the runtime: the old
  // manager may replace the whole list and map but must not restore a mark
  // or make a personally chosen default roll backwards or move again.
  const {SettingsManager} = await import(join(pkg, 'dist/core/settings-manager.js'));
  const running = SettingsManager.create(a.home, join(a.home, '.pi/agent'), {projectTrusted:false});
  const offer = (await a.request('follow-default')).default_update;
  assert.equal(offer.kind, 'offer');
  assert.deepEqual(await a.saved(), base);
  assert.equal((await a.request('accept-default', offer.id)).default_model, next);
  running.setEnabledModels([...base.enabledModels, 'example/late']);
  running.setModelThinkingLevel('example', 'late', 'low');
  await running.flush();
  assert.deepEqual(running.drainErrors(), []);
  const saved = await a.saved();
  assert.equal(saved.defaultModel, next);
  assert.equal(saved.openHabitat?.defaultModel, undefined);
  assert.equal(saved.modelThinkingLevels[pair(next)], undefined, 'proves the independent stale-native-field bug ran');
  const after = await a.request('follow-default');
  assert.equal(after.default_model, next);
  assert.equal(after.default_thinking, 'high');
  assert.equal(after.default_update, undefined);
  assert.equal((await a.request('accept-default', offer.id)).error, 'default_update_stale');
});

test('selecting the same default makes it personal; dismissing the offer persists', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  assert.equal((await a.request('select', previous)).default_model, previous);
  assert.equal((await a.saved()).openHabitat.defaultModel, undefined);
  const offer = (await a.request('follow-default')).default_update;
  assert.equal(offer.kind, 'offer');
  assert.equal((await a.request('dismiss-default', offer.id)).default_model, previous);
  assert.equal((await a.request('follow-default')).default_update, undefined);
  assert.deepEqual((await a.saved()).enabledModels, base.enabledModels);
});

test('a native change invalidates the mark, and a newer version is never followed backward', async t => {
  const a = await account(t, {...base, defaultModel: 'claude-opus-5-7', openHabitat: metadata(previous)});
  const fromNewer = await a.request('follow-default');
  assert.equal(fromNewer.default_model, 'claude-opus-5-7');
  assert.equal(fromNewer.default_update, undefined);
  assert.equal((await a.saved()).openHabitat.defaultModel, undefined);
  await writeFile(a.path, JSON.stringify({...await a.saved(), defaultProvider: 'anthropic', defaultModel: previous}));
  assert.equal((await a.request('follow-default')).default_update, undefined, 'different billing route');
  await writeFile(a.path, JSON.stringify({...await a.saved(), defaultProvider: bridge}));
  assert.equal((await a.request('follow-default')).default_update.kind, 'offer');
});

test('a failed replacement or changed credential leaves settings and the notice untouched', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  const original = await readFile(a.path, 'utf8');
  const failed = await a.request('follow-default', '', {MOCK_DEFAULT_RENAME_FAIL: '1'});
  assert.equal(failed.default_model, previous);
  assert.equal(failed.default_update, undefined);
  assert.equal(await readFile(a.path, 'utf8'), original);
  const moved = await a.request('follow-default');
  assert.equal(moved.default_model, next);
  const bytes = await readFile(a.path, 'utf8');
  assert.equal((await a.request('undo-default', moved.default_update.id, {MOCK_DEFAULT_RENAME_FAIL: '1'})).error, 'native_unavailable');
  assert.equal(await readFile(a.path, 'utf8'), bytes);
  await rm(a.cred);
  assert.equal((await a.request('undo-default', moved.default_update.id)).error, 'default_update_stale');
  assert.equal(await readFile(a.path, 'utf8'), bytes);
});

test('older or unavailable catalogs leave the managed default eligible for a later read', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  const bytes = await readFile(a.path, 'utf8');
  for (const [catalog, status] of [['old', 'native_cached'], ['error', 'unavailable']]) {
    const result = await a.request('follow-default', '', {MOCK_CLAUDE_CATALOG: catalog});
    assert.equal(result.catalog_status, status);
    assert.equal(result.default_model, previous);
    assert.equal(result.default_update, undefined);
    assert.equal(await readFile(a.path, 'utf8'), bytes);
  }
  assert.equal((await a.request('follow-default')).default_update.kind, 'moved');
});

test('neither a missing usable login nor an observed refusal can promote the default', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  const bytes = await readFile(a.path, 'utf8');
  for (const extra of [{OH_CLAUDE_DEFAULT_CREDENTIAL: ''}, {OH_CLAUDE_DEFAULT_REFUSED: JSON.stringify([next])}]) {
    const result = await a.request('follow-default', '', extra);
    assert.equal(result.default_model, previous);
    assert.equal(result.default_update, undefined);
    assert.equal(await readFile(a.path, 'utf8'), bytes);
  }
});

test('a bundled model without exact subscription availability cannot advance the default', async t => {
  const a = await account(t, {...base, openHabitat: metadata(previous)});
  const bytes = await readFile(a.path, 'utf8');
  for (const choices of [
    [{value: 'opus'}], [{value: 'opus[1m]', resolvedModel: `${next}[1m]`}], [{value: previous}],
    {models: [{value: next}], account: {}},
    {models: [{value: next}], account: {apiProvider: 'gateway', subscriptionType: 'enterprise'}},
    {models: [{value: next}], account: {apiProvider: 'firstParty', subscriptionType: 'pro', apiKeySource: 'ANTHROPIC_API_KEY'}},
  ]) {
    await writeFile(a.supported, JSON.stringify(choices));
    const result = await a.request('follow-default');
    assert.equal(result.default_model, previous);
    assert.equal(result.default_update, undefined);
    assert.equal(await readFile(a.path, 'utf8'), bytes);
  }
  await rm(a.supported); // No successful initialization response, not an empty catalog.
  assert.equal((await a.request('follow-default')).default_update, undefined);
  assert.equal(await readFile(a.path, 'utf8'), bytes);
  await writeFile(a.supported, JSON.stringify([{value: 'opus', resolvedModel: next}]));
  assert.equal((await a.request('follow-default')).default_update.kind, 'moved');
});

test('a later release can follow the newest exact model available to this subscription', async t => {
  const a = await account(t, {...base, defaultModel: next, openHabitat: metadata(next)});
  const future = 'claude-opus-77-0';
  await writeFile(a.supported, JSON.stringify([{value: 'opus', resolvedModel: future}]));
  const result = await a.request('follow-default', '', {MOCK_CLAUDE_CATALOG: 'future'});
  assert.equal(result.default_model, future);
  assert.equal(result.default_update.kind, 'moved');
  assert.equal(result.default_update.from, next);
  assert.equal(result.default_update.to, future);
});

test('accepting an offer does not overflow a full scoped model list', async t => {
  const enabledModels = Array.from({length: 200}, (_, index) => `example/model-${index}`);
  const a = await account(t, {...base, enabledModels});
  const offer = (await a.request('follow-default')).default_update;
  assert.equal(offer.kind, 'offer');
  assert.equal((await a.request('accept-default', offer.id)).default_model, next);
  assert.deepEqual((await a.saved()).enabledModels, enabledModels);
});

test('a thinking level already chosen for the target is not overwritten automatically', async t => {
  const levels = {...base.modelThinkingLevels, [pair(next)]: 'low'};
  const a = await account(t, {...base, enabledModels: ['claude-bridge/claude-opus-*'], modelThinkingLevels: levels, openHabitat: metadata(previous)});
  const offered = await a.request('follow-default');
  assert.equal(offered.default_model, previous);
  assert.equal(offered.default_update.kind, 'offer');
  assert.deepEqual((await a.saved()).modelThinkingLevels, levels);
  assert.equal((await a.request('accept-default', offered.default_update.id)).default_thinking, 'low');
  assert.deepEqual((await a.saved()).enabledModels, ['claude-bridge/claude-opus-*']);
  assert.deepEqual((await a.saved()).modelThinkingLevels, levels);
});
