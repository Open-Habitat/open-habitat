// The secrets companion's MSAL step (ADR 0049): redeem one authorization code
// or one refresh token with a client assertion the gateway signed, and hand
// the whole result back. It is a function over a pipe, not a credential
// holder: it opens no file, reads no environment and keeps nothing. The
// companion marks the exchange before starting it, persists the returned
// cache before using the token, and treats an answer that never came as an
// uncertain rotation.
import https from 'node:https';
import { ConfidentialClientApplication, InteractionRequiredAuthError } from '@azure/msal-node';

const host = 'login.microsoftonline.com';
const graph = 'https://graph.microsoft.com/';
const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const oidc = new Set(['openid', 'profile', 'offline_access', 'email']);
const responseLimit = 1 << 20;

export class ProtectedError extends Error {
  // reason is the closed vocabulary the companion acts on:
  //   temporary    nothing was redeemed; the old state is still good
  //   uncertain    the request may have been honoured and its answer lost
  //   interaction  Microsoft wants the person to sign in again
  //   application  Microsoft refused the app or its assertion
  //   mismatch     the answer is for another account, tenant or client
  //   invalid      the companion's own request was malformed
  constructor(reason) { super(reason); this.reason = reason; }
}

// One HTTPS POST per process, to the target tenant's token endpoint only.
// `sent` separates a connection that never opened from one whose answer was
// lost: only the first may be tried again with the same refresh token.
export function transport(tenant, progress, request = https.request) {
  const endpoint = `https://${host}/${tenant}/oauth2/v2.0/token`;
  return {
    async sendGetRequestAsync() { throw new ProtectedError('invalid'); },
    sendPostRequestAsync(target, options) {
      const url = new URL(target);
      // MSAL may append its own query (client-request-id and the like).
      if (url.origin + url.pathname !== endpoint || url.username || url.password || progress.used) {
        return Promise.reject(new ProtectedError('invalid'));
      }
      progress.used = true;
      return new Promise((resolve, reject) => {
        const req = request({ host, port: 443, path: url.pathname + url.search, method: 'POST', agent: false, timeout: 15000,
          headers: { ...options?.headers, 'Content-Length': Buffer.byteLength(options?.body ?? '') } }, response => {
          const chunks = [];
          let size = 0;
          response.on('data', chunk => {
            size += chunk.length;
            if (size > responseLimit) req.destroy(Error('too_large'));
            else chunks.push(chunk);
          });
          response.on('error', reject);
          response.on('aborted', () => reject(Error('aborted')));
          response.on('end', () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (!body || typeof body !== 'object') throw Error('invalid_response');
              // Only a complete, readable refusal proves nothing was issued.
              if (response.statusCode !== 200) progress.refused = true;
              resolve({ headers: {}, body, status: response.statusCode });
            } catch (error) { reject(error); }
          });
        });
        req.on('socket', socket => socket.once('secureConnect', () => { progress.sent = true; }));
        req.on('timeout', () => req.destroy(Error('timeout')));
        req.on('error', reject);
        req.end(options?.body ?? '');
      });
    },
  };
}

function application({ client_id, tenant_id, assertion }, networkClient, cachePlugin) {
  const base = `https://${host}/${tenant_id}`;
  return new ConfidentialClientApplication({
    auth: {
      clientId: client_id, authority: base, clientAssertion: assertion,
      // Fixed metadata: discovery would be further requests, and an answer
      // could move the token endpoint.
      knownAuthorities: [host],
      cloudDiscoveryMetadata: JSON.stringify({
        tenant_discovery_endpoint: `${base}/v2.0/.well-known/openid-configuration`,
        metadata: [{ preferred_network: host, preferred_cache: host, aliases: [host] }],
      }),
      authorityMetadata: JSON.stringify({
        authorization_endpoint: `${base}/oauth2/v2.0/authorize`, token_endpoint: `${base}/oauth2/v2.0/token`,
        end_session_endpoint: `${base}/oauth2/v2.0/logout`, issuer: `${base}/v2.0`, jwks_uri: `${base}/discovery/v2.0/keys`,
      }),
    },
    cache: { cachePlugin },
    system: { networkClient, disableInternalRetries: true, loggerOptions: { loggerCallback() {}, piiLoggingEnabled: false } },
  });
}

const text = (value, pattern) => typeof value === 'string' && pattern.test(value);

function validate(r) {
  const shapes = {
    exchange: 'assertion,client_id,code,nonce,op,redirect_uri,tenant_id,verifier',
    refresh: 'assertion,cache,client_id,home_account_id,local_account_id,op,tenant_id',
  };
  if (!r || typeof r !== 'object' || Object.keys(r).sort().join(',') !== shapes[r.op] ||
      !text(r.client_id, guid) || !text(r.tenant_id, guid) || !text(r.assertion, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)) {
    throw new ProtectedError('invalid');
  }
  if (r.op === 'exchange'
    ? !text(r.code, /^[\x21-\x7e]{1,8192}$/) || !text(r.verifier, /^[A-Za-z0-9_-]{43,128}$/) || !text(r.nonce, /^[A-Za-z0-9_-]{22,128}$/) || !text(r.redirect_uri, /^https:\/\/[^\s?#]+$/)
    : typeof r.cache !== 'string' || !r.cache || !text(r.home_account_id, /^[A-Za-z0-9._-]{1,160}$/) || !text(r.local_account_id, guid)) {
    throw new ProtectedError('invalid');
  }
}

// Microsoft spells a Graph scope with or without the resource. Anything of
// another resource means the token is not what was asked for. Entra may echo
// the .default that asked for them, which is no permission.
function grantedScopes(scopes) {
  const out = new Set();
  for (const scope of scopes) {
    const name = scope.toLowerCase().startsWith(graph) ? scope.slice(graph.length) : scope;
    if (oidc.has(name.toLowerCase()) || scope.toLowerCase() === graph + '.default') continue;
    if (!/^[A-Za-z][A-Za-z0-9.-]{0,127}$/.test(name)) throw new ProtectedError('mismatch');
    out.add(name);
  }
  return [...out].sort();
}

export async function redeem(request, networkFor = transport) {
  validate(request);
  const progress = { used: false, sent: false, refused: false };
  let saved;
  // MSAL reads the companion's cache through its own plugin and leaves the
  // rotated one in `saved`; nothing touches a disk here.
  const plugin = {
    async beforeCacheAccess(context) { context.tokenCache.deserialize(saved ?? request.cache ?? '{}'); },
    async afterCacheAccess(context) { if (context.cacheHasChanged) saved = context.tokenCache.serialize(); },
  };
  const app = application(request, networkFor(request.tenant_id, progress), plugin);
  const scopes = [graph + '.default'];
  try {
    let result;
    if (request.op === 'exchange') {
      result = await app.acquireTokenByCode({ code: request.code, codeVerifier: request.verifier, nonce: request.nonce, redirectUri: request.redirect_uri, scopes });
    } else {
      const accounts = await app.getTokenCache().getAllAccounts();
      const account = accounts[0];
      if (accounts.length !== 1 || account.homeAccountId !== request.home_account_id || account.localAccountId !== request.local_account_id || account.tenantId !== request.tenant_id) {
        throw new ProtectedError('mismatch');
      }
      result = await app.acquireTokenSilent({ account, scopes, forceRefresh: true });
    }
    const claims = result?.idTokenClaims ?? {};
    const account = result?.account;
    if (!account || result.fromCache || typeof result.accessToken !== 'string' || !(result.expiresOn instanceof Date) || typeof saved !== 'string' ||
        claims.aud !== request.client_id || claims.iss !== `https://${host}/${request.tenant_id}/v2.0` || claims.tid !== request.tenant_id ||
        !text(claims.oid, guid) || account.localAccountId !== claims.oid || account.tenantId !== request.tenant_id ||
        request.op === 'exchange' && claims.nonce !== request.nonce ||
        request.op === 'refresh' && (account.homeAccountId !== request.home_account_id || claims.oid !== request.local_account_id)) {
      throw new ProtectedError('mismatch');
    }
    return {
      home_account_id: account.homeAccountId, local_account_id: claims.oid, scopes: grantedScopes(result.scopes),
      expires_at: Math.floor(result.expiresOn.getTime() / 1000), access_token: result.accessToken, cache: saved,
    };
  } catch (error) {
    if (error instanceof ProtectedError) throw error;
    if (!progress.sent) throw new ProtectedError(progress.used ? 'temporary' : 'interaction');
    if (!progress.refused) throw new ProtectedError('uncertain');
    if (error instanceof InteractionRequiredAuthError || error?.errorCode === 'invalid_grant') throw new ProtectedError('interaction');
    if (['invalid_client', 'unauthorized_client', 'invalid_request', 'invalid_scope', 'invalid_resource'].includes(error?.errorCode)) throw new ProtectedError('application');
    throw new ProtectedError('temporary');
  }
}
