// node check-view.mjs <offline.html> <pictures> moments|ways|press[:<direction>]|count [theme] [width,…]
// Opens the round as Habitat shows a view (sandboxed, its content policy).
// moments: every moment in every direction fits and is read; ways: what a
// person comes to do, by pointer and keyboard; press: every control once;
// count: lines and words on the first screen.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out, asked, only, wide] = process.argv.slice(2);
// press:2 presses only the second direction, so that a run stays short.
const [part, one] = asked.split(":");
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const themes = only && only !== "both" ? [only] : ["light", "dark"];
const widths = wide ? wide.split(",").map(Number) : [390, 760, 900, 1280, 1920];
const id = (x) => `[data-testid="${x}"]`;

async function open(theme) {
	const view = `${self}offline.html`;
	const page = await browser.newPage({ viewport: { width: 900, height: 900 }, colorScheme: theme === "dark" ? "light" : "dark", reducedMotion: "reduce" });
	page.setDefaultTimeout(6000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const url = route.request().url();
		if (url === "https://host.test/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${view}#ah-theme=${theme}"></iframe>` });
		if (url === view) return route.fulfill({ contentType: "text/html", body: html, headers: { "content-security-policy": csp } });
		errors.push(url);
		return route.abort();
	});
	await page.goto("https://host.test/", { timeout: 30000 });
	const f = page.frames()[1];
	await f.waitForFunction(() => window.workspacesCalm);
	return { page, f, errors, l: (x) => f.locator(`.product ${id(x)}`).first(), show: (o) => f.evaluate((x) => window.workspacesCalm.show(x), { theme, ...o }) };
}
/** Nothing sticks out, every control has a name and room for a finger. */
const fits = (f, phone) => f.evaluate((phone) => {
	const bad = [];
	if (document.documentElement.scrollWidth > innerWidth) bad.push("page overflow");
	const main = document.getElementById("main");
	if (main.scrollWidth > main.clientWidth + 1) bad.push("main overflow");
	const edge = main.getBoundingClientRect().right;
	for (const el of main.querySelectorAll(".cw a, .cw button, .cw input")) {
		const r = el.getBoundingClientRect();
		const name = el.getAttribute("aria-label") || el.textContent.trim();
		if (!name) bad.push(`no name: ${el.outerHTML.slice(0, 80)}`);
		if (r.right > edge + 1) bad.push(`outside: ${name}`);
		if (phone && (r.height < 40 || r.width < 32)) bad.push(`small: ${name} ${r.width}x${r.height}`);
	}
	return bad;
}, phone);

if (part === "moments") for (const theme of themes) {
	const o = await open(theme);
	assert.equal(await o.f.locator("html").getAttribute("data-theme"), theme);
	assert.equal(await o.f.locator("iframe").count(), 0);
	const cases = await o.f.evaluate(() => Object.keys(window.workspacesCalm.cases));
	for (const width of widths) {
		await o.page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
		for (const v of [1, 2, 3]) for (const at of cases) {
			await o.show({ v, at });
			assert.deepEqual(await fits(o.f, width < 800), [], `${theme}-${width}-${v}-${at}`);
			if (["large", "some", "own"].includes(at)) await o.page.screenshot({ path: join(out, `${v}-${at}-${width}-${theme}.png`) });
		}
	}
	assert.deepEqual(o.errors, []);
}

if (part === "ways") for (const theme of themes) for (const width of widths) {
	const o = await open(theme);
	const { l, f, page, show } = o;
	await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
	const press = async (...list) => { for (const x of list) await l(x).click(); };
	const at = (title) => f.locator(".product .ah-conversation-frame").filter({ hasText: title }).waitFor();
	const home = async () => {
		if (width <= 800) await f.locator(".product .ah-mobile-toolbar button, .product .ah-mobile-menu").first().click();
		await f.locator(`.product ${id("place-spaces")}:visible`).first().click();
		await l("calm-page").waitFor();
	};
	const wait = "line-Vertaa kolmea kattotarjousta samoilla neliöillä", old = "line-Vuokrahintojen vertailu";
	const open1 = { 1: ["fold-waits"], 2: ["tile-remontti"], 3: [] };
	const browse = { 1: ["fold-archive", "fold-archive:lastWeek"], 2: ["tile-archive", "fold-archive:lastWeek"], 3: ["fold-archive", "fold-archive:lastWeek"] };
	const place = { 1: ["fold-spaces", "space-mökki"], 2: ["tile-mökki", "page-mökki"], 3: ["fold-rest", "space-mökki"] };
	const begin = { 1: ["fold-spaces", "start-mökki"], 2: ["tile-mökki", "start-mökki"], 3: ["fold-rest", "peek-mökki", "start-mökki"] };
	for (const v of [1, 2, 3]) {
		const tag = `${theme}-${width}-${v}`;
		await show({ v, at: "large" });
		await press(...open1[v], wait);
		await at("Vertaa kolmea");
		await home();
		// Opened stays open, and the focus is on the line that was pressed.
		for (const x of open1[v]) assert.equal(await l(x).getAttribute("aria-expanded"), "true", tag);
		// In a low window what opens comes into sight by itself.
		const low = { 1: ["fold-archive"], 2: ["tile-yhdistys"], 3: ["fold-archive"] }[v];
		await page.setViewportSize({ width, height: 560 });
		await show({ v, at: "large" });
		await press(...low);
		await f.waitForFunction(({ v }) => {
			const line = document.querySelector(v === 2 ? ".cw-under .cw-line" : '[data-fold^="archive:"]');
			return line && line.getBoundingClientRect().bottom <= document.getElementById("main").getBoundingClientRect().bottom;
		}, { v });
		await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
		await show({ v, at: "large" });
		await press(...browse[v], old);
		await at("Vuokrahintojen");
		await f.locator(id("archived-foot-restore")).click();
		await f.locator(".product .ah-composer textarea").waitFor();
		await home();
		assert.equal(await l(old).count(), 0, `${tag}: restored leaves the archive`);
		await show({ v, at: "large" });
		await press("find-open");
		await page.keyboard.type("pakettiauto");
		assert.equal(await f.locator(".cw-found .cw-line").count(), 2, tag);
		await page.keyboard.press("Escape");
		await f.waitForFunction(() => document.activeElement?.dataset.testid === "find-open");
		await press("find-open");
		await page.keyboard.type("pakettiauto");
		await press(old);
		await at("Vuokrahintojen");
		await show({ v, at: "large" });
		await press(...place[v]);
		await l("own-page").waitFor();
		await show({ v, at: "large" });
		await press(...begin[v]);
		await at("Uusi keskustelu");
		// By keyboard: arrows go from line to line and the space bar opens.
		await show({ v, at: "large" });
		const first = f.locator(".cw-open, .cw-fold button[aria-expanded], .cw-tile").first();
		await first.focus();
		await page.keyboard.press("ArrowDown");
		assert.equal(await first.evaluate((e) => e === document.activeElement), false, tag);
		if (v === 2) {
			await page.keyboard.press("Space");
			await f.locator(id("under")).waitFor();
			await page.keyboard.press("Tab");
			await page.keyboard.press("Escape");
			assert.equal(await f.locator(id("under")).count(), 0);
			assert.match(await f.evaluate(() => document.activeElement.dataset.testid), /^tile-/);
			await press("tile-mökki", "tile-retket");
			assert.equal(await f.locator(id("under")).count(), 1, "one at a time");
		}
		// What is broken is said by name while everything is closed.
		await show({ v, at: "broken" });
		assert.ok(await l("line-Kotisivun varmuuskopio").isVisible());
		assert.match(await l("calm-page").innerText(), /Osa puuttuu/);
		await press(v === 2 ? "tile-archive" : "fold-archive", "read-again");
		assert.doesNotMatch(await l("calm-page").innerText(), /voi puuttua|Osa puuttuu/);
	}
	// A wheel reaches the end of today's page and of an opened one.
	await show({ v: 1, at: "some" });
	const box = await l("calm-page").boundingBox();
	await page.mouse.move(box.x + 60, 500);
	await page.mouse.wheel(0, 9000);
	await f.waitForFunction(() => { const m = document.getElementById("main"); return m.scrollTop > 0 && m.scrollTop + m.clientHeight >= m.scrollHeight - 2; });
	assert.deepEqual(o.errors, [], `${theme}-${width}`);
	await page.close();
}

if (part === "press") for (const theme of themes) {
	const o = await open(theme);
	for (const width of wide ? widths : [900]) {
		await o.page.setViewportSize({ width, height: 900 });
		for (const v of one ? [Number(one)] : [1, 2, 3]) for (const at of ["some", "own"]) {
			await o.show({ v, at });
			const all = await o.f.evaluate(() => [...new Set([...document.querySelectorAll(".cw [data-testid]")].filter((e) => e.matches("a, button")).map((e) => e.dataset.testid))]);
			for (const x of all) {
				const before = await o.f.evaluate(() => document.querySelector(".product").innerHTML.length + document.querySelector(".hint").textContent);
				await o.f.evaluate((y) => document.querySelector(`.cw [data-testid="${CSS.escape(y)}"]`).click(), x);
				await o.f.waitForFunction((b) => document.querySelector(".product").innerHTML.length + document.querySelector(".hint").textContent !== b, before, { timeout: 3000 }).catch(() => assert.fail(`${v}-${at}: ${x} does nothing`));
				await o.show({ v, at });
			}
			console.log(theme, width, v, at, all.length);
		}
	}
	for (const x of ["#now", "#theme"]) await o.f.locator(x).click();
	await o.f.locator("#case").selectOption("own");
	await o.f.locator("#width").selectOption("390");
	assert.equal(await o.f.locator(".product").evaluate((e) => e.style.width), "390px");
	assert.deepEqual(o.errors, []);
}

if (part === "count") {
	const o = await open("light");
	for (const [width, height] of [[900, 800], [390, 844]]) {
		// The round's own bars are taken off, so the page has the whole window.
		await o.page.setViewportSize({ width, height });
		await o.f.addStyleTag({ content: ".review,.proto-picker{display:none!important}#root{padding-bottom:0!important}" });
		for (const at of ["large", "small", "own"]) for (const v of [0, 1, 2, 3]) {
			await o.show({ v: v || 1, now: !v, at });
			await o.page.waitForTimeout(300);
			const r = await o.f.evaluate(() => {
				const mids = [], words = [];
				const main = document.getElementById("main").getBoundingClientRect();
				const root = document.querySelector(".ah-ws-page, .ah-workspace-page");
				const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
				for (let n; (n = walk.nextNode()); ) {
					if (n.parentElement.closest(".ah-visually-hidden, .ah-wsi, [data-testid=workspace-icon], option, svg")) continue;
					for (const m of n.data.matchAll(/\S+/g)) {
						const g = document.createRange();
						g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length);
						const b = g.getBoundingClientRect();
						if (!b.width || b.bottom > main.bottom || b.top < main.top) continue;
						// A word cut off by an ellipsis is not read.
						const clip = n.parentElement.closest(".ws-line-title, .ws-line-gist, .cw-title")?.getBoundingClientRect();
						if (clip && b.left > clip.right) continue;
						if (/[\p{L}\p{N}]/u.test(m[0])) words.push(m[0]);
						mids.push((b.top + b.bottom) / 2);
					}
				}
				// Words whose middles are within a few pixels are on one line.
				mids.sort((a, b) => a - b);
				return { lines: mids.filter((m, i) => !i || m - mids[i - 1] > 5).length, words: words.length };
			});
			console.log(width, at, v || "nyt", r.lines, "riviä", r.words, "sanaa");
		}
	}
}
await browser.close();
console.log("ok", part);
