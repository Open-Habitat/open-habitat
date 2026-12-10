// Loaded as an explicit extension after Pi installs its HTTP dispatcher.
// No real API key is
// available to this process. Deliberately do not fall back to global fetch.
import { request } from 'node:http';
import { Readable } from 'node:stream';

const socketPath = '/run/open-habitat-multiplayer/inference.sock';
export default function installMultiplayerInference() {
const anthropic = process.env.OH_MULTIPLAYER_PROVIDER === 'anthropic';
const path = anthropic ? '/v1/messages' : '/v1/responses';
const endpoint = 'https://multiplayer.invalid' + path;
const sdkEndpoint = anthropic ? endpoint + '?beta=true' : endpoint;
Object.defineProperty(globalThis, 'fetch', { configurable: false, writable: false,
  async value(input, init) {
    const req = new Request(input, init);
    if ((req.url !== endpoint && req.url !== sdkEndpoint) || req.method !== 'POST') {
      throw new Error('The multiplayer model is unavailable.');
    }
    const payload = JSON.parse(await req.text());
    if (payload.model !== process.env.OH_MULTIPLAYER_MODEL) {
      throw new Error('The multiplayer model is unavailable.');
    }
    // Pi normally derives its provider cache key from the local session ID.
    // Do not export it or request explicit provider cache retention.
    delete payload.prompt_cache_key;
    delete payload.prompt_cache_retention;
    delete payload.prompt_cache_options;
    if (anthropic) {
      delete payload.cache_control;
      for (const block of [...(Array.isArray(payload.system) ? payload.system : []),
        ...(payload.tools ?? []), ...payload.messages.flatMap(msg => Array.isArray(msg.content) ? msg.content : [])]) {
        delete block.cache_control;
      }
    }
    // These are server tools, not Pi functions. Only the provider executes
    // them, and it decides whether the current request needs a search.
    (payload.tools ??= []).push(anthropic
      ? {type: 'web_search_20250305', name: 'web_search', max_uses: 3}
      : {type: 'web_search'});
    const body = JSON.stringify(payload);
    return new Promise((resolve, reject) => {
      const outgoing = request({socketPath, method: 'POST', path, signal: req.signal,
        headers: {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body)}}, (reply) => {
        resolve(new Response(Readable.toWeb(reply), {status: reply.statusCode,
          headers: {'Content-Type': reply.headers['content-type'] || 'text/plain'}}));
      });
      outgoing.on('error', () => reject(new Error('The multiplayer model is unavailable.')));
      outgoing.end(body);
    });
  },
});
}
