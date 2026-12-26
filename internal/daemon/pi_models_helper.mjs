// Invoked by the mapped-UID daemon with trusted Pi paths. Never print Pi errors or credentials.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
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
const modelListRevision = settings => {
  const models = Array.isArray(settings.enabledModels) ? settings.enabledModels : [];
  const raw = settings.modelThinkingLevels && typeof settings.modelThinkingLevels === 'object' && !Array.isArray(settings.modelThinkingLevels) ? settings.modelThinkingLevels : {};
  const levels = {};
  for (const key of Object.keys(raw).sort()) levels[key] = raw[key];
  return createHash('sha256').update(JSON.stringify({ models, levels })).digest('hex');
};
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
  const levels = m => getSupportedThinkingLevels(m).filter(level => ['off','minimal','low','medium','high','xhigh','max'].includes(level));
  // A Taskfleet resolver runs from the candidate checkout and may be retried.
  // It only observes; it must not perform model-settings housekeeping.
  if (action === 'worker-catalog') {
    process.stdout.write(JSON.stringify({ schema_version: 1, catalog_status: catalogStatus,
      models: models.map(m => ({ provider: m.provider, id: m.id, name: m.name, thinking_levels: levels(m) })) }) + '\n');
    return;
  }
  const settings = SettingsManager.create(process.env.HOME, join(process.env.HOME, '.pi', 'agent'), { projectTrusted: false });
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
  if (action === 'model-list-update') {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    if (!input || !Array.isArray(input.entries) || input.entries.length < 1 || input.entries.length > 200 || typeof input.revision !== 'string' || !/^[0-9a-f]{64}$/.test(input.revision)) throw Error('input');
    const desiredPatterns = [];
    const desiredLevels = new Map();
    for (const entry of input.entries) {
      if (!entry || typeof entry.provider !== 'string' || typeof entry.model !== 'string' || typeof entry.thinking !== 'string') throw Error('input');
      const pair = entry.provider + '/' + entry.model;
      if (desiredLevels.has(pair)) throw Error('input');
      desiredPatterns.push(pair);
      desiredLevels.set(pair, entry.thinking);
    }
    // Patterns the list cannot show stay in enabledModels at the slot they
    // held among the listed entries.
    const preserve = input.preserve ?? [];
    if (!Array.isArray(preserve)) throw Error('input');
    for (const item of preserve) {
      if (!item || typeof item.pattern !== 'string' || !item.pattern || item.pattern.length > 512 || !Number.isSafeInteger(item.before) || item.before < 0) throw Error('input');
    }
    const nextPatterns = [];
    const preservedBefore = Array.from({ length: desiredPatterns.length + 1 }, () => []);
    for (const item of preserve) preservedBefore[Math.min(item.before, desiredPatterns.length)].push(item.pattern);
    for (let i = 0; i < desiredPatterns.length; i++) nextPatterns.push(...preservedBefore[i], desiredPatterns[i]);
    nextPatterns.push(...preservedBefore[desiredPatterns.length]);
    // Pi's own setters persist the whole modelThinkingLevels map, so two
    // writers can lose a key added by the other. Re-read and merge only our
    // fields inside Pi's own file lock instead.
    const { FileSettingsStorage, SettingsManager: Manager } = await import(new URL('./core/settings-manager.js', pathToFileURL(entry)).href);
    const storage = new FileSettingsStorage(process.env.HOME, join(process.env.HOME, '.pi', 'agent'));
    const update = current => {
      const saved = current ? Manager.migrateSettings(JSON.parse(current.replace(/^\uFEFF/, ''))) : {};
      if (modelListRevision(saved) !== input.revision) {
        rejection = 'model_list_stale';
        throw Error('stale');
      }
      const oldPatterns = Array.isArray(saved.enabledModels) ? saved.enabledModels : [];
      const oldLevels = saved.modelThinkingLevels && typeof saved.modelThinkingLevels === 'object' ? saved.modelThinkingLevels : {};
      const next = { ...saved };
      let changed = false;
      if (JSON.stringify(oldPatterns) !== JSON.stringify(nextPatterns)) {
        next.enabledModels = nextPatterns;
        changed = true;
      }
      const nextLevels = { ...oldLevels };
      let levelsChanged = false;
      for (const [pair, level] of desiredLevels) {
        if (nextLevels[pair] !== level) {
          nextLevels[pair] = level;
          levelsChanged = changed = true;
        }
      }
      if (levelsChanged) {
        if (Object.keys(nextLevels).length === 0) delete next.modelThinkingLevels;
        else next.modelThinkingLevels = nextLevels;
      }
      if (!changed) return undefined;
      return JSON.stringify(next, null, 2);
    };
    const path = storage.globalSettingsPath;
    if (!existsSync(path)) {
      // Pi's withLock reads and runs the callback before locking when the
      // settings file is absent, so two first writes could both pass the
      // empty revision check. Lock first, then reread under the lock.
      const dir = dirname(path);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      const release = storage.acquireLockSyncWithRetry(path);
      try {
        const current = existsSync(path) ? readFileSync(path, 'utf-8') : undefined;
        const next = update(current);
        if (next !== undefined) writeFileSync(path, next, 'utf-8');
      } finally {
        release();
      }
    } else {
      storage.withLock('global', update);
    }
  }
  // Read back from disk, not the session's cached settings.
  const stored = SettingsManager.create(process.env.HOME, join(process.env.HOME, '.pi', 'agent'), { projectTrusted: false });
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
    model_list_revision: modelListRevision({ enabledModels, modelThinkingLevels }),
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
