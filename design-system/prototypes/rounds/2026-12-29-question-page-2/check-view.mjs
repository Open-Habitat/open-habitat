// node check-view.mjs <offline.html> <fresh capture directory> [sweep-390,flows,...]
// The page as a Habitat view: a sandboxed frame under the view host's policy.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const measures = {};
async function open(width, theme, height = width < 481 ? 844 : 800) {
	const errors = [];
	const page = await browser.newPage({
		viewport: { width, height },
		reducedMotion: "reduce",
		hasTouch: width < 481,
		isMobile: width < 481,
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(6000);
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		// The browser's note that a script focused before anyone pressed here.
		if (/focus-without-user-activation/.test(m.text())) return;
		if (m.type() === "error") errors.push(m.text());
	});
	await page.route("**/*", (r) => {
		const url = r.request().url();
		if (url === "https://host.test/")
			return r.fulfill({
				contentType: "text/html",
				body: `<meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
			});
		if (url === `${self}offline.html`)
			return r.fulfill({
				contentType: "text/html",
				body: html,
				headers: { "content-security-policy": csp },
			});
		errors.push(url);
		return r.abort();
	});
	await page.goto("https://host.test/");
	const f = page.frames()[1];
	const el = (s) => f.locator(s);
	await el(".qp-page").waitFor();
	return {
		page,
		errors,
		f,
		el,
		width,
		theme,
		show: (s) => f.evaluate((s) => window.questions.show(s), s),
		state: () => f.evaluate(() => window.questions.state()),
		edges: () => f.evaluate(() => window.questions.edges()),
		shot: (label) =>
			page.screenshot({ path: join(out, `${width}-${theme}-${label}.png`) }),
		focused: () =>
			f.evaluate(() => {
				const a = document.activeElement;
				return a.dataset.testid ?? a.className;
			}),
	};
}
async function fit({ f, errors, width, theme }, label) {
	const bad = await f.evaluate(() => {
		const wide = [
			...document.querySelectorAll(
				"html,.review,.qp,.qp-page,.qp-scroll,.qp-dock,.qp-answers,.qp-row,.qp-form,.ah-crow,.ah-question-panel-body",
			),
		]
			.filter((e) => e.scrollWidth > e.clientWidth + 1)
			.map((e) => `wide ${e.className}`);
		const picker = document
			.querySelector(".proto-picker")
			.getBoundingClientRect();
		const product = document.querySelector(".product").getBoundingClientRect();
		if (picker.bottom > product.top + 1) wide.push("picker covers");
		for (const box of document.querySelectorAll(
			".tools button, .tools select",
		)) {
			const r = box.getBoundingClientRect();
			if (r.right > picker.left && r.bottom > picker.top)
				wide.push(`picker over ${box.textContent.slice(0, 20)}`);
			if (r.right > innerWidth) wide.push(`outside ${box.textContent}`);
		}
		// Never two full fields: the conversation's own one steps aside.
		const fields = [...document.querySelectorAll(".product textarea")].filter(
			(t) =>
				t.checkVisibility({ visibilityProperty: true }) &&
				!t.closest("[data-rest]") &&
				!t.closest("[inert]"),
		);
		if (window.questions.state().field && !window.questions.state().now)
			if (fields.length > 1) wide.push(`${fields.length} full fields`);
		// The field's buttons stay inside it.
		for (const form of document.querySelectorAll(".qp-form")) {
			const c = form.getBoundingClientRect();
			for (const b of form.querySelectorAll("button")) {
				const r = b.getBoundingClientRect();
				if (r.width && (r.right > c.right + 1 || r.left < c.left - 1))
					wide.push(`out ${b.className}`);
			}
		}
		return wide;
	});
	assert.deepEqual(bad, [], `${width} ${theme} ${label}`);
	assert.deepEqual(errors, [], `${width} ${theme} ${label}`);
}
/** One group, one pair of edges. In direction 2 the text and the answers are
 * two groups when they are side by side; the field is always the answers'. */
function sameEdges(e, v, label) {
	const near = (a, b) => Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
	const split = v === 2 && e.vastaukset && e.vastaukset[0] > e.teksti[1];
	if (e.vastaukset && !split)
		assert.ok(near(e.teksti, e.vastaukset), `${label} ${JSON.stringify(e)}`);
	if (e.kenttä)
		assert.ok(near(e.kenttä, e.vastaukset), `${label} ${JSON.stringify(e)}`);
	if (e.kysely)
		assert.ok(near(e.kysely, e.teksti), `${label} ${JSON.stringify(e)}`);
	return split;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** Every case in every direction, and the field's cases in every field. */
async function sweep(t) {
	const { el, show, shot, state, f } = t;
	const first = await state();
	assert.deepEqual(
		[first.v, first.f, first.at, first.w, first.now],
		[1, 2, "picture", 900, false],
	);
	assert.equal(await el("html").getAttribute("data-theme"), t.theme);
	assert.equal(await el("iframe").count(), 0);
	await shot("first");
	const cases = await f.evaluate(() => Object.keys(window.questions.cases));
	const byField = ["dictate", "attach", "slash", "files", "mention", "writing", "own", "lists"];
	for (const v of t.directions)
		for (const at of cases)
			for (const kind of byField.includes(at) ? [1, 2, 3] : [2]) {
				await show({ v, at, f: kind });
				const label = `${v}-${at}-f${kind}`;
				await fit(t, label);
				await shot(label);
			}
	await el("#theme").click();
	assert.notEqual(await el("html").getAttribute("data-theme"), t.theme);
}
/** The edges of text, answers and field, at the five panel widths. */
async function widths(t) {
	for (const w of [390, 420, 600, 900, 1200])
		for (const v of [1, 2, 3])
			for (const kind of [1, 2, 3])
				for (const change of [{ at: "lists" }, { at: "picture", ask: "Entä hinta?" }]) {
					await t.show({ v, f: kind, w, ...change });
					const e = await t.edges();
					const label = `${w} ${v} f${kind} ${change.at}`;
					assert.ok(Math.abs(e.paneeli[1] - w) <= 1, label);
					const split = sameEdges(e, v, label);
					assert.equal(split, v === 2 && w >= 760, label);
					assert.ok(e.teksti[1] - e.teksti[0] <= 601, label);
					await fit(t, label);
					if (kind === 2) measures[label] = e;
				}
	for (const w of [390, 420, 600, 900, 1200]) {
		await t.show({ w, at: "lists", now: true });
		measures[`${w} nykyinen`] = await t.edges();
	}
}
async function flows(t) {
	const { page, el, show, state, focused, shot, f } = t;
	const own = "[data-testid=qp-own-input]";
	const ask = "[data-testid=qp-ask-input]";
	for (const v of t.directions) {
		// One press answers once; the page gives way to the list.
		await show({ v });
		await el("[data-answer]").nth(1).dblclick();
		assert.equal((await state()).sent.length, 1);
		assert.equal(await focused(), "qp-done");
		await el(".qp-list").waitFor();
		assert.equal((await state()).sent.length, 1);
		await el("[data-more]").first().click();
		await el("[data-testid=qp-back]").click();
		await el(".qp-list").waitFor();

		// A row pressed over unsent words keeps them, and they can be moved.
		await show({ v, at: "draft" });
		await el("[data-answer]").first().click();
		assert.equal(Object.values((await state()).left).length, 1);
		await wait(1200);
		await el("[data-testid=qp-to-message]").click();
		assert.match((await state()).message, /Seinälle kortit/);

		// A reply does not move the answers under the pointer.
		await show({ v, at: "thread", scroll: "answers" });
		const top = () =>
			f.evaluate(
				() => document.querySelector("[data-answer]").getBoundingClientRect().top,
			);
		const before = await top();
		await el("#reply").click();
		await wait(100);
		assert.ok(Math.abs((await top()) - before) < 2, `${v} moved ${before} ${await top()}`);

		for (const kind of [1, 2, 3]) {
			const say = `${t.width} v${v} f${kind}`;
			// Enter in an answer writes a line except in the conversation's field.
			await show({ v, f: kind, own: "" });
			await el(own).click();
			await page.keyboard.type("Eka");
			await page.keyboard.press("Enter");
			await page.keyboard.type("toka");
			if (kind === 1) assert.deepEqual((await state()).sent, ["Eka"], say);
			else {
				assert.deepEqual((await state()).sent, [], say);
				assert.equal(await el(own).inputValue(), "Eka\ntoka", say);
				await page.keyboard.press("Control+Enter");
				assert.deepEqual((await state()).sent, ["Eka\ntoka"], say);
			}
			// A clarification leaves the question open.
			await show({ v, f: kind, ask: "" });
			await el(ask).click();
			await page.keyboard.type("Entä hinta");
			await page.keyboard.press("Enter");
			let now = await state();
			assert.deepEqual(now.answers, {}, say);
			assert.equal(Object.values(now.asked)[0].length, 1, say);
			await show({ v, f: kind, ask: "Entä koko" });
			if (kind > 1) {
				await el("[data-testid=qp-ask-send]").click();
				assert.equal(Object.values((await state()).asked)[0].length, 1, say);
			}
			// A question written as an answer is asked about before it closes.
			await show({ v, f: kind, own: "Paljonko se maksaa?" });
			await el(kind === 1 ? ".qp-form .ah-crow-send" : "[data-testid=qp-send]").click();
			assert.deepEqual((await state()).sent, [], say);
			await fit(t, `${say} doubt`);
			if (kind === 2) await shot(`${v}-doubt`);
			await el("[data-testid=qp-was-question]").click();
			now = await state();
			assert.deepEqual([now.answers, now.sent], [{}, []], say);
			assert.equal(Object.values(now.asked)[0].length, 1, say);
			// Escape leaves the field, not the panel, and keeps the words.
			await show({ v, f: kind, own: "Jää tähän" });
			await el(own).focus();
			await page.keyboard.press("Escape");
			now = await state();
			assert.ok(now.open && now.page, say);
			assert.match(Object.values(now.drafts)[0], /Jää tähän/, say);
			// A skill chosen from the list lands at the caret.
			await show({ v, f: kind, at: "slash" });
			await el(".qp-form .ah-choice-pop").waitFor();
			// In the middle of a text nothing is chosen until an arrow key is used.
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			assert.match(await el(own).inputValue(), /ensin \/skill:\S+/, say);
			assert.deepEqual((await state()).sent, [], say);
			// Dictation ends into the text, and the picture goes with it.
			await show({ v, f: kind, at: "dictate" });
			await wait(1500);
			await page.keyboard.press("Enter");
			await wait(500);
			assert.ok((await el(own).inputValue()).length > 5, `${say} dictation`);
			assert.deepEqual((await state()).sent, [], say);
			await show({ v, f: kind, at: "attach" });
			await el(kind === 1 ? ".qp-form .ah-crow-send" : "[data-testid=qp-send]").click();
			assert.match((await state()).sent[0], /\]\(/, `${say} attachment`);
		}
		// The skills button writes at the caret and not at the start.
		await show({ v, f: 2, own: "Kyllä" });
		await el(own).focus();
		await page.keyboard.press("End");
		await el(".qp-form [data-testid=command-palette]").click();
		assert.equal(await el(own).inputValue(), "Kyllä /");
		// The light field is one line until used, and folds back when empty.
		await show({ v, f: 3 });
		const high = () =>
			el(".qp-form:not([data-ask])").evaluate((e) => e.offsetHeight);
		const low = await high();
		assert.ok(low <= 60, `light field ${low}`);
		await el(own).click();
		await wait(50);
		assert.ok((await high()) > low + 20);
		await el(".qp-page h2").evaluate((e) => e.focus());
		await wait(50);
		assert.equal(await high(), low);
		// The panel closes and comes back with today's page to compare.
		await show({ v });
		await el("#now").click();
		await el(".ah-question-page").waitFor();
		await el("#now").click();
		await el(".qp-page").waitFor();
	}
	assert.deepEqual(t.errors, []);
}
/** Keyboard: reading order, a visible ring on every stop; touch: 44 px. */
async function reach(t) {
	const { page, el, show, f, shot } = t;
	for (const v of [1, 2, 3]) {
		await show({ v });
		await el("[data-testid=qp-back]").focus();
		await page.keyboard.press("Shift+Tab");
		await page.keyboard.press("Tab");
		const names = [];
		for (let i = 0; i < 12; i++) {
			const [name, ring] = await f.evaluate(() => {
				const a = document.activeElement;
				const s = getComputedStyle(a);
				return [
					(a.querySelector("strong") ?? a).textContent.trim(),
					(s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) ||
						s.boxShadow !== "none",
				];
			});
			names.push(name);
			assert.ok(ring, `${v} ring ${name}`);
			if (name === "Oma vastaus") break;
			await page.keyboard.press("Tab");
		}
		const place = (n) => names.findIndex((x) => x.startsWith(n));
		const order = ["Lista", "Kysy selvennystä", "Seinällä kuten Kortti, myynnissä kuten Vihko", "Uusi kierros", "Oma vastaus"].map(place);
		assert.ok(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), `${v} ${JSON.stringify(names)}`);
		await shot(`${v}-focus`);
		await page.keyboard.press("Enter");
		assert.equal((await t.state()).field, "own");
		if (t.width < 481)
			for (const kind of [1, 2, 3]) {
				await show({ v, f: kind, own: "Kyllä" });
				const small = await f.evaluate(() =>
					[...document.querySelectorAll(".qp button")]
						.filter((b) => b.getBoundingClientRect().width && !b.closest("[inert]"))
						.map((b) => {
							const r = b.getBoundingClientRect();
							const after = getComputedStyle(b, "::after");
							const reach = ["none", "normal"].includes(after.content)
								? r.height
								: Math.max(r.height, parseFloat(after.height) || 0);
							// The field's own buttons are the conversation's: 36 px there too.
							const least = b.closest(".ah-cbox") ? 36 : 43.5;
							return [b.textContent || b.getAttribute("aria-label"), r.width - least, reach - least];
						})
						.filter((x) => x[1] < 0 || x[2] < 0),
				);
				assert.deepEqual(small, [], `touch ${v} f${kind}`);
				const size = await el("[data-testid=qp-own-input]").evaluate((e) =>
					parseFloat(getComputedStyle(e).fontSize),
				);
				// Below 16 px a phone zooms the page when the field is focused.
				assert.ok(size >= 16, `phone zoom ${size}`);
			}
	}
}
const only = process.argv[4];
const jobs = [
	...[390, 760, 900, 1280, 1920].flatMap((w) =>
		[1, 2, 3].flatMap((v) => [
			["sweep", sweep, w, "light", [v]],
			["sweep", sweep, w, "dark", [v]],
		]),
	),
	["widths", widths, 1600, "light"],
	...[1, 2, 3].flatMap((v) => [
		["flows", flows, 1280, "dark", [v]],
		["flows", flows, 390, "light", [v]],
	]),
	["reach", reach, 1280, "light"],
	["reach", reach, 390, "dark"],
].filter((x) => !only || only.split(",").some((o) => o === x[0] || o === `${x[0]}-${x[2]}`));
let failed = 0;
try {
	// Two views at a time in the one browser: quicker, and still a light load.
	const worker = async () => {
		for (let job = jobs.shift(); job; job = jobs.shift()) {
			const [name, run, width, theme, directions] = job;
			const began = Date.now();
			const t = { ...(await open(width, theme)), directions };
			try {
				await run(t);
				assert.deepEqual(t.errors, []);
				console.log("ok", name, width, theme, directions ?? "", `${Math.round((Date.now() - began) / 1000)} s`);
			} catch (e) {
				failed++;
				console.log("FAILED", name, width, theme, e.stack.slice(0, 900));
				await t.shot(`failed-${name}`);
			}
			await t.page.close();
		}
	};
	await Promise.all([worker(), worker()]);
	if (Object.keys(measures).length)
		writeFileSync(join(out, "edges.json"), JSON.stringify(measures, null, 1));
} finally {
	await browser.close();
}
process.exitCode = failed ? 1 : 0;
