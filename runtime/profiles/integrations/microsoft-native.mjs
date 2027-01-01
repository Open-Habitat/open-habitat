// Same-UID private protocol adapter, not a credential broker. The caller owns
// staging/publication; only the pinned tool's native encrypted stores are written.
import { createHash } from 'node:crypto';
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

export class MicrosoftImportError extends Error {
  constructor(reason, entraCode) {
    super(reason);
    this.reason = reason;
    this.entraCode = entraCode;
  }
}

// Imports the grant and answers who MSAL recorded for it: the tenant, the
// tenant-local object id and the homeAccountId. Names are not compared;
// the daemon decides identity from these against Graph's answer.
export async function importGrant({client_id, tenant_id, refresh_token}, system = {}) {
  validate({client_id, tenant_id});
  if (typeof refresh_token !== 'string' || !refresh_token) throw Error('invalid_input');
  const app = application(client_id, tenant_id, system);
  // MSAL, not host code, creates the account/refresh records and owns rotation.
  let result;
  try {
    result = await app.acquireTokenByRefreshToken({ refreshToken: refresh_token, scopes: granted, forceCache: true });
  } catch (error) {
    // MSAL carries the first structured Entra number separately from the
    // exception text. Only numbers the daemon can act on cross the adapter.
    const code = error instanceof AuthError ? Number(error.errorNo) : 0;
    throw new MicrosoftImportError('refresh_failed', [65001, 65004, 90094, 50020, 50034, 90072].includes(code) ? code : undefined);
  }
  const account = result?.account;
  if (!account || account.tenantId?.toLowerCase() !== tenant_id.toLowerCase() || !guid.test(account.localAccountId ?? '') ||
      typeof account.homeAccountId !== 'string' || !/^[A-Za-z0-9._-]{1,160}$/.test(account.homeAccountId)) throw Error('account_mismatch');
  // The tool needs the identity read; any other scope may be missing.
  if (!result.scopes.some(scope => graphName(scope).toLowerCase() === 'user.read')) throw new MicrosoftImportError('missing_scopes');
  // One account per cache: MSAL lists one per tenant profile.
  const accounts = await app.getTokenCache().getAllAccounts();
  if (accounts.length !== 1 || accounts[0].homeAccountId !== account.homeAccountId) throw Error('account_mismatch');
  try {
    const storage = new DefaultTokenCacheStorage();
    await storage.save('token-cache', wrapCache(app.getTokenCache().serialize()));
    await storage.save('selected-account', wrapCache(JSON.stringify({accountId: result.account.homeAccountId})));
    // The daemon publishes only after a fresh MSAL instance reads the cache.
    const reloaded = application(client_id, tenant_id, system);
    const raw = await storage.load('token-cache');
    reloaded.getTokenCache().deserialize(unwrapCache(raw).data);
    const loaded = await reloaded.getTokenCache().getAllAccounts();
    if (loaded.length !== 1 || loaded[0].homeAccountId !== account.homeAccountId) throw Error('native_reload_failed');
  } catch {
    throw new MicrosoftImportError('cache_failed');
  }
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
    // Keep the two answers separate: discovery can suggest additions, but
    // only the installed tool set and its own token can establish access.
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
  const names = token => (token.scopes ?? []).map(graphName).filter(scope => /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(scope)).slice(0, 64);
  return {state: 'ok', scopes: names(result), tool_scopes: tool_options ? names(toolResult) : undefined};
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

// Once this returns, the native cache is no longer accessed. The transfer
// adapter must wait for the daemon to resume MCP before it uses the token.
async function pinAccess({client_id, tenant_id, home_account_id, local_account_id, drive_id}, system, discovering = false) {
  validate({client_id, tenant_id});
  if (!home_account_id || (!discovering && !pinID(drive_id)) ||
      (local_account_id !== undefined && (typeof local_account_id !== 'string' || local_account_id.length !== 36 || !guid.test(local_account_id)))) throw Error('invalid_input');
  return nativeAccess({client_id, tenant_id, home_account_id, local_account_id}, system, pinWriteScopes);
}

async function nativeAccess({client_id, tenant_id, home_account_id, address, local_account_id}, system, writeScopes) {
  const pin = pinOf({home_account_id, address});
  const storage = new DefaultTokenCacheStorage();
  // Don't hand off if the native cache plugin couldn't persist rotation.
  storage.failClosed = true;
  const manager = new AuthManager({
    auth: {clientId: client_id, authority: `https://login.microsoftonline.com/${tenant_id}`},
    system: {...system, loggerOptions: {loggerCallback() {}, piiLoggingEnabled: false}},
  }, scopes, pin, storage);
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
  if (!result.accessToken || result.account?.homeAccountId !== account.homeAccountId ||
      result.account?.tenantId?.toLowerCase() !== tenant_id.toLowerCase() ||
      result.account?.localAccountId?.toLowerCase() !== localID) return {state: 'refused'};
  if (!(result.scopes ?? []).some(scope => writeScopes.has(graphName(scope).toLowerCase()))) return {state: 'read_only'};

  return {state: 'ok', localID, token: result.accessToken, scopes: result.scopes};
}

export class PinThrottled extends Error {
  constructor(headers) {
    super('throttled');
    const value = headers.get('retry-after');
    if (/^[1-9][0-9]{0,8}$/.test(value ?? '')) this.seconds = Number(value);
  }
}

function pinGraphReader(graph, token, signal) {
  let bytesLeft = 16 << 20;
  return async function read(url, body) {
    let answer;
    try {
      const headers = {Authorization: `Bearer ${token}`, Accept: 'application/json'};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      answer = await graph(url, {method: body === undefined ? 'GET' : 'POST', body, redirect: 'error', signal, headers});
    } catch { throw Error('unreachable'); }
    if (answer.status !== (body === undefined ? 200 : 201) || !answer.body) {
      await answer.body?.cancel();
      if (answer.status === 401 || answer.status === 403) throw Error('refused');
      if (answer.status === 429) throw new PinThrottled(answer.headers);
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
  };
}

const draftProperty = 'String {8711ab79-da74-4d12-8498-bc869c05fb89} Name OpenHabitatDraftKey';
const mailWriteScopes = new Set(['mail.readwrite']);
const mailAddress = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const messageID = /^[a-z0-9_-][a-z0-9_+=-]{0,1023}$/i;
const graphRoot = 'https://graph.microsoft.com/v1.0/me';

// A retry only reads Drafts. Graph gets a single POST without the native
// client's retry middleware: a transport failure does not undo a write.
export async function mailDraft(request, system = {}, graph = fetch) {
  const {mark, repeat, draft} = request;
  validate(request);
  if (typeof mark !== 'string' || !/^[0-9a-f]{64}$/.test(mark) || typeof repeat !== 'boolean' ||
      (repeat ? draft !== undefined : !object(draft))) throw Error('invalid_input');
  const props = {singleValueExtendedProperties: [{id: draftProperty, value: mark}]};
  const drafts = `${graphRoot}/mailFolders/drafts/messages`;
  let path = drafts, payload;
  if (!repeat) {
    if (typeof draft.body !== 'string' || (draft.reply_to !== undefined && !messageID.test(draft.reply_to))) throw Error('invalid_input');
    if (draft.reply_to !== undefined) {
      path = `${graphRoot}/messages/${encodeURIComponent(draft.reply_to)}/createReply`;
      payload = {...(draft.body ? {comment: draft.body} : {}), message: props};
    } else {
      payload = {...props, subject: draft.subject ?? '', body: {contentType: 'Text', content: draft.body}};
      for (const field of ['to', 'cc', 'bcc']) {
        if (draft[field] === undefined) continue;
        if (!Array.isArray(draft[field]) || !draft[field].every(address => typeof address === 'string' && mailAddress.test(address))) throw Error('invalid_input');
        payload[`${field}Recipients`] = draft[field].map(address => ({emailAddress: {address}}));
      }
    }
  }
  const access = await nativeAccess(request, system, mailWriteScopes);
  if (access.state !== 'ok') return {state: 'not_attempted'};
  const signal = AbortSignal.timeout(12000);
  const read = pinGraphReader(graph, access.token, signal);
  if (!repeat && draft.reply_to === undefined) {
    // The local connection label can be a different UPN or an old address.
    // Use the primary mail address on the same pinned /me used for the write.
    try {
      const me = await read(`${graphRoot}?$select=mail,userPrincipalName`);
      const sender = me.mail || me.userPrincipalName;
      if (typeof sender !== 'string' || !mailAddress.test(sender)) return {state: 'not_attempted'};
      payload.from = {emailAddress: {address: sender}};
    } catch { return {state: 'not_attempted'}; }
  }
  try {
    if (repeat) {
      const query = new URLSearchParams({$select: 'id,isDraft', $top: '2',
        $filter: `singleValueExtendedProperties/any(p:p/id eq '${draftProperty}' and p/value eq '${mark}')`});
      const found = await read(`${drafts}?${query}`);
      if (!Array.isArray(found.value) || found['@odata.nextLink'] || found.value.length > 1) return {state: 'unknown'};
      if (found.value.length === 0 || found.value[0]?.isDraft === false) return {state: 'not_found'};
      return draftAnswer(found.value[0]);
    }
    if (signal.aborted) return {state: 'not_attempted'};
    return draftAnswer(await read(path, JSON.stringify(payload)));
  } catch {
    return {state: 'unknown'};
  }
}

// Graph reads on the same tenant-pinned mail grant as the managed relay.
// Explicit well-known paths identify folders without translating names.
const mailReadScopes = new Set(['mail.read', 'mail.readwrite']);
export async function mailRead(request, system = {}, graph = fetch) {
  validate(request);
  if (typeof request.folders !== 'boolean') throw Error('invalid_input');
  const access = await nativeAccess(request, system, mailReadScopes);
  if (access.state !== 'ok') return {state: access.state};
  const get = pinGraphReader(graph, access.token, AbortSignal.timeout(12000));
  const mail = `${graphRoot}/mailFolders`;
  try {
    if (request.folders) {
      const pairs = Object.entries({inbox: 'inbox', drafts: 'drafts', archive: 'archive', sent: 'sentitems', trash: 'deleteditems'});
      const folders = await Promise.all(pairs.map(async ([role, wellKnown]) => {
        try {
          const item = await get(`${mail}/${wellKnown}?$select=id,displayName`);
          if (typeof item?.id !== 'string' || typeof item.displayName !== 'string') throw Error('invalid_item');
          return {id: item.id, name: item.displayName, roles: [role]};
        } catch (error) {
          if (error?.message === 'incomplete') return undefined;
          throw error;
        }
      }));
      if (!folders[0]) return {state: 'no_mailbox'};
      return {state: 'ok', folders: folders.filter(Boolean)};
    }
    const query = new URLSearchParams({$top: '10', $orderby: 'receivedDateTime desc',
      $select: 'id,subject,receivedDateTime,from,isRead'});
    const answer = await get(`${mail}/inbox/messages?${query}`);
    if (!Array.isArray(answer.value) || answer.value.length > 10) return {state: 'unreachable'};
    return {state: 'ok', messages: answer.value.map(item => ({
      id: item.id, subject: item.subject, date: item.receivedDateTime, read: item.isRead,
      from: item.from?.emailAddress ? [{name: item.from.emailAddress.name, email: item.from.emailAddress.address}] : [],
    }))};
  } catch (error) {
    return {state: error instanceof PinThrottled ? 'throttled' : error?.message === 'incomplete' ? 'no_mailbox' :
      error?.message === 'refused' ? 'access_refused' : 'unreachable'};
  }
}

function draftAnswer(item) {
  return item?.isDraft === true && typeof item.id === 'string' && messageID.test(item.id)
    ? {state: 'ok', id: item.id} : {state: 'unknown'};
}

// Inventory holds the native lock and MCP pause until the child is reaped.
export async function pinInventory(request, system = {}, graph = fetch) {
  const access = await pinAccess(request, system);
  if (access.state !== 'ok') return {state: access.state};
  const {drive_id, root_id, delta_link, local_account_id} = request;
  const get = pinGraphReader(graph, access.token, AbortSignal.timeout(12000));
  const drive = `/v1.0/drives/${drive_id}`;
  try {
    const records = [];
    let rootID, url;
    if (delta_link !== undefined || root_id !== undefined) {
      if (!pinID(root_id) || local_account_id === undefined) throw Error('incomplete');
      rootID = root_id;
      url = pinDeltaLink(delta_link, drive, rootID);
    } else {
      const root = await get(`${graphOrigin}${drive}/root?$select=${pinSelect}`);
      const rootRecord = pinRecord(root, drive_id, root?.id);
      if (rootRecord.kind !== 2) throw Error('incomplete');
      // Delta can omit the root itself; the separate read supplies it. Do
      // not mask a later tombstone or contradictory root record in the feed.
      rootID = rootRecord.id;
      records.push(rootRecord);
      url = `${graphOrigin}${drive}/root/delta?$select=${pinSelect}`;
    }
    const seen = new Set();
    for (let page = 0; page < 64; page++) {
      if (seen.has(url)) throw Error('incomplete');
      seen.add(url);
      const answer = await get(url);
      if (!object(answer) || !Array.isArray(answer.value)) throw Error('incomplete');
      if (records.length + answer.value.length > 12000) throw Error('limit');
      for (const item of answer.value) records.push(pinRecord(item, drive_id, rootID));
      const next = Object.hasOwn(answer, '@odata.nextLink');
      const done = Object.hasOwn(answer, '@odata.deltaLink');
      if (next === done) throw Error('incomplete');
      url = pinDeltaLink(answer[next ? '@odata.nextLink' : '@odata.deltaLink'], drive, rootID);
      if (done) return {state: 'ok', local_account_id: access.localID, root_id: rootID, records, delta_link: url};
    }
    throw Error('limit');
  } catch (error) {
    const state = error?.message;
    if (error instanceof PinThrottled && error.seconds) return {state, retry_after_seconds: error.seconds};
    return {state: ['unreachable', 'refused', 'throttled', 'expired', 'limit'].includes(state) ? state : 'incomplete'};
  }
}

function pinNext(answer, collection) {
  if (!Object.hasOwn(answer, '@odata.nextLink')) return '';
  const raw = answer['@odata.nextLink'];
  if (typeof raw !== 'string' || raw.length > 8192) throw Error('incomplete');
  const next = new URL(raw);
  if (next.origin !== graphOrigin || next.username || next.password || next.hash ||
      decodeURIComponent(next.pathname) !== collection.slice(graphOrigin.length)) throw Error('incomplete');
  return collection + next.search;
}

async function* pinList(get, collection, select, maxItems) {
  const seen = new Set();
  let url = `${collection}?$select=${select}`;
  for (let count = 0; url;) {
    if (seen.has(url)) throw Error('incomplete');
    if (seen.size >= 16) throw Error('limit');
    seen.add(url);
    const answer = await get(url);
    if (!object(answer) || !Array.isArray(answer.value)) throw Error('incomplete');
    for (const item of answer.value) {
      if (++count > maxItems) throw Error('limit');
      yield item;
    }
    url = pinNext(answer, collection);
  }
}

// A fresh connection does not install rclone aliases. Use the same signed-in
// account for discovery; do not enable legacy sync to obtain a picker list.
export async function pinLibraries(request, system = {}, graph = fetch) {
  const access = await pinAccess(request, system, true);
  if (access.state !== 'ok') return {state: access.state};
  const get = pinGraphReader(graph, access.token, AbortSignal.timeout(12000));
  const base = `${graphOrigin}/v1.0`;
  const choices = new Map(), sites = new Set();
  const text = value => typeof value === 'string' && value.length > 0 && value.length <= 512;
  const drives = async (endpoint, kind, site) => {
    for await (const d of pinList(get, base + endpoint, 'id,name,driveType', 256)) {
      if (d?.driveType !== kind) continue;
      if (!pinID(d.id) || !text(d.name)) throw Error('incomplete');
      if (!choices.has(d.id) && choices.size >= 256) throw Error('limit');
      choices.set(d.id, {id: d.id, name: site ? `${site} / ${d.name}` : d.name, service: site ? 'sharepoint' : 'onedrive'});
    }
  };
  let failure;
  const attempt = async work => {
    try { await work(); }
    catch (error) {
      failure ??= error;
      if (['throttled', 'unreachable', 'limit'].includes(error?.message)) throw error;
    }
  };
  try {
    await attempt(() => drives('/me/drives', 'business', ''));
    if (access.scopes.some(scope => /^sites\.read(?:write)?\.all$/i.test(graphName(scope)))) {
      await attempt(async () => {
        for await (const site of pinList(get, `${base}/me/followedSites`, 'id,displayName', 32)) {
          const parts = typeof site?.id === 'string' ? site.id.split(',') : [];
          if (parts.length !== 3 || !/^[a-z0-9][a-z0-9.-]{0,251}[a-z0-9]$/i.test(parts[0]) ||
              !parts.slice(1).every(part => guid.test(part)) || !text(site.displayName)) {
            failure ??= Error('incomplete');
            continue;
          }
          if (sites.has(site.id)) continue;
          sites.add(site.id);
          await attempt(() => drives(`/sites/${site.id}/drives`, 'documentLibrary', site.displayName));
        }
      });
    }
  } catch (error) { failure = error; }
  if (failure && choices.size === 0) return pinBrowseError(failure);
  return {state: 'ok', local_account_id: access.localID, choices: [...choices.values()], ...(failure && {limited: true})};
}

function pinBrowseError(error) {
  if (error instanceof PinThrottled && error.seconds) return {state: 'throttled', retry_after_seconds: error.seconds};
  const state = error?.message;
  return {state: ['unreachable', 'refused', 'throttled', 'limit'].includes(state) ? state : 'incomplete'};
}

// Browsing never supplies the snapshot for a quote. Bound the full browse
// result and follow continuations only for this exact children collection.
export async function pinBrowse(request, system = {}, graph = fetch) {
  const {drive_id, folder_id} = request;
  if (folder_id !== undefined && !pinID(folder_id)) return {state: 'refused'};
  const access = await pinAccess(request, system);
  if (access.state !== 'ok') return {state: access.state};
  const get = pinGraphReader(graph, access.token, AbortSignal.timeout(12000));
  const drive = `${graphOrigin}/v1.0/drives/${drive_id}`;
  try {
    const selected = await get(`${drive}/${folder_id ? `items/${folder_id}` : 'root'}?$select=${pinSelect}`);
    const folder = pinRecord(selected, drive_id, selected?.root ? selected.id : undefined);
    if (folder.kind !== 2 || (folder_id ? folder.id !== folder_id || selected.root : !selected.root)) throw Error('incomplete');
    const collection = `${drive}/items/${folder.id}/children`;
    const choices = new Map();
    for await (const item of pinList(get, collection, pinSelect, 3000)) {
      // Ignore shortcuts, nonfolders and packages; never traverse them.
      if (!item?.folder || item.remoteItem || item.package || item.deleted) continue;
      const record = pinRecord(item, drive_id);
      if (record.kind !== 2 || record.parent_id !== folder.id || !record.name) throw Error('incomplete');
      choices.set(record.id, {id: record.id, name: record.name});
      if (choices.size > 256) throw Error('limit');
    }
    return {state: 'ok', local_account_id: access.localID, choices: [...choices.values()]};
  } catch (error) { return pinBrowseError(error); }
}

export class PinCreateCollision extends Error {}

// Create only in the selected folder itself. Graph cannot make a descendant
// ancestry check a precondition on the final range. Do not retry fragments:
// a lost final response is settled by the daemon's durable read-back.
export async function pinCreate(request, {handoff, input, commit}, system = {}, graph = fetch) {
  const {drive_id, folder_id, parent_id, parent_path, local_account_id, name, size, digest} = request;
  const component = value => typeof value === 'string' && value.length > 0 && value.length <= 255 &&
    value !== '.' && value !== '..' && value.trim() === value && !value.endsWith('.') &&
    !/[\\/:*?"<>|\x00-\x1f\x7f]/.test(value);
  if (!pinID(folder_id) || parent_id !== folder_id || parent_path !== '' || typeof local_account_id !== 'string' ||
      !component(name) || typeof digest !== 'string' || !/^[0-9a-f]{64}$/.test(digest) ||
      typeof size !== 'string' || !/^[1-9][0-9]{0,8}$/.test(size) || Number(size) > (64 << 20)) throw Error('invalid_input');
  const access = await pinAccess(request, system);
  if (access.state !== 'ok') throw Error('not_ready');
  await handoff();
  const signal = AbortSignal.timeout(45000);
  const drive = `${graphOrigin}/v1.0/drives/${drive_id}`;
  const get = pinGraphReader(graph, access.token, signal);
  async function checkFolder() {
    const selected = await get(`${drive}/items/${folder_id}?$select=${pinSelect}`);
    const record = pinRecord(selected, drive_id, selected?.root ? folder_id : undefined);
    if (record.id !== folder_id || record.kind !== 2) throw Error('changed');
  }
  await checkFolder();
  const encoded = encodeURIComponent(name).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  const session = await graph(`${drive}/items/${folder_id}:/${encoded}:/createUploadSession`, {
    method: 'POST', redirect: 'error', signal,
    headers: {Authorization: `Bearer ${access.token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({item: {'@microsoft.graph.conflictBehavior': 'fail'}}), // the name is in the address only; SharePoint refuses it twice
  });
  const answer = await pinJSONResponse(session, 8192);
  const uploadURL = pinTransferURL(answer?.uploadUrl);
  // The caller already staged these bytes; no request can publish them
  // before the separate committing-range handshake.
  const bytes = await input(Number(size));
  if (bytes.byteLength !== Number(size) || createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('incomplete');
  const fragment = 10 << 20; // a multiple of Graph's 320 KiB fragment unit
  for (let begin = 0; begin < bytes.length; begin += fragment) {
    const end = Math.min(begin + fragment, bytes.length);
    // The chosen parent is bound by ID, never by its display location.
    // Check it is still an accessible ordinary folder before committing.
    if (end === bytes.length) {
      await checkFolder();
      signal.throwIfAborted();
      await commit(); // daemon durably records that this range may be sent
    }
    const reply = await graph(uploadURL, {method: 'PUT', redirect: 'error', signal,
      headers: {'Content-Length': String(end - begin), 'Content-Range': `bytes ${begin}-${end-1}/${bytes.length}`},
      body: bytes.subarray(begin, end),
    });
    if (end === bytes.length) {
      if (reply.status === 409) {
        const rejected = await pinJSONResponse(reply, 8192, 409);
        if (rejected?.error?.code === 'nameAlreadyExists') throw new PinCreateCollision('name collision');
        throw Error('incomplete');
      }
      // The final response may carry only default driveItem fields. Read
      // its ID on Graph for the parent and version (never use a reply URL).
      const completed = await pinJSONResponse(reply, 8192, reply.status === 200 ? 200 : 201);
      if (!pinID(completed?.id)) throw Error('incomplete');
      const created = pinRecord(await get(`${drive}/items/${completed.id}?$select=${pinSelect}`), drive_id);
      if (created.id !== completed.id || created.kind !== 1 || created.name !== name || created.size !== bytes.length || created.parent_id !== folder_id ||
          (completed.eTag != null && completed.eTag !== created.etag) || typeof created.etag !== 'string' ||
          !/^[\x21-\x7e]{1,512}$/.test(created.etag)) throw Error('incomplete');
      return {id: created.id, etag: created.etag};
    }
    await reply.body?.cancel();
    if (reply.status === 429) throw new PinThrottled(reply.headers);
    if (reply.status !== 202) throw Error('incomplete');
  }
}

async function pinJSONResponse(response, limit, status = 200) {
  if (response.status !== status || !response.body) {
    await response.body?.cancel();
    if (response.status === 429) throw new PinThrottled(response.headers);
    throw Error('incomplete');
  }
  const reader = response.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) throw Error('incomplete');
      chunks.push(part.value);
    }
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks, size)));
  } finally { await reader.cancel(); }
}

function pinTransferURL(location) {
  if (typeof location !== 'string' || !location || location.length > 8192) throw Error('incomplete');
  const target = new URL(location);
  if (target.protocol !== 'https:' || target.port || target.username || target.password || target.hash ||
      !['.sharepoint.com', '.1drv.com'].some(suffix => target.hostname.endsWith(suffix))) throw Error('incomplete');
  return target.href;
}

// A download stages one already inventoried file, without publishing it.
// This is a bounded read, not a write authorization or a membership proof.
export async function pinDownload(request, {handoff, data, write, fetched}, system = {}, graph = fetch) {
  const {drive_id, item_id, parent_id, local_account_id, etag, size} = request;
  const validVersion = version => typeof version === 'string' && /^[\x21-\x7e]{1,512}$/.test(version);
  if (!pinID(item_id) || (!fetched && (!pinID(parent_id) || typeof local_account_id !== 'string' ||
      !validVersion(etag) || typeof size !== 'string' || !/^(?:0|[1-9][0-9]{0,8})$/.test(size) || Number(size) > (64 << 20)))) throw Error('invalid_input');
  const access = await pinAccess(request, system);
  if (access.state !== 'ok') throw Error('not_ready');
  await handoff();
  const signal = AbortSignal.timeout(45000);
  const url = `${graphOrigin}/v1.0/drives/${drive_id}/items/${item_id}`;
  const get = pinGraphReader(graph, access.token, signal);
  async function readVersion() {
    const item = pinRecord(await get(`${url}?$select=${pinSelect}`), drive_id);
    if (item.kind !== 1 || item.id !== item_id || !pinID(item.parent_id) || !validVersion(item.etag) ||
        item.size === undefined || item.size > (64 << 20)) throw Error('changed');
    return item;
  }
  const version = await readVersion();
  if (!fetched && (version.parent_id !== parent_id || version.etag !== etag || version.size !== Number(size))) throw Error('changed');
  // Graph's /content returns a preauthenticated URL. Never follow it with
  // the Graph bearer, and never expose the URL to the caller or diagnostics.
  const redirect = await graph(`${url}/content`, {redirect: 'manual', signal,
    headers: {Authorization: `Bearer ${access.token}`}});
  await redirect.body?.cancel();
  if (redirect.status === 429) throw new PinThrottled(redirect.headers);
  if (redirect.status !== 302) throw Error('incomplete');
  const target = pinTransferURL(redirect.headers.get('location'));
  const answer = await graph(target, {redirect: 'error', signal});
  if (answer.status !== 200 || !answer.body || answer.headers.has('content-range')) {
    await answer.body?.cancel();
    if (answer.status === 429) throw new PinThrottled(answer.headers);
    throw Error('incomplete');
  }
  const reader = answer.body.getReader();
  try {
    if (fetched) {
      const contentType = answer.headers.get('content-type');
      await fetched({local_account_id: access.localID, etag: version.etag, size: version.size,
        content_type: contentType && contentType.length <= 256 ? contentType : undefined});
    }
    await data();
    let left = version.size;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      left -= chunk.value.byteLength;
      if (left < 0) throw Error('incomplete');
      await write(chunk.value);
    }
    if (left !== 0) throw Error('incomplete');
  } finally {
    await reader.cancel();
  }
  const after = await readVersion();
  if (after.parent_id !== version.parent_id || after.etag !== version.etag || after.size !== version.size) throw Error('changed');
}
