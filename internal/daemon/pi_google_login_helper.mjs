// Invoked only by the mapped-UID daemon. stdout is the sole, bounded protocol channel.
// Pi owns the Google AI Ultra plan sign-in and its stored credential; this only
// relays the authorization URL out and the one pasted redirect address in.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const [entry, manifest, action] = process.argv.slice(-3);
const provider = 'google-ai-ultra';
const send = (event) => {
  const frame = JSON.stringify(event);
  if (Buffer.byteLength(frame) > 4096) throw new Error('frame too large');
  process.stdout.write(frame + '\n');
};
// The parent owns stdin. Losing it cancels the sign-in even if the daemon was SIGKILLed.
const abort = new AbortController();
process.stdin.resume();
process.stdin.on('end', () => abort.abort());
process.stdin.on('error', () => abort.abort());
// The one pasted line, at most 2 KiB, arrives after the authorization URL went out.
let pasted = '';
let waiting;
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  pasted += chunk;
  if (pasted.length > 4096) abort.abort();
  const end = pasted.indexOf('\n');
  if (end >= 0 && waiting) {
    const line = pasted.slice(0, end);
    pasted = '';
    const resolve = waiting;
    waiting = undefined;
    resolve(line);
  }
});
const storageCode = error => {
  for (let i = 0; error && i < 5; i++, error = error.cause) {
    if (error.code === 'EDQUOT' || error.code === 'ENOSPC') return error.code;
  }
};
const reportStorage = error => {
  const code = storageCode(error);
  if (code) process.stderr.write(code + '\n');
};
const authorization = url => {
  const u = new URL(url);
  const redirect = new URL(u.searchParams.get('redirect_uri') ?? '');
  return u.protocol === 'https:' && u.host === 'accounts.google.com' && u.pathname === '/o/oauth2/v2/auth' && !u.username &&
    !u.hash && url.length <= 4096 && u.searchParams.get('response_type') === 'code' && u.searchParams.get('code_challenge_method') === 'S256' &&
    !!u.searchParams.get('state') && !!u.searchParams.get('code_challenge') &&
    redirect.protocol === 'http:' && redirect.hostname === '127.0.0.1' && redirect.pathname === '/oauth2callback' && !redirect.search;
};
try {
  if (action !== 'login' && action !== 'status') throw new Error('invalid action');
  if (JSON.parse(readFileSync(manifest, 'utf8')).version !== '1.10.0') throw new Error('unsupported Pi version');
  const { ModelRuntime } = await import(pathToFileURL(entry).href);
  // Avoid Pi's create-time scan of unrelated providers (which can execute
  // configured API-key shell resolvers). Login synchronizes its own provider.
  const runtime = await ModelRuntime.create({ allowModelNetwork: false, refreshOnCreate: false, modelsPath: null, signal: abort.signal });
  if (action === 'status') {
    const credentials = await runtime.listCredentials({ signal: abort.signal });
    if (!credentials.some(c => c.providerId === provider && c.type === 'oauth')) {
      send({ type: 'status', state: 'missing' });
    } else {
      // checkAuth only checks the stored type; getAuth resolves/refreshes expiry.
      const resolved = await runtime.getAuth(provider, { signal: abort.signal });
      send({ type: 'status', state: typeof resolved?.auth?.headers?.Authorization === 'string' ? 'usable' : 'unknown' });
    }
  } else {
    let urlSent = false;
    await runtime.login(provider, 'oauth', {
      signal: abort.signal,
      prompt: p => {
        if (p.type !== 'manual_code' || !urlSent) throw new Error('unexpected prompt');
        return new Promise((resolve, reject) => {
          const end = pasted.indexOf('\n');
          if (end >= 0) { const line = pasted.slice(0, end); pasted = ''; resolve(line); return; }
          waiting = resolve;
          const stop = () => { waiting = undefined; reject(new Error('cancelled')); };
          abort.signal.addEventListener('abort', stop, { once: true });
          p.signal?.addEventListener('abort', stop, { once: true });
        });
      },
      notify: e => {
        if (e.type === 'auth_url') {
          if (urlSent || !authorization(e.url)) throw new Error('unexpected notification');
          urlSent = true;
          send({ type: 'auth_url', url: e.url });
        } else if (e.type !== 'info' && e.type !== 'progress') throw new Error('unexpected notification');
      },
    });
    // Never send credentials returned by login. Parent rechecks native status.
    send({ type: 'completed' });
  }
} catch (error) {
  reportStorage(error);
  // Pi errors may contain tokens, paths or HTTP bodies. Never print them.
  send({ type: 'unknown' });
  process.exitCode = 1;
} finally {
  process.stdin.destroy();
}
