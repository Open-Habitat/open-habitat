// node check-view.mjs <offline.html> <pictures> [ways|controls|<width>]
// Opens the round as Habitat shows a view (sandboxed, its content policy) in
// both themes and five widths, and goes each way through by hand.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out, part] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const test = (id) => `[data-testid="${id}"]`;

async function open(theme) {
	const view = `${self}offline.html`;
	const page = await browser.newPage({
		viewport: { width: 900, height: 900 },
		colorScheme: theme === "dark" ? "light" : "dark",
		reducedMotion: "reduce",
	});
	page.setDefaultTimeout(8000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const url = route.request().url();
		if (url === "https://host.test/")
			return route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${view}#ah-theme=${theme}"></iframe>`,
			});
		if (url === view)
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
	await f.waitForFunction(() => window.claudeEnds);
	return {
		page,
		f,
		errors,
		l: (id) => f.locator(/^[.#[]/.test(id) ? id : test(id)),
		show: (o) => f.evaluate((x) => window.claudeEnds.show(x), { theme, ...o }),
		state: () => f.evaluate(() => window.claudeEnds.state()),
	};
}
const warnings = ["ends-field", "ends-site", "ends-schedules"];

async function ways(o, theme, width) {
	const { page, f, errors, l, show, state } = o;
	const tag = `${theme}-${width}`;
	await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
	assert.equal(await f.locator("html").getAttribute("data-theme"), theme);
	assert.equal(await f.locator("iframe").count(), 0);
	const count = (id) => l(id).count();
	const quiet = async (name) => {
		for (const id of [...warnings, "status-bell"])
			assert.equal(await count(id), 0, `${name}: ${id}`);
	};
	const cases = await f.evaluate(() => Object.keys(window.claudeEnds.cases));
	for (const v of [1, 2, 3])
		for (const at of cases) {
			const s = await show({ v, at });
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
			if (["paused", "unknown", "rare"].includes(at)) await quiet(name);
			if (at === "later" && v !== 1) await quiet(name);
			if (at === "paused")
				assert.ok(
					await l('.product [data-testid="claude-sign-in-start"]').isDisabled(),
					name,
				);
			if (["paused", "unknown"].includes(at))
				assert.equal(await count("ends-settings"), 0, name);
			if (at === "both")
				assert.equal((await count("ends-field")) + (await count("ends-site")) + (await count("status-bell")), v === 2 ? 0 : 1, name);
			if (at === "ended") {
				assert.equal(await count("ai-sign-in-warning"), 1, name);
				assert.match(await l("status-bell").innerText(), /Claude poikki/);
			}
			// No text promises an hour, and none uses the trade's words.
			const text = await l(".product").innerText();
			assert.doesNotMatch(text, /token|oauth/i, name);
			assert.equal(s.at, at);
			// Pictures of the two widths that differ most; the rest is measured.
			if (width === 390 || width === 900)
				await page.screenshot({ path: join(out, `${name}.png`) });
		}
	const sign = async () => {
		await l("claude-sign-in-link").click();
		await l("outside-copy").click();
		await l('.product .ah-modal [data-testid="claude-code-confirm"]').click();
		await l("sign-in-window").waitFor({ state: "detached" });
	};
	// From the warning to the sign-in and back, in the three directions.
	for (const v of [1, 2, 3])
		for (const pageName of ["talk", "schedules", "settings"]) {
			if (v === 2 && pageName === "settings") continue;
			const name = `${tag}-${v}-${pageName}: way`;
			await show({ v, at: "schedule", page: pageName });
			const begin = async () => {
				if (v === 1) {
					// On the phone's settings the bell stays in the toolbar under them.
					await l(`.product ${test("status-bell")}:visible`).first().click();
				}
				await l("ends-renew").first().click();
				await l("claude-sign-in-link").waitFor();
			};
			if (v === 1 && pageName === "settings") {
				// Settings covers the rail's bell on narrow screens; the row is there.
				await show({ v, at: "settings", stage: "last" });
				assert.match(await l("ends-settings").innerText(), /11\.3\./);
				continue;
			}
			await begin();
			// Cancelling leaves the warning and the focus where they were.
			await l("sign-in-cancel").click();
			await l("sign-in-window").waitFor({ state: "detached" });
			await f.waitForFunction(() => {
				const id = document.activeElement?.dataset.testid;
				return id === "ends-renew" || id === "status-bell";
			});
			await begin();
			await l("claude-sign-in-link").click();
			await l("outside-cancel").click();
			await sign();
			assert.equal((await state()).page, pageName, name);
			for (const id of [...warnings, "status-bell"])
				await l(id).first().waitFor({ state: "detached" });
			const told = v === 1 && pageName === "schedules" ? "toast" : "ends-done";
			assert.match(await l(told).innerText(), /viimeistään la 3\.4\./, name);
			if (pageName === "talk")
				await f.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
			else
				assert.ok(await f.evaluate(() => document.activeElement !== document.body), name);
			// Told once: opening another conversation ends the news.
			if (pageName === "talk") {
				if (width <= 800) await l("navigation-open").first().click();
				await l('.product a[href="/c/3"]').first().click();
				await l("ends-done").waitFor({ state: "detached" });
			}
		}
	// Today's ended state leads to the same window and ends the same way.
	await show({ v: 2, at: "ended" });
	await l("ai-sign-in-fix").click();
	await sign();
	await l("ai-sign-in-warning").waitFor({ state: "detached" });
	assert.equal(await count("status-bell"), 0, tag);
	// The settings row's own sign-in, as it is today.
	await show({ v: 1, at: "settings" });
	await l("claude-sign-in-start").click();
	await l("claude-sign-in-link").click();
	await l("outside-copy").click();
	await l("claude-code-confirm").click();
	await f.waitForFunction(() => /3\.4\./.test(document.querySelector("[data-testid=ends-settings]")?.textContent ?? ""));
	// Putting off, by keyboard; the schedule's own mark stays.
	for (const v of [2, 3]) {
		await show({ v, at: "schedule" });
		await l("ends-renew").focus();
		await page.keyboard.press("Tab");
		await f.waitForFunction(() => document.activeElement?.dataset.testid === "ends-later");
		await page.keyboard.press("Enter");
		for (const id of ["ends-field", "ends-site"]) await l(id).waitFor({ state: "detached" });
		await f.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
		if (width <= 800) await l("navigation-open").first().click();
		await l("place-schedules").first().click();
		await l("schedule-list").waitFor();
		assert.equal(await count("ends-schedules"), v === 2 ? 1 : 0, tag);
	}
	// The item in the bell's list is a warning until the sign-in has ended.
	for (const at of ["days", "last", "range", "ended"]) {
		await show({ v: 1, at });
		await l("status-bell").click();
		const colours = await l("status-item").evaluate((e) => {
			const of = (name) => {
				const probe = e.appendChild(document.createElement("i"));
				probe.style.color = `var(${name})`;
				const { color } = getComputedStyle(probe);
				probe.remove();
				return color;
			};
			return {
				icon: getComputedStyle(e.querySelector(".ah-bell-item-icon, .ah-service-failure-word")).color,
				title: getComputedStyle(e.querySelector("h3")).color,
				button: getComputedStyle(e.querySelector("button")).backgroundColor,
				box: getComputedStyle(e).backgroundColor,
				warn: of("--ah-warn"),
				ink: of("--ah-ink"),
				accent: of("--ah-accent"),
				soft: of("--ah-warn-soft"),
			};
		});
		if (at === "ended") assert.notEqual(colours.icon, colours.warn, tag);
		else
			assert.deepEqual(
				[colours.icon, colours.title, colours.button, colours.box],
				[colours.warn, colours.ink, colours.accent, colours.soft],
				`${tag}-${at}`,
			);
		if (width === 900) await page.screenshot({ path: join(out, `list-${theme}-${at}.png`) });
		await page.keyboard.press("Escape");
		await l("status-panel").waitFor({ state: "detached" });
	}
	// The bell by keyboard.
	await show({ v: 1, at: "last" });
	await l("status-bell").focus();
	await page.keyboard.press("Enter");
	await l("status-panel").waitFor();
	await page.keyboard.press("Escape");
	await f.waitForFunction(() => document.activeElement?.dataset.testid === "status-bell");
	// The other model's conversation is silent, Claude's own is not.
	await show({ v: 2, at: "both" });
	if (width <= 800) await l("navigation-open").first().click();
	await l('.product a[href="/c/0"]').first().click();
	await l("ends-field").waitFor();
	assert.deepEqual(errors, [], tag);
	console.log(tag, "ok");
}

/** Every visible control of a moment, each from a fresh state. */
async function everything(o, theme, width, v) {
	const { page, f, errors, show } = o;
	await page.setViewportSize({ width, height: 844 });
	let pressed = 0;
	for (const at of ["schedule", "schedules", "settings", "many"])
		for (let i = 0; ; i++) {
			await show({ v, at });
			const name = await f.evaluate((n) => {
				const e = [
					...document.querySelectorAll(".product :is(button, a[href]), .review button"),
				].filter((x) => {
					const b = x.getBoundingClientRect();
					const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
					return b.width > 2 && !x.disabled && hit && (x === hit || x.contains(hit));
				})[n];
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
	// The phone keeps its sidebar out of sight until it is opened.
	assert.ok(pressed > (width < 800 ? 25 : 40), `${pressed} controls`);
	console.log(`${theme}-${width}-${v}`, pressed, "controls pressed");
}

// One browser and eight pages at a time leave the computer room for others.
const jobs = ["light", "dark"].flatMap((theme) => [
	...[1920, 1280, 900, 760, 390].filter((w) => !part || part === "ways" || +part === w).map((width) => [theme, (o) => ways(o, theme, width)]),
	...(part && part !== "controls" ? [] : [1, 2, 3]).map((v) => [
		theme,
		(o) => everything(o, theme, theme === "light" ? 900 : 390, v),
	]),
]);
try {
	await Promise.all(
		["light", "dark", "light", "dark", "light", "dark", "light", "dark"].map(async (theme) => {
			const o = await open(theme);
			for (;;) {
				const at = jobs.findIndex(([t]) => t === theme);
				if (at < 0) break;
				const [[, run]] = jobs.splice(at, 1);
				await run(o).catch(async (error) => {
					await o.page.screenshot({ path: join(out, `failed-${theme}.png`) });
					console.error(theme, JSON.stringify(await o.state()));
					console.error(error.stack.split("\n").slice(0, 12).join("\n"));
					process.exitCode = 1;
				});
			}
			await o.page.close();
		}),
	);
} finally {
	await browser.close();
}
