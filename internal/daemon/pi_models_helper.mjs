// Invoked by the mapped-UID daemon with trusted Pi paths. Never print Pi errors or credentials.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { closeSync, existsSync, fchmodSync, fchownSync, fstatSync, fsyncSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';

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
const maxEditableListEntries = 200;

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
  if (!input || !Array.isArray(input.entries) || input.entries.length < 1 || input.entries.length > maxEditableListEntries || typeof input.revision !== 'string' || !/^[0-9a-f]{64}$/.test(input.revision)) throw Error('input');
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

// Bare versioned IDs for the ordinary Claude subscription families. A row
// in the bundled catalog also needs exact account-specific confirmation.
const claudeProvider = 'claude-bridge';
const claudeVersion = id => typeof id === 'string' && /^claude-(opus|sonnet)-(\d{1,4})(?:-(\d{1,4}))?$/.exec(id);
const versionNumber = match => Number(match[2]) * 10000 + Number(match[3] ?? 0);
function successor(models, family, previous = -1) {
  return models.filter(m => m.provider === claudeProvider)
    .map(model => ({ model, version: claudeVersion(model.id) }))
    .filter(({ version }) => version?.[1] === family && versionNumber(version) > previous)
    .sort((a, b) => versionNumber(b.version) - versionNumber(a.version))[0]?.model;
}
function successorFor(models, provider, id) {
  const version = provider === claudeProvider && claudeVersion(id);
  return version ? successor(models, version[1], versionNumber(version)) : undefined;
}

// The bundled bridge catalog is not this subscription's entitlement list.
// Read Claude Code's initialization response through the shipped SDK, with
// no user message, tools, project settings or saved session. Only an exact
// account-supported ID (including one resolved from an alias) can advance.
async function claudeSupportedModels() {
  const sdk = process.env.OH_CLAUDE_DEFAULT_SDK;
  const executable = process.env.OH_CLAUDE_DEFAULT_BIN;
  if (!sdk || !executable) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  let finish;
  const untilClose = new Promise(resolve => { finish = resolve; });
  const emptyInput = async function* () { await untilClose; };
  let session;
  try {
    const { query } = await import(pathToFileURL(sdk).href);
    session = query({
      prompt: emptyInput(),
      options: {
        cwd: process.env.HOME,
        pathToClaudeCodeExecutable: executable,
        executable: process.execPath,
        abortController: controller,
        // Never consult a different account, API key, or billing endpoint.
        env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', BROWSER: '/bin/false', DISABLE_TELEMETRY: '1', DISABLE_AUTOUPDATER: '1', DISABLE_ERROR_REPORTING: '1' },
        persistSession: false,
        settingSources: [],
        settings: { disableAllHooks: true },
        tools: [],
        strictMcpConfig: true,
        mcpServers: {},
      },
    });
    const [account, choices] = await Promise.all([session.accountInfo(), session.supportedModels()]);
    if (!Array.isArray(choices) || choices.length > 200) return null;
    if (account?.apiProvider !== 'firstParty' || !account.subscriptionType || (account.apiKeySource && account.apiKeySource !== 'none')) return new Set();
    return new Set(choices.flatMap(choice => {
      const id = choice?.resolvedModel ?? choice?.value;
      return claudeVersion(id) ? [id] : [];
    }));
  } catch (error) {
    reportStorage(error);
    return null; // Unknown availability is not permission to move.
  } finally {
    clearTimeout(timeout);
    session?.close();
    finish();
  }
}

// A rename under Pi's own lock publishes the model, provenance and notice
// together. A failed write cannot truncate the only copy of native settings.
function replaceSettings(path, saved, previous) {
  const dir = mkdtempSync(join(dirname(path), '.habitat-settings-'));
  try {
    const temporary = join(dir, 'settings.json');
    const fd = openSync(temporary, 'wx', 0o600);
    try {
      writeFileSync(fd, JSON.stringify(saved, null, 2), 'utf8');
      if (previous && fstatSync(fd).gid !== previous.gid) fchownSync(fd, previous.uid, previous.gid);
      fchmodSync(fd, previous ? previous.mode & 0o7777 : 0o600);
      fsyncSync(fd);
    } finally { closeSync(fd); }
    renameSync(temporary, path);
    // Once published, this is a successful transaction even if housekeeping
    // fails; a reread must not encourage replaying a completed action.
    try {
      const parent = openSync(dirname(path), 'r');
      try { fsyncSync(parent); } finally { closeSync(parent); }
    } catch (error) { reportStorage(error); }
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch (error) { reportStorage(error); }
  }
}

function sameClaudeCredential() {
  const expected = process.env.OH_CLAUDE_DEFAULT_CREDENTIAL;
  if (!expected) return false;
  try {
    const { dev, ino, ctimeNs, mtimeNs } = lstatSync(join(process.env.HOME, '.claude', '.credentials.json'), { bigint: true });
    return expected === `${dev}:${ino}:${ctimeNs}:${mtimeNs}`;
  } catch { return false; }
}

async function defaultSettings(SettingsManager, models, levels, catalogStatus, bridgePath, repairExtensions, supported, refused, check, snapshot) {
  const base = pathToFileURL(entry);
  const { FileSettingsStorage } = await import(new URL('./core/settings-manager.js', base).href);
  const { resolveModelScopeFromModels } = await import(new URL('./core/model-resolver.js', base).href);
  const storage = new FileSettingsStorage(process.env.HOME, join(process.env.HOME, '.pi', 'agent'));
  const path = storage.globalSettingsPath;
  const offerAction = ['accept-default', 'dismiss-default', 'undo-default'].includes(action);
  // withLock reads an absent file without taking the lock. Take it explicitly
  // so two initializers or a same-model selection cannot race on first write.
  let release;
  if (!snapshot) {
    mkdirSync(dirname(path), { recursive: true });
    release = storage.acquireLockSyncWithRetry(path);
  }
  try {
    const file = !snapshot && existsSync(path) ? lstatSync(path) : undefined;
    if (file && (!file.isFile() || file.uid !== process.geteuid() || (file.mode & 0o022))) throw Error('settings path');
    const ready = catalogStatus !== 'unavailable' && !!bridgePath && sameClaudeCredential();
    const original = parseModelSettings(file ? readFileSync(path, 'utf8') : undefined);
    const saved = snapshot ? snapshot.getGlobalSettings() : SettingsManager.migrateSettings(structuredClone(original));
    const pi = snapshot ?? SettingsManager.inMemory(saved, { projectTrusted: false });
    const provider = pi.getDefaultProvider();
    const id = pi.getDefaultModel();
    const currentLevel = pi.getModelThinkingLevel(provider, id) ?? pi.getDefaultThinkingLevel() ?? 'medium';
    const habitat = { ...saved.openHabitat };
    const metadata = { ...habitat.defaultModel };
    const matches = provider === claudeProvider && !!id && id === metadata.managed;
    if (!matches) {
      delete metadata.managed;
      delete metadata.notice;
    }
    const dismissed = new Set(Array.isArray(metadata.dismissed) ? metadata.dismissed : []);
    const paths = pi.getExtensionPaths();
    const extensions = repairExtensions(paths);
    if (!snapshot && paths !== extensions) saved.extensions = extensions;
    const lookup = (provider, id) => models.find(m => m.provider === provider && m.id === id);
    const change = (model, thinking) => {
      if (model.provider === claudeProvider) {
        if (!bridgePath) throw Error('bridge');
        if (!extensions.includes(bridgePath)) saved.extensions = [...extensions, bridgePath];
      }
      saved.defaultProvider = model.provider;
      saved.defaultModel = model.id;
      if (thinking) {
        saved.defaultThinkingLevel = thinking;
        saved.modelThinkingLevels = { ...saved.modelThinkingLevels, [model.provider + '/' + model.id]: thinking };
      }
    };
    const patterns = pi.getEnabledModels();
    let scoped;
    const scopedEntry = model => {
      if (!Array.isArray(patterns) || !patterns.length) return undefined;
      scoped ??= resolveModelScopeFromModels(patterns.filter(pattern => typeof pattern === 'string'), models).scopedModels;
      return scoped.find(({ model: row }) => row.provider === model.provider && row.id === model.id);
    };
    const includeInList = model => {
      // The pinned default is independent of the scoped list. At the edit
      // limit leave the list usable rather than append a row it cannot save.
      if (Array.isArray(patterns) && patterns.length && patterns.length < maxEditableListEntries && !scopedEntry(model)) {
        saved.enabledModels = [...patterns, model.provider + '/' + model.id];
      }
    };
    const promote = (model, thinking) => { change(model, thinking); includeInList(model); };
    const makePersonal = () => {
      delete metadata.managed;
      delete metadata.notice;
    };
    const sameDefault = !check || (provider === claudeProvider && id === check.model);
    if (action === 'follow-default' && check && (!ready || !sameDefault)) return { settings: pi };
    const bundled = models.filter(m => !refused.has(m.id));
    const candidate = ready && sameDefault && successorFor(bundled.filter(m => supported?.has(m.id)), provider, id);
    const eligible = candidate && !dismissed.has(candidate.id);
    const moved = matches && metadata.notice?.to === id && claudeVersion(metadata.notice.from) && typeof metadata.notice.id === 'string' && /^[0-9a-f]{64}$/.test(metadata.notice.id)
      ? metadata.notice : undefined;
    const previous = ready && moved && !refused.has(moved.from) && lookup(claudeProvider, moved.from);
    const rememberedLevel = model => scopedEntry(model)?.thinkingLevel ?? pi.getModelThinkingLevel(model.provider, model.id);
    const preferredLevel = model => {
      const available = levels(model);
      return [rememberedLevel(model), currentLevel, 'medium', ...available]
        .find(level => available.includes(level));
    };
    const undoLevel = previous && preferredLevel(previous);
    const offeredLevel = eligible && preferredLevel(candidate);
    const offerFor = (model, level) => ({
      kind: 'offer', from: id, to: model.id,
      id: createHash('sha256').update(JSON.stringify([id, model.id, level])).digest('hex'),
    });
    const offer = offeredLevel && !moved ? offerFor(candidate, offeredLevel) : undefined;
    const movedNotice = moved && { id: moved.id, from: moved.from, to: moved.to, kind: 'moved', can_undo: !!undoLevel };
    if (snapshot) {
      const possible = ready && successorFor(bundled, provider, id);
      return { settings: pi, notice: movedNotice || offer, couldCheck: !!possible && !dismissed.has(possible.id) };
    }
    // Dismiss only an ID that could have been offered for the current model
    // and thinking settings, including a lower successor if the subscription
    // did not support the highest. Dismissing does not require entitlement.
    const dismissedOffer = action === 'dismiss-default' && !moved && ready && bundled.find(model => {
      if (dismissed.has(model.id) || !successorFor([model], provider, id)) return false;
      const level = preferredLevel(model);
      return level && offerFor(model, level).id === selected;
    });
    let notice;
    if (action === 'initialize-claude' && !id && !provider) {
      const model = catalogStatus !== 'unavailable' && lookup(claudeProvider, 'claude-opus-5-6');
      if (!model) { rejection = 'model_unavailable'; throw Error('model'); }
      const thinking = pi.getModelThinkingLevel(model.provider, model.id) ?? currentLevel;
      if (!levels(model).includes(thinking)) { rejection = 'thinking_unsupported'; throw Error('thinking'); }
      promote(model, thinking);
      metadata.managed = model.id;
    } else if (action === 'select') {
      const model = lookup(process.env.OH_PI_PROVIDER || 'openai-codex', selected);
      const thinking = process.env.OH_PI_THINKING || '';
      if (!model) { rejection = 'model_unavailable'; throw Error('model'); }
      if (thinking && !levels(model).includes(thinking)) { rejection = 'thinking_unsupported'; throw Error('thinking'); }
      // Selecting the very same pair is still a choice, not a no-op.
      if (moved && model.provider === claudeProvider && model.id === moved.from) dismissed.add(moved.to);
      change(model, thinking);
      makePersonal();
    } else if (offerAction) {
      if (action === 'dismiss-default' && (moved?.id === selected || dismissedOffer)) {
        if (moved) delete metadata.notice;
        else dismissed.add(dismissedOffer.id);
      } else if (action === 'accept-default' && offer?.id === selected) {
        promote(candidate, offeredLevel);
        makePersonal();
      } else if (action === 'undo-default' && moved?.id === selected && undoLevel) {
        promote(previous, undoLevel);
        dismissed.add(moved.to);
        makePersonal();
      } else {
        rejection = 'default_update_stale'; throw Error('stale');
      }
    } else if (action === 'follow-default') {
      const candidateLevel = eligible && rememberedLevel(candidate);
      // Don't overwrite a level already chosen for the newer model silently,
      // or move from a model we cannot offer to restore.
      const current = matches && !refused.has(id) && lookup(provider, id);
      if (current && eligible && levels(candidate).includes(currentLevel) && levels(current).includes(currentLevel) && (candidateLevel === undefined || candidateLevel === currentLevel)) {
        promote(candidate, currentLevel);
        metadata.managed = candidate.id;
        metadata.notice = { id: randomBytes(32).toString('hex'), from: id, to: candidate.id };
        notice = { ...metadata.notice, kind: 'moved', can_undo: true };
      } else notice = movedNotice || offer;
    }
    if (dismissed.size) metadata.dismissed = [...dismissed];
    if (action !== 'list' && (Object.keys(metadata).length || habitat.defaultModel !== undefined)) {
      if (Object.keys(metadata).length) habitat.defaultModel = metadata;
      else delete habitat.defaultModel;
      if (Object.keys(habitat).length) saved.openHabitat = habitat;
      else delete saved.openHabitat;
    }
    // Pi migrations are useful to perform along with a real write, but a
    // catalog read must not rewrite unrelated settings merely to migrate them.
    if (JSON.stringify(saved) !== JSON.stringify(SettingsManager.migrateSettings(structuredClone(original)))) {
      if (file && !(file.mode & 0o200)) throw Error('settings are not writable');
      replaceSettings(path, saved, file);
    }
    return { settings: SettingsManager.inMemory(saved, { projectTrusted: false }), notice, checkMatched: ready && sameDefault };
  } finally { release?.(); }
}

async function main() {
  if (JSON.parse(readFileSync(manifest, 'utf8')).version !== '1.12.0') throw Error('version');
  if (action === 'probe-default') {
    const supported = sameClaudeCredential() && await claudeSupportedModels();
    process.stdout.write(JSON.stringify({ schema_version: 1, models: [],
      default_check_supported: supported && sameClaudeCredential() ? [...supported] : undefined }) + '\n');
    return;
  }
  if (!['list', 'catalog-default', 'select', 'initialize-claude', 'follow-default', 'accept-default', 'dismiss-default', 'undo-default', 'schedule-default', 'worker-catalog', 'model-list', 'model-list-update'].includes(action)) throw Error('action');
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
  // Native settings outlive release generations. Only rewrite this installation's
  // managed bridge entries; never resolve the old path (it may already be pruned).
  const bridgeSuffix = '/node_modules/pi-claude-bridge/src/index.ts';
  const generationBridge = /^(.*)\/generations\/[^/]+\/payloads\/core\/runtime\/node_modules\/pi-claude-bridge\/src\/index\.ts$/;
  const declaredBridge = fileURLToPath(new URL('../../../pi-claude-bridge/src/index.ts', pathToFileURL(entry)));
  const installed = declaredBridge.match(generationBridge) ?? declaredBridge.match(/^(.*)\/core\/node_modules\/pi-claude-bridge\/src\/index\.ts$/);
  const stable = installed && installed[1] + '/core' + bridgeSuffix;
  if (bridgePath && stable) bridgePath = stable;
  const repairExtensions = paths => {
    if (!stable) return paths;
    let seen = false;
    const repaired = paths.flatMap(path => {
      const legacy = typeof path === 'string' && path.match(generationBridge);
      if (path !== stable && (!legacy || legacy[1] !== installed[1])) return [path];
      if (seen) return [];
      seen = true;
      return [stable];
    });
    return JSON.stringify(paths) === JSON.stringify(repaired) ? paths : repaired;
  };
  let transaction, supported;
  // Pi has no built-in default for extension providers. Initialize only after
  // successful browser sign-in and only in the absence of a saved choice.
  if (!list) {
    const reading = ['list', 'catalog-default', 'follow-default'].includes(action);
    const check = JSON.parse(process.env.OH_CLAUDE_DEFAULT_CHECK || 'null');
    const offering = action === 'accept-default' || action === 'follow-default' && !check;
    const settings = (reading || offering) && readSettings();
    for (const failure of settings ? settings.drainErrors() : []) { reportStorage(failure.error); throw Error('settings'); }
    const paths = settings && settings.getExtensionPaths();
    const metadata = settings && settings.getGlobalSettings().openHabitat?.defaultModel;
    const refused = new Set(JSON.parse(process.env.OH_CLAUDE_DEFAULT_REFUSED || 'null'));
    const candidate = offering && catalogStatus !== 'unavailable' && bridgePath && successorFor(models.filter(m => !refused.has(m.id)), settings.getDefaultProvider(), settings.getDefaultModel());
    // Query before locking and only when a catalog successor could be shown or
    // taken. A login change and the current native model are checked again.
    if (check) supported = new Set(check.supported);
    else if (candidate && !(Array.isArray(metadata?.dismissed) && metadata.dismissed.includes(candidate.id)) && sameClaudeCredential()) {
      supported = await claudeSupportedModels();
    }
    // Skip the lock for ordinary catalog reads, including accounts with no
    // Claude default or provenance to reconcile. The transaction rereads all
    // settings under the lock before it makes any decision.
    const repair = reading && repairExtensions(paths) !== paths;
    // A native selection can make the old provenance stale. Reconcile only
    // when a catalog actually sees that mismatch, not on normal reads.
    const reconcile = action === 'catalog-default' && metadata?.managed &&
      (settings.getDefaultProvider() !== claudeProvider || settings.getDefaultModel() !== metadata.managed);
    if (!reading || repair || reconcile || action === 'follow-default' && (check || metadata?.managed || candidate)) {
      try { transaction = await defaultSettings(SettingsManager, models, levels, catalogStatus, bridgePath, repairExtensions, supported, refused, check); }
      catch (error) {
        if (!reading || action === 'follow-default' && check) throw error;
        reportStorage(error); // Best-effort housekeeping cannot hide a readable catalog.
      }
    }
    const snapshot = transaction?.settings ?? settings;
    if (action === 'catalog-default' && snapshot.getDefaultProvider() === claudeProvider) {
      transaction = await defaultSettings(SettingsManager, models, levels, catalogStatus, bridgePath, repairExtensions, supported, refused, check, snapshot);
    }
    transaction ??= { settings: settings || readSettings() };
  }
  const stored = list?.settings ?? transaction.settings;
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
  const managed = defaultProvider === claudeProvider && !!defaultModel && stored.getGlobalSettings().openHabitat?.defaultModel?.managed === defaultModel;
  const result = { schema_version: 1, provider_defaults: providerDefaults, background_models: backgroundModels, default_provider: defaultProvider ?? null, default_model: defaultModel ?? null,
    default_managed: managed || undefined,
    default_thinking: stored.getModelThinkingLevel(defaultProvider, defaultModel) ?? stored.getDefaultThinkingLevel() ?? 'off',
    enabled_models: enabledModels ?? null, model_thinking_levels: modelThinkingLevels,
    model_list_revision: list?.revision,
    default_thinking_level: stored.getDefaultThinkingLevel() ?? null,
    effective_default_thinking: stored.getModelThinkingLevel(defaultProvider, defaultModel) ?? stored.getDefaultThinkingLevel() ?? 'medium',
    catalog_status: catalogStatus, auto_compaction: autoCompaction, default_update: transaction?.notice,
    default_check_candidate: transaction?.couldCheck || undefined,
    default_check_matched: action === 'follow-default' && transaction?.checkMatched || undefined,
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
