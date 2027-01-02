// node check-view.mjs <offline.html> <pictures> moments|ways|press[:<direction>]|count [theme] [width,…]
// Opens the round as Habitat shows a view (sandboxed, its content policy).
// moments: every moment in every direction fits and is read; ways: what a
// person comes to do, by pointer and keyboard; press: every control once;
// count: presses, keystrokes and rows read to the five things looked for.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out, asked, only, wide] = process.argv.slice(2);
const [part, one] = asked.split(":");
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const themes = only && only !== "both" ? [only] : ["light", "dark"];
const widths = wide ? wide.split(",").map(Number) : [390, 760, 900, 1280, 1920];
const id = (x) => `[data-testid="${x}"]`;
const directions = one ? [Number(one)] : [1, 2, 3, 4];
const tall = (width) => (width < 800 ? 844 : 900);
const seek = ["word", "week", "matter", "page", "restore"];

async function open(theme, width, height = tall(width)) {
	const view = `${self}offline.html`;
	const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 800, colorScheme: theme === "dark" ? "light" : "dark", reducedMotion: "reduce" });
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
	await f.waitForFunction(() => window.browse);
	return { page, f, errors, l: (x) => f.locator(`.product ${id(x)}:visible`).first(), show: (o) => f.evaluate((x) => window.browse.show(x), { theme, ...o }) };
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
		if (!r.width) continue;
		const name = el.getAttribute("aria-label") || el.textContent.trim();
		if (!name) bad.push(`no name: ${el.outerHTML.slice(0, 80)}`);
		if (r.right > edge + 1 && !el.closest(".br-ideas")) bad.push(`outside: ${name}`);
		if (phone && (r.height < 36 || r.width < 32)) bad.push(`small: ${name} ${r.width}x${r.height}`);
	}
	const ids = [...main.querySelectorAll("[id]")].map((x) => x.id);
	if (new Set(ids).size !== ids.length) bad.push("same id twice");
	return bad.slice(0, 8);
}, phone);
/** One step of a way, as a hand does it. */
async function step(o, s) {
	if (s.press) { await o.l(s.press).scrollIntoViewIfNeeded(); await o.l(s.press).click(); await o.page.waitForTimeout(60); }
	else { await o.page.keyboard.type(s.type, { delay: 15 }); await o.page.waitForTimeout(450); }
}
const way = (o, v, at, phone) => o.f.evaluate(([v, at, phone]) => window.browse.way(v, at, phone), [v, at, phone]);
const narrow = (o) => o.f.evaluate(() => { const c = document.querySelector(".cw .br-spread"); return !!c && c.clientWidth < 620; });
const both = themes.flatMap((theme) => widths.map((width) => ({ theme, width })));

if (part === "moments") for (const { theme, width } of both) {
	const o = await open(theme, width);
	assert.equal(await o.f.locator("html").getAttribute("data-theme"), theme);
	const cases = await o.f.evaluate(() => Object.keys(window.browse.cases));
	for (const v of directions) for (const at of cases) {
		await o.show({ v, at });
		assert.deepEqual(await fits(o.f, width < 800), [], `${theme}-${width}-${v}-${at}`);
		await o.page.screenshot({ path: join(out, `${v}-${at}-${width}-${theme}.png`) });
	}
	if (!one) for (const at of ["start", "word", "page"]) {
		await o.show({ v: 1, at, now: true });
		await o.page.waitForTimeout(300);
		await o.page.screenshot({ path: join(out, `0-${at}-${width}-${theme}.png`) });
	}
	assert.deepEqual(o.errors, []);
	await o.page.close();
}

if (part === "ways") for (const { theme, width } of both) {
	const o = await open(theme, width), { l, f, page, show } = o;
	const top = () => f.evaluate(() => document.getElementById("main").scrollTop);
	const query = () => f.evaluate(() => { const s = window.browse.state(); return JSON.stringify([s.q, s.asked]); });
	const home = async (v) => {
		if (width <= 800) await f.locator(".product .ah-mobile-toolbar button, .product .ah-mobile-menu").first().click();
		await l(v === 2 ? "place-spaces" : "place-search").click();
		await f.locator(".cw").waitFor();
	};
	for (const v of directions) {
		for (const at of seek) {
			const tag = `${theme}-${width}-${v}-${at}`;
			await show({ v, at: "start" });
			const steps = await way(o, v, at, await narrow(o)), end = steps.findIndex((s) => s.press?.startsWith("line-"));
			for (const s of steps.slice(0, end)) await step(o, s);
			const name = steps[end].press;
			await l(name).scrollIntoViewIfNeeded();
			const shown = f.locator(".cw :is(.br-piece, .br-fix, input):visible").first();
			if (!(v === 2 && at === "restore")) assert.ok((await shown.boundingBox())?.y > 60 && (await shown.boundingBox()).y < tall(width) - 110, `${tag}: what is narrowed is in sight`);
			const [was, kept] = [await top(), await query()];
			await l(name).click();
			await f.locator(".product .ah-conversation-frame").waitFor();
			if (at === "restore") { await l("archived-foot-restore").click(); await f.locator(".product .ah-composer-stack").waitFor(); }
			await home(v);
			assert.equal(await query(), kept, `${tag}: narrowed as it was`);
			assert.ok(Math.abs((await top()) - was) < 4, `${tag}: the same place ${was} ${await top()}`);
			assert.equal(await f.evaluate(() => document.activeElement?.dataset.testid), name, `${tag}: the same row`);
			// What is narrowed is seen, and one press takes each of it away.
			for (let n = 0; n < 4 && await f.locator(".cw .br-piece:visible").count(); n++) await f.locator(".cw .br-piece:visible").first().click();
			assert.equal(await f.locator(".cw .br-piece:visible").count(), 0, `${tag}: pieces go`);
			assert.notEqual(await f.evaluate(() => document.activeElement?.tagName), "BODY", `${tag}: the focus stays`);
		}
		const tag = `${theme}-${width}-${v}`;
		// An empty list has its way out, and it leads to rows.
		await show({ v, at: "none" });
		if (v !== 4) {
			assert.ok(await f.locator(".br-way").count() > 1, tag);
			await f.locator(".br-way").first().click();
			assert.ok(await f.locator(".cw .cw-open").count() > 0, tag);
		} else assert.ok(await f.locator(".cw .cw-open").count() > 0, tag);
		// Keyboard alone: from the field to a row and back, and out with Esc.
		await show({ v, at: "start" });
		if (v === 2) { await l("find-open").focus(); await page.keyboard.press("Enter"); }
		await l("field").focus();
		await page.keyboard.type("kuitit", { delay: 15 });
		await page.waitForTimeout(400);
		await page.keyboard.press("ArrowDown");
		assert.match(await f.evaluate(() => document.activeElement.dataset.testid ?? ""), /^line-/, tag);
		await page.keyboard.press("ArrowUp");
		await l("field").focus();
		await page.keyboard.press("Escape");
		await page.waitForTimeout(100);
		assert.equal(JSON.parse(await query())[0].text, "", tag);
	}
	if (directions.includes(1)) {
		// Written, Enter makes the offer a piece; Backspace takes it back.
		await show({ v: 1, at: "start" });
		await l("field").click();
		await page.keyboard.type("remontti syksy", { delay: 15 });
		await page.keyboard.press("Enter");
		assert.match(await query(), /Syksy 2026/);
		assert.match(await query(), /remontti/);
		await page.keyboard.type("marraskuu", { delay: 5 });
		await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.press("Delete"); await page.keyboard.press("Backspace");
		assert.doesNotMatch(await query(), /Syksy/);
	}
	if (directions.includes(4)) {
		await show({ v: 4, at: "page" });
		await l("fix-time").click();
		await f.locator('[role="menuitem"]').filter({ hasText: "Syksy 2025" }).click();
		assert.match(await query(), /Syksy 2025/);
	}
	// A long list is drawn as it is scrolled.
	await show({ v: directions[0] === 2 ? 1 : directions[0], at: "start" });
	const before = await f.locator(".cw .cw-open").count();
	await f.evaluate(() => { const m = document.getElementById("main"); m.scrollTop = m.scrollHeight; });
	await f.waitForFunction((n) => document.querySelectorAll(".cw .cw-open").length > n, before);
	assert.deepEqual(o.errors, [], `${theme}-${width}`);
	console.log("ways", theme, width);
	await page.close();
}

if (part === "press") for (const { theme, width } of themes.flatMap((theme) => (wide ? widths : [900, 390]).map((width) => ({ theme, width })))) {
	const o = await open(theme, width);
	for (const v of directions) for (const at of ["start", "page", "none", "own", "spaces"]) {
		await o.show({ v, at });
		// Rows are all alike: the first of them stand for the rest.
		const all = await o.f.evaluate(() => {
			const ids = [...new Set([...document.querySelectorAll(".cw [data-testid]")].filter((e) => e.matches("a, button:not(:disabled)") && e.getBoundingClientRect().width).map((e) => e.dataset.testid))];
			const many = /^(line|only|start)-/;
			return [...ids.filter((x) => !many.test(x)), ...ids.filter((x) => many.test(x)).slice(0, 5)];
		});
		for (const x of all) {
			const state = () => o.f.evaluate(() => document.querySelector(".product").innerHTML + document.querySelector(".hint").textContent);
			const before = await state();
			// This one draws more as soon as it comes near, so a hand hardly reaches it.
			if (x === "more") await o.f.evaluate(() => document.querySelector("[data-testid=more]").click()); else await o.l(x).click();
			await o.page.waitForTimeout(80);
			assert.notEqual(await state(), before, `${v}-${at}: ${x} does nothing`);
			await o.show({ v, at });
		}
		console.log(theme, width, v, at, all.length);
	}
	assert.deepEqual(o.errors, []);
	await o.page.close();
}

if (part === "count") for (const [width, height] of [[1280, 900], [390, 844]]) {
	const o = await open("light", width, height);
	// The round's own bars are taken off, so the page has the whole window.
	await o.f.addStyleTag({ content: ".review,.proto-picker{display:none!important}#root{padding-bottom:0!important}" });
	const lines = ".cw :is(.cw-open, .cw-fold > h2 > button, [data-read])";
	for (const v of directions) {
		await o.show({ v, at: "start" });
		const first = await o.f.evaluate((lines) => { const edge = document.getElementById("main").getBoundingClientRect().bottom; return [...document.querySelectorAll(lines)].filter((x) => x.getBoundingClientRect().width && x.getBoundingClientRect().top < edge).length; }, lines);
		const told = [width, v, `ensin ${first}`];
		for (const at of seek) {
			await o.show({ v, at: "start" });
			await o.f.evaluate(() => { window.read = new Set(); });
			let presses = 0, keys = 0, read = 0;
			for (const s of await way(o, v, at, await narrow(o))) {
				if (s.press && !s.press.startsWith("archived")) read += await o.f.evaluate(([x, lines, over]) => {
					const el = [...document.querySelectorAll(`.product [data-testid="${CSS.escape(x)}"]`)].find((y) => y.getBoundingClientRect().width);
					// The column is read by itself, and the list by itself.
					if (over) { let all = 0; for (const y of document.querySelectorAll(".cw .br-row .cw-open")) if (!window.read.has(y.textContent)) { window.read.add(y.textContent); all++; } return all; }
					const side = el.closest(".br-column, .br-ideas, .br-narrow, .br-drop"), row = el.closest(".br-row"), facts = el.closest(".br-facts");
					let n = 0;
					for (const y of document.querySelectorAll(lines)) {
						if (!y.getBoundingClientRect().width || y.closest(".br-column, .br-ideas, .br-narrow, .br-drop") !== side) continue;
						const before = y === el || y.contains(el) || (facts && row.contains(y)) || y.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
						const name = y.textContent;
						if (before && !window.read.has(name)) { window.read.add(name); n++; }
					}
					return n;
				}, [s.press, lines, s.over]);
				if (s.press) presses++; else keys += s.type.length;
				await step(o, s);
			}
			told.push(`${at} ${presses} + ${keys} / ${read}`);
		}
		console.log(told.join(" | "));
	}
	// Today: the same five in the place that has them. Rows before the one that is opened.
	const rowsTo = (sel, name) => o.f.evaluate(([sel, name]) => { const all = [...document.querySelectorAll(sel)]; return 1 + all.findIndex((x) => x.textContent.includes(name)); }, [sel, name]);
	const told = [width, "nykyinen"];
	for (const [at, text, name] of [["word", "takuu", "Kylpyhuoneen vesieristeen takuu"], ["matter", "pakettiauto", "Kumpi näistä"]]) {
		await o.show({ v: 1, at, now: true });
		told.push(`${at} 2 + ${text.length} / ${await rowsTo("[role=option]", name)}`);
	}
	await o.show({ v: 1, at: "page", now: true });
	told.push(`page 1 + 0 / ${await rowsTo(".sh-group h2, .sh-rows li", "Kynttilöiden joulukampanja")}`);
	for (const [at, name, ws] of [["week", "Korvaus myöhästyneestä junasta"], ["restore", "Laiturin mitat", "mökki"]]) {
		await o.show({ v: 1, at: "start", now: true });
		if (ws) await o.l("workspaces-archive-workspace").selectOption({ label: await o.l("workspaces-archive-workspace").evaluate((e, ws) => [...e.options].find((x) => x.textContent.includes(ws)).textContent, ws) });
		let more = 0;
		while (!(await rowsTo('[data-testid="workspaces-archive"] .ws-line-open', name)) && more < 20 && await o.f.locator('[data-testid="workspaces-archive"] .cw-rest, [data-testid^="workspaces-show-"]').count()) { await o.f.locator('[data-testid^="workspaces-show-"]').last().click(); more++; }
		told.push(`${at} ${(ws ? 4 : 2) + more} + 0 / ${await rowsTo('[data-testid="workspaces-archive"] .ws-line-open', name)}`);
	}
	console.log(told.join(" | "));
	await o.page.close();
}
await browser.close();
console.log("ok", asked);
