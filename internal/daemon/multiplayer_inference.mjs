// Loaded as an explicit extension after Pi installs its HTTP dispatcher.
// No real API key is
// available to this process. Deliberately do not fall back to global fetch.
import { request } from 'node:http';
import { Readable } from 'node:stream';

const socketPath = '/run/open-habitat-multiplayer/inference.sock';
const endpoint = 'https://multiplayer.invalid/v1/responses';
export default function installMultiplayerInference() {
Object.defineProperty(globalThis, 'fetch', { configurable: false, writable: false,
  async value(input, init) {
    const req = new Request(input, init);
    if (req.url !== endpoint || req.method !== 'POST') {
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
    const body = JSON.stringify(payload);
    return new Promise((resolve, reject) => {
      const outgoing = request({socketPath, method: 'POST', path: '/v1/responses', signal: req.signal,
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
