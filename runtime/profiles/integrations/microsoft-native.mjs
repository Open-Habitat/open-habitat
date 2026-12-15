// Same-UID private protocol adapter, not a credential broker. The caller owns
// staging/publication; only the pinned tool's native encrypted stores are written.
import { AuthError, PublicClientApplication } from '@azure/msal-node';
import AuthManager, { resolveAuthScopes } from '@softeria/ms-365-mcp-server/dist/auth.js';
import { DefaultTokenCacheStorage, wrapCache, unwrapCache } from '@softeria/ms-365-mcp-server/dist/token-cache-storage.js';

export const scopes = ['User.Read', 'Mail.ReadWrite', 'Mail.Send', 'Calendars.ReadWrite', 'Contacts.ReadWrite'];
// What the tenant consented to the application, never a permission it did
// not: naming one would fail the whole request when an organisation granted
// less. The tenant's answer names the grant; the daemon reads it from there.
const granted = ['https://graph.microsoft.com/.default'];
const graphName = scope => scope.replace(/^https:\/\/graph\.microsoft\.com\//i, '');

export function application(clientId, tenant, system = {}) {
  return new PublicClientApplication({
    auth: { clientId, authority: `https://login.microsoftonline.com/${tenant}` },
    system: { ...system, loggerOptions: { loggerCallback() {}, piiLoggingEnabled: false } },
  });
}

const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validate({client_id, tenant_id}) {
  if (!/^[0-9a-f-]{36}$/i.test(client_id) ||
      // The organisation's Directory (tenant) ID, never an audience keyword:
      // `organizations` would sign a guest in at their home tenant.
      !guid.test(tenant_id)) throw Error('invalid_input');
}

// The pin that identifies the connection's account: MSAL's immutable
// homeAccountId, or for a connection signed in before such pins the
// username it was signed in as. Exactly one is given.
function pinOf({home_account_id, address}) {
  if ((home_account_id === undefined) === (address === undefined)) throw Error('invalid_input');
  if (home_account_id !== undefined && (typeof home_account_id !== 'string' || !/^[A-Za-z0-9._-]{1,160}$/.test(home_account_id))) throw Error('invalid_input');
  if (address !== undefined && (typeof address !== 'string' || !address)) throw Error('invalid_input');
  return home_account_id !== undefined ? {expectedHomeAccountId: home_account_id} : {expectedUsername: address};
}

// The account the pin names in the connection's tenant.
function pinned(accounts, pin, tenant_id) {
  const inTenant = accounts.filter(a => a.tenantId?.toLowerCase() === tenant_id.toLowerCase());
  if (pin.expectedHomeAccountId) return inTenant.find(a => a.homeAccountId === pin.expectedHomeAccountId);
  return inTenant.find(a => a.username?.toLowerCase() === pin.expectedUsername.toLowerCase());
}

// Imports the grant and answers who MSAL recorded for it: the tenant, the
// tenant-local object id and the homeAccountId. Names are not compared;
// the daemon decides identity from these against Graph's answer.
export async function importGrant({client_id, tenant_id, refresh_token}, system = {}) {
  validate({client_id, tenant_id});
  if (typeof refresh_token !== 'string' || !refresh_token) throw Error('invalid_input');
  const app = application(client_id, tenant_id, system);
  // MSAL, not host code, creates the account/refresh records and owns rotation.
  const result = await app.acquireTokenByRefreshToken({ refreshToken: refresh_token, scopes: granted, forceCache: true });
  const account = result?.account;
  if (!account || account.tenantId?.toLowerCase() !== tenant_id.toLowerCase() || !guid.test(account.localAccountId ?? '') ||
      typeof account.homeAccountId !== 'string' || !/^[A-Za-z0-9._-]{1,160}$/.test(account.homeAccountId)) throw Error('account_mismatch');
  // The tool needs the identity read; any other scope may be missing.
  if (!result.scopes.some(scope => graphName(scope).toLowerCase() === 'user.read')) throw Error('missing_scopes');
  // One account per cache: MSAL lists one per tenant profile.
  const accounts = await app.getTokenCache().getAllAccounts();
  if (accounts.length !== 1 || accounts[0].homeAccountId !== account.homeAccountId) throw Error('account_mismatch');
  const storage = new DefaultTokenCacheStorage();
  await storage.save('token-cache', wrapCache(app.getTokenCache().serialize()));
  await storage.save('selected-account', wrapCache(JSON.stringify({accountId: result.account.homeAccountId})));
  // Fail closed if the encrypted native store cannot be loaded by a fresh MSAL
  // instance. The daemon publishes this directory only after its own checks.
  const reloaded = application(client_id, tenant_id, system);
  const raw = await storage.load('token-cache');
  reloaded.getTokenCache().deserialize(unwrapCache(raw).data);
  const loaded = await reloaded.getTokenCache().getAllAccounts();
  if (loaded.length !== 1 || loaded[0].homeAccountId !== account.homeAccountId) throw Error('native_reload_failed');
  return {tenant_id: account.tenantId.toLowerCase(), local_account_id: account.localAccountId.toLowerCase(), home_account_id: account.homeAccountId};
}

// The tenant refused the grant: these codes, never the error's text, decide.
// (MSAL's InteractionRequiredAuthError class is also chosen by matching the
// error description, so the class alone is not a code.) The user is not in
// the tenant's directory (AADSTS50020, 50034) or must first be invited into
// it as a guest (90072); a new sign-in cannot help.
const outsideTenant = new Set(['50020', '50034', '90072']);
const refusals = new Set([
  'invalid_grant', 'interaction_required', 'consent_required', 'login_required', 'bad_token',
  'invalid_client', 'unauthorized_client', 'access_denied',
  // MSAL's own: the store holds no usable refresh token.
  'no_tokens_found', 'refresh_token_expired',
]);

function classify(error) {
  if (!(error instanceof AuthError)) return 'unreachable';
  if (outsideTenant.has(String(error.errorNo ?? ''))) return 'outside_tenant';
  if (refusals.has(error.errorCode)) return 'refused';
  // Network, discovery, temporarily_unavailable and 5xx decide nothing.
  return 'unreachable';
}

// The pinned tool's --verify-login reports every silent-acquisition failure
// as the same text. This runs a refresh through the tool's own
// AuthManager and store, so a rotated refresh token is persisted exactly as
// the tool would, and answers with a fixed code: ok, refused, outside_tenant
// or unreachable. With ok it also names the scopes of the tenant's answer.
// The account is the one the pin names: by homeAccountId in the connection's
// tenant, or by username for a connection signed in before such pins.
export async function verifyGrant({client_id, tenant_id, home_account_id, address, tool_options}, system = {}, graph = fetch) {
  validate({client_id, tenant_id});
  const pin = pinOf({home_account_id, address});
  const manager = new AuthManager({
    auth: { clientId: client_id, authority: `https://login.microsoftonline.com/${tenant_id}` },
    system: { ...system, loggerOptions: { loggerCallback() {}, piiLoggingEnabled: false } },
  }, scopes, pin, new DefaultTokenCacheStorage());
  let account;
  try {
    // A store that is missing, unreadable or holds another account only a
    // new sign-in replaces; so does one holding more than one account.
    await manager.loadTokenCache();
    const accounts = await manager.msalApp.getTokenCache().getAllAccounts();
    if (accounts.length !== 1) return {state: 'refused'};
    account = pinned(accounts, pin, tenant_id);
  } catch {
    return {state: 'refused'};
  }
  if (!account) return {state: 'refused'};
  let result, toolResult;
  try {
    // Always asked of the tenant: a cached access token proves nothing about
    // the grant, and after a tenant change it is the previous tenant's.
    result = await manager.msalApp.acquireTokenSilent({account, scopes: granted, forceRefresh: true});
    // .default discovers the grant, but the running tool requests named scopes.
    // Prove that acquisition too: the two requests can receive different answers.
    // Keep the discovery scopes for access reporting, not the narrower tool set.
    // An alignment probe omits tool_options: it discovers the grant before
    // repairing an obsolete tool registration, not health for that old surface.
    toolResult = tool_options
      ? await manager.msalApp.acquireTokenSilent({account, scopes: resolveAuthScopes(tool_options), forceRefresh: true})
      : result;
  } catch (error) {
    return {state: classify(error)};
  }
  // As the tool's own check: a token is not a reachable mailbox.
  try {
    const response = await graph('https://graph.microsoft.com/v1.0/me', {headers: {Authorization: `Bearer ${toolResult.accessToken}`}, signal: AbortSignal.timeout(15000)});
    if (!response.ok) return {state: 'unreachable'};
  } catch {
    return {state: 'unreachable'};
  }
  const names = (result.scopes ?? []).map(graphName).filter(scope => /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(scope)).slice(0, 64);
  return {state: 'ok', scopes: names};
}

const graphOrigin = 'https://graph.microsoft.com';
const pinID = value => typeof value === 'string' && /^[A-Za-z0-9!_-]{1,256}$/.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const pinWriteScopes = new Set(['files.readwrite.all', 'sites.readwrite.all']);
const pinSelect = 'id,name,size,eTag,parentReference,root,folder,file,deleted,remoteItem,package';

// A continuation is private, but not trusted to name another Graph API or
// drive. Graph uses both query-string and OData function forms for delta.
function pinDeltaLink(raw, drive, root) {
  if (typeof raw !== 'string' || raw.length > 8192) throw Error('incomplete');
  const url = new URL(raw);
  if (url.origin !== graphOrigin || url.username || url.password || url.hash) throw Error('incomplete');
  const bases = [`${drive}/root/delta`, `${drive}/delta`, `${drive}/items/${root}/delta`];
  if (!bases.some(base => url.pathname === base ||
      (url.pathname.startsWith(base) && /^\(token=(?:[A-Za-z0-9._~%+=-]+|'[A-Za-z0-9._~%+=-]+')\)$/.test(url.pathname.slice(base.length))))) {
    throw Error('incomplete');
  }
  return url.href;
}

function pinRecord(item, driveID, rootID) {
  if (!object(item) || !pinID(item.id)) throw Error('incomplete');
  for (const facet of ['root', 'folder', 'file', 'deleted', 'remoteItem', 'package', 'parentReference']) {
    if (item[facet] != null && !object(item[facet])) throw Error('incomplete');
  }
  const parent = item.parentReference;
  if (parent?.driveId != null && parent.driveId !== driveID) throw Error('incomplete');
  if (item.deleted) return {id: item.id, kind: 3};
  if (item.id === rootID) {
    if (!item.root || !item.folder || item.file || item.remoteItem || item.package || parent?.id != null) throw Error('incomplete');
    return {id: rootID, kind: 2};
  }
  if (item.root || !pinID(parent?.id)) throw Error('incomplete');
  if (item.remoteItem || item.package || Boolean(item.folder) === Boolean(item.file)) {
    return {id: item.id, parent_id: parent.id, kind: 4};
  }
  // These values are metadata, not approved filesystem components. Size and
  // version may be unknown; a consumer must not quote or copy such a file.
  const {name, size, eTag} = item;
  return {id: item.id, parent_id: parent.id, kind: item.folder ? 2 : 1,
    name: typeof name === 'string' && name.length <= 512 ? name : undefined,
    size: Number.isSafeInteger(size) && size >= 0 ? size : undefined,
    etag: typeof eTag === 'string' && eTag.length <= 512 ? eTag : undefined};
}

// Inventory only: no content, upload sessions, writes or cursor persistence.
// The daemon holds the native lock and MCP pause until this child is reaped.
// A later transfer protocol must release the cache before moving any bytes.
export async function pinInventory({client_id, tenant_id, home_account_id, local_account_id, drive_id}, system = {}, graph = fetch) {
  validate({client_id, tenant_id});
  if (!home_account_id || !pinID(drive_id) ||
      (local_account_id !== undefined && (typeof local_account_id !== 'string' || local_account_id.length !== 36 || !guid.test(local_account_id)))) throw Error('invalid_input');
  const pin = pinOf({home_account_id});
  const manager = new AuthManager({
    auth: {clientId: client_id, authority: `https://login.microsoftonline.com/${tenant_id}`},
    system: {...system, loggerOptions: {loggerCallback() {}, piiLoggingEnabled: false}},
  }, scopes, pin, new DefaultTokenCacheStorage());
  let account;
  try {
    await manager.loadTokenCache();
    const accounts = await manager.msalApp.getTokenCache().getAllAccounts();
    if (accounts.length === 1) account = pinned(accounts, pin, tenant_id);
  } catch {
    return {state: 'refused'};
  }
  const localID = account?.localAccountId?.toLowerCase();
  if (!guid.test(localID ?? '') || (local_account_id !== undefined && localID !== local_account_id.toLowerCase())) return {state: 'refused'};
  let result;
  try {
    result = await manager.msalApp.acquireTokenSilent({account, scopes: granted, forceRefresh: true});
  } catch (error) {
    return {state: classify(error)};
  }
  if (!result.accessToken || result.account?.homeAccountId !== home_account_id ||
      result.account?.tenantId?.toLowerCase() !== tenant_id.toLowerCase() ||
      result.account?.localAccountId?.toLowerCase() !== localID) return {state: 'refused'};
  if (!(result.scopes ?? []).some(scope => pinWriteScopes.has(graphName(scope).toLowerCase()))) return {state: 'read_only'};

  const signal = AbortSignal.timeout(12000);
  const drive = `/v1.0/drives/${drive_id}`;
  let bytesLeft = 16 << 20;
  async function get(url) {
    let answer;
    try {
      answer = await graph(url, {method: 'GET', redirect: 'error', signal,
        headers: {Authorization: `Bearer ${result.accessToken}`, Accept: 'application/json'}});
    } catch { throw Error('unreachable'); }
    if (answer.status !== 200 || !answer.body) {
      await answer.body?.cancel();
      if (answer.status === 401 || answer.status === 403) throw Error('refused');
      if (answer.status === 429) throw Error('throttled');
      if (answer.status === 410) throw Error('expired');
      if (answer.status === 404) throw Error('incomplete');
      throw Error('unreachable');
    }
    const reader = answer.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        let chunk;
        try { chunk = await reader.read(); } catch { throw Error('unreachable'); }
        if (chunk.done) break;
        size += chunk.value.byteLength;
        bytesLeft -= chunk.value.byteLength;
        if (size > (2 << 20) || bytesLeft < 0) throw Error('limit');
        chunks.push(chunk.value);
      }
      return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks, size)));
    } finally {
      await reader.cancel();
    }
  }
  try {
    const root = await get(`${graphOrigin}${drive}/root?$select=${pinSelect}`);
    const rootRecord = pinRecord(root, drive_id, root?.id);
    if (rootRecord.kind !== 2) throw Error('incomplete');
    // Delta can omit the root itself; the separate read supplies it. Do not
    // mask a later tombstone or contradictory root record in the feed.
    const records = [rootRecord];
    let url = `${graphOrigin}${drive}/root/delta?$select=${pinSelect}`;
    const seen = new Set();
    for (let page = 0; page < 64; page++) {
      if (seen.has(url)) throw Error('incomplete');
      seen.add(url);
      const answer = await get(url);
      if (!object(answer) || !Array.isArray(answer.value)) throw Error('incomplete');
      if (records.length + answer.value.length > 12000) throw Error('limit');
      for (const item of answer.value) records.push(pinRecord(item, drive_id, root.id));
      const next = Object.hasOwn(answer, '@odata.nextLink');
      const done = Object.hasOwn(answer, '@odata.deltaLink');
      if (next === done) throw Error('incomplete');
      url = pinDeltaLink(answer[next ? '@odata.nextLink' : '@odata.deltaLink'], drive, root.id);
      if (done) return {state: 'ok', local_account_id: localID, root_id: root.id, records};
    }
    throw Error('limit');
  } catch (error) {
    const state = error?.message;
    return {state: ['unreachable', 'refused', 'throttled', 'expired', 'limit'].includes(state) ? state : 'incomplete'};
  }
}
