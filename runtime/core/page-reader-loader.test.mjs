import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Exercise the exact deployed adapter. Both the local policy executable and
// the network-capable reader are stand-ins; the call order is the assertion.
const loader = new URL('./page-reader-loader.mjs', import.meta.url).href;
const execURL = 'data:text/javascript,export const execFile = globalThis.__pageReaderExec';
const readerURL = 'data:text/javascript,export const registerHostPageReader = globalThis.__registerReader';
let facts = [];
let steps = [];
globalThis.__pageReaderExec = (_bin, args, _options, callback) => {
	if (args[0] === 'host') {
		steps.push('chrome check');
		callback(null, { stdout: '' });
	} else {
		assert.deepEqual(args, ['pi-page-reader-policy']);
		steps.push('policy');
		const fact = facts.shift();
		if (fact instanceof Error) callback(fact);
		else callback(null, { stdout: JSON.stringify(fact) });
	}
};
globalThis.__registerReader = (pi) => {
	pi.registerTool({ name: 'read_page', execute() { steps.push('fetch'); return 'page'; } });
};

const hooks = registerHooks({
	resolve(specifier, context, next) {
		if (context.parentURL === loader && specifier === 'node:child_process') return { url: execURL, shortCircuit: true };
		if (context.parentURL === loader && specifier === '@open-habitat/pi-page-reader/extension.mjs') return { url: readerURL, shortCircuit: true };
		return next(specifier, context);
	},
});
const { default: register } = await import(loader);
hooks.deregister();

function fact(state, language = 'en-US') { return { schema_version: 1, state, language }; }

test('already registered page reader rechecks policy, refuses before browser work, and recovers', async () => {
	let tool;
	register({ on() {}, registerTool(value) { tool = value; } });
	const call = () => tool.execute('one', { url: 'https://example.invalid/' });
	for (const [sequence, expected, error] of [
		[[fact('on'), fact('on')], ['policy', 'chrome check', 'policy', 'fetch']],
		[[fact('off', 'fi')], ['policy'], /capability_off: Ylläpitäjä/],
		[[fact('off', 'ja-JP')], ['policy'], /capability_off: 管理者/],
		[[new Error('socket unavailable')], ['policy'], /site_rules_unavailable:/],
		[[fact('on'), fact('off', 'zh-TW')], ['policy', 'chrome check', 'policy'], /capability_off: 管理員/],
		[[fact('on'), fact('on')], ['policy', 'chrome check', 'policy', 'fetch']],
	]) {
		facts = sequence;
		steps = [];
		if (error) await assert.rejects(call, error);
		else assert.equal(await call(), 'page');
		assert.deepEqual(steps, expected);
		assert.equal(facts.length, 0);
	}
});
