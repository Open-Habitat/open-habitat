import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { registerHostPageReader } from '@open-habitat/pi-page-reader/extension.mjs';

const exec = promisify(execFile);

async function checkBrowser(signal) {
	try {
		await exec('/opt/open-habitat/current/open-habitat', ['host', 'browser', 'check', '--json'], { signal, timeout: 38_000 });
	} catch (error) {
		if (signal?.aborted) throw error;
		const code = 'browser_unavailable';
		// Pi relays the exception message as the tool error. Never relay command
		// output, which is not part of the tool contract.
		throw Object.assign(new Error(`${code}: This server has no usable browser. Use an ordinary fetch for a public page, or tell the person that the administrator can install or repair the browser.`), { code });
	}
}

export default function (pi) {
	registerHostPageReader({
		on: pi.on.bind(pi),
		registerTool(tool) {
			pi.registerTool({ ...tool, async execute(id, params, signal, ...rest) {
				await checkBrowser(signal);
				return tool.execute(id, params, signal, ...rest);
			} });
		},
	}, {
		// Use the binary covered by Ubuntu's Chrome AppArmor profile, not the
		// person's server-browser profile or Pi's standalone browser setting.
		executablePath: '/opt/google/chrome/chrome',
		minimumBrowserVersion: '157.0.8103.38', // matches the host Chrome package floor
		sandboxHint: "Ask the administrator to check Ubuntu's AppArmor profile for Google Chrome.",
	});
}
