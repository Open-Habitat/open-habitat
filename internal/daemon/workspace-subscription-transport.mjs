// The pinned Codex stream calls a fetch override for each HTTP attempt. Check
// the actual destination and headers at that seam, not only the requested model
// or stored credential. Request options from individual turns cannot replace
// this fetch, enable WebSockets, or supply another token.
export class WorkspaceSubscriptionRefusal extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const reconnect = () => new WorkspaceSubscriptionRefusal('subscription_reconnect_required');
const mismatch = () => new WorkspaceSubscriptionRefusal('subscription_identity_mismatch');

const provider = 'openai-codex';

// `verify` must establish the provider principal and payer, not merely return
// what an unsigned token says. There is deliberately no built-in claim decoder
// or ambient/key fallback.
async function checkCredential(credential, expect, verify, unavailable) {
  if (credential?.type !== 'oauth' || typeof credential.access !== 'string' || !credential.access ||
      typeof credential.refresh !== 'string' || !credential.refresh || !Number.isSafeInteger(credential.expires)) {
    throw unavailable();
  }
  let actual;
  try { actual = await verify(credential); }
  catch { throw unavailable(); }
  if (!actual?.principal || !actual.payer) throw unavailable();
  if (actual.principal !== expect.principal || actual.payer !== expect.payer) throw mismatch();
  return credential;
}

// A reconnect receives the candidate directly from the login exchange, before
// calling a native writer. The daemon must serialize attempt cancellation and
// assignment changes with the commit; the native lock protects file rotation.
export async function persistWorkspaceCodexReconnect({ credentials, expect, verify, candidate, signal }) {
  const unavailable = () => new WorkspaceSubscriptionRefusal('subscription_identity_unverified');
  const checked = await checkCredential({ ...candidate, type: 'oauth' }, expect, verify, unavailable);
  if (checked.expires <= Date.now()) throw unavailable();
  const { access, refresh, expires } = checked;
  try {
    await credentials.modify(provider, () => {
      signal.throwIfAborted();
      return { type: 'oauth', access, refresh, expires, accountId: expect.payer };
    }, { signal });
  } catch {
    signal.throwIfAborted();
    throw new WorkspaceSubscriptionRefusal('subscription_enforcement_unavailable');
  }
}

export async function resolveWorkspaceCodexOAuth({ credentials, expect, verify, oauth, refresh, signal }) {
  const check = credential => checkCredential(credential, expect, verify, reconnect);
  const expiresSoon = credential => Date.now() + 300_000 >= credential.expires;
  let stored;
  try { stored = await credentials.read(provider, { signal }); }
  catch {
    signal.throwIfAborted();
    throw new WorkspaceSubscriptionRefusal('subscription_enforcement_unavailable');
  }
  let credential = await check(stored);
  if (expiresSoon(credential)) {
    // Pi deliberately finishes refresh even if the request that triggered it
    // is cancelled. Do not write a changed principal/payer into the file.
    let refusal;
    try {
      credential = await refresh(credentials, provider, {
        async refresh(old, refreshSignal) {
          try {
            await check(old);
            let next;
            try { next = await oauth.refresh(old, refreshSignal); }
            catch { throw reconnect(); }
            await check({ ...next, type: 'oauth' });
            // Return Pi's native untagged result; its writer sets the type.
            return next;
          } catch (error) {
            refusal = error;
            throw error;
          }
        },
      }, expiresSoon, signal);
    } catch {
      signal.throwIfAborted();
      throw refusal ?? reconnect();
    }
    credential = await check(credential);
    if (credential.expires <= Date.now()) throw reconnect();
  }
  signal.throwIfAborted();
  return credential;
}

// `endpoint` is the release's fixed HTTPS URL, or the test's explicit loopback
// endpoint. The URL and payer are not selected by the request or by models.json.
export function workspaceCodexFetch({ endpoint, expect, credential, fetch: send }) {
  const url = new URL(endpoint).href;
  return async (requested, options) => {
    if (options?.signal?.aborted) options.signal.throwIfAborted();
    if (credential.expires <= Date.now()) throw reconnect();
    const headers = new Headers(options?.headers);
    if (requested !== url || options?.method !== 'POST' ||
        headers.get('authorization') !== `Bearer ${credential.access}` ||
        headers.get('chatgpt-account-id') !== expect.payer ||
        headers.has('openai-organization') || headers.has('openai-project')) {
      throw mismatch();
    }
    return send(url, { ...options, redirect: 'error' });
  };
}

// A fresh or refreshed credential is selected by resolveWorkspaceCodexOAuth.
// The assigned transport deliberately has no entry point into Pi's ordinary
// credential resolver or WebSocket cache.
export function streamWorkspaceCodexTurn({ stream, model, context, options, endpoint, expect, credential, fetch }) {
  if (model.provider !== 'openai-codex' || model.api !== 'openai-codex-responses') throw mismatch();
  return stream(model, context, {
    ...options,
    apiKey: credential.access,
    transport: 'sse',
    maxRetries: 0,
    fetch: workspaceCodexFetch({ endpoint, expect, credential, fetch }),
  });
}
