// node check-view.mjs <offline.html> <pictures> moments|ways|press[:<direction>]|count [theme] [width,…]
// Opens the round as Habitat shows a view (sandboxed, its content policy).
// moments: every moment in every direction fits and is read; ways: what a
// person comes to do, by pointer and keyboard; press: every control once;
// count: presses, lines read and screens scrolled to the three conversations.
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
	await f.waitForFunction(() => window.workspacesArchive);
	return { page, f, errors, l: (x) => f.locator(`.product ${id(x)}`).first(), show: (o) => f.evaluate((x) => window.workspacesArchive.show(x), { theme, ...o }) };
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

/** Two pages at a time in the one browser: quick, and light on a shared host. */
async function pairs(list, run) {
	const left = [...list];
	await Promise.all([0, 1].map(async () => { while (left.length) await run(left.shift()); }));
}
const both = themes.flatMap((theme) => widths.map((width) => ({ theme, width })));
const rows = { tuesday: "Korvaus myöhästyneestä junasta", november: "Pakettiauton vuokrahintojen vertailu", spring: "Kylpyhuoneen vesieristeen takuu" };
const tall = (width) => (width < 800 ? 844 : 900);

if (part === "moments") await pairs(both, async ({ theme, width }) => {
	const o = await open(theme);
	assert.equal(await o.f.locator("html").getAttribute("data-theme"), theme);
	const cases = await o.f.evaluate(() => Object.keys(window.workspacesArchive.cases));
		await o.page.setViewportSize({ width, height: tall(width) });
		for (const at of cases) for (const v of one ? [Number(one)] : [1, 2, 3, 4]) {
			await o.show({ v, at });
			assert.deepEqual(await fits(o.f, width < 800), [], `${theme}-${width}-${v}-${at}`);
			if (at in rows || at === "back") assert.ok(await o.l(`line-${rows[at] ?? rows.november}`).isVisible(), `${v}-${at}: the row is there`);
			if (["open", "spring", "own"].includes(at)) await o.page.screenshot({ path: join(out, `${v}-${at}-${width}-${theme}.png`) });
		}
		await o.show({ v: 1, at: "open", now: true });
		assert.deepEqual(await fits(o.f, width < 800), [], `${theme}-${width}-before`);
	assert.deepEqual(o.errors, []);
	await o.page.close();
});

if (part === "ways") await pairs(both, async ({ theme, width }) => {
	const o = await open(theme);
	const { l, f, page, show } = o;
	await page.setViewportSize({ width, height: tall(width) });
	const home = async () => {
		if (width <= 800) await f.locator(".product .ah-mobile-toolbar button, .product .ah-mobile-menu").first().click();
		await f.locator(`.product ${id("place-spaces")}:visible`).first().click();
		await l("calm-page").waitFor();
	};
	const top = () => f.evaluate(() => document.getElementById("main").scrollTop);
	const opened = () => f.evaluate(() => JSON.stringify(window.workspacesArchive.state().opened));
	for (const v of [1, 2, 3, 4]) {
		const tag = `${theme}-${width}-${v}`;
		for (const which of Object.keys(rows)) {
			await show({ v, at: "open" });
			const way = await f.evaluate(([v, which]) => window.workspacesArchive.way(v, which), [v, which]);
			for (const x of way.slice(0, -1)) {
				await l(x).scrollIntoViewIfNeeded();
				const y = (await l(x).boundingBox()).y;
				await l(x).click();
				await page.waitForTimeout(60);
				// What is pressed does not jump away, unless the page makes room below it.
				if (v !== 2) assert.ok((await l(x).boundingBox()).y <= y + 2, `${tag} ${x} stays`);
			}
			const row = l(way.at(-1));
			await row.scrollIntoViewIfNeeded();
			if (v === 2) assert.ok(await l("scale").isVisible(), tag);
			const [was, kept] = [await top(), await opened()];
			await row.click();
			await f.locator(".product .ah-conversation-frame").filter({ hasText: rows[which] }).waitFor();
			await home();
			assert.equal(await opened(), kept, `${tag} ${which}: the same is open`);
			assert.ok(Math.abs((await top()) - was) < 3, `${tag} ${which}: the same place`);
			assert.equal(await f.evaluate(() => document.activeElement?.dataset.testid), `line-${rows[which]}`, tag);
		}
		// Restored, it leaves the archive.
		await l(`line-${rows.spring}`).click();
		await f.locator(id("archived-foot-restore")).click();
		await home();
		assert.equal(await l(`line-${rows.spring}`).count(), 0, tag);
		// Search: the same periods, and Esc gives the page back as it was.
		await show({ v, at: "open" });
		await l("find-open").click();
		await page.keyboard.type("takuu");
		assert.equal(await f.locator(".cw-found .ar-week h4").count(), 5, tag);
		await page.keyboard.press("Escape");
		await f.waitForFunction(() => document.activeElement?.dataset.testid === "find-open");
		// The gap is said where it is, and reading again closes it.
		await show({ v, at: "gap" });
		assert.match(await l("fold-archive").innerText(), /yli 2.300[\s\S]*Osa puuttuu/, tag);
		await l("read-again").click();
		assert.doesNotMatch(await l("calm-page").innerText(), /Osa puuttuu|ei auennut/, tag);
		// Arrows go from line to line and the space bar opens.
		await show({ v, at: "open" });
		if (v === 2) {
			await l("scale").focus();
			await page.keyboard.press("ArrowLeft");
			assert.match(await l("scale").getAttribute("aria-valuetext"), /^Viime viikolla, 14/, tag);
			await page.keyboard.press("Home");
			assert.match(await l("scale").getAttribute("aria-valuetext"), /^Heinäkuu 2024/, tag);
			await page.keyboard.press("PageUp");
			assert.match(await l("scale").getAttribute("aria-valuetext"), /^Heinäkuu 2025/, tag);
			// A drag goes through time; the scale stays where it is.
			const [from, to] = [await l("bar-m2025-3").boundingBox(), await l("bar-m2026-10").boundingBox()];
			await page.mouse.move(from.x + from.width / 2, from.y + 30);
			await page.mouse.down();
			await page.mouse.move(to.x + to.width / 2, to.y + 30, { steps: 8 });
			await page.mouse.up();
			assert.match(await l("scale").getAttribute("aria-valuetext"), /^Marraskuu 2026, 121/, tag);
		} else {
			await l("fold-archive:thisWeek").focus();
			const was = await l("fold-archive:thisWeek").getAttribute("aria-expanded");
			await page.keyboard.press("Space");
			assert.notEqual(await l("fold-archive:thisWeek").getAttribute("aria-expanded"), was, tag);
			await page.keyboard.press("ArrowDown");
			assert.notEqual(await f.evaluate(() => document.activeElement.dataset.testid), "fold-archive:thisWeek", tag);
		}
	}
	// The scale stays in sight when its list is scrolled by wheel to the end.
	await show({ v: 2, at: "november" });
	const box = await l("calm-page").boundingBox();
	await page.mouse.move(box.x + 60, 500);
	await page.mouse.wheel(0, 20000);
	await f.waitForFunction(() => { const m = document.getElementById("main"); return m.scrollTop > 1000 && m.scrollTop + m.clientHeight >= m.scrollHeight - 2; });
	const s = await l("scale").boundingBox();
	assert.ok(s.y > 0 && s.y < 260, `${theme}-${width}: scale at ${s.y}`);
	await l("scale-next").click();
	await f.waitForFunction(() => { const a = document.querySelector(".ar-list .cw-open").getBoundingClientRect(), b = document.querySelector(".ar-top").getBoundingClientRect(); return a.top >= b.bottom - 1 && a.top < b.bottom + 60; });
	assert.deepEqual(o.errors, [], `${theme}-${width}`);
	await page.close();
});

if (part === "press") await pairs(themes, async (theme) => {
	const o = await open(theme);
	for (const width of wide ? widths : [900]) {
		await o.page.setViewportSize({ width, height: tall(width) });
		for (const v of one ? [Number(one)] : [1, 2, 3, 4]) for (const at of ["gap", "own", "findmany"]) {
			await o.show({ v, at });
			// Rows are all alike: the first of them stands for the rest.
			const all = await o.f.evaluate(() => {
				const ids = [...new Set([...document.querySelectorAll(".cw [data-testid]")].filter((e) => e.matches("a, button:not(:disabled)")).map((e) => e.dataset.testid))];
				return [...ids.filter((x) => !x.startsWith("line-")), ...ids.filter((x) => x.startsWith("line-")).slice(0, 2)];
			});
			for (const x of all) {
				const state = () => o.f.evaluate(() => document.querySelector(".product").innerHTML + document.querySelector(".hint").textContent);
				const before = await state();
				await o.f.evaluate((y) => document.querySelector(`.cw [data-testid="${CSS.escape(y)}"]`).click(), x);
				await o.page.waitForTimeout(80);
				assert.notEqual(await state(), before, `${v}-${at}: ${x} does nothing`);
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
});

if (part === "count") await pairs([[900, 800], [390, 844]], async ([width, height]) => {
	const o = await open("light");
		// The round's own bars are taken off, so the page has the whole window.
		await o.page.setViewportSize({ width, height });
		await o.f.addStyleTag({ content: ".review,.proto-picker{display:none!important}#root{padding-bottom:0!important}" });
		for (const v of [0, 1, 2, 3, 4]) {
			await o.show({ v: v || 1, now: !v, at: "open" });
			const first = await o.f.evaluate(() => document.querySelectorAll('[data-fold="archive"] .cw-body :is(.cw-open, .cw-fold > h3 > button, [data-read])').length);
			const line = [width, v || "kierros 1", `ensin ${first}`];
			for (const which of Object.keys(rows)) {
				await o.show({ v: v || 1, now: !v, at: "open" });
				const way = v ? await o.f.evaluate(([v, which]) => window.workspacesArchive.way(v, which), [v, which])
					: [`fold-archive:${{ tuesday: "lastWeek", november: "month:2026-10", spring: "month:2025-3" }[which]}`, `line-${rows[which]}`];
				let read = 0, scrolled = 0;
				for (const x of way) {
					const r = await o.f.evaluate((x) => {
						const seen = (window.read ??= new Set()), main = document.getElementById("main");
						const el = document.querySelector(`.cw [data-testid="${CSS.escape(x)}"]`);
						const here = el.closest(".ar-week");
						let n = 0;
						for (const y of document.querySelectorAll('[data-fold="archive"] .cw-body :is(.cw-open, .cw-fold > h3 > button, [data-read])')) {
							const before = y === el || y.contains(el) || y.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
							// A week that is not the right one is passed by its heading.
							const other = y.matches(".cw-open") && y.closest(".ar-week") && y.closest(".ar-week") !== here;
							if (before && !other && !seen.has(y)) { seen.add(y); n++; }
						}
						const d = el.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom;
						if (d > 0) main.scrollTop += d;
						return { n, d: Math.max(0, d) / main.clientHeight };
					}, x);
					read += r.n; scrolled += r.d;
					if (x !== way.at(-1)) { await o.l(x).click(); await o.page.waitForTimeout(120); }
				}
				await o.f.evaluate(() => { window.read = undefined; });
				line.push(`${which} ${way.length} painallusta, ${read} riviä, ${scrolled.toFixed(1)} näyttöä`);
			}
			console.log(line.join(" | "));
		}
});
await browser.close();
console.log("ok", asked);
