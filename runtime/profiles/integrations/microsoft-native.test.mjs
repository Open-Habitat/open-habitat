import { network, oid } from './synthetic-entra.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// All transport is synthetic; the pinned MSAL and MCP AuthManager/storage are
// real. Never accept a provider endpoint override in the production helper.
const client = '00000000-0000-0000-0000-000000000001';
const tenant = '00000000-0000-0000-0000-000000000002';
const root = await fs.mkdtemp(path.join(process.env.TMPDIR || '/var/tmp', 'oh-msal-'));
process.env.HOME = root;
process.env.MS365_MCP_LOG_DIR = path.join(root, 'logs');
process.env.MS365_MCP_USE_KEYTAR = 'false';
const { importGrant, mailDraft, mailRead, pinBrowse, pinCreate, pinDownload, pinInventory, pinLibraries, verifyGrant, scopes } = await import('./microsoft-native.mjs');
const { default: AuthManager } = await import('@softeria/ms-365-mcp-server/dist/auth.js');
const { DefaultTokenCacheStorage, resetCacheKeyForTests } = await import('@softeria/ms-365-mcp-server/dist/token-cache-storage.js');

{
  const directory = path.join(root, 'work');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const state = {polls: 0, refuse: false};
  const networkClient = network(tenant, state);
  const request = {client_id: client, tenant_id: tenant, address: 'person@example.test', refresh_token: 'synthetic-refresh-original', tool_options: {orgMode: true, enabledTools: '^(create-draft-email|send-mail|get-current-user)$', allowedScopes: scopes.join(' ')}};
  const imported = await importGrant(request, {networkClient});
  assert.ok(state.lastScope.split(' ').includes('https://graph.microsoft.com/.default'), 'import named permissions');
  // The immutable identifiers MSAL recorded, which the daemon pins.
  assert.deepEqual(imported, {tenant_id: tenant, local_account_id: oid, home_account_id: `${oid}.${tenant}`});
  const before = new Map();
  for (const name of ['.token-cache.json', '.cache-key', '.selected-account.json']) {
    const file = path.join(directory, name);
    assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
    before.set(name, await fs.readFile(file, 'utf8'));
  }
  assert.ok(!before.get('.token-cache.json').includes('synthetic-refresh'));
  // Names are not compared at import: a different MSAL username imports.
  state.username = 'renamed@example.test';
  assert.equal((await importGrant(request, {networkClient})).home_account_id, imported.home_account_id);
  delete state.username;
  await importGrant(request, {networkClient});
  const storedRefresh = 'synthetic-refresh-' + state.polls;
  for (const name of before.keys()) before.set(name, await fs.readFile(path.join(directory, name), 'utf8'));
  // An account of another tenant than the authority asked is refused.
  state.tid = '00000000-0000-0000-0000-0000000000cc';
  await assert.rejects(importGrant(request, {networkClient}), /account_mismatch/);
  delete state.tid;
  state.refuse = true;
  state.codes = [65001];
  await assert.rejects(importGrant(request, {networkClient}), {message: 'refresh_failed', reason: 'refresh_failed', entraCode: 65001});
  // Unrecognized codes and provider error descriptions do not cross the adapter.
  state.codes = [70008];
  await assert.rejects(importGrant(request, {networkClient}), error =>
    error.message === 'refresh_failed' && error.entraCode === undefined);
  delete state.codes;
  state.refuse = false;
  // The identity read is required; any other permission may be missing.
  state.omitScope = 'User.Read';
  await assert.rejects(importGrant(request, {networkClient}), /missing_scopes/);
  delete state.omitScope;
  state.cancelled = true;
  await assert.rejects(importGrant(request, {networkClient}));
  state.cancelled = false;
  for (const [name, bytes] of before) assert.equal(await fs.readFile(path.join(directory, name), 'utf8'), bytes, 'failed replacement altered native credentials');
  const cachePath = process.env.MS365_MCP_TOKEN_CACHE_PATH;
  const blocked = path.join(root, 'not-a-directory');
  await fs.writeFile(blocked, 'synthetic file');
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(blocked, '.token-cache.json');
  await assert.rejects(importGrant(request, {networkClient}), {message: 'cache_failed', reason: 'cache_failed'});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = cachePath;
  const manager = new AuthManager({auth: {clientId: client, authority: `https://login.microsoftonline.com/${request.tenant_id}`}, system: {networkClient, loggerOptions: {loggerCallback() {}}}}, scopes, {expectedUsername: request.address}, new DefaultTokenCacheStorage());
  await manager.loadTokenCache();
  state.expectedRefresh = storedRefresh;
  const beforeRefresh = state.polls;
  assert.ok((await manager.getToken()).startsWith('synthetic-access-'));
  assert.equal(state.polls, beforeRefresh + 1, 'native tool did not silently refresh reloaded state');
  const reloaded = new AuthManager(manager.config, scopes, {expectedUsername: request.address}, new DefaultTokenCacheStorage());
  await reloaded.loadTokenCache();
  assert.ok((await reloaded.getToken()).startsWith('synthetic-access-'));
  assert.ok((await manager.getToken(true)).startsWith('synthetic-access-'), 'long-lived manager did not observe another native writer rotation');
  delete state.expectedRefresh;
  for (const audience of ['common', 'organizations', 'consumers']) await assert.rejects(importGrant({...request, tenant_id: audience}, {networkClient}), /invalid_input/);
  console.log('PASS work native import/reload/rotation/refusal');

  // verify: the tenant's answer becomes a fixed state from MSAL's codes.
  const graph = status => async (url, options) => {
    assert.equal(url, 'https://graph.microsoft.com/v1.0/me');
    assert.match(options.headers.Authorization, /^Bearer synthetic-access-/);
    return new Response('{}', {status});
  };
  // Access tokens now outlive the checks: a cached one must not answer.
  state.expiresIn = 3600;
  const stored = await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8');
  const polls = state.polls;
  const verified = await verifyGrant(request, {networkClient}, graph(200));
  assert.equal(verified.state, 'ok');
  for (const scope of ['User.Read', 'Mail.Send']) assert.ok(verified.scopes.includes(scope), JSON.stringify(verified));
  assert.equal((await verifyGrant(request, {networkClient}, graph(200))).state, 'ok');
  assert.equal(state.polls, polls + 4, 'verify did not ask the tenant for both discovery and tool scopes');
  // The tenant adds consent after this cache was written. An ordinary
  // refresh of the same stored login can discover it without a device code.
  assert.ok(!verified.scopes.includes('Files.Read.All'));
  state.scopes = [...verified.scopes, 'Files.Read.All'];
  const added = await verifyGrant(request, {networkClient}, graph(200));
  assert.equal(added.state, 'ok');
  assert.ok(added.scopes.includes('Files.Read.All') && added.tool_scopes.includes('Mail.ReadWrite'));
  delete state.scopes;
  // A narrower grant is named as the tenant answered it.
  state.omitScope = 'Mail.Send';
  assert.equal((await verifyGrant({...request, tool_options: undefined}, {networkClient}, graph(200))).state, 'ok', 'alignment discovery must not require obsolete named scopes');
  assert.equal((await verifyGrant(request, {networkClient}, graph(200))).state, 'refused', 'discovery must not mask a refused tool acquisition');
  const narrower = await verifyGrant({...request, tool_options: {orgMode: true, enabledTools: '^(create-draft-email|get-current-user)$', allowedScopes: 'User.Read Mail.ReadWrite'}}, {networkClient}, graph(200));
  assert.equal(narrower.state, 'ok');
  assert.ok(!narrower.scopes.includes('Mail.Send') && narrower.scopes.includes('Mail.ReadWrite'), JSON.stringify(narrower));
  delete state.omitScope;
  assert.notEqual(await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8'), stored, 'rotated grant not persisted in the native store');
  assert.equal((await verifyGrant(request, {networkClient}, graph(503))).state, 'unreachable');
  assert.equal((await verifyGrant(request, {networkClient}, async () => { throw Error('offline'); })).state, 'unreachable');
  const cases = [
    [{refuse: true}, 'refused'],
    [{refuse: true, codes: [700082]}, 'refused'],
    [{refuse: 'interaction_required', codes: [50076]}, 'refused'],
    [{refuse: 'invalid_client', codes: [700016]}, 'refused'],
    [{refuse: true, codes: [50020]}, 'outside_tenant'],
    [{refuse: true, codes: [90072]}, 'outside_tenant'],
    [{unavailable: true}, 'unreachable'],
    // MSAL picks its interaction-required class from description text too.
    [{unavailable: true, description: 'synthetic outage; login_required'}, 'unreachable'],
    [{cancelled: true}, 'unreachable'],
  ];
  for (const [answer, expected] of cases) {
    Object.assign(state, answer);
    assert.deepEqual(await verifyGrant(request, {networkClient}, graph(200)), {state: expected}, JSON.stringify(answer));
    for (const key of Object.keys(answer)) delete state[key];
  }
  // The grant still works once the tenant answers again.
  assert.equal((await verifyGrant(request, {networkClient}, graph(200))).state, 'ok');
  assert.equal((await verifyGrant({...request, address: 'other@example.test'}, {networkClient}, graph(200))).state, 'refused');
  // The immutable pin selects the account by homeAccountId and tenant.
  const {address: _, ...unpinned} = request;
  const homePinned = {...unpinned, home_account_id: imported.home_account_id};
  assert.equal((await verifyGrant(homePinned, {networkClient}, graph(200))).state, 'ok');
  assert.equal((await verifyGrant({...unpinned, home_account_id: `${oid}.00000000-0000-0000-0000-0000000000cc`}, {networkClient}, graph(200))).state, 'refused');
  // Neither pin reaches an account of another tenant than the authority.
  assert.equal((await verifyGrant({...request, tenant_id: '00000000-0000-0000-0000-0000000000cc'}, {networkClient}, graph(200))).state, 'refused');
  assert.equal((await verifyGrant({...homePinned, tenant_id: '00000000-0000-0000-0000-0000000000cc'}, {networkClient}, graph(200))).state, 'refused');
  await assert.rejects(verifyGrant({...homePinned, address: request.address}, {networkClient}, graph(200)), /invalid_input/);
  await assert.rejects(verifyGrant(unpinned, {networkClient}, graph(200)), /invalid_input/);
  await assert.rejects(verifyGrant({...request, tenant_id: 'common'}, {networkClient}, graph(200)), /invalid_input/);
  // An idle native child has already read the key. Reconnect imports into a
  // fresh directory/process, then publishes that entire directory, as Go does.
  // No real tenant or wall-clock expiry is involved.
  state.expiresIn = 1;
  await importGrant(request, {networkClient});
  const old = new AuthManager(manager.config, scopes, {expectedUsername: request.address}, new DefaultTokenCacheStorage());
  await old.loadTokenCache();
  const oldAccount = await old.getCurrentAccount();
  const stage = path.join(root, 'reconnect');
  await fs.mkdir(stage, {mode: 0o700});
  const childEnv = {...process.env, MS365_MCP_TOKEN_CACHE_PATH: path.join(stage, '.token-cache.json'), MS365_MCP_SELECTED_ACCOUNT_PATH: path.join(stage, '.selected-account.json')};
  const imports = `import {importGrant} from ${JSON.stringify(new URL('./microsoft-native.mjs', import.meta.url).href)}; import {network} from ${JSON.stringify(new URL('./synthetic-entra.mjs', import.meta.url).href)};`;
  execFileSync(process.execPath, ['--input-type=module', '-e', imports + `await importGrant(${JSON.stringify(request)}, {networkClient: network(${JSON.stringify(tenant)}, {polls: 1000})});`], {env: childEnv, timeout: 15000, stdio: 'pipe'});
  const previous = path.join(root, 'previous');
  await fs.rename(directory, previous);
  await fs.rename(stage, directory);
  state.expectedRefresh = 'synthetic-refresh-1001';
  // Force the next native tool acquisition through MSAL rather than its token
  // shortcut. The old child cannot decrypt the replacement with its old key.
  await assert.rejects(old.msalApp.acquireTokenSilent({account: oldAccount, scopes, forceRefresh: true}), /invalid_grant/);
  // A fresh child (what the slot now guarantees after publication) reads the
  // new key and rotates the new grant. Another fresh process must consume that
  // rotation rather than the original token.
  const freshCode = imports + `import AuthManager from '@softeria/ms-365-mcp-server/dist/auth.js'; import {DefaultTokenCacheStorage} from '@softeria/ms-365-mcp-server/dist/token-cache-storage.js'; const state = {polls: 2000, expectedRefresh: 'synthetic-refresh-1001'}; const m = new AuthManager({auth: {clientId: ${JSON.stringify(client)}, authority: 'https://login.microsoftonline.com/${tenant}'}, system: {networkClient: network(${JSON.stringify(tenant)}, state), loggerOptions: {loggerCallback(){}}}}, ${JSON.stringify(scopes)}, {expectedUsername: ${JSON.stringify(request.address)}}, new DefaultTokenCacheStorage()); await m.loadTokenCache(); if (!(await m.getToken()).startsWith('synthetic-access-')) throw Error('no token');`;
  execFileSync(process.execPath, ['--input-type=module', '-e', freshCode], {cwd: path.dirname(new URL(import.meta.url).pathname), env: process.env, timeout: 15000, stdio: 'pipe'});
  execFileSync(process.execPath, ['--input-type=module', '-e', freshCode.replace("polls: 2000, expectedRefresh: 'synthetic-refresh-1001'", "polls: 3000, expectedRefresh: 'synthetic-refresh-2001'")], {cwd: path.dirname(new URL(import.meta.url).pathname), env: process.env, timeout: 15000, stdio: 'pipe'});
  console.log('PASS reconnect reproduces stale key; restarted native children consume rotation');
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(root, 'missing', '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(root, 'missing', '.selected-account.json');
  assert.equal((await verifyGrant(request, {networkClient}, graph(200))).state, 'refused');
  // Exercise the real private CLI parser, not just the exported function. With
  // no cache it must refuse before network access, not reject our wire shape.
  const {refresh_token, ...probe} = request;
  const cli = input => spawnSync(process.execPath, [new URL('./microsoft-native-cli.mjs', import.meta.url).pathname, 'verify'], {input: JSON.stringify(input), env: process.env, encoding: 'utf8', timeout: 15000});
  const valid = cli(probe);
  assert.equal(valid.status, 0, valid.stderr);
  assert.deepEqual(JSON.parse(valid.stdout), {state: 'refused'});
  for (const tool_options of [null, [], {orgMode: true}, {...probe.tool_options, allowedScopes: 5}, {...probe.tool_options, unexpected: true}]) {
    const bad = cli({...probe, tool_options});
    assert.equal(bad.status, 1);
    assert.deepEqual(JSON.parse(bad.stdout), {success: false, reason: 'native_failed'});
  }
  const homeProbe = {client_id: client, tenant_id: tenant, home_account_id: 'synthetic.home'};
  const homeCli = cli(homeProbe);
  assert.equal(homeCli.status, 0, homeCli.stderr);
  assert.deepEqual(JSON.parse(homeCli.stdout), {state: 'refused'});
  for (const bad of [{...homeProbe, address: 'person@example.test'}, {client_id: client, tenant_id: tenant}]) {
    const answer = cli(bad);
    assert.equal(answer.status, 1);
  }
  console.log('PASS work native verify states and private CLI wire shape');
}

{
  // A guest: the client's tenant issues the grant, the person's home
  // organisation is in their homeAccountId, their UPN there is not their
  // username. Identity is the immutable ids; a cache with a second account
  // fails closed.
  const directory = path.join(root, 'guest');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const home = '00000000-0000-4000-8000-0000000000bb';
  const guestOid = '00000000-0000-4000-8000-0000000000f2';
  const state = {polls: 0, home, oid: guestOid, username: 'person@home.example', expiresIn: 3600};
  const networkClient = network(tenant, state);
  const grant = {client_id: client, tenant_id: tenant, refresh_token: 'synthetic-refresh-original'};
  const imported = await importGrant(grant, {networkClient});
  assert.deepEqual(imported, {tenant_id: tenant, local_account_id: guestOid, home_account_id: `00000000-0000-4000-8000-0000000000e1.${home}`});
  const ok = async () => new Response('{}', {status: 200});
  const pinned = {client_id: client, tenant_id: tenant, home_account_id: imported.home_account_id};
  assert.equal((await verifyGrant(pinned, {networkClient}, ok)).state, 'ok');
  // The tool itself starts and refreshes with the home-account pin.
  const manager = new AuthManager({auth: {clientId: client, authority: `https://login.microsoftonline.com/${tenant}`}, system: {networkClient, loggerOptions: {loggerCallback() {}}}}, scopes, {expectedHomeAccountId: imported.home_account_id}, new DefaultTokenCacheStorage());
  await manager.loadTokenCache();
  assert.ok((await manager.getToken(true)).startsWith('synthetic-access-'));
  // A second account in the same store: refused at verify.
  const { application } = await import('./microsoft-native.mjs');
  const { wrapCache, unwrapCache } = await import('@softeria/ms-365-mcp-server/dist/token-cache-storage.js');
  const storage = new DefaultTokenCacheStorage();
  const two = application(client, tenant, {networkClient: network(tenant, {polls: 500, oid: '00000000-0000-4000-8000-0000000000f3', expiresIn: 3600})});
  two.getTokenCache().deserialize(unwrapCache(await storage.load('token-cache')).data);
  await two.acquireTokenByRefreshToken({refreshToken: 'synthetic-refresh-original', scopes: ['https://graph.microsoft.com/.default'], forceCache: true});
  assert.equal((await two.getTokenCache().getAllAccounts()).length, 2);
  await storage.save('token-cache', wrapCache(two.getTokenCache().serialize()));
  assert.equal((await verifyGrant(pinned, {networkClient}, ok)).state, 'refused');
  console.log('PASS guest import, home-account pin and a second account failing closed');
}
{
  const directory = path.join(root, 'shared-mail');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const { resolveAuthScopes } = await import('@softeria/ms-365-mcp-server/dist/auth.js');
  const { default: GraphClient } = await import('@softeria/ms-365-mcp-server/dist/graph-client.js');
  const { registerGraphTools } = await import('@softeria/ms-365-mcp-server/dist/graph-tools.js');
  const readScopes = ['User.Read', 'Mail.Read', 'Mail.Read.Shared'];
  const state = {polls: 0, scopes: readScopes};
  const networkClient = network(tenant, state);
  const request = {client_id: client, tenant_id: tenant, refresh_token: 'synthetic-refresh-original'};
  const imported = await importGrant(request, {networkClient});
  const toolOptions = {orgMode: true, enabledTools: '^(list-mail-folders|list-shared-mailbox-folders|list-shared-mailbox-child-folders|list-shared-mailbox-folder-messages|get-shared-mailbox-message)$', allowedScopes: readScopes.join(' ')};
  const pinned = {client_id: client, tenant_id: tenant, home_account_id: imported.home_account_id};
  const graphProbe = async () => Response.json({id: oid});
  state.omitScope = 'Mail.Read.Shared';
  assert.equal((await verifyGrant({...pinned, tool_options: {...toolOptions, allowedScopes: 'User.Read Mail.Read'}}, {networkClient}, graphProbe)).state, 'ok');
  assert.equal((await verifyGrant({...pinned, tool_options: toolOptions}, {networkClient}, graphProbe)).state, 'refused');
  delete state.omitScope;
  assert.ok((await verifyGrant({...pinned, tool_options: toolOptions}, {networkClient}, graphProbe)).scopes.includes('Mail.Read.Shared'));
  const manager = new AuthManager({auth: {clientId: client, authority: `https://login.microsoftonline.com/${tenant}`}, system: {networkClient, loggerOptions: {loggerCallback() {}}}}, resolveAuthScopes(toolOptions), {expectedHomeAccountId: pinned.home_account_id}, new DefaultTokenCacheStorage());
  await manager.loadTokenCache();
  assert.match(await manager.getToken(true), /^synthetic-access-/);
  assert.match(state.lastScope, /\bMail\.Read\.Shared\b/);

  const tools = new Map();
  registerGraphTools({
    server: { _requestHandlers: new Map([['tools/call', async () => ({})]]), setRequestHandler() {} },
    registerTool(name, config, run) { tools.set(name, {config, run}); },
  }, new GraphClient(manager, {}, 'json', {orgMode: true}), toolOptions);
  const mailbox = 'dispatch@example.test';
  const userPath = `/v1.0/users/${mailbox}`;
  const queue = [
    ['list-shared-mailbox-folders', {}, `${userPath}/mailFolders`, {value: [{id: 'root', childFolderCount: 1}]}],
    ['list-shared-mailbox-child-folders', {mailFolderId: 'root'}, `${userPath}/mailFolders/root/childFolders`, {value: [{id: 'replies'}]}],
    ['list-shared-mailbox-folder-messages', {mailFolderId: 'replies', search: '"subject:status"', select: ['id', 'subject']}, `${userPath}/mailFolders/replies/messages`, {value: [{id: 'message', subject: 'Status'}]}],
    ['get-shared-mailbox-message', {messageId: 'message'}, `${userPath}/messages/message`, {id: 'message', isRead: false, body: {contentType: 'text', content: 'Synthetic status'}}],
    ['list-shared-mailbox-folders', {}, '/v1.0/users/denied@example.test/mailFolders', {error: {code: 'ErrorAccessDenied'}}, 403],
    ['list-mail-folders', {}, '/v1.0/me/mailFolders', {value: [{id: 'personal-only'}]}],
  ];
  const originalFetch = globalThis.fetch;
  let received = 0;
  globalThis.fetch = async (input, options) => {
    const [name, , expected, payload, status = 200] = queue[received++];
    const url = new URL(input);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(decodeURIComponent(url.pathname), expected);
    if (name === 'list-shared-mailbox-folder-messages') {
      assert.equal(url.searchParams.get('$search'), '"subject:status"');
      assert.equal(url.searchParams.get('$select'), 'id,subject');
    }
    assert.equal(options.method, 'GET');
    assert.equal(options.body, undefined);
    assert.match(options.headers.Authorization, /^Bearer synthetic-access-/);
    return Response.json(payload, {status});
  };
  try {
    for (const [name, args, , payload, status] of queue) {
      const tool = tools.get(name);
      assert.ok(tool, name);
      const target = name.includes('shared-mailbox') ? {userId: status ? 'denied@example.test' : mailbox} : {};
      const reply = await tool.run(tool.config.inputSchema.parse({...target, ...args}));
      const body = JSON.parse(reply.content[0].text);
      if (status) {
        assert.equal(reply.isError, true);
        assert.match(body.error, /403/);
      } else {
        assert.ok(!reply.isError, JSON.stringify(reply));
        assert.deepEqual(body, payload);
      }
    }
    assert.equal(received, queue.length, 'shared denial must not retry against personal mail');
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log('PASS optional shared-mail consent, named GETs and denied mailbox without fallback');
}
{
  const directory = path.join(root, 'pin-inventory');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const state = {polls: 0, scopes: ['User.Read', 'Files.ReadWrite.All'], expiresIn: 3600};
  const system = {networkClient: network(tenant, state)};
  const grant = {client_id: client, tenant_id: tenant, refresh_token: 'synthetic-refresh-original'};
  const imported = await importGrant(grant, system);
  const request = {client_id: client, tenant_id: tenant, home_account_id: imported.home_account_id, drive_id: 'b!test_drive'};
  const endpoint = 'https://graph.microsoft.com/v1.0/drives/b!test_drive';
  const next = `${endpoint}/delta(token='synthetic%2Fpage')`;
  const checkpoint = `${endpoint}/root/delta?token=synthetic_checkpoint`;
  const rootItem = {id: 'root', root: {}, folder: {}, parentReference: {driveId: request.drive_id}};
  const file = {id: 'file', name: 'Report.txt', size: 2, eTag: 'version-1', file: {}, parentReference: {id: 'pin', driveId: request.drive_id},
    '@microsoft.graph.downloadUrl': 'https://example.test/do-not-return'};
  const first = {value: [{id: 'pin', folder: {}, parentReference: {id: 'root'}}, file], '@odata.nextLink': next};
  const last = {value: [{...file, eTag: 'version-2', size: 0}], '@odata.deltaLink': checkpoint};
  const fetchPages = (...pages) => async (url, options) => {
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, `Bearer synthetic-access-${state.polls}`);
    assert.ok(options.signal instanceof AbortSignal);
    const [expected, response] = pages.shift() ?? [];
    assert.equal(url.split('?$select=')[0], expected);
    return response;
  };
  const reader = (...pages) => fetchPages([`${endpoint}/root`, Response.json(rootItem)], ...pages);
  const before = await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8');
  state.expectedRefresh = 'synthetic-refresh-1';
  const answer = await pinInventory(request, system, reader(
    [`${endpoint}/root/delta`, Response.json(first)], [next, Response.json(last)],
  ));
  assert.deepEqual(answer, {state: 'ok', local_account_id: oid, root_id: 'root', delta_link: checkpoint, records: [
    {id: 'root', kind: 2}, {id: 'pin', parent_id: 'root', kind: 2, name: undefined, etag: undefined, size: undefined},
    {id: 'file', parent_id: 'pin', kind: 1, name: 'Report.txt', etag: 'version-1', size: 2},
    {id: 'file', parent_id: 'pin', kind: 1, name: 'Report.txt', etag: 'version-2', size: 0},
  ]});
  assert.notEqual(await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8'), before);
  const incremental = {...request, root_id: 'root', delta_link: checkpoint, local_account_id: oid};
  const tail = `${endpoint}/root/delta?token=synthetic_next`;
  assert.deepEqual(await pinInventory(incremental, system, fetchPages(
    [checkpoint, Response.json({value: [], '@odata.deltaLink': tail})],
  )), {state: 'ok', local_account_id: oid, root_id: 'root', delta_link: tail, records: []});
  assert.deepEqual(await pinInventory(incremental, system, fetchPages(
    [checkpoint, Response.json(first)], [next, new Response(null, {status: 410, headers: {Location: tail}})],
  )), {state: 'expired'}, 'expiry must not publish the prefix or follow a replacement cursor');
  let unsafe = 0;
  assert.deepEqual(await pinInventory({...incremental, delta_link: `${endpoint}/items/pin/delta?token=x`}, system, () => { unsafe++; }), {state: 'incomplete'});
  assert.equal(unsafe, 0, 'persisted cursors still need validation before Graph I/O');
  for (const bad of [
    'https://outside.example.test/v1.0/drives/b!test_drive/root/delta?token=x',
    `${endpoint.replace('b!test_drive', 'other-drive')}/root/delta?token=x`,
    `${endpoint}/items/pin/delta?token=x`, `${next}#fragment`, `${endpoint}/root/delta?$select=${'x'.repeat(8192)}`,
  ]) {
    let calls = 0;
    const fetch = reader([`${endpoint}/root/delta`, Response.json({...first, '@odata.nextLink': bad})]);
    assert.deepEqual(await pinInventory(request, system, (...args) => { calls++; return fetch(...args); }), {state: 'incomplete'});
    assert.equal(calls, 2, 'invalid continuation was fetched');
  }
  assert.deepEqual(await pinInventory(incremental, system, fetchPages(
    [checkpoint, new Response(null, {status: 429, headers: {'Retry-After':'345'}})],
  )), {state: 'throttled', retry_after_seconds: 345});
  for (const [response, expected] of [
    [new Response(null, {status: 410}), 'expired'], [new Response(null, {status: 429}), 'throttled'],
    [Response.json({...first, '@odata.deltaLink': checkpoint}), 'incomplete'],
    [Response.json({value: [{...file, parentReference: {id: 'pin', driveId: 'other-drive'}}], '@odata.deltaLink': checkpoint}), 'incomplete'],
    [Response.json({value: Array(12000).fill(file), '@odata.deltaLink': checkpoint}), 'limit'],
    [new Response('x'.repeat((2 << 20) + 1)), 'limit'],
  ]) {
    assert.deepEqual(await pinInventory(request, system, reader([`${endpoint}/root/delta`, response])), {state: expected});
  }
  assert.deepEqual(await pinInventory(request, system, reader(
    [`${endpoint}/root/delta`, Response.json(first)], [next, Response.json(first)],
  )), {state: 'incomplete'}, 'looped continuation must not return partial data');
  let attempted = 0;
  const noGraph = async () => { attempted++; return Response.json({}); };
  const otherTenant = '00000000-0000-0000-0000-0000000000cc';
  assert.deepEqual(await pinInventory({...request, tenant_id: otherTenant}, system, noGraph), {state: 'refused'});
  assert.deepEqual(await pinInventory({...request, local_account_id: otherTenant}, system, noGraph), {state: 'refused'});
  state.scopes = ['User.Read', 'Files.Read.All'];
  assert.deepEqual(await pinInventory(request, system, noGraph), {state: 'read_only'});
  assert.equal(attempted, 0);
  // The actual CLI must accept only immutable selectors. A missing cache
  // refuses before requesting anything from either Entra or Graph.
  const cli = input => spawnSync(process.execPath, [new URL('./microsoft-native-cli.mjs', import.meta.url).pathname, 'pin-inventory'], {
    input: JSON.stringify(input), env: {...process.env, MS365_MCP_TOKEN_CACHE_PATH: path.join(root, 'missing-pins', 'cache')}, encoding: 'utf8', timeout: 15000,
  });
  assert.deepEqual(JSON.parse(cli({...request, local_account_id: oid}).stdout), {state: 'refused'});
  assert.deepEqual(JSON.parse(cli(incremental).stdout), {state: 'refused'});
  assert.equal(cli({...request, root_id: 'root', delta_link: checkpoint}).status, 1);
  for (const bad of [{...request, address: 'person@example.test'}, {...request, drive_id: 'a/b'}, {...request, local_account_id: null}]) {
    assert.equal(cli(bad).status, 1);
  }
  state.scopes = ['User.Read', 'Files.ReadWrite.All', 'Sites.ReadWrite.All'];
  const graph = 'https://graph.microsoft.com/v1.0';
  const site = `tenant.example.test,${tenant},${oid}`;
  const {drive_id: _drive, ...discovery} = request;
  assert.deepEqual(await pinLibraries(discovery, system, fetchPages(
    [`${graph}/me/drives`, Response.json({value: [{id: 'business', driveType: 'business', name: 'OneDrive'}, {id: 'personal', driveType: 'personal', name: 'Personal'}]})],
    [`${graph}/me/followedSites`, Response.json({value: [{id: site, displayName: 'Team'}]})],
    [`${graph}/sites/${site}/drives`, Response.json({value: [{id: 'library', driveType: 'documentLibrary', name: 'Documents'}]})],
  )), {state: 'ok', local_account_id: oid, choices: [
    {id: 'business', name: 'OneDrive', service: 'onedrive'}, {id: 'library', name: 'Team / Documents', service: 'sharepoint'},
  ]});
  const personal = {id: 'business', driveType: 'business', name: 'OneDrive'};
  const oneDriveOnly = {state: 'ok', local_account_id: oid, choices: [{id: 'business', name: 'OneDrive', service: 'onedrive'}], limited: true};
  assert.deepEqual(await pinLibraries(discovery, system, fetchPages(
    [`${graph}/me/drives`, Response.json({value: [personal]})],
    [`${graph}/me/followedSites`, Response.json({value: [{id: site, displayName: 'Old Team'}]})],
    [`${graph}/sites/${site}/drives`, new Response(null, {status: 403})],
  )), oneDriveOnly);
  assert.deepEqual(await pinLibraries(discovery, system, fetchPages(
    [`${graph}/me/drives`, Response.json({value: [personal]})],
    [`${graph}/me/followedSites`, Response.json({value: Array(33).fill({id: site, displayName: 'Team'})})],
    [`${graph}/sites/${site}/drives`, Response.json({value: []})],
  )), oneDriveOnly, 'site budget must not hide a verified OneDrive choice');
  const children = `${endpoint}/items/root/children`;
  const childNext = `${children}?$skiptoken=next`;
  const child = {id: 'pin', name: 'Projects', folder: {}, parentReference: {id: 'root', driveId: request.drive_id}};
  const nav = {...request, local_account_id: oid};
  assert.deepEqual(await pinBrowse(nav, system, reader(
    [children, Response.json({value: [file, {...child, remoteItem: {id: 'remote'}}], '@odata.nextLink': childNext.replace('b!', 'b%21')})],
    [childNext, Response.json({value: [child]})],
  )), {state: 'ok', local_account_id: oid, choices: [{id: 'pin', name: 'Projects'}]});
  assert.deepEqual(await pinBrowse({...nav, folder_id: 'pin'}, system, fetchPages(
    [`${endpoint}/items/pin`, Response.json(child)], [`${endpoint}/items/pin/children`, Response.json({value: []})],
  )), {state: 'ok', local_account_id: oid, choices: []});
  for (const bad of [childNext.replace('graph.microsoft.com', 'other.example.test'), childNext.replace('/root/', '/other/'), `${childNext}#bad`]) {
    let calls = 0;
    const fetch = reader([children, Response.json({value: [child], '@odata.nextLink': bad})]);
    assert.deepEqual(await pinBrowse(nav, system, (...args) => { calls++; return fetch(...args); }), {state: 'incomplete'});
    assert.equal(calls, 2, 'invalid browse continuation was fetched');
  }
  state.scopes = ['User.Read', 'Files.ReadWrite.All'];
  const content = {...request, local_account_id: oid, item_id: 'file', parent_id: 'pin', etag: file.eTag, size: '2'};
  const url = `${endpoint}/items/file`;
  const signed = 'https://tenant.sharepoint.com/download?sig=private-test';
  async function download({before = file, after = file, bytes = 'hi', location = signed, grant = true, readOnly = false, onDemand = false} = {}) {
    const cache = await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8');
    const calls = [];
    const chunks = [];
    let permitted = false, started = false, failure;
    try {
      await pinDownload(onDemand ? {...request, item_id: 'file'} : {...content, ...(readOnly && {local_account_id: otherTenant})}, {
        fetched: onDemand ? async metadata => {
          assert.ok(permitted && !started);
          assert.deepEqual(metadata, {local_account_id: oid, etag: before.eTag, size: before.size, content_type: 'text/plain;charset=UTF-8'});
        } : undefined,
        handoff: async () => {
          assert.notEqual(await fs.readFile(process.env.MS365_MCP_TOKEN_CACHE_PATH, 'utf8'), cache, 'rotation persisted before handoff');
          assert.equal(calls.length, 0);
          if (!grant) throw Error('no_go');
          permitted = true;
        },
        data: async () => { assert.ok(permitted); started = true; },
        write: async chunk => { assert.ok(started); chunks.push(chunk); },
      }, system, async (href, options) => {
        assert.ok(permitted);
        assert.equal(options.method ?? 'GET', 'GET');
        calls.push(href.split('?$select=')[0]);
        if (href === signed) {
          assert.equal(options.headers, undefined);
          assert.equal(options.redirect, 'error');
          return new Response(bytes);
        }
        assert.equal(options.headers.Authorization, `Bearer synthetic-access-${state.polls}`);
        if (href === `${url}/content`) {
          assert.equal(options.redirect, 'manual');
          return Response.redirect(location, 302);
        }
        assert.ok(href.startsWith(`${url}?$select=`));
        assert.equal(options.redirect, 'error');
        return Response.json(calls.length === 1 ? before : after);
      });
    } catch (error) {
      if (error.code === 'ERR_ASSERTION') throw error;
      failure = error.message;
    }
    return {calls, bytes: Buffer.concat(chunks).toString(), failure};
  }
  assert.deepEqual(await download(), {calls: [url, `${url}/content`, signed, url], bytes: 'hi', failure: undefined});
  assert.deepEqual(await download({grant: false}), {calls: [], bytes: '', failure: 'no_go'});
  assert.deepEqual(await download({readOnly: true}), {calls: [], bytes: '', failure: 'not_ready'});
  assert.deepEqual(await download({before: {...file, eTag: 'changed'}}), {calls: [url], bytes: '', failure: 'changed'});
  assert.deepEqual(await download({after: {...file, parentReference: {id: 'moved'}}}), {calls: [url, `${url}/content`, signed, url], bytes: 'hi', failure: 'changed'});
  for (const location of ['https://outside.example.test/file', 'https://tenant.sharepoint.com.example.test/file', 'http://tenant.sharepoint.com/file']) {
    assert.deepEqual(await download({location}), {calls: [url, `${url}/content`], bytes: '', failure: 'incomplete'});
  }
  for (const bytes of ['h', 'hii']) assert.equal((await download({bytes})).failure, 'incomplete');
  assert.deepEqual(await download({onDemand: true, before: {...file, eTag: 'new'}, after: {...file, eTag: 'new'}}),
    {calls: [url, `${url}/content`, signed, url], bytes: 'hi', failure: undefined});
  assert.equal((await download({onDemand: true, after: {...file, eTag: 'changed'}})).failure, 'changed');
  console.log('PASS pin download and on-demand receipt handoff, bounded chunks and version recheck');
  console.log('PASS pin metadata pages, cache rotation, fixed Graph origin, response budgets and refusal');
  const uploadURL = 'https://tenant.sharepoint.com/upload?sig=private-test';
  const createRequest = {...request, local_account_id: oid, folder_id: 'pin', parent_id: 'pin', parent_path: '', name: 'New % #.txt',
    size: '2', digest: createHash('sha256').update('hi').digest('hex')};
  async function create({folder = 'pin', finalFolder = folder, data = 'hi', status = 201, conflict = false, target = uploadURL, lost = false, go = true, descendant = false} = {}) {
    const calls = [];
    let handed = false, input = false, committing = false;
    const invoke = () => pinCreate(descendant ? {...createRequest, parent_id: 'sub', parent_path: 'Sub'} : createRequest, {
      handoff: async () => { if (!go) throw Error('no_go'); handed = true; },
      input: async size => { assert.equal(size, 2); input = true; return Buffer.from(data); },
      commit: async () => { assert.ok(input); committing = true; },
    }, system, async (href, options) => {
      assert.ok(handed);
      assert.equal(options.redirect, 'error');
      calls.push(options.method);
      if (options.method === 'GET') {
        assert.equal(options.headers.Authorization, `Bearer synthetic-access-${state.polls}`);
        if (href.startsWith(`${endpoint}/items/new?`)) return Response.json({id:'new', name:createRequest.name, file:{}, parentReference:{id:'pin'}, size:2, eTag:'v1'});
        assert.ok(href.startsWith(`${endpoint}/items/pin?`));
        return Response.json({id:input ? finalFolder : folder, folder:{}, parentReference:{id:'root'}});
      }
      if (options.method === 'POST') {
        assert.equal(href, `${endpoint}/items/pin:/New%20%25%20%23.txt:/createUploadSession`);
        assert.deepEqual(JSON.parse(options.body), {item: {name: createRequest.name, '@microsoft.graph.conflictBehavior': 'fail'}});
        assert.equal(options.headers.Authorization, `Bearer synthetic-access-${state.polls}`);
        return Response.json({uploadUrl: target});
      }
      assert.ok(committing);
      assert.equal(href, uploadURL);
      assert.equal(options.method, 'PUT');
      assert.deepEqual(options.headers, {'Content-Length':'2', 'Content-Range':'bytes 0-1/2'});
      assert.equal(options.body.toString(), 'hi');
      if (lost) throw Error('reply_lost');
      if (conflict) return Response.json({error:{code:'nameAlreadyExists'}}, {status:409});
      return status === 201 || status === 200 ? Response.json({id:'new'}, {status})
        : new Response(null, {status});
    });
    return {calls, invoke};
  }
  for (const [options, error, calls] of [
    [{}, null, ['GET','POST','GET','PUT','GET']],
    [{status:200}, null, ['GET','POST','GET','PUT','GET']],
    [{status:409}, 'incomplete', ['GET','POST','GET','PUT']],
    [{conflict:true}, 'name collision', ['GET','POST','GET','PUT']],
    [{lost:true}, 'reply_lost', ['GET','POST','GET','PUT']],
    [{folder:'outside'}, 'changed', ['GET']],
    [{finalFolder:'outside'}, 'changed', ['GET','POST','GET']],
    [{data:'no'}, 'incomplete', ['GET','POST']],
    [{target:'https://outside.example.test/receive'}, 'incomplete', ['GET','POST']],
    [{go:false}, 'no_go', []],
    [{descendant:true}, 'invalid_input', []],
  ]) {
    const test = await create(options);
    if (error) await assert.rejects(test.invoke, {message: error});
    else assert.deepEqual(await test.invoke(), {id:'new', etag:'v1'});
    assert.deepEqual(test.calls, calls);
  }
  console.log('PASS pin root-only create session, folder recheck, digest, collision and lost reply');
}
{
  const directory = path.join(root, 'drafts');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const state = {polls: 0};
  const system = {networkClient: network(tenant, state)};
  const request = {client_id: client, tenant_id: tenant, home_account_id: `${oid}.${tenant}`, mark: 'a'.repeat(64)};
  await importGrant({...request, refresh_token: 'synthetic-refresh-original'}, system);
  let posts = 0, stored, loseAnswer = true;
  const graph = async (href, options) => {
    const url = new URL(href);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.redirect, 'error');
    assert.match(options.headers.Authorization, /^Bearer synthetic-access-/);
    if (url.pathname === '/v1.0/me') {
      assert.equal(options.method, 'GET');
      // A shared address signed in as this connection, not its different UPN.
      return Response.json({mail: 'dispatch@example.test', userPrincipalName: 'label@example.test'});
    }
    if (options.method === 'POST') {
      posts++;
      const payload = JSON.parse(options.body);
      if (url.pathname.endsWith('/createReply')) {
        assert.equal(url.pathname, '/v1.0/me/messages/source%3D/createReply');
        assert.equal(payload.comment, 'Réponse');
        assert.equal(payload.message.from, undefined);
        assert.equal(payload.message.singleValueExtendedProperties[0].value, request.mark);
      } else {
        assert.equal(url.pathname, '/v1.0/me/mailFolders/drafts/messages');
        assert.equal(payload.from.emailAddress.address, 'dispatch@example.test');
        assert.equal(payload.subject, 'Päivää');
        assert.equal(payload.body.content, 'Draft text');
        assert.equal(payload.singleValueExtendedProperties[0].value, request.mark);
      }
      stored = {id: 'synthetic-draft=', isDraft: true};
      if (loseAnswer) throw Error('reply_lost');
      return Response.json(stored, {status: 201});
    }
    assert.equal(options.method, 'GET');
    assert.equal(url.pathname, '/v1.0/me/mailFolders/drafts/messages');
    assert.match(url.searchParams.get('$filter'), /OpenHabitatDraftKey/);
    assert.ok(url.searchParams.get('$filter').includes(request.mark));
    return Response.json({value: stored ? [stored] : []});
  };
  const first = await mailDraft({...request, repeat: false, draft: {to: ['other@example.test'], subject: 'Päivää', body: 'Draft text'}}, system, graph);
  assert.deepEqual(first, {state: 'unknown'});
  assert.equal(posts, 1);
  const repeat = () => mailDraft({...request, repeat: true}, system, graph);
  assert.deepEqual(await repeat(), {state: 'ok', id: 'synthetic-draft='});
  stored.isDraft = false;
  assert.deepEqual(await repeat(), {state: 'not_found'});
  stored = undefined;
  assert.deepEqual(await repeat(), {state: 'not_found'});
  assert.equal(posts, 1);
  loseAnswer = false;
  assert.deepEqual(await mailDraft({...request, repeat: false, draft: {reply_to: 'source=', body: 'Réponse'}}, system, graph), {state: 'ok', id: 'synthetic-draft='});
  state.scopes = ['User.Read', 'Mail.Read.Shared'];
  assert.deepEqual(await mailDraft({...request, repeat: false, draft: {to: ['other@example.test'], body: 'Not allowed'}}, system, () => { throw Error('must not dial'); }), {state: 'not_attempted'});
  console.log('PASS draft sender, reply mark, lost reply, read-only replay and shared grant ceiling');
}
{
  const directory = path.join(root, 'mail-reads');
  await fs.mkdir(directory, {mode: 0o700});
  process.env.MS365_MCP_TOKEN_CACHE_PATH = path.join(directory, '.token-cache.json');
  process.env.MS365_MCP_SELECTED_ACCOUNT_PATH = path.join(directory, '.selected-account.json');
  resetCacheKeyForTests();
  const state = {polls: 0, scopes: ['User.Read', 'Mail.Read']};
  const system = {networkClient: network(tenant, state)};
  const request = {client_id: client, tenant_id: tenant, home_account_id: `${oid}.${tenant}`};
  await importGrant({...request, refresh_token: 'synthetic-refresh-original'}, system);
  const routes = [];
  const graph = async (href, options) => {
    const url = new URL(href);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    const route = url.pathname.replace('/v1.0/me/mailFolders/', '');
    routes.push(route);
    if (route === 'inbox/messages') {
      assert.equal(url.searchParams.get('$orderby'), 'receivedDateTime desc');
      assert.equal(url.searchParams.get('$top'), '10');
      return Response.json({value: [{id: 'synthetic-id=', subject: 'Päivää', receivedDateTime: '2027-01-01T12:00:00Z', isRead: false,
        from: {emailAddress: {name: 'Mäkelä', address: 'other@example.test'}}}]});
    }
    const names = {inbox: 'Saapuneet', drafts: 'Ébauches', archive: 'Arkisto', sentitems: 'Enviados', deleteditems: 'Roskakori'};
    assert.ok(names[route]);
    return Response.json({id: `${route}=`, displayName: names[route]});
  };
  assert.deepEqual(await mailRead({...request, folders: false}, system, graph), {state: 'ok', messages: [
    {id: 'synthetic-id=', subject: 'Päivää', date: '2027-01-01T12:00:00Z', read: false, from: [{name: 'Mäkelä', email: 'other@example.test'}]},
  ]});
  const folders = await mailRead({...request, folders: true}, system, graph);
  assert.deepEqual(folders.folders.map(f => [f.name, f.roles[0]]), [
    ['Saapuneet', 'inbox'], ['Ébauches', 'drafts'], ['Arkisto', 'archive'], ['Enviados', 'sent'], ['Roskakori', 'trash'],
  ]);
  assert.equal(routes.length, 6);
  assert.deepEqual(await mailRead({...request, folders: false}, system, async () => Response.json({}, {status: 404})), {state: 'no_mailbox'});
  state.scopes = ['User.Read', 'Mail.Read.Shared'];
  assert.deepEqual(await mailRead({...request, folders: false}, system, graph), {state: 'read_only'});
  assert.equal(routes.length, 6);
  console.log('PASS mailbox summaries and localized roles use only GET with a pinned personal mail grant');
}
await fs.rm(root, {recursive: true});
