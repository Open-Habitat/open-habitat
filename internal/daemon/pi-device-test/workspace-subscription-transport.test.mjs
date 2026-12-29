import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { zstdDecompressSync } from 'node:zlib';
import { AuthStorage } from './node_modules/@earendil-works/pi-coding-agent/dist/core/auth-storage.js';
import { refreshStoredOAuthCredential } from './node_modules/@earendil-works/pi-ai/dist/auth/resolve.js';
import { stream } from './node_modules/@earendil-works/pi-ai/dist/api/openai-codex-responses.js';
import { OPENAI_CODEX_MODELS } from './node_modules/@earendil-works/pi-ai/dist/providers/openai-codex.models.js';
import { persistWorkspaceCodexReconnect, resolveWorkspaceCodexOAuth, streamWorkspaceCodexTurn, workspaceCodexFetch } from '../workspace-subscription-transport.mjs';

const A = { principal: 'fixture-same-person', payer: 'fixture-moons' };
const B = { principal: 'fixture-same-person', payer: 'fixture-rings' };
const C = { principal: 'fixture-other-person', payer: A.payer };
const provider = 'openai-codex';
const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');

function credential(identity, fresh = true, generation = 'first') {
  const claims = { 'https://api.openai.com/auth': { chatgpt_account_id: identity.payer } };
  return {
    type: 'oauth', accountId: identity.payer,
    access: `${encoded({ alg: 'none' })}.${encoded(claims)}.${encoded([identity, generation])}`,
    refresh: `fictional-refresh:${identity.payer}:${generation}`, expires: fresh ? Date.now() + 3_600_000 : 1,
  };
}

async function providerFixture(t, rotations = new Map(), mayRespond = Promise.resolve()) {
  const turns = [], refreshes = [];
  let wrongRequests = 0;
  const jitter = Number(process.env.OH_REPLY_DELAY_MS ?? 0);
  let notifyRefresh;
  const refreshArrived = new Promise(resolve => { notifyRefresh = resolve; });
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let body = Buffer.concat(chunks);
    if (req.url === '/oauth/token') {
      const token = body.toString();
      refreshes.push(token);
      notifyRefresh();
      await mayRespond;
      if (jitter) await wait(jitter);
      const next = rotations.get(token);
      rotations.delete(token);
      if (!next) return res.writeHead(401).end();
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(next));
    }
    if (req.url === '/wrong') {
      wrongRequests++;
      return res.writeHead(400).end();
    }
    if (req.url !== '/backend-api/codex/responses') return res.writeHead(404).end();
    if (req.headers['content-encoding'] === 'zstd') body = zstdDecompressSync(body);
    const text = body.toString();
    turns.push({ text, bearer: req.headers.authorization, payer: req.headers['chatgpt-account-id'] });
    if (jitter) await wait(jitter * (turns.length % 3));
    if (text.includes('MARKER_REDIRECT')) return res.writeHead(307, { location: '/wrong' }).end();
    res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":{"message":"fixture stopped after observing the request"}}');
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return { url: `http://127.0.0.1:${server.address().port}`, turns, refreshes, refreshArrived, wrongRequests: () => wrongRequests };
}

async function stores(t, initial) {
  const root = await mkdtemp(join(tmpdir(), 'oh-workspace-sign-in-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return Promise.all(initial.map(async (value, index) => {
    const path = join(root, `sign-in-${index}.json`);
    await writeFile(path, JSON.stringify({ [provider]: value }), { mode: 0o600 });
    return AuthStorage.create(path);
  }));
}

function authorize(fixture, identities, expect, credentials) {
  const signal = new AbortController().signal;
  return resolveWorkspaceCodexOAuth({
    credentials, expect, verify: entry => identities.get(entry.access),
    refresh: refreshStoredOAuthCredential, signal,
    oauth: {
      async refresh(current, refreshSignal) {
        const result = await fetch(`${fixture.url}/oauth/token`, {
          method: 'POST', body: current.refresh, signal: refreshSignal, redirect: 'error',
        });
        if (!result.ok) throw new Error('one-use refresh rejected');
        return result.json();
      },
    },
  });
}

async function turn(fixture, expect, current, marker, options) {
  const baseUrl = `${fixture.url}/backend-api`;
  const model = { ...Object.values(OPENAI_CODEX_MODELS)[0], baseUrl };
  const context = { messages: [{ role: 'user', content: marker, timestamp: Date.now() }] };
  return streamWorkspaceCodexTurn({ stream, model, context, options, endpoint: `${baseUrl}/codex/responses`, expect, credential: current, fetch }).result();
}

test('native stores and Codex requests route A/B/A while A refreshes', { timeout: 12_000 }, async t => {
  const a = credential(A), b = credential(B), rotated = credential(A, true, 'second');
  const expired = { ...a, expires: 1 };
  const identities = new Map([[a.access, A], [b.access, B], [rotated.access, A]]);
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  t.after(release);
  const fixture = await providerFixture(t, new Map([[expired.refresh, rotated]]), hold);
  const [aStore, bStore] = await stores(t, [a, b]);
  await turn(fixture, A, await authorize(fixture, identities, A, aStore), 'MARKER_MOON_FIRST',
    { apiKey: b.access, transport: 'websocket', fetch: () => assert.fail('turn overrode checked fetch') });
  await aStore.modify(provider, () => expired);
  const rotating = authorize(fixture, identities, A, aStore);
  await fixture.refreshArrived;
  await turn(fixture, B, await authorize(fixture, identities, B, bStore), 'MARKER_RING_ONLY');
  release();
  await turn(fixture, A, await rotating, 'MARKER_MOON_LAST');
  assert.deepEqual(fixture.refreshes, [expired.refresh]);
  assert.deepEqual(fixture.turns.map(({ bearer, payer }) => [bearer, payer]), [
    [`Bearer ${a.access}`, A.payer], [`Bearer ${b.access}`, B.payer], [`Bearer ${rotated.access}`, A.payer],
  ]);
  for (const [i, seen] of fixture.turns.entries()) {
    assert.deepEqual(seen.text.match(/MARKER_[A-Z_]+/g), [['MARKER_MOON_FIRST'], ['MARKER_RING_ONLY'], ['MARKER_MOON_LAST']][i]);
  }
  assert.equal((await aStore.read(provider)).access, rotated.access);
  assert.equal((await bStore.read(provider)).access, b.access);
});

test('wrong payer or principal after refresh never replaces the credential or sends a turn', async t => {
  for (const identity of [B, C]) {
    const old = credential(A, false), next = credential(identity);
    const fixture = await providerFixture(t, new Map([[old.refresh, next]]));
    const [store] = await stores(t, [old]);
    const identities = new Map([[old.access, A], [next.access, identity]]);
    await assert.rejects(authorize(fixture, identities, A, store), { code: 'subscription_identity_mismatch' });
    assert.deepEqual(fixture.refreshes, [old.refresh]);
    assert.equal((await store.read(provider)).access, old.access);
    assert.equal(fixture.turns.length, 0);
  }
});

test('a reconnect cannot replace another payer, and repair sends no turn', async t => {
  const a = credential(A), b = credential(B), fresh = credential(A, true, 'repair');
  const fixture = await providerFixture(t);
  const [store] = await stores(t, [a]);
  const identities = new Map([[a.access, A], [b.access, B], [fresh.access, A]]);
  const attempt = { credentials: store, expect: A, verify: entry => identities.get(entry.access) };
  const signal = new AbortController().signal;
  await assert.rejects(persistWorkspaceCodexReconnect({ ...attempt, candidate: b, signal }), { code: 'subscription_identity_mismatch' });
  await assert.rejects(persistWorkspaceCodexReconnect({ ...attempt, candidate: fresh, signal: AbortSignal.abort() }), { name: 'AbortError' });
  assert.equal((await store.read(provider)).access, a.access);
  await persistWorkspaceCodexReconnect({ ...attempt, candidate: fresh, signal });
  assert.equal((await store.read(provider)).access, fresh.access);
  assert.deepEqual(fixture.turns, []);
  assert.deepEqual(fixture.refreshes, []);
});

test('missing refresh, wrong bearer, wrong destination and expiry send nothing', async t => {
  const old = credential(A, false), a = credential(A), b = credential(B);
  const fixture = await providerFixture(t);
  const [store] = await stores(t, [old]);
  await assert.rejects(authorize(fixture, new Map([[old.access, A]]), A, store), { code: 'subscription_reconnect_required' });
  const url = `${fixture.url}/backend-api/codex/responses`;
  const request = workspaceCodexFetch({ endpoint: url, expect: A, credential: a, fetch });
  await assert.rejects(request(url, { method: 'POST', headers: { authorization: `Bearer ${b.access}`, 'chatgpt-account-id': A.payer } }),
    { code: 'subscription_identity_mismatch' });
  await assert.rejects(request(`${fixture.url}/wrong`, { method: 'POST' }), { code: 'subscription_identity_mismatch' });
  const expired = await turn(fixture, A, old, 'EXPIRED_MUST_NOT_LEAVE');
  assert.equal(expired.errorMessage, 'subscription_reconnect_required');
  assert.deepEqual(fixture.turns, []);
  assert.equal(fixture.wrongRequests(), 0);
});

test('provider redirects never carry an assigned request to the next URL', async t => {
  const fixture = await providerFixture(t);
  const result = await turn(fixture, A, credential(A), 'MARKER_REDIRECT');
  assert.equal(result.stopReason, 'error');
  assert.equal(fixture.turns.length, 1);
  assert.equal(fixture.wrongRequests(), 0);
});
