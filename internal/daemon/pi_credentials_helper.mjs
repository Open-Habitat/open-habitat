// Credential values arrive only on stdin. Never print native errors.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { join } from 'node:path';
const [entry, manifest, operation, provider, rules] = process.argv.slice(-5);
const localOnly = operation.endsWith('_local');
const action = localOnly ? operation.slice(0, -6) : operation;
class ProxyKey extends Error {}
class ProviderConflict extends Error {}
const providers = JSON.parse(rules);
const byId = new Map(providers.map(p => [p.provider, p]));
// A literal key only: Pi runs `!…` values and expands `$NAME` when it resolves one.
const literalKey = (id, value) => typeof value === 'string' && new RegExp(byId.get(id).pattern).test(value) && !/\s/.test(value);
// Behind the installation's key proxy (ADR 0044) the entry's key is the
// person's proxy token, which means nothing to a provider; the entry also
// carries the real key's last four characters and where the key came from.
const tokenKey = /^ohp_[A-Za-z0-9_-]{16,64}$/;
const suffixOf = value => /^[A-Za-z0-9_-]{4}$/.test(value) ? value : null;
const guardLocal = current => {
  // The token still belongs to Settings when the proxy is temporarily down.
  if (localOnly && current?.type === 'api_key' && tokenKey.test(current.key)) throw new ProxyKey();
};
const storageCode = error => {
  for (let i = 0; error && i < 5; i++, error = error.cause) {
    if (error.code === 'EDQUOT' || error.code === 'ENOSPC') return error.code;
  }
};
// The site's salted key fingerprints (ADR 0030): a site key is recognised by
// HMAC-SHA256 under the gateway's salt, computed here in the person's own UID.
// Nothing about a credential the person added ever leaves, not even a hash.
const hex64 = /^[0-9a-f]{64}$/;
const fingerprint = (salt, value) => createHmac('sha256', Buffer.from(salt, 'hex')).update(value, 'utf8').digest('hex');
const siteInput = () => {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const keys = Object.keys(input).sort().join(',');
  const shape = action !== 'site_seed' ? 'current,earlier,salt' : 'earlier,key,salt';
  if (keys !== shape || !hex64.test(input.salt) || !Array.isArray(input.earlier) || input.earlier.length > 32 || !input.earlier.every(f => typeof f === 'string' && hex64.test(f))) throw Error('input');
  if (action !== 'site_seed' ? !hex64.test(input.current) : typeof input.key !== 'string' || !(literalKey(provider, input.key) || tokenKey.test(input.key))) throw Error('input');
  const current = action !== 'site_seed' ? input.current : fingerprint(input.salt, input.key);
  if (input.earlier.includes(current)) throw Error('input');
  // One word about the provider's entry: none, exactly the site's current or
  // an earlier site key, or anything else, which is the person's own.
  const classify = entry => {
    if (!entry) return 'absent';
    if (entry.type !== 'api_key' || typeof entry.key !== 'string') return 'own';
    // One proxy token serves both keys of a person, so it cannot say whose
    // key iron uses. The mark the personal save left can.
    if (tokenKey.test(entry.key) && entry.source === 'own') return 'own';
    const f = fingerprint(input.salt, entry.key);
    return f === current ? 'current' : input.earlier.includes(f) ? 'earlier' : 'own';
  };
  return { key: input.key, classify };
};
const reportStorage = error => {
  const code = storageCode(error);
  if (code) process.stderr.write(code + '\n');
};
try {
  if (JSON.parse(readFileSync(manifest, 'utf8')).version !== '1.11.0') throw Error('version');
  if (!['read', 'export_all'].includes(action) && !byId.has(provider)) throw Error('provider');
  const { SettingsManager, ModelRuntime } = await import(pathToFileURL(entry).href);
  const { AuthStorage, ReadOnlyAuthStorage, readStoredCredential } = await import(new URL('./core/auth-storage.js', pathToFileURL(entry)).href);
  const { defaultModelPerProvider } = await import(new URL('./core/model-resolver.js', pathToFileURL(entry)).href);
  const path = join(process.env.HOME, '.pi/agent/auth.json');
  // The raw reader suppresses parse errors; validate metadata before any mutation.
  await new ReadOnlyAuthStorage(path).list();
  const old = provider ? readStoredCredential(provider, path) : undefined;
  // Pi keeps Anthropic's Claude Pro/Max sign-in under the same id as its key.
  // A key change must never replace or delete a credential of another kind; the
  // check runs under Pi's file lock, since a native login may write meanwhile.
  // seed is the site AI key (ADR 0030): written only where the person's Pi
  // has no credential of any kind for this provider, decided under the same
  // lock, so a key the person saved meanwhile always stays.
  // site_check and site_seed give an already-joined person the site key:
  // the seed writes only where the check, repeated under the lock, says
  // absent or exactly an earlier site key, and never touches anything else.
  let seeded = false;
  let site;
  let swap;
  // Compare both plan entries under Pi's file lock, even without iron.
  const modifyKey = async change => {
    const auth = AuthStorage.create(path);
    const group = byId.get(provider).exclusive_group;
    if (!group) return auth.modify(provider, change);
    await auth.storage.withLockAsync(async content => {
      const entries = auth.parseStorageData(content);
      if (providers.some(p => p.provider !== provider && p.exclusive_group === group && entries[p.provider]?.type === 'api_key')) throw new ProviderConflict();
      const next = await change(entries[provider]);
      if (next === undefined) return { result: undefined };
      entries[provider] = next;
      return { result: undefined, next: JSON.stringify(entries, null, 2) };
    });
  };
  // export prints the person's literal key for the gateway to file behind the
  // proxy, and nothing else: the key leaves only toward the gateway's own call.
  if (action === 'export' || action === 'export_all') {
    const ownLiteral = id => {
      const entry = readStoredCredential(id, path);
      return entry?.type === 'api_key' && literalKey(id, entry.key) ? entry.key : null;
    };
    const keys = {};
    if (action === 'export_all') {
      for (const { provider: id } of providers) {
        const key = ownLiteral(id);
        if (key) keys[id] = key;
      }
    }
    const result = action === 'export' ? { key: ownLiteral(provider) } : { keys };
    process.stdout.write(JSON.stringify({ schema_version: 1, ...result }) + '\n');
    process.exit(0);
  }
  if (action === 'site_check') {
    site = siteInput().classify(readStoredCredential(provider, path));
  } else if (action === 'site_mark') {
    // Adds only the mark, and only to exactly a site copy; the key stays.
    const { classify } = siteInput();
    await AuthStorage.create(path).modify(provider, async current => {
      site = classify(current);
      return (site === 'current' || site === 'earlier') && current.source !== 'site' ? { ...current, source: 'site' } : undefined;
    });
  } else if (action === 'site_seed') {
    const { key, classify } = siteInput();
    await AuthStorage.create(path).modify(provider, async current => {
      const state = classify(current);
      site = { absent: 'seeded', earlier: 'replaced', current: 'already_current', own: 'kept' }[state];
      seeded = state === 'absent';
      // The mark tells a site copy from a personal key once a site rule
      // pauses personal ones; a copy given before it existed gets it here.
      return state === 'own' || state === 'current' && current.source === 'site' ? undefined : { type: 'api_key', key, source: 'site' };
    });
  } else if (action === 'save_token') {
    // The person's proxy token as their key, saved by the gateway after it
    // filed the real key. With expect, only where the entry still holds that
    // very key (moving a key that was already here), never over a newer one.
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const shape = input && typeof input === 'object' ? Object.keys(input).sort().join(',') : '';
    if (!['suffix,token', 'expect,suffix,token'].includes(shape) || !tokenKey.test(input.token) || !suffixOf(input.suffix) || (input.expect !== undefined && !literalKey(provider, input.expect))) throw Error('input');
    await modifyKey(async current => {
      if (current && current.type !== 'api_key') throw new ProviderConflict();
      swap = input.expect === undefined || current?.key === input.expect ? 'saved' : 'changed';
      return swap === 'saved' ? { type: 'api_key', key: input.token, suffix: input.suffix, source: 'own' } : undefined;
    });
  } else if (action === 'save') {
    const key = readFileSync(0, 'utf8');
    if (!literalKey(provider, key)) throw Error('literal');
    await modifyKey(async current => {
      guardLocal(current);
      if (current && current.type !== 'api_key') throw Error('kind');
      return { type: 'api_key', key };
    });
  } else if (action === 'seed') {
    const key = readFileSync(0, 'utf8');
    if (!literalKey(provider, key) && !tokenKey.test(key)) throw Error('literal');
    await AuthStorage.create(path).modify(provider, async current => {
      if (current) return undefined;
      seeded = true;
      return { type: 'api_key', key, source: 'site' };
    });
  } else if (action === 'remove') {
    // AuthStorage.delete removes any kind; do its locked write with the same check.
    const auth = AuthStorage.create(path);
    await auth.storage.withLockAsync(async content => {
      const data = auth.parseStorageData(content);
      guardLocal(data[provider]);
      if (data[provider] && data[provider].type !== 'api_key') throw Error('kind');
      delete data[provider];
      return { result: undefined, next: JSON.stringify(data, null, 2) };
    });
  } else if (action !== 'read') throw Error('action');
  const list = await new ReadOnlyAuthStorage(path).list();
  const subscription = list.some(c => c.providerId === 'openai-codex' && c.type === 'oauth');
  const googleUltra = list.some(c => c.providerId === 'google-ai-ultra' && c.type === 'oauth');
  const keys = {};
  for (const { provider: id } of providers) {
    const key = readStoredCredential(id, path); // raw entry; never resolve !commands or environment references
    keys[id] = {present: key?.type === 'api_key', suffix: key?.type === 'api_key' && literalKey(id, key.key) ? key.key.slice(-4) : key?.type === 'api_key' && tokenKey.test(key.key) ? suffixOf(key.suffix) : null};
  }
  if (((action === 'save' || action === 'save_token' && swap === 'saved') && old?.type !== 'api_key') || action === 'remove' || seeded) {
    const settings = SettingsManager.create(process.env.HOME, join(process.env.HOME, '.pi/agent'), {projectTrusted:false});
    for (const failure of settings.drainErrors()) { reportStorage(failure.error); throw Error('settings'); }
    // A provider's first key becomes the default for new conversations. Removing
    // the default's key falls back to a subscription, then to another key.
    // A seed becomes the default only for a person who has none yet, so it
    // never moves anyone's conversations onto the site's bill.
    const target = action === 'save' || action === 'save_token' ? (byId.get(provider).interactive_only ? null : provider)
      : action === 'seed' || action === 'site_seed' ? (settings.getDefaultProvider() ? null : provider)
      : settings.getDefaultProvider() !== provider ? null
      : subscription ? 'openai-codex' : googleUltra ? 'google-ai-ultra' : providers.find(p => !p.interactive_only && keys[p.provider].present)?.provider ?? null;
    if (target) {
      const runtime = await ModelRuntime.create({allowModelNetwork:false, refreshOnCreate:false, modelsPath:null});
      const models = runtime.getModels(target).filter(m => m.input?.includes('text'));
      const preferred = action === 'remove' ? defaultModelPerProvider[target] : settings.getDefaultModel();
      const model = models.find(m => m.id === preferred) ?? models.find(m => m.id === defaultModelPerProvider[target]) ?? models[0];
      if (!model) throw Error('model');
      settings.setDefaultModelAndProvider(target, model.id);
      await settings.flush();
      for (const failure of settings.drainErrors()) { reportStorage(failure.error); throw Error('settings'); }
    }
  }
  const outcome = action === 'seed' ? {seed: seeded ? 'seeded' : 'already_present'} : site ? {site} : swap ? {swap} : {};
  process.stdout.write(JSON.stringify({schema_version:1, keys, subscription:{present:subscription}, ...outcome}) + '\n');
} catch (error) {
  reportStorage(error);
  const code = error instanceof ProxyKey ? 'key_kept_by_proxy'
    : error instanceof ProviderConflict ? 'provider_conflict' : 'native_unavailable';
  process.stdout.write(JSON.stringify({ error: code }) + '\n');
  process.exitCode = 1;
}
