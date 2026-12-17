import { registerHostPageReader } from '@open-habitat/pi-page-reader/extension.mjs';

export default function (pi) {
	registerHostPageReader(pi, {
		// Use the binary covered by Ubuntu's Chrome AppArmor profile, not the
		// person's server-browser profile or Pi's standalone browser setting.
		executablePath: '/opt/google/chrome/chrome',
		minimumBrowserVersion: '157.0.8103.38', // matches the host Chrome package floor
		sandboxHint: "Ask the administrator to check Ubuntu's AppArmor profile for Google Chrome.",
	});
}
