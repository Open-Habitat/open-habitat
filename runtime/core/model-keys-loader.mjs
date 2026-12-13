// The route of model-provider API keys through the installation's iron-proxy
// (ADR 0044). Where an API key is kept behind iron, Pi holds the person's proxy
// token as that provider's key; this sends the one kind of request that
// carries such a token (a provider's own host, a token in a key header) through
// iron's tunnel, which swaps in the real key. Nothing else goes there: iron
// intercepts TLS, so a proxy setting in the agent's environment would break
// every other tool the agent runs. Requests without a token (subscriptions,
// OAuth sign-ins, a key kept the old way) are untouched.
//
// It is loaded as a Pi extension (conversations, Taskfleet workers and the
// terminal's `pi`) and imported by the daemon's own model helpers, and works by
// wrapping the global fetch the provider clients use. A broken route must not
// look like a broken key: with no iron to send it through, or when the provider
// still refuses the key, the reply says what to do.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { fetch as proxiedFetch, ProxyAgent } from 'undici';
import routes from './providerregistry/routes.json' with { type: 'json' };

// What iron publishes while it runs: its tunnel address and its CA, which is
// public. The directory is the service's runtime directory.
const directory = process.env.OH_IRON_RUN_DIR || '/run/open-habitat-iron';

// Iron and the fetch wrapper use the same host and header allowlist.
const hosts = new Map();
for (const { host, header } of routes) {
	if (!host) continue;
	if (!hosts.has(host)) hosts.set(host, new Set());
	hosts.get(host).add(header);
}
const proxyToken = /^(?:Bearer )?ohp_[A-Za-z0-9_-]{16,64}$/;
const idleTimeoutMs = 300_000;
// The proxy stops and starts with the gateway. A request that meets that gap
// waits for it briefly; a proxy that stays down is the person's message.
const waitForIronMs = Number(process.env.OH_IRON_WAIT_MS) || 15_000;

// The marker lets the daemon name this failure in the conversation (turn_failure
// key_proxy_down); the text is what a terminal Pi shows.
const down = 'key_proxy_down: The AI key of this account is kept by the installation\'s key proxy, and the proxy is not running. Ask the operator to start it (systemctl start open-habitat-iron.service), then send the message again.';
const refused = 'The AI provider did not accept this account\'s key. The key is kept by the installation\'s key proxy: save it again in Settings > AI. If every provider says this, ask the operator whether the key proxy (open-habitat-iron.service) is running.';

// Use the same typed failure as the multiplayer inference proxy. For iron
// this can be either a site key or a personal key kept on the server.
const workspaceRefused = 'server_model_key_refused: The model key kept on this server was refused. If you supplied the Anthropic key for this conversation, replace it in Settings > AI with a workspace-scoped key. Otherwise, ask your administrator.';

async function needsAnthropicWorkspace(response) {
	const reader = response.clone().body?.getReader();
	if (!reader) return false;
	try {
		const limit = 16 * 1024;
		let size = 0;
		const text = new TextDecoder();
		let body = '';
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > limit) return false;
			body += text.decode(value, { stream: true });
		}
		const { error } = JSON.parse(body + text.decode());
		return error?.type === 'invalid_request_error' && typeof error.message === 'string' &&
			error.message.includes('anthropic-workspace-id');
	} catch {
		return false;
	} finally {
		// With a teed body, cancellation can wait for the other consumer.
		void reader.cancel().catch(() => {});
	}
}

let agent;
let agentFor = '';
function iron() {
	let address, ca;
	try {
		address = readFileSync(join(directory, 'proxy'), 'utf8').trim();
		ca = readFileSync(join(directory, 'ca.crt'), 'utf8');
	} catch {
		return undefined;
	}
	if (!/^127\.0\.0\.1:[0-9]{1,5}$/.test(address) || !ca.includes('BEGIN CERTIFICATE')) return undefined;
	// iron's address changes whenever it restarts.
	if (agentFor !== address + ca) {
		agent = new ProxyAgent({ uri: `http://${address}`, requestTls: { ca: [...rootCertificates, ca] }, headersTimeout: idleTimeoutMs, bodyTimeout: idleTimeoutMs });
		agentFor = address + ca;
	}
	return agent;
}

async function ironSoon(signal) {
	for (const end = Date.now() + waitForIronMs; ; ) {
		const dispatcher = iron();
		if (dispatcher || Date.now() >= end || signal?.aborted) return dispatcher;
		await new Promise(resolve => setTimeout(resolve, 500));
	}
}

// An error the providers' clients show as the provider's own: both the OpenAI
// and the Anthropic shape. Neither the status nor the error type may be one
// that Pi retries (424, 401; not "api_error"), since waiting does not fix this.
function failure(status, type, message) {
	return new Response(JSON.stringify({ type: 'error', error: { type, message } }), { status, headers: { 'content-type': 'application/json' } });
}

function route(previous) {
	return async function routedFetch(input, init) {
		let request = init;
		let url;
		try {
			url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
		} catch {
			return previous(input, init);
		}
		const keyHeaders = hosts.get(url.hostname);
		if (url.protocol !== 'https:' || !keyHeaders) return previous(input, init);
		const fromRequest = typeof input === 'string' || input instanceof URL ? undefined : input;
		const headers = new Headers(init?.headers ?? fromRequest?.headers);
		if (![...keyHeaders].some(name => proxyToken.test(headers.get(name) ?? ''))) return previous(input, init);
		if (fromRequest) request = { method: fromRequest.method, headers: fromRequest.headers, body: fromRequest.body, duplex: 'half', signal: fromRequest.signal, ...init };
		const dispatcher = await ironSoon(request?.signal);
		if (!dispatcher) return failure(424, 'invalid_request_error', down);
		let response;
		try {
			response = await proxiedFetch(url, { ...request, dispatcher });
		} catch (error) {
			if (request?.signal?.aborted) throw error;
			return failure(424, 'invalid_request_error', down);
		}
		if (response.status === 400 && url.hostname === 'api.anthropic.com' &&
			!response.redirected && !headers.has('anthropic-workspace-id') && await needsAnthropicWorkspace(response)) {
			void response.body?.cancel().catch(() => {});
			return failure(400, 'invalid_request_error', workspaceRefused);
		}
		// Google answers an unknown key with 400 and this reason, not 401.
		if (response.status === 401 || response.status === 400 && url.hostname === 'generativelanguage.googleapis.com' && (await response.clone().text().catch(() => '')).includes('API_KEY_INVALID')) {
			response.body?.cancel().catch(() => {});
			return failure(401, 'authentication_error', refused);
		}
		return response;
	};
}

const installed = Symbol.for('open-habitat.model-keys-route');
export function install() {
	if (globalThis[installed]) return;
	globalThis[installed] = true;
	globalThis.fetch = route(globalThis.fetch);
}

install();

// As a Pi extension it adds nothing: the route is installed by loading it.
export default function () {}
