import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { redeem, transport } from './microsoft-protected.mjs';

// The pinned MSAL is real; only the socket below it is synthetic.
const client = '00000000-0000-4000-8000-000000000001', tenant = '00000000-0000-4000-8000-000000000002';
const home = '00000000-0000-4000-8000-0000000000a1', homeTenant = '00000000-0000-4000-8000-000000000003';
const oid = '00000000-0000-4000-8000-0000000000f1';
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const nonce = 'n'.repeat(43), verifier = 'v'.repeat(43), assertion = 'aa.bb.cc';
assert.ok(ConfidentialClientApplication);

const reply = (state, form) => {
  const now = Math.floor(Date.now() / 1000);
  const claims = { aud: client, iss: `https://login.microsoftonline.com/${tenant}/v2.0`, iat: now, nbf: now, exp: now + 3600, tid: tenant, oid,
    sub: 's', preferred_username: 'person@example.test', nonce: form.get('grant_type') === 'authorization_code' ? nonce : undefined, ...state.claims };
  return { token_type: 'Bearer', scope: state.scope ?? 'openid profile offline_access https://graph.microsoft.com/.default https://graph.microsoft.com/User.Read Files.Read.All', expires_in: 3600, ext_expires_in: 3600,
    access_token: 'synthetic-access-' + state.posts.length, refresh_token: 'synthetic-refresh-' + state.posts.length,
    client_info: b64({ uid: state.uid ?? home, utid: homeTenant }), id_token: `${b64({ alg: 'none' })}.${b64(claims)}.c2ln` };
};

const network = state => (t, progress) => transport(t, progress, (options, onResponse) => {
  const req = new EventEmitter();
  req.destroy = error => queueMicrotask(() => req.emit('error', error));
  req.end = body => queueMicrotask(() => {
    if (state.fail === 'connect') return req.emit('error', Error('ECONNREFUSED'));
    const socket = new EventEmitter();
    req.emit('socket', socket);
    socket.emit('secureConnect');
    const form = new URLSearchParams(body);
    state.posts.push({ ...options, form });
    if (state.fail === 'lost') return req.emit('error', Error('ECONNRESET'));
    const res = new EventEmitter();
    res.statusCode = state.status ?? 200;
    onResponse(res);
    if (state.fail === 'cut') return res.emit('aborted');
    res.emit('data', Buffer.from(state.raw ?? JSON.stringify(state.error ? { error: state.error, error_description: 'private provider text' } : reply(state, form))));
    res.emit('end');
  });
  return req;
});

const exchange = { op: 'exchange', client_id: client, tenant_id: tenant, assertion, code: 'synthetic-code', verifier, nonce, redirect_uri: 'https://habitat.example.test/auth/microsoft/callback' };
const fresh = (over = {}) => ({ posts: [], ...over });
const reason = async (request, state, want) => {
  await assert.rejects(redeem(request, network(state)), error => {
    assert.equal(error.reason, want);
    assert.ok(!String(error.stack).includes('private provider text'));
    return true;
  });
};

const first = fresh();
const signedIn = await redeem(exchange, network(first));
assert.equal(first.posts.length, 1);
const post = first.posts[0];
assert.deepEqual([post.host, post.port, post.method, post.path.split('?')[0]], ['login.microsoftonline.com', 443, 'POST', `/${tenant}/oauth2/v2.0/token`]);
assert.equal(post.form.get('grant_type'), 'authorization_code');
assert.equal(post.form.get('code_verifier'), verifier);
assert.equal(post.form.get('client_assertion'), assertion);
assert.equal(post.form.get('redirect_uri'), exchange.redirect_uri);
assert.ok(post.form.get('scope').split(' ').includes('https://graph.microsoft.com/.default'));
// A guest: the home account is another organisation's, the object is this one's.
assert.deepEqual([signedIn.home_account_id, signedIn.local_account_id], [`${home}.${homeTenant}`, oid]);
assert.deepEqual(signedIn.scopes, ['Files.Read.All', 'User.Read']);

const refresh = { op: 'refresh', client_id: client, tenant_id: tenant, assertion, home_account_id: signedIn.home_account_id, local_account_id: oid, cache: signedIn.cache };
const second = fresh({ posts: [null] });
const rotated = await redeem(refresh, network(second));
assert.equal(second.posts[1].form.get('refresh_token'), 'synthetic-refresh-1');
const third = fresh({ posts: [null, null] });
await redeem({ ...refresh, cache: rotated.cache }, network(third));
assert.equal(third.posts[2].form.get('refresh_token'), 'synthetic-refresh-2', 'the rotated token is not the one used next');

// Another account, client, tenant or audience never becomes this connection.
await reason(exchange, fresh({ claims: { nonce: 'other' } }), 'uncertain'); // MSAL's own nonce check
await reason(exchange, fresh({ claims: { aud: homeTenant } }), 'mismatch');
await reason(exchange, fresh({ claims: { iss: `https://login.microsoftonline.com/${homeTenant}/v2.0` } }), 'mismatch');
await reason(exchange, fresh({ claims: { tid: homeTenant } }), 'mismatch');
await reason(exchange, fresh({ scope: 'openid https://vault.azure.net/user_impersonation' }), 'mismatch');
await reason(refresh, fresh({ claims: { oid: home } }), 'mismatch');
await reason(refresh, fresh({ uid: oid }), 'mismatch');
{
  const state = fresh();
  await reason({ ...refresh, local_account_id: home }, state, 'mismatch');
  assert.equal(state.posts.length, 0, 'a cache of another account was redeemed');
}

// What may be tried again, and what may not.
await reason(refresh, fresh({ fail: 'connect' }), 'temporary');
await reason(refresh, fresh({ status: 503, error: 'temporarily_unavailable' }), 'temporary');
await reason(refresh, fresh({ fail: 'lost' }), 'uncertain');
await reason(refresh, fresh({ fail: 'cut' }), 'uncertain');
await reason(refresh, fresh({ raw: '{"access_token":' }), 'uncertain');
await reason(refresh, fresh({ status: 400, error: 'invalid_grant' }), 'interaction');
await reason(refresh, fresh({ status: 400, error: 'interaction_required' }), 'interaction');
await reason(refresh, fresh({ status: 401, error: 'invalid_client' }), 'application');

for (const bad of [{ ...exchange, tenant_id: 'organizations' }, { ...exchange, extra: 1 }, { ...exchange, redirect_uri: 'https://habitat.example.test/x?y' }, { ...refresh, cache: '' }, null]) {
  const state = fresh();
  await reason(bad, state, 'invalid');
  assert.equal(state.posts.length, 0);
}
console.log('microsoft-protected: ok');
