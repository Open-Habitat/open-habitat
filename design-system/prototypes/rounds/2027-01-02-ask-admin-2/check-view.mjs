// node check-view.mjs <offline.html> <pictures>
// Opens the round as Habitat shows a view (sandboxed, its content policy) in
// both themes and five widths, goes each way through by hand, and presses every
// visible control. Independent parts share one browser.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const test = (id) => `[data-testid="${id}"]`;

async function open(theme, address = "") {
	const url = `${self}offline.html${address}`;
	const page = await browser.newPage({
		viewport: { width: 900, height: 900 },
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(6000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const at = route.request().url();
		if (at === "https://host.test/")
			return route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${url}#ah-theme=${theme}"></iframe>`,
			});
		if (at === url)
			return route.fulfill({
				contentType: "text/html",
				body: html,
				headers: { "content-security-policy": csp },
			});
		errors.push(at);
		return route.abort();
	});
	await page.goto("https://host.test/", { timeout: 30000 });
	const f = page.frames()[1];
	await f.waitForFunction(() => window.askAgent);
	const o = {
		page,
		f,
		errors,
		theme,
		l: (id) => f.locator(/^[.#[]/.test(id) ? id : test(id)).first(),
		show: (x) => f.evaluate((y) => window.askAgent.show(y), { theme, ...x }),
		state: () => f.evaluate(() => window.askAgent.state()),
		size: (w) =>
			page.setViewportSize({ width: w, height: w < 800 ? 844 : 900 }),
	};
	/** The agent's reply has come. */
	o.step = (step) =>
		f.waitForFunction((x) => {
			const s = window.askAgent.state();
			return s.step === x && !s.busy;
		}, step);
	o.focused = (id) =>
		f.waitForFunction((x) => document.activeElement?.dataset.testid === x, id);
	return o;
}

/** A moment opened by its address, before anything else is drawn. */
async function first(theme) {
	for (const [v, at] of [
		[1, "start"],
		[2, "draft"],
		[3, "sent"],
	]) {
		const o = await open(theme, `?v=${v}&at=${at}`);
		const s = await o.state();
		assert.deepEqual([s.v, s.step], [v, at]);
		assert.equal(await o.f.locator("html").getAttribute("data-theme"), theme);
		assert.deepEqual(o.errors, [], `${v} ${at}`);
		await o.page.close();
	}
}

/** Every moment fits its width, and a message's link is the level's own. */
async function moments({ f, page, show, size, l, theme, errors }, width, v) {
	await size(width);
	const cases = await f.evaluate(() => Object.keys(window.askAgent.cases));
	for (const at of cases) {
		const s = await show({ v, at });
		const name = `${v}-${at}-${theme}-${width}`;
		assert.ok(
			await f.evaluate(() => {
				const pane = [
					document.documentElement,
					...document.querySelectorAll(
						".product .ah-modal, .ah-conversation-stream, .s-main",
					),
				];
				return pane.every((e) => e.scrollWidth <= e.clientWidth + 1);
			}),
			`${name}: overflow`,
		);
		if (s.letter || (await f.locator(".aa-url").count())) {
			const url = new URL(
				await f
					.locator(".aa-url")
					.last()
					.evaluate((e) => e.textContent),
			);
			assert.equal(
				url.searchParams.get("client_id").slice(0, 13),
				{ drafts: "aaaaaaaa-0003", read: "aaaaaaaa-0004" }[s.level],
				name,
			);
			assert.ok(!url.searchParams.get("scope").includes("Mail.Send"), name);
		}
		assert.equal(!!s.outside, ["microsoft", "adminpage"].includes(at), name);
		if (at === "noagent")
			assert.equal(await f.locator(test("agent-take")).count(), 0, name);
		if (width === 390 || width === 900)
			await page.screenshot({ path: join(out, `${name}.png`) });
		assert.deepEqual(errors, [], name);
	}
	// Round 1's own way, for comparison: no agent anywhere.
	await show({ v: 2, at: "start", now: true });
	assert.equal(await f.locator(test("agent-take")).count(), 0);
	await l("ask-open").click();
	await l("ask-copy").click();
	await l("ask-back").click();
}

async function choose(o, label) {
	// On a card the question is there; beside a conversation it is opened.
	if ((await o.state()).page === "talk") {
		await o.l("open-questions-notice").focus();
		await o.page.keyboard.press("Enter");
		await o.focused("open-question-choice");
	}
	await o.f
		.locator(test("open-question-choice"))
		.filter({ hasText: label })
		.first()
		.click();
}
async function microsoft(o, link) {
	await link.click();
	const title = await o.l("outside-title").innerText();
	await o.l("outside-back").click();
	return title;
}

/** The whole story by hand, in each direction. */
async function way(o, width, v) {
	const { l, f, show, state, step, size, page, errors, theme } = o;
	await size(width);
	const signIn = () =>
		f.getByRole("link", { name: "Avaa Microsoftin kirjautuminen" }).last();
	{
		const tag = `${v}-${theme}-${width}`;
		await show({ v, at: "start" });
		assert.match(
			await microsoft(o, v === 2 ? signIn() : l("integration-provider-link")),
			/Need admin approval/,
		);
		if (v === 2) {
			await o.focused("message-input");
			await page.keyboard.press("Enter");
		} else {
			if (v === 3) await l("cancel").click();
			await l("agent-take").click();
		}
		await step("ask");
		assert.equal((await state()).page, v === 3 ? "settings" : "talk", tag);
		await choose(o, "Mirva");
		await step("draft");
		if (v === 3) {
			await l("open-question-details").click();
			await f.getByText("Hei Mirva").first().waitFor();
			await f.getByRole("button", { name: "Lista" }).click();
		}
		await choose(o, /^Lähetä(?!n)/);
		await step("sent");
		assert.equal(await l("#monday").isEnabled(), true, tag);
		if (v !== 3) await l("wake-chip").waitFor();
		await l("#monday").click();
		await step("reply");
		if (v === 3) {
			assert.match(await l("ask-card-state").innerText(), /hyväksyi/);
			await l("ask-continue").click();
			assert.match(
				await microsoft(o, l("integration-provider-link")),
				/signed in/,
			);
			await l("integration-done").click();
		} else {
			await choose(o, "Yhdistä");
			await step("code");
			assert.match(await microsoft(o, signIn()), /signed in/);
		}
		await step("done");
		assert.equal((await state()).connected, "drafts", tag);
		// The work goes on where the need arose.
		if (v === 1)
			await f
				.getByRole("link", { name: "Näyttelyn kuljetukset" })
				.last()
				.click();
		if (v === 3) await l("settings-close").click();
		await f.getByText("Kuljetusliike vahvisti noudon").waitFor();
		assert.deepEqual(errors, [], tag);
	}
}

/** The other courses, by hand. */
async function others(o, width) {
	const { l, f, show, state, step, size, page, errors } = o;
	await size(width);
	// The administrator asks for less: the level and its link change together.
	await show({ v: 1, at: "sent", answer: "narrow" });
	await l("#monday").click();
	await step("narrow");
	await choose(o, /^Lähetä(?!n)/);
	await step("sent");
	assert.equal((await state()).level, "read");
	// No mailbox: nothing is asked about sending, and the wake asks how it went.
	await show({ v: 2, at: "ask", mail: false });
	await choose(o, "En tiedä");
	await step("draft");
	assert.equal((await state()).q, undefined);
	await l("ask-copy").click();
	await l("#monday").click();
	await step("nomailback");
	await choose(o, "Hyväksyi");
	await step("reply");
	// Another name is written, not chosen.
	await show({ v: 1, at: "ask" });
	await l("message-input").fill("Oiva Laine");
	await page.keyboard.press("Enter");
	await step("draft");
	assert.match(await l("ask-text").innerText(), /Hei Oiva/);
	// The administrator oneself.
	await show({ v: 2, at: "ask" });
	await choose(o, "Minä itse");
	await step("self");
	await f.getByRole("link", { name: "Microsoftin hyväksyntäsivu" }).click();
	await l("outside-accept").click();
	assert.equal((await state()).approved, true);
	// Without an agent: the message in the dialog, and back to the same code.
	await show({ v: 1, at: "start" });
	await l("ask-open").click();
	await o.focused("ask-title");
	await page.keyboard.press("Tab");
	await o.focused("ask-copy");
	await page.keyboard.press("Enter");
	assert.match(await l("ask-next").innerText(), /Lähetä se/);
	await l("ask-back").click();
	await l("agent-take").waitFor();
	// Escape closes the questions and returns to their line.
	await show({ v: 1, at: "ask" });
	await l("open-questions-notice").click();
	await o.focused("open-question-choice");
	await page.keyboard.press("Escape");
	await o.focused("open-questions-notice");
	assert.deepEqual(errors, []);
}

/** Every visible control of a moment, each from a fresh state. */
async function everything(o, width, moments) {
	const { page, f, errors, show, size, theme } = o;
	await size(width);
	let pressed = 0;
	for (const [v, at, panel] of moments)
		for (let i = 0; ; i++) {
			await show({ v, at, panel });
			const name = await f.evaluate((n) => {
				const list = [
					...document.querySelectorAll(
						".product :is(button, a[href], [role=radio]), .outside button, .review button",
					),
				].filter((e) => {
					const b = e.getBoundingClientRect();
					const hit = document.elementFromPoint(
						b.x + b.width / 2,
						b.y + b.height / 2,
					);
					return (
						b.width > 2 && !e.disabled && hit && (e === hit || e.contains(hit))
					);
				});
				const e = list[n];
				if (!e) return "";
				e.click();
				return e.dataset.testid || e.id || e.textContent || "?";
			}, i);
			if (!name) break;
			pressed++;
			await page.waitForTimeout(20);
			assert.ok(await f.locator(".product").count(), name);
			assert.deepEqual(errors, [], `${theme}/${width}/${v}/${at}: ${name}`);
		}
	console.log(`${theme}-${width}`, pressed, "controls pressed");
	assert.ok(pressed > 15);
}

// Independent parts, each with its own page; six at a time in one browser.
// Both themes at the phone's and the panel's width; the rest in one theme each.
const parts = [
	[
		"light",
		900,
		[
			[1, "start"],
			[1, "ask", true],
		],
	],
	[
		"light",
		900,
		[
			[2, "sent"],
			[3, "draft"],
		],
	],
	[
		"dark",
		390,
		[
			[1, "draft"],
			[2, "nomail"],
			[2, "adminpage"],
		],
	],
	[
		"dark",
		390,
		[
			[3, "back"],
			[3, "reply"],
			[1, "manual"],
			[2, "self"],
		],
	],
].map(([theme, width, list]) => [theme, (o) => everything(o, width, list)]);
for (const [theme, width] of [
	["light", 390],
	["dark", 390],
	["light", 900],
	["dark", 900],
	["light", 1280],
	["dark", 760],
	["dark", 1920],
]) {
	// What these try does not change with the width beyond phone and panel.
	if (width <= 390 || width === 900)
		parts.push([theme, (o) => others(o, width)]);
	for (const v of [1, 2, 3]) parts.push([theme, (o) => way(o, width, v)]);
	for (const v of [1, 2, 3]) parts.push([theme, (o) => moments(o, width, v)]);
}
const total = parts.length;
try {
	await Promise.all([
		first("light"),
		first("dark"),
		...Array.from({ length: 6 }, async () => {
			// A page is used again within its theme; opening one takes seconds.
			const pages = {};
			for (let part = parts.shift(); part; part = parts.shift()) {
				pages[part[0]] ??= await open(part[0]);
				await part[1](pages[part[0]]);
			}
		}),
	]);
	console.log(total, "parts ok");
} finally {
	await browser.close();
}
