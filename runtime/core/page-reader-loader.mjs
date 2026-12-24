import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { registerHostPageReader } from '@open-habitat/pi-page-reader/extension.mjs';

const exec = promisify(execFile);
const bin = '/opt/open-habitat/current/open-habitat';

const refusals = {
	en: ['The administrator has paused the page reader; no page was requested, but you can open it in your own browser.', 'The page reader could not check the site rule. No page was requested. Try again or ask the administrator to check the site rules.'],
	ja: ['管理者がページリーダーを一時停止したため、ページにはアクセスしていませんが、手元のブラウザで開けます。', 'ページリーダーのルールを確認できなかったため、ページにはアクセスしていません。もう一度試すか、管理者に相談してください。'],
	fi: ['Ylläpitäjä on keskeyttänyt sivunlukijan käytön; sivua ei haettu, mutta voit avata sen omassa selaimessasi.', 'Sivunlukija ei voinut tarkistaa sääntöä. Sivua ei haettu. Yritä uudelleen tai pyydä ylläpitäjää tarkistamaan säännöt.'],
	'zh-CN': ['管理员已暂停网页阅读器，未请求网页；你仍可在自己的浏览器中打开它。', '网页阅读器无法检查站点规则。未请求网页。请重试或请管理员检查站点规则。'],
	'zh-TW': ['管理員已暫停網頁閱讀器，未要求載入網頁；你仍可用自己的瀏覽器開啟它。', '網頁閱讀器無法檢查網站規則。未要求載入網頁。請重試或請管理員檢查網站規則。'],
};

async function checkPolicy(signal) {
	let language = Intl.DateTimeFormat().resolvedOptions().locale;
	let state = 'unknown';
	try {
		const { stdout } = await exec(bin, ['pi-page-reader-policy'], { cwd: '/', env: {}, signal, timeout: 5_000, maxBuffer: 8 * 1024 });
		const fact = JSON.parse(stdout);
		if (fact.schema_version === 1) {
			language = fact.language || language;
			state = fact.state;
		}
	} catch (error) {
		if (signal?.aborted) throw error;
	}
	if (state === 'on') return;
	const off = state === 'off';
	const code = off ? 'capability_off' : 'site_rules_unavailable';
	const primary = typeof language === 'string' ? language.split('-')[0] : '';
	const text = Object.hasOwn(refusals, language) ? refusals[language] : Object.hasOwn(refusals, primary) ? refusals[primary] : refusals.en;
	throw Object.assign(new Error(`${code}: ${text[off ? 0 : 1]}`), { code });
}

async function checkBrowser(signal) {
	try {
		await exec(bin, ['host', 'browser', 'check', '--json'], { signal, timeout: 38_000 });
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
				await checkPolicy(signal);
				await checkBrowser(signal);
				await checkPolicy(signal);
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
