// The search extension, with its one request sent through the installation's
// iron-proxy when one runs (ADR 0044). Behind iron the person's key file holds
// a proxy token that means nothing to the search service; iron swaps it for
// the real key on this request only, which is why only this request is sent
// there: iron intercepts TLS, so a proxy setting in the agent's environment
// would also break every other tool the agent runs. Without iron the request
// goes out as the extension makes it, with whatever key the file holds.
import { createExtension } from '@open-habitat/pi-web-search/extension.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { fetch as proxiedFetch, ProxyAgent } from 'undici';

// What iron publishes while it runs: its tunnel address and its CA, which is
// public. The directory is the service's runtime directory.
const directory = process.env.OH_IRON_RUN_DIR || '/run/open-habitat-iron';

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
		agent = new ProxyAgent({ uri: `http://${address}`, requestTls: { ca: [...rootCertificates, ca] } });
		agentFor = address + ca;
	}
	return agent;
}

const searchFetch = (url, init) => {
	const dispatcher = iron();
	return dispatcher ? proxiedFetch(url, { ...init, dispatcher }) : globalThis.fetch(url, init);
};

export default createExtension({ fetch: searchFetch });
