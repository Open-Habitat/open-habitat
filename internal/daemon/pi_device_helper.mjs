// Invoked only by the mapped-UID daemon. stdout is the sole, bounded protocol channel.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const [entry, manifest, action, rules] = process.argv.slice(-4);
const keyProviders = new Set(JSON.parse(rules).map(p => p.provider));
const send = (event) => {
  const frame = JSON.stringify(event);
  if (Buffer.byteLength(frame) > 1024) throw new Error('frame too large');
  process.stdout.write(frame + '\n');
};
// The parent owns stdin. Losing it cancels polling even if the daemon was SIGKILLed.
const abort = new AbortController();
process.stdin.resume();
process.stdin.on('end', () => abort.abort());
process.stdin.on('error', () => abort.abort());
const storageCode = error => {
  for (let i = 0; error && i < 5; i++, error = error.cause) {
    if (error.code === 'EDQUOT' || error.code === 'ENOSPC') return error.code;
  }
};
// OpenAI refuses a device code when the person's ChatGPT security setting for
// device-code sign-in is off. Its refusal is plain text (English or Finnish,
// possibly wrapped in a JSON body), so it is recognised by wording and only
// this fixed reason leaves the helper; the text itself never does.
const refusalText = error => {
  const parts = [];
  for (let i = 0; error && i < 5; i++, error = error.cause) {
    parts.push(String(error.message ?? error).slice(0, 2000));
    if (error.code) parts.push(String(error.code));
  }
  return parts.join(' ').replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))).toLowerCase();
};
const deviceCodeDisabled = error => {
  const text = refusalText(error);
  return /device[ _-]?(code|auth)[a-z _-]{0,40}(disabled|not enabled|turned off)/.test(text) ||
    /(disabled|not enabled)[a-z _-]{0,40}device[ _-]?(code|auth)/.test(text) ||
    /device[ _-]?code[^.]{0,120}security settings/.test(text) ||
    /enable[^.]{0,80}device[ _-]?code[^.]{0,120}security/.test(text) ||
    /laitekoodi[a-zäö]*[^.]{0,120}(suojaus|käyttöön)/.test(text) ||
    /suojausasetuks[^.]{0,160}laitekoodi/.test(text);
};
const reportStorage = error => {
  const code = storageCode(error);
  if (code) process.stderr.write(code + '\n');
};
try {
  if (!['login', 'status', 'subscription-login', 'subscription-account'].includes(action)) throw new Error('invalid action');
  if (JSON.parse(readFileSync(manifest, 'utf8')).version !== '1.12.0') throw new Error('unsupported Pi version');
  const { ModelRuntime, readStoredCredential } = await import(pathToFileURL(entry).href);
  const accountId = credential => {
    const id = credential?.type === 'oauth' ? credential.accountId : null;
    return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : undefined;
  };
  if (action === 'subscription-account') {
    // Native storage supplies metadata. Do not resolve, refresh or export tokens.
    const credential = readStoredCredential('openai-codex');
    send({type: 'account', accountId: accountId(credential)});
  } else {
  // Avoid Pi's create-time scan of unrelated providers (which can execute
  // configured API-key shell resolvers). Login synchronizes its own provider.
  const runtime = await ModelRuntime.create({ allowModelNetwork: false, refreshOnCreate: false, modelsPath: null, signal: abort.signal });
  if (action === 'status') {
    const credentials = await runtime.listCredentials({ signal: abort.signal });
    if (credentials.some(c => keyProviders.has(c.providerId) && c.type === 'api_key')) {
      send({type:'status', state:'usable'});
    } else {
      // A subscription sign-in counts when Pi can still use it. checkAuth only
      // checks the stored type; getAuth resolves/refreshes expiry.
      const stored = ['openai-codex', 'google-ai-ultra'].filter(id => credentials.some(c => c.providerId === id && c.type === 'oauth'));
      let usable = false;
      for (const id of stored) {
        if (usable) break;
        // One failing refresh leaves the other sign-in decisive; with only one it stays unknown.
        const resolved = await runtime.getAuth(id, {signal: abort.signal}).catch(error => { if (stored.length === 1) throw error; reportStorage(error); });
        if ((typeof resolved?.auth?.apiKey === 'string' && resolved.auth.apiKey.length > 0) || typeof resolved?.auth?.headers?.Authorization === 'string') usable = true;
      }
      send({type: 'status', state: !stored.length ? 'missing' : usable ? 'usable' : 'unknown'});
    }
  } else {
    const credential = await runtime.login('openai-codex', 'oauth', {
      signal: abort.signal,
      prompt: async p => {
        if (p.type !== 'select' || !p.options?.some(o => o.id === 'device_code')) throw new Error('unexpected prompt');
        return 'device_code';
      },
      notify: e => {
        if (e.type !== 'device_code' || e.verificationUri !== 'https://auth.openai.com/codex/device' ||
            !/^[A-Z0-9-]{4,24}$/.test(e.userCode)) throw new Error('unexpected notification');
        send({type:'device_code', verificationUri:e.verificationUri, userCode:e.userCode});
      },
    });
    // Only the native account ID leaves the helper, on its private pipe.
    send(action === 'subscription-login' ? {type:'account', accountId: accountId(credential)} : {type:'completed'});
  }
  }
} catch (error) {
  reportStorage(error);
  // Pi errors may contain tokens, paths or HTTP bodies. Never print them.
  send(deviceCodeDisabled(error) ? {type:'unknown', reason:'device_code_disabled'} : {type:'unknown'});
  process.exitCode = 1;
} finally {
  process.stdin.destroy();
}
