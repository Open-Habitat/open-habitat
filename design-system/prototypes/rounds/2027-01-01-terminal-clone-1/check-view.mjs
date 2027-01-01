// node check-view.mjs <offline.html> <pictures>
// Opens the round as Habitat shows a view (sandboxed, its content policy) in
// both themes and five widths, presses every control and each way through.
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
const marks = { 1: test("new-place"), 2: test("terminal-start"), 3: test("rail-new-workspace") };

async function open(theme, width) {
	const page = await browser.newPage({
		viewport: { width, height: 844 },
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(4000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const url = route.request().url();
		if (url === "https://host.test/")
			return route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
			});
		if (url === `${self}offline.html`)
			return route.fulfill({
				contentType: "text/html",
				body: html,
				headers: { "content-security-policy": csp },
			});
		errors.push(url);
		return route.abort();
	});
	// The page is nine megabytes; the press timeouts stay short.
	await page.goto("https://host.test/", { timeout: 30000 });
	const f = page.frames()[1];
	await f.waitForFunction(() => window.terminalClone);
	return {
		page,
		f,
		errors,
		l: (s) => f.locator(s),
		show: (o) => f.evaluate((x) => window.terminalClone.show(x), { theme, ...o }),
		state: () => f.evaluate(() => window.terminalClone.state()),
	};
}

async function ways(opened, theme, width) {
	const tag = `${theme}-${width}`;
	const { page, f, errors, l, show, state } = opened;
	await page.setViewportSize({ width, height: 844 });
	const phone = width <= 800;
	const menu = async () => {
		if (phone && !(await l(".ah-mobile-open").count()))
			await l(test("navigation-open")).first().click();
	};
	assert.equal(await l("html").getAttribute("data-theme"), theme);
	assert.equal(await l("iframe").count(), 0);
	const cases = await f.evaluate(() => Object.keys(window.terminalClone.cases));
	for (const v of [1, 2, 3])
		for (const at of cases) {
			await show({ v, at });
			assert.ok(
				await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
				`${tag}/${v}/${at}: overflow`,
			);
			const none = ["before", "cloning", "started", "old"].includes(at);
			if (none) assert.equal(await l(marks[v]).count(), 0, `${tag}/${v}/${at}`);
			if (at === (v === 1 ? "back" : "clone") || (at === "empty" && width < 1000))
				await page.screenshot({ path: join(out, `${tag}-${v}-${at}.png`) });
			if (at === "clone") {
				await show({ v, at, now: true });
				assert.equal(await l(Object.values(marks).join()).count(), 0);
			}
		}
	for (const v of [1, 2, 3]) {
		// One press leads to the field in the new repository, one message ends
		// the mark, and the conversation is in the sidebar.
		await show({ v, at: v === 1 ? "back" : "clone" });
		if (v === 3) await menu();
		await l(marks[v]).focus();
		await page.keyboard.press("Enter");
		let s = await state();
		assert.deepEqual([s.page, s.space], ["new", "kellokerho"], `${tag}/${v}`);
		await f.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
		await page.keyboard.type("Mitä tässä on?");
		await page.keyboard.press("Enter");
		s = await state();
		assert.deepEqual([s.page, s.fresh.length, s.chats[0].space], ["talk", 0, "kellokerho"]);
		await l(marks[v]).waitFor({ state: "detached" });
		if (phone) await menu();
		assert.equal(await l(test(`agent-item-${s.current}`)).count(), 1);

		// Several: the newest in one press, the others behind one more.
		await show({ v, at: "ten" });
		if (v === 1) {
			await l(test("new-places-more")).click();
			assert.equal(await l(".ncp-row[data-new]").count(), 10);
			const d = await l(".ncp-dialog").boundingBox();
			const p = await l(".product").boundingBox();
			assert.ok(
				d.x >= p.x && d.x + d.width <= p.x + p.width + 1 && d.y >= p.y && d.y + d.height <= p.y + p.height + 1,
				`${tag}: list inside the product ${JSON.stringify([d, p])}`,
			);
			await page.screenshot({ path: join(out, `${tag}-1-list.png`) });
			await l(".ncp-row[data-new]").nth(3).click();
		} else if (v === 2) {
			await l(test("terminal-others")).click();
			await page.screenshot({ path: join(out, `${tag}-2-list.png`) });
			await f.getByRole("menuitem").nth(3).click();
		} else {
			await menu();
			await l(test("rail-new-more")).click();
			assert.equal(await l(marks[3]).count(), 10);
			await page.screenshot({ path: join(out, `${tag}-3-list.png`) });
			await l(marks[3]).nth(3).click();
		}
		s = await state();
		assert.ok(s.page === "new" && s.fresh.includes(s.space), `${tag}/${v}: chosen`);
	}
	// Closing the line gives the keyboard back to the terminal.
	await show({ v: 2, at: "many" });
	await l(test("terminal-dismiss")).click();
	assert.equal(await l(test("terminal-new-workspace")).count(), 0);
	await f.waitForFunction(() => document.activeElement?.closest(".ah-terminal-surface"));
	// The next clone is told again, and the terminal's rows stay in place.
	const top = () => l(".ah-terminal-surface").boundingBox();
	const before = await top();
	await page.keyboard.type("git clone https://git.example/paja/oma-kokeilu.git");
	await page.keyboard.press("Enter");
	await l(test("terminal-new-workspace")).waitFor();
	assert.equal((await state()).fresh[0], "oma-kokeilu");
	if (width > 760) assert.deepEqual(await top(), before, `${tag}: terminal moved`);
	// The played clone, from nothing.
	await show({ v: 3, at: "before" });
	await f.evaluate(() => window.terminalClone.clone());
	assert.deepEqual((await state()).fresh, ["kellokerho"]);
	assert.deepEqual(errors, [], tag);
	console.log(tag, "ok");
}

/** Every visible control of the product, each from a fresh state. */
async function everything(opened, theme, width, v) {
	const { page, f, errors, show } = opened;
	await page.setViewportSize({ width, height: 844 });
	let pressed = 0;
	for (const at of v === 1 ? ["ten"] : ["many"])
		for (let i = 0; ; i++) {
			await show({ v, at });
			if (v === 3 && width <= 800)
				await f.locator(test("navigation-open")).first().click();
			const name = await f.evaluate((n) => {
				const list = [...document.querySelectorAll(".product :is(button, a[href], [role=tab]), .review button")].filter((e) => {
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
			assert.deepEqual(errors, [], `${theme}/${width}/${v}: ${name}`);
		}
	assert.ok(pressed > 10);
	console.log(`${theme}-${width}-${v}`, pressed, "controls pressed");
}

// One browser; each page is loaded once and keeps to its own part.
const part = (theme, run) => async () => {
	const opened = await open(theme, 900);
	await run(opened);
	await opened.page.close();
};
const parts = [
	...["light", "dark"].map((theme) =>
		part(theme, async (o) => {
			for (const width of [390, 760, 900, 1280, 1920])
				await ways(o, theme, width);
		}),
	),
	...[
		["light", 900],
		["dark", 390],
	].map(([theme, width]) =>
		part(theme, async (o) => {
			for (const v of [1, 2, 3]) await everything(o, theme, width, v);
		}),
	),
];
try {
	await Promise.all(parts.map((run) => run()));
} finally {
	await browser.close();
}
