// node check-view.mjs <offline.html> <pictures>
// Opens the round as Habitat shows a view (sandboxed, its content policy) in
// both themes and five widths, and goes each way through by hand.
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
const connect = `${test("integration-tile-microsoft")} ${test("integration-connect-open")}`;

async function open(theme, v, width = 900) {
	const file = `${self}offline.html${v ? `?v=${v}` : ""}`;
	const page = await browser.newPage({
		viewport: { width, height: width < 800 ? 844 : 900 },
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(5000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const url = route.request().url();
		if (url === "https://host.test/")
			return route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${file}#ah-theme=${theme}"></iframe>`,
			});
		if (url === file)
			return route.fulfill({
				contentType: "text/html",
				body: html,
				headers: { "content-security-policy": csp },
			});
		errors.push(url);
		return route.abort();
	});
	await page.goto("https://host.test/", { timeout: 30000 });
	const f = page.frames()[1];
	await f.waitForFunction(() => window.askAdmin);
	return {
		page,
		f,
		errors,
		l: (id) => f.locator(id.startsWith("[") || /^[.#]/.test(id) ? id : test(id)),
		show: (o) => f.evaluate((x) => window.askAdmin.show(x), { theme, ...o }),
		state: () => f.evaluate(() => window.askAdmin.state()),
	};
}

/** What a person sees first: a direction opened by its address, nothing drawn
 * again. */
async function first(theme, v, width) {
	const { page, errors, l, state } = await open(theme, v, width);
	const name = `first-${theme}-${width}-${v}`;
	await l("integration-device-code").waitFor();
	const s = await state();
	assert.deepEqual([s.v, s.stage], [v, "code"], name);
	assert.equal(await l(".product [role=dialog]").count(), 1, name);
	assert.equal(await l("ask-line").count(), v === 1 ? 1 : 0, name);
	await page.screenshot({ path: join(out, `${name}.png`) });
	assert.deepEqual(errors, [], name);
	await page.close();
}

async function ways(o, theme, width) {
	const { page, f, errors, l, show, state } = o;
	const tag = `${theme}-${width}`;
	await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
	assert.equal(await f.locator("html").getAttribute("data-theme"), theme);
	assert.equal(await f.locator("iframe").count(), 0);
	const cases = await f.evaluate(() => Object.keys(window.askAdmin.cases));
	const gone = (id) => l(id).waitFor({ state: "detached" });
	// Signing in by hand, up to the code that waits.
	const sign = async () => {
		await l(connect).click();
		await l(test("integration-level-drafts")).click();
		await f.waitForFunction(() => window.askAdmin.state().level === "drafts");
		await l("integration-continue").click();
		await l("integration-device-code").waitFor();
	};
	const approval = async () => {
		await l("integration-provider-link").click();
		assert.match(await l("outside-title").innerText(), /Need admin approval/);
		await l("outside-back").click();
		await gone("outside");
		await f.waitForFunction(() => document.activeElement?.dataset.testid === "integration-provider-link");
	};
	const finish = async (level) => {
		await l("#approve").click();
		await l("integration-provider-link").click();
		assert.match(await l("outside-title").innerText(), /signed in/);
		await l("outside-back").click();
		await l("integration-done").click();
		await l("integration-account-microsoft").waitFor();
		assert.equal((await state()).connected, level);
		assert.equal(await l("ask-card").count(), 0);
	};
	for (const v of [1, 2, 3])
		for (const at of cases)
			// Today's product is the same whatever the direction.
			for (const now of v === 1 ? [false, true] : [false]) {
				const s = await show({ v, at, now });
				const name = `${tag}-${v}-${at}`;
				assert.ok(
					await f.evaluate(() => {
						const d = document.querySelector(".product .ah-modal");
						return (
							document.documentElement.scrollWidth <= innerWidth &&
							(!d || d.scrollWidth <= d.clientWidth + 1)
						);
					}),
					`${name}: overflow`,
				);
				if (now) {
					assert.equal(await l("[data-testid^=ask-]").count(), 0, name);
					continue;
				}
				assert.equal(await l("ask-text").count(), s.message ? 1 : 0, name);
				if (s.message) {
					// What is copied is what is shown, and the link is the level's own.
					const text = await l("ask-text").evaluate((e) => e.textContent);
					const url = new URL(text.match(/https:\S+/)[0]);
					const id = url.searchParams.get("client_id");
					assert.ok(text.split(id).length === 3, name);
					assert.equal(
						url.searchParams.get("scope").includes("Mail.Send"),
						s.level === "full",
						name,
					);
				}
				if (["code", "message", "later", "expired", "changed"].includes(at))
					await page.screenshot({ path: join(out, `${name}.png`) });
			}
	// 1: stuck at Microsoft, the line beside the code, copied, and days later
	// the same level is chosen ready.
	await show({ v: 1, at: "page" });
	await sign();
	await approval();
	await l("ask-open").focus();
	await page.keyboard.press("Enter");
	await f.waitForFunction(() => document.activeElement?.dataset.testid === "ask-title");
	await page.keyboard.press("Tab");
	assert.equal(await f.evaluate(() => document.activeElement.dataset.testid), "ask-copy");
	await page.keyboard.press("Enter");
	assert.match(await l("ask-next").innerText(), /Lähetä se/);
	await l("ask-back").click();
	await l("integration-device-code").waitFor({ state: "visible" });
	await f.waitForFunction(() => document.activeElement?.dataset.testid === "ask-open");
	await l("ask-open").click();
	await l("ask-copy-link").click();
	await l("ask-done").click();
	await gone("integration-dialog");
	assert.equal(await l("ask-card").count(), 0);
	await l(connect).click();
	await f.waitForFunction(() => document.querySelector(".ig-levels input[value=drafts]")?.checked);
	await l("integration-continue").click();
	await l("integration-device-code").waitFor();
	await finish("drafts");
	// 1: another level needs another message.
	await show({ v: 1, at: "refused", level: "full" });
	await l(test("integration-level-read")).click();
	await l("integration-continue").click();
	await l("ask-open").click();
	assert.match(await l("ask-stale").innerText(), /Täysi/);
	await l("ask-copy").click();
	await gone("ask-stale");
	// 1: the code expires while the person is away.
	await show({ v: 1, at: "code" });
	await l("#expire").click();
	await l("ask-open").click();
	await l("ask-retry").click();
	await l("integration-device-code").waitFor();

	// 2: nothing by the code; the unfinished connection stays on the page.
	await show({ v: 2, at: "page" });
	await sign();
	await approval();
	assert.equal(await l("ask-open").count(), 0);
	await l("cancel").click();
	await l("ask-card").waitFor();
	// The cross shares its row with something, never alone under the others.
	assert.ok(
		await l("ask-card").evaluate((card) => {
			const mid = (e) => {
				const b = e.getBoundingClientRect();
				return [b.top, b.bottom, (b.top + b.bottom) / 2];
			};
			const cross = card.querySelector("[data-testid=ask-remove]");
			const y = mid(cross)[2];
			return [...cross.parentElement.children].some(
				(e) => e !== cross && mid(e)[0] < y && y < mid(e)[1],
			);
		}),
		`${tag}: the cross stands alone`,
	);
	await l("ask-open").click();
	await l("ask-copy").click();
	await l("ask-done").click();
	assert.match(await l("ask-card-state").innerText(), /kopioitu tänään/);
	await f.waitForFunction(() => document.activeElement?.dataset.testid === "ask-continue");
	await l("ask-open").click();
	await l("ask-level").click();
	await l(test("integration-level-read")).click();
	await l("cancel").click();
	assert.equal((await state()).asked.level, "drafts");
	await l("ask-continue").click();
	await l("integration-device-code").waitFor();
	await finish("drafts");
	await show({ v: 2, at: "later" });
	await l("ask-remove").click();
	await gone("ask-card");
	await l(connect).waitFor();

	// 3: the message follows the level, and a failed sign-in leads back to it.
	await show({ v: 3, at: "page" });
	await l(connect).click();
	await l("ask-open").click();
	// The message comes into view by itself.
	await f.waitForFunction(() => {
		const d = document.querySelector(".product .ah-modal").getBoundingClientRect();
		const t = document.querySelector("[data-testid=ask-text]").getBoundingClientRect();
		return t.top > d.top && t.top < d.top + d.height / 2;
	});
	const first = await l("ask-text").evaluate((e) => e.textContent);
	await l(test("integration-level-read")).click();
	await f.waitForFunction(() => window.askAdmin.state().level === "read");
	assert.notEqual(await l("ask-text").evaluate((e) => e.textContent), first);
	await l("ask-copy").click();
	assert.match(await l("ask-mark").innerText(), /tänään/);
	await l("integration-continue").click();
	await approval();
	await l("#expire").click();
	await l("ask-pointer").waitFor();
	await f.getByRole("button", { name: "Aloita alusta" }).click();
	await l("ask-text").waitFor();
	assert.equal((await state()).level, "read");
	await l("integration-continue").click();
	await l("integration-device-code").waitFor();
	await finish("read");

	// The administrator's own way, in the three directions.
	for (const v of [1, 2, 3]) {
		await show({ v, at: "message" });
		await l("ask-admin").click();
		await l("outside-cancel").click();
		assert.equal((await state()).approved, false);
		await l("ask-admin").click();
		await l("outside-accept").click();
		assert.equal((await state()).approved, true);
		await f.waitForFunction(() => document.activeElement?.dataset.testid === "ask-admin");
	}
	// Settings close to the conversation and open again from the account menu.
	await show({ v: 1, at: "page" });
	await l("settings-close").first().click();
	await l(".ah-composer textarea").waitFor();
	if (width <= 800) await l("navigation-open").first().click();
	await l("account-menu-trigger").click();
	await f.getByRole("menuitem", { name: "Asetukset" }).click();
	await l(connect).waitFor();
	assert.deepEqual(errors, [], tag);
	console.log(tag, "ok");
}

/** Every visible control of a moment, each from a fresh state. */
async function everything(o, theme, width) {
	const { page, f, errors, show } = o;
	await page.setViewportSize({ width, height: 844 });
	let pressed = 0;
	for (const [v, at] of [[1, "code"], [1, "copied"], [1, "talk"], [2, "later"], [2, "copied"], [3, "copied"], [3, "failed"]])
		for (let i = 0; ; i++) {
			await show({ v, at });
			const name = await f.evaluate((n) => {
				const list = [
					...document.querySelectorAll(
						".product :is(button, a[href], [role=radio]), .review button",
					),
				].filter((e) => {
					const b = e.getBoundingClientRect();
					const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
					return b.width > 2 && !e.disabled && hit && (e === hit || e.contains(hit));
				});
				const e = list[n];
				if (!e) return "";
				e.click();
				return e.dataset.testid || e.id || e.textContent || "?";
			}, i);
			if (!name) break;
			pressed++;
			await page.waitForTimeout(30);
			assert.ok(await f.locator(".product").count(), name);
			assert.deepEqual(errors, [], `${theme}/${width}/${v}/${at}: ${name}`);
		}
	assert.ok(pressed > 40);
	console.log(`${theme}-${width}`, pressed, "controls pressed");
}

// One browser. Each page is loaded once and keeps to its own part, and six
// pages at a time leave the computer room for others.
const jobs = ["light", "dark"].flatMap((theme) => [
	...[390, 760, 900, 1280, 1920].map((width) => [theme, (o) => ways(o, theme, width)]),
	[theme, (o) => everything(o, theme, theme === "light" ? 900 : 390)],
]);
const parts = Array.from({ length: 6 }, (_, i) => async () => {
	const theme = i % 2 ? "dark" : "light";
	const o = await open(theme);
	for (;;) {
		const at = jobs.findIndex(([t]) => t === theme);
		if (at < 0) break;
		const [[, run]] = jobs.splice(at, 1);
		await run(o);
	}
	await o.page.close();
});
try {
	await Promise.all(
		[1, 2, 3].flatMap((v) => [
			first("light", v, 900),
			first("dark", v, 390),
		]),
	);
	console.log("first openings ok");
	await Promise.all(parts.map((run) => run()));
} finally {
	await browser.close();
}
