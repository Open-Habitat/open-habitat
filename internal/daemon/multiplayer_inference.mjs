// Loaded as an explicit extension after Pi installs its HTTP dispatcher.
// No real API key is
// available to this process. Deliberately do not fall back to global fetch.
import { request } from 'node:http';
import { Readable } from 'node:stream';

const socketPath = '/run/open-habitat-multiplayer/inference.sock';

function citationLink(citation) {
  if (citation?.type !== 'web_search_result_location') return;
  const raw = citation.url;
  if (typeof raw !== 'string' || raw.length > 2048 ||
      !/^https?:\/\/[^/\\]/i.test(raw) || /[\x00-\x1f\x7f\\]/.test(raw)) return;
  const url = URL.parse(raw);
  if (!url || url.username || url.password || url.href.length > 2048) return;
  // In an angle-delimited Markdown destination, parentheses are literal.
  // Escape brackets and ampersands so neither Markdown nor entities can
  // change the destination or inject markup. Labels never use provider text.
  return url.href.replaceAll('<', '%3C').replaceAll('>', '%3E').replaceAll('&', '&amp;');
}

function installAnthropicCitations(pi) {
  const urls = new Set();
  const collect = (citation) => {
    if (urls.size >= 20) return;
    const link = citationLink(citation);
    if (link) urls.add(link);
  };
  pi.on('turn_start', () => urls.clear());
  pi.on('provider_stream_event', ({provider, api, data}) => {
    if (provider !== 'anthropic' || api !== 'anthropic-messages') return;
    if (data?.type === 'message_start') urls.clear();
    if (data?.type === 'content_block_delta' && data.delta?.type === 'citations_delta') {
      collect(data.delta.citation);
    } else if (data?.type === 'content_block_start' && data.content_block?.type === 'text' &&
               Array.isArray(data.content_block.citations)) {
      for (const citation of data.content_block.citations) collect(citation);
    }
  });
  pi.on('message_end', ({message}) => {
    if (message.role !== 'assistant' || message.provider !== 'anthropic') return;
    const links = Array.from(urls, (url, i) => `[${i + 1}](<${url}>)`);
    urls.clear();
    if (!links.length || message.stopReason === 'error' || message.stopReason === 'aborted') return;
    const lastText = message.content.findLastIndex(block => block.type === 'text');
    if (lastText < 0) return;
    // Keep the sources in the reply itself: another text block would be a
    // separate reply in Habitat. Putting them first keeps them clickable
    // even if the answer Markdown ends in an unclosed fence.
    const content = [...message.content];
    const answer = content[lastText];
    content[lastText] = {...answer, text: `${links.join(' · ')}\n\n${answer.text}`};
    return {message: {...message, content}};
  });
}

export default function installMultiplayerInference(pi) {
const anthropic = process.env.OH_MULTIPLAYER_PROVIDER === 'anthropic';
if (anthropic) installAnthropicCitations(pi);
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
    if (globalThis[Symbol.for('open-habitat.side-request')]?.getStore() !== true) {
      (payload.tools ??= []).push(anthropic
        ? {type: 'web_search_20250305', name: 'web_search', max_uses: 3}
        : {type: 'web_search'});
    }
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
