// Invoked by the mapped-UID daemon with trusted Pi paths. Never print Pi errors or credentials.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const [entry, manifest, action, selected, rules] = process.argv.slice(-5);
const providers = JSON.parse(rules);
const storageCode = error => {
  for (let i = 0; error && i < 5; i++, error = error.cause) {
    if (error.code === 'EDQUOT' || error.code === 'ENOSPC') return error.code;
  }
};
const reportStorage = error => {
  const code = storageCode(error);
  if (code) process.stderr.write(code + '\n');
};
let rejection;
function modelListRevision(path, contents) {
  // Identical settings can return after another client undoes a write whose
  // reply we lost. Include the native file's write identity, not just its bytes.
  const stamp = contents === undefined ? 'absent' : (() => {
    const { dev, ino, ctimeNs, mtimeNs } = statSync(path, { bigint: true });
    return `${dev}:${ino}:${ctimeNs}:${mtimeNs}`;
  })();
  return createHash('sha256').update(stamp).update('\0').update(contents ?? '').digest('hex');
}
const parseModelSettings = contents => contents ? JSON.parse(contents.replace(/^\uFEFF/, '')) : {};
const thinkingLevels = ['off','minimal','low','medium','high','xhigh','max'];

// Keep patterns the browser cannot represent in the slot after the same
// number of distinct shown rows. Classify them from the locked native list,
// not from a snapshot read before acquiring Pi's lock.
function mergeModelListPatterns(previous, desired, input) {
  const pattern = new RegExp(input.pair_pattern);
  const providers = new Set(input.providers);
  const seen = new Set();
  const slots = Array.from({ length: desired.length + 1 }, () => []);
  for (const raw of previous) {
    const colon = typeof raw === 'string' ? raw.indexOf(':') : -1;
    const base = colon >= 0 ? raw.slice(0, colon) : '';
    const pair = base.includes('/') && thinkingLevels.includes(raw.slice(colon + 1)) ? base : raw;
    const match = typeof pair === 'string' ? pattern.exec(pair) : null;
    if (match && match[0] === pair && providers.has(match[1])) seen.add(pair);
    else slots[Math.min(seen.size, desired.length)].push(raw);
  }
  return desired.flatMap((pair, i) => [...slots[i], pair]).concat(slots[desired.length]);
}

async function modelListSettings() {
  const { FileSettingsStorage, SettingsManager } = await import(new URL('./core/settings-manager.js', pathToFileURL(entry)).href);
  const storage = new FileSettingsStorage(process.env.HOME, join(process.env.HOME, '.pi', 'agent'));
  const path = storage.globalSettingsPath;
  const reply = (saved, revision) => ({
    settings: SettingsManager.inMemory(saved, { projectTrusted: false }), revision,
  });
  if (action === 'model-list') {
    let contents, revision;
    storage.withLock('global', current => {
      contents = current;
      revision = modelListRevision(path, contents);
    });
    return reply(parseModelSettings(contents), revision);
  }
  const input = JSON.parse(readFileSync(0, 'utf8'));
  if (!input || !Array.isArray(input.entries) || input.entries.length < 1 || input.entries.length > 200 || typeof input.revision !== 'string' || !/^[0-9a-f]{64}$/.test(input.revision)) throw Error('input');
  const desired = new Map();
  for (const entry of input.entries) {
    if (!entry || typeof entry.provider !== 'string' || typeof entry.model !== 'string' || !thinkingLevels.includes(entry.thinking)) throw Error('input');
    const pair = entry.provider + '/' + entry.model;
    if (desired.has(pair)) throw Error('input');
    desired.set(pair, entry.thinking);
  }
  // Pi's withLock calls its callback before acquiring the lock for a missing
  // file. Lock first even on an empty account so two initial writes cannot
  // both pass the revision check.
  mkdirSync(dirname(path), { recursive: true });
  const release = storage.acquireLockSyncWithRetry(path);
  let saved, revision;
  try {
    let contents = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
    revision = modelListRevision(path, contents);
    if (revision !== input.revision) {
      rejection = 'model_list_stale';
      throw Error('stale');
    }
    saved = SettingsManager.migrateSettings(parseModelSettings(contents));
    const oldPatterns = Array.isArray(saved.enabledModels) ? saved.enabledModels : [];
    const enabledModels = mergeModelListPatterns(oldPatterns, [...desired.keys()], input);
    const modelThinkingLevels = { ...saved.modelThinkingLevels };
    const changed = JSON.stringify(oldPatterns) !== JSON.stringify(enabledModels) ||
      [...desired].some(([pair, level]) => modelThinkingLevels[pair] !== level);
    if (changed) {
      for (const [pair, level] of desired) modelThinkingLevels[pair] = level;
      saved = { ...saved, enabledModels, modelThinkingLevels };
      contents = JSON.stringify(saved, null, 2);
      writeFileSync(path, contents, 'utf8');
      revision = modelListRevision(path, contents);
    }
  } finally {
    release();
  }
  // Return this write's receipt. A reread could acknowledge someone else's
  // edit made after the lock was released as if it were the caller's own.
  return reply(saved, revision);
}

async function main() {
  if (JSON.parse(readFileSync(manifest, 'utf8')).version !== '1.11.0') throw Error('version');
  if (!['list', 'select', 'initialize-claude', 'schedule-default', 'worker-catalog', 'model-list', 'model-list-update'].includes(action)) throw Error('action');
  const { ModelRuntime, SettingsManager } = await import(pathToFileURL(entry).href);
  if (action === 'schedule-default') {
    const cwd = process.cwd();
    const dir = join(process.env.HOME, '.pi', 'agent');
    const { hasTrustRequiringProjectResources, ProjectTrustStore } = await import(new URL('./core/trust-manager.js', pathToFileURL(entry)).href);
    const approved = selected === 'approve';
    const denied = selected === 'deny';
    const either = selected === 'either';
    const hasProjectSettings = existsSync(join(cwd, '.pi', 'settings.json'));
    const needsTrust = !approved && !denied && !either && hasProjectSettings && hasTrustRequiringProjectResources(cwd);
    const trust = !approved && !denied && !either && hasProjectSettings ? new ProjectTrustStore(dir).get(cwd) : null;
    // Do not guess the answer to a project trust prompt or pick a different
    // account from a scoped list/automatic fallback. This read starts no Pi.
    const observe = projectTrusted => {
      const settings = SettingsManager.create(cwd, dir, { projectTrusted });
      for (const failure of settings.drainErrors()) { reportStorage(failure.error); throw Error('settings'); }
      return settings;
    };
    const projectTrusted = !denied && (approved || (trust ?? !needsTrust));
    const settings = observe(projectTrusted);
    const project = settings.getProjectSettings();
    const defaultSource = projectTrusted && (project.defaultProvider !== undefined || project.defaultModel !== undefined)
      ? (either ? 'native_default' : 'workspace_default') : 'person_default';
    // The list does not change which named model a schedule or worker starts
    // with: the caller passes the resolved pair explicitly.
    let unresolved = trust === null && needsTrust;
    // Taskfleet resolves trust from its source checkout, and may append a
    // flag not present in the resolver request. Without an explicit profile
    // flag, pin a default only if launch-directory trust cannot change it.
    if (either && hasProjectSettings) {
      const withoutProject = observe(false);
      unresolved ||= withoutProject.getDefaultProvider() !== settings.getDefaultProvider() ||
        withoutProject.getDefaultModel() !== settings.getDefaultModel();
    }
    const scheduleProvider = unresolved ? null : settings.getDefaultProvider() ?? null;
    const scheduleModel = unresolved ? null : settings.getDefaultModel() ?? null;
    const scheduleThinking = scheduleProvider && scheduleModel
      ? (settings.getModelThinkingLevel(scheduleProvider, scheduleModel) ?? settings.getDefaultThinkingLevel()) : undefined;
    process.stdout.write(JSON.stringify({ schema_version: 1, models: [],
      default_source: unresolved ? null : defaultSource,
      default_provider: scheduleProvider,
      default_model: scheduleModel,
      default_thinking: scheduleThinking }) + '\n');
    return;
  }
  // A stale request needs no catalog at all. Successful writes need it only
  // to decorate the receipt, so never hold Pi's settings lock for this work.
  const list = action === 'model-list-update' || action === 'model-list' ? await modelListSettings() : undefined;
  // Load Pi's native provider configuration and cached catalog, without refreshing
  // unrelated providers or executing their configured API-key resolvers.
  let catalogStatus = 'native_cached';
  let models = [];
  let bridgePath;
  const { getSupportedThinkingLevels } = await import(new URL('../../pi-ai/dist/models.js', pathToFileURL(entry)).href);
  try {
    const runtime = await ModelRuntime.create({ allowModelNetwork: false, refreshOnCreate: false,
      modelsPath: join(process.env.HOME, '.pi', 'agent', 'models.json') });
    const credentials = await runtime.listCredentials();
    // An API key's presence is enough: Pi's availability check resolves the
    // stored value, which would run a `!command` key or expand `$NAME`.
    for (const { provider } of providers) {
      if (credentials.some(c => c.providerId === provider && c.type === 'api_key'))
        models.push(...runtime.getModels(provider).filter(m => m.input?.includes('text')));
    }
    if (credentials.some(c => c.providerId === 'openai-codex' && c.type === 'oauth')) {
      const refreshed = await runtime.refresh({ allowNetwork: false, providers: ['openai-codex'] });
      if (!refreshed.errors?.has('openai-codex'))
        models.push(...(await runtime.getAvailable('openai-codex')).filter(m => m.provider === 'openai-codex' && m.input?.includes('text')));
    }
    // The Google AI Ultra plan sign-in is an OAuth credential like ChatGPT's.
    if (credentials.some(c => c.providerId === 'google-ai-ultra' && c.type === 'oauth')) {
      const refreshed = await runtime.refresh({ allowNetwork: false, providers: ['google-ai-ultra'] });
      if (!refreshed.errors?.has('google-ai-ultra'))
        models.push(...(await runtime.getAvailable('google-ai-ultra')).filter(m => m.provider === 'google-ai-ultra' && m.input?.includes('text')));
    }
    // Load only the declared bridge extension, not arbitrary user extensions or
    // unrelated credential resolvers. Pinned Pi's loader queues provider registrations.
    const bridge = new URL('../../../pi-claude-bridge/src/index.ts', pathToFileURL(entry));
    if (existsSync(bridge)) {
      bridgePath = fileURLToPath(bridge);
      const { loadExtensions } = await import(new URL('./core/extensions/loader.js', pathToFileURL(entry)).href);
      const loaded = await loadExtensions([bridgePath], process.env.HOME);
      if (loaded.errors.length) throw Error('bridge');
      // Registering a provider makes Pi refresh every provider in the background,
      // resolving stored keys; the bridge's catalog needs none of them.
      const { AuthStorage } = await import(new URL('./core/auth-storage.js', pathToFileURL(entry)).href);
      const bridgeRuntime = await ModelRuntime.create({ allowModelNetwork: false, refreshOnCreate: false, modelsPath: null, credentials: AuthStorage.inMemory() });
      for (const registration of loaded.runtime.pendingProviderRegistrations) {
        if (registration.name === 'claude-bridge') bridgeRuntime.registerProvider(registration.name, registration.config);
      }
      models.push(...bridgeRuntime.getModels('claude-bridge').filter(m => m.input?.includes('text')));
    }
    models = models.slice(0, 200);
  } catch (error) { reportStorage(error); catalogStatus = 'unavailable'; }
  const levels = m => getSupportedThinkingLevels(m).filter(level => thinkingLevels.includes(level));
  // A Taskfleet resolver runs from the candidate checkout and may be retried.
  // It only observes; it must not perform model-settings housekeeping.
  if (action === 'worker-catalog') {
    process.stdout.write(JSON.stringify({ schema_version: 1, catalog_status: catalogStatus,
      models: models.map(m => ({ provider: m.provider, id: m.id, name: m.name, thinking_levels: levels(m) })) }) + '\n');
    return;
  }
  const readSettings = () => SettingsManager.create(process.env.HOME, join(process.env.HOME, '.pi', 'agent'), { projectTrusted: false });
  const settings = list?.settings ?? readSettings();
  for (const failure of settings.drainErrors()) { reportStorage(failure.error); throw Error('settings'); }
  // Native settings outlive release generations. Only rewrite this installation's
  // managed bridge entries; never resolve the old path (it may already be pruned).
  const bridgeSuffix = '/node_modules/pi-claude-bridge/src/index.ts';
  const generationBridge = /^(.*)\/generations\/[^/]+\/payloads\/core\/runtime\/node_modules\/pi-claude-bridge\/src\/index\.ts$/;
  const declaredBridge = fileURLToPath(new URL('../../../pi-claude-bridge/src/index.ts', pathToFileURL(entry)));
  const installed = declaredBridge.match(generationBridge) ?? declaredBridge.match(/^(.*)\/core\/node_modules\/pi-claude-bridge\/src\/index\.ts$/);
  if (installed && action !== 'model-list' && action !== 'model-list-update') {
    const stable = installed[1] + '/core' + bridgeSuffix;
    if (bridgePath) bridgePath = stable;
    const paths = settings.getExtensionPaths();
    let seen = false;
    const repaired = paths.flatMap(path => {
      const legacy = typeof path === 'string' && path.match(generationBridge);
      if (path !== stable && (!legacy || legacy[1] !== installed[1])) return [path];
      if (seen) return [];
      seen = true;
      return [stable];
    });
    if (JSON.stringify(paths) !== JSON.stringify(repaired)) {
      settings.setExtensionPaths(repaired);
      await settings.flush();
      const failures = settings.drainErrors();
      for (const failure of failures) reportStorage(failure.error);
      // A readable catalog must remain available when housekeeping cannot write.
      if (failures.length && action !== 'list') throw Error('write');
    }
  }
  // Pi has no built-in default for extension providers and falls back to the
  // first available row (Fable). Initialize only at successful browser sign-in,
  // never on a read or over a person's saved model, even from another provider.
  const initialize = action === 'initialize-claude' && !settings.getDefaultModel() && !settings.getDefaultProvider();
  if (action === 'select' || initialize) {
    const model = initialize
      ? models.find(m => m.provider === 'claude-bridge' && m.id === 'claude-opus-5-6')
      : models.find(m => m.id === selected && m.provider === (process.env.OH_PI_PROVIDER || 'openai-codex'));
    if (!model) { rejection = 'model_unavailable'; throw Error('model'); }
    const thinking = initialize
      ? (settings.getModelThinkingLevel(model.provider, model.id) ?? settings.getDefaultThinkingLevel() ?? 'medium')
      : (process.env.OH_PI_THINKING || '');
    if (thinking && !levels(model).includes(thinking)) { rejection = 'thinking_unsupported'; throw Error('thinking'); }
    // Explicitly selecting this installed provider also makes the same native
    // default usable over SSH. Preserve all other native extension preferences.
    if (model.provider === 'claude-bridge') {
      if (!bridgePath) throw Error('bridge');
      const paths = settings.getExtensionPaths();
      if (!paths.includes(bridgePath)) settings.setExtensionPaths([...paths, bridgePath]);
    }
    settings.setDefaultModelAndProvider(model.provider, model.id);
    if (thinking) {
      settings.setDefaultThinkingLevel(thinking);
      settings.setModelThinkingLevel(model.provider, model.id, thinking);
    }
    await settings.flush();
    for (const failure of settings.drainErrors()) { reportStorage(failure.error); throw Error('write'); }
  }
  const stored = list?.settings ?? readSettings();
  for (const failure of stored.drainErrors()) { reportStorage(failure.error); throw Error('readback'); }
  // The context indicator's limits: the window and Pi's own compaction
  // threshold. An invalid compaction setting omits them; it is Pi's to report.
  const limit = n => Number.isSafeInteger(n) && n >= 0 && n <= 100000000 ? n : undefined;
  const reserve = m => { try { return limit(stored.getCompactionReserveTokens(m)); } catch { return undefined; } };
  let autoCompaction;
  try { autoCompaction = stored.getCompactionEnabled() === true; } catch { autoCompaction = undefined; }
  // What the recap's automatic model is for a conversation of each provider,
  // by the same policy the recap extension uses. A provider whose own model
  // would be the fallback is left out: that depends on the conversation.
  let backgroundModels;
  try {
    const policy = await import(process.env.OH_BACKGROUND_POLICY);
    backgroundModels = {};
    for (const provider of new Set(models.map(m => m.provider))) {
      const [choice] = policy.backgroundModels(models, { provider });
      if (choice?.provider === provider) backgroundModels[provider] = choice.id;
    }
  } catch { backgroundModels = undefined; }
  // Which model of a provider stands in when a site rule pauses the default.
  let providerDefaults;
  try {
    const { defaultModelPerProvider } = await import(new URL('./core/model-resolver.js', pathToFileURL(entry)).href);
    providerDefaults = Object.fromEntries([...new Set(models.map(m => m.provider))].flatMap(p => defaultModelPerProvider[p] ? [[p, defaultModelPerProvider[p]]] : []));
  } catch { providerDefaults = undefined; }
  const enabledModels = stored.getEnabledModels();
  const modelThinkingLevels = stored.getAllModelThinkingLevels();
  const defaultProvider = stored.getDefaultProvider();
  const defaultModel = stored.getDefaultModel();
  const result = { schema_version: 1, provider_defaults: providerDefaults, background_models: backgroundModels, default_provider: defaultProvider ?? null, default_model: defaultModel ?? null,
    default_thinking: stored.getModelThinkingLevel(defaultProvider, defaultModel) ?? stored.getDefaultThinkingLevel() ?? 'off',
    enabled_models: enabledModels ?? null, model_thinking_levels: modelThinkingLevels,
    model_list_revision: list?.revision,
    default_thinking_level: stored.getDefaultThinkingLevel() ?? null,
    effective_default_thinking: stored.getModelThinkingLevel(defaultProvider, defaultModel) ?? stored.getDefaultThinkingLevel() ?? 'medium',
    catalog_status: catalogStatus, auto_compaction: autoCompaction,
    models: models.map(m => ({ provider: m.provider, id: m.id, name: m.name, thinking_levels: levels(m),
      context_window: limit(m.contextWindow) || undefined, compaction_reserve_tokens: reserve(m) })) };
  process.stdout.write(JSON.stringify(result) + '\n');
}
try { await main(); } catch (error) {
  reportStorage(error);
  // The provider may include tokens and response bodies in errors.
  process.stdout.write(JSON.stringify({ error: rejection ?? 'native_unavailable' }) + '\n');
  process.exitCode = 1;
}
