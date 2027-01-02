#!/usr/bin/env node
// The round's own checks: what a person does fast, in another order, with the
// keyboard and with a finger. Usage, from the repository root after a build:
//   node design-system/prototypes/rounds/2027-01-02-panels-motion-1/check-view.mjs [part…]
// Parts: still fast quick order words phone slow. Each opens one browser of its own.
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../../..");
const require = createRequire(join(root, "web/package.json"));
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright");
const page0 = `file://${root}/design-system/prototypes/dist/2027-01-02-panels-motion-1/offline.html`;
const parts = process.argv.slice(2).length ? process.argv.slice(2) : ["still", "fast", "quick", "order", "words", "phone", "slow"];
const failures = [];
let count = 0;
const ok = (what, good, more = "") => {
	count++;
	if (!good) {
		failures.push(`${what} ${more}`);
		console.log(`✗ ${what} ${more}`);
	}
};
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
async function open(width, height = 860, more = {}) {
	const context = await browser.newContext({ viewport: { width, height }, ...more });
	context.setDefaultTimeout(8000);
	const page = await context.newPage();
	page.on("console", (m) => m.type() === "error" && ok("console", false, m.text().slice(0, 200)));
	page.on("pageerror", (e) => ok("page error", false, e.message.slice(0, 300)));
	page.on("request", (r) => /^https?:/.test(r.url()) && ok("request", false, r.url()));
	await page.goto(page0);
	await page.waitForSelector(".product .ah-cbox");
	await page.waitForTimeout(400);
	return page;
}
const show = (p, o) => p.evaluate((o) => window.panelsMotion.show(o), o);
const state = (p) => p.evaluate(() => window.panelsMotion.state());
const run = (p, text) => p.evaluate((t) => new Function("m", t)(window.panelsMotion), text);
const hold = (p, on) => p.evaluate((on) => window.panelsMotion.hold(on), on);
const step = (p, ms) => p.evaluate((ms) => window.panelsMotion.step(ms), ms);
const idle = (p) => p.waitForFunction(() => !window.panelsMotion.state().moving, undefined, { timeout: 15000 });
const all = (w) => String(w).repeat(6);
/** Nothing of a movement may be left, and what is open is what is seen. */
const rest = (p) =>
	p.evaluate(() => {
		const $ = (s) => document.querySelector(`.product ${s}`), st = window.panelsMotion.state(), bad = [];
		for (const s of [".pm-low", ".pm-high", ".pm-top"]) if ($(s).childElementCount) bad.push(`${s} keeps ${$(s).firstElementChild.className}`);
		for (const e of document.querySelectorAll(".product [data-moving], .product [data-held]")) bad.push(`mark on ${e.className}`);
		const aside = st.drawer && st.mix.endsWith("3");
		for (const e of document.querySelectorAll(".product :is(.ah-view-slot, .pm-res, .pm-dock, .pm-sheet, #main, .ah-timeline, .ah-composer-stack, .ah-rail-slot, .ah-view-conversation)")) if (!(aside && e.id === "main") && (e.style.transform || e.style.opacity || e.style.clipPath)) bad.push(`style on ${e.className || e.id}`);
		for (const a of document.getAnimations()) if (String(a.id).startsWith("mm-")) bad.push(`runs ${a.id}`);
		const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility === "visible";
		if (seen($(".ah-view-slot")) !== st.slot.length > 0) bad.push("slot and state differ");
		for (const i of ["a", "b", "c", "questions"]) {
			const e = $(`[data-item="${i}"]`), top = st.slot.at(-1) === i, r = e?.getBoundingClientRect();
			if (top && (!seen(e) || !e.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 12))) && !st.menu && !st.dialog && !st.drawer) bad.push(`${i} is not on top`);
			if (!st.slot.includes(i) && seen(e)) bad.push(`${i} is still seen`);
		}
		if (seen($(".pm-dock")) !== st.dock && !(st.layout.cover && st.slot.length)) bad.push("terminal and state differ");
		if ($(".pm-sheet") && seen($(".pm-sheet")) !== st.sheet) bad.push("questions and state differ");
		const ids = [...document.querySelectorAll(".product [id]")].map((e) => e.id);
		if (new Set(ids).size !== ids.length) bad.push("an id twice");
		if (document.activeElement === document.body && (st.slot.length || st.dock)) bad.push("focus is lost");
		const main = $(".ah-view-conversation .ah-conversation-frame");
		if (main && main.scrollWidth > main.clientWidth + 1) bad.push("the conversation is wider than its room");
		return bad;
	});
const settled = async (p, what) => {
	await idle(p);
	await p.waitForTimeout(60);
	const bad = await rest(p);
	ok(what, !bad.length, bad.join("; "));
};

const doings = {
	panel: ["start", "m.open('a')", "m.closeSlot()"],
	change: ["view", "m.open('b')", "m.mix().startsWith('4')||m.mix().startsWith('0')||1 ? m.close('b') : 0"],
	questions: ["notice", "m.open('questions')", "m.close('questions')"],
	over: ["questions", "m.answer('q1','Kello 9')", "m.close('questions')"],
	terminal: ["start", "m.dock(true)", "m.dock(false)"],
	menu: ["start", "m.menu(true)", "m.menu(false)"],
	dialog: ["start", "m.dialog(true)", "m.dialog(false)"],
};

const suites = {
	// What moves, how long, and what a heavy surface is put through.
	async still() {
		for (const [width, ways] of [[1280, [1, 2, 3, 4]], [900, [1, 3]], [390, [1, 2, 3, 4]]]) {
			const p = await open(width);
			const loads = [];
			p.on("framenavigated", (f) => loads.push(f.url().slice(0, 40)));
			for (const w of ways)
				for (const [name, [at, go, back]] of Object.entries(doings)) {
					await show(p, { mix: all(w), at });
					await Promise.all(p.frames().map((f) => f.waitForLoadState()));
					loads.length = 0;
					await hold(p, true);
					for (const [dir, act] of [["in", go], ["out", back]]) {
						const label = `${width} ${w} ${name} ${dir}`;
						await run(p, act);
						const a = await p.evaluate(() => {
							const good = ["transform", "opacity", "clipPath", "transformOrigin", "offset", "computedOffset", "easing", "composite"];
							const mine = document.getAnimations().filter((x) => String(x.id).startsWith("mm-"));
							return {
								props: [...new Set(mine.flatMap((x) => x.effect.getKeyframes().flatMap(Object.keys)))].filter((k) => !good.includes(k)),
								long: Math.max(0, ...mine.map((x) => x.effect.getComputedTiming().endTime)),
								scaled: mine.some((x) => x.effect.target.querySelector?.("iframe") && x.effect.getKeyframes().some((k) => /scale/.test(k.transform ?? ""))),
							};
						});
						ok(`${label}: only light properties`, !a.props.length, a.props.join());
						ok(`${label}: short`, a.long <= 410, a.long);
						ok(`${label}: a frame is not scaled`, !a.scaled);
						const size = () => p.evaluate(() => [...document.querySelectorAll(".product iframe")].map((f) => `${f.offsetWidth}x${f.offsetHeight}`).join());
						// Two frames for observers that answer the new layout.
						await p.waitForTimeout(40);
						const first = await size();
						for (let i = 0; i < 7; i++) {
							await step(p, 50);
							if (i < 5 && (await state(p)).moving) ok(`${label}: a frame keeps its size`, (await size()) === first, `${first} → ${await size()}`);
						}
						await step(p, 500);
						await settled(p, `${label}: rests`);
					}
					await hold(p, false);
					ok(`${width} ${w} ${name}: no frame was loaded again`, !loads.length, loads.join());
				}
			await p.context().close();
		}
	},
	// Open, close and open again faster than anything can finish.
	fast: () => suites.hurry(1280),
	quick: () => suites.hurry(390),
	async hurry(only) {
		for (const width of [only]) {
			const p = await open(width);
			let seed = 7;
			const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
			for (const w of [1, 2, 3, 4, 0]) {
				for (const [name, [at, go, back]] of Object.entries(doings)) {
					await show(p, { mix: all(w), at });
					for (const act of [go, back, go]) {
						await run(p, act);
						await p.waitForTimeout(rnd(90));
					}
					await settled(p, `${width} ${w} ${name}: open, close, open`);
				}
				await show(p, { mix: all(w), at: "notice" });
				const acts = ["m.open('a')", "m.open('b')", "m.open('c')", "m.open('questions')", "m.back()", "m.closeSlot()", "m.dock(true)", "m.dock(false)", "m.menu(true)", "m.menu(false)", "m.goBack()", "m.say('Valmis')", "m.back()"];
				for (let i = 0; i < 40; i++) {
					await run(p, acts[rnd(acts.length)]);
					await p.waitForTimeout(rnd(3) ? rnd(60) : rnd(400));
				}
				await settled(p, `${width} ${w}: forty presses`);
			}
			await p.context().close();
		}
	},
	// Escape, Back and × in any order, with the focus going in and back.
	async order() {
		const p = await open(1280);
		const at = () => p.evaluate(() => document.activeElement?.closest("[data-item], .pm-sheet, .pm-dock, .pm-dialog, .pm-menu, .ah-view-conversation")?.className ?? "none");
		for (const w of [1, 2, 3, 4, 0]) {
			await show(p, { mix: all(w) });
			const card = p.locator('.product [data-pm-card="b"] .ah-offer-hit');
			await card.click();
			ok(`${w}: focus goes into the view`, /pm-res/.test(await at()), await at());
			await p.keyboard.press("Escape");
			ok(`${w}: Escape closes the view`, !(await state(p)).slot.length);
			ok(`${w}: focus comes back to the card`, await card.evaluate((e) => e === document.activeElement));
			await settled(p, `${w}: after Escape`);

			await show(p, { mix: all(w), at: "questions" });
			// Beside a view the header folds this button into its own menu.
			if (await p.locator("[data-testid=pm-terminal]").isVisible()) await p.locator("[data-testid=pm-terminal]").click();
			else await run(p, "m.dock(true)");
			ok(`${w}: focus goes into the terminal`, /pm-dock/.test(await at()), await at());
			await p.keyboard.press("Escape");
			ok(`${w}: the terminal keeps its Escape`, (await state(p)).dock);
			await p.locator("[data-testid=pm-menu]").click();
			await p.locator("[data-testid=pm-item-rename]").click();
			ok(`${w}: the window is over all`, (await state(p)).dialog && /pm-dialog/.test(await at()), await at());
			await p.keyboard.press("Escape");
			ok(`${w}: Escape closes the window first`, !(await state(p)).dialog && (await state(p)).dock);
			ok(`${w}: focus comes back to the menu's button`, await p.evaluate(() => document.activeElement?.dataset.testid === "pm-menu"));
			// The view first, then the terminal, then the questions.
			const s = await state(p);
			if (s.slot.includes("a")) await run(p, "m.close('a')");
			await settled(p, `${w}: the lowest closed first`);
			await run(p, "m.dock(false)");
			if ((await state(p)).questions && ((await state(p)).sheet || (await state(p)).slot.length)) await run(p, "m.close('questions')");
			await settled(p, `${w}: closed in another order`);
			ok(`${w}: everything is closed`, !(await state(p)).opened.length, JSON.stringify(await state(p)));

			await show(p, { mix: all(w), at: "all" });
			for (let i = 0; i < 9 && (await p.evaluate(() => window.panelsMotion.back())); i++) await p.waitForTimeout(30);
			const end = await state(p);
			ok(`${w}: Back closes everything, the newest first`, !end.opened.length && !end.dialog, JSON.stringify(end));
			await settled(p, `${w}: after Back`);

			// Three questions one after another with the keyboard.
			await show(p, { mix: all(w), at: "questions" });
			for (let left = 3; left; left--) {
				await p.waitForTimeout(550);
				await p.locator(".pm-questions [data-testid=open-question-choice]").first().focus();
				await p.keyboard.press("Enter");
				await p.waitForFunction((n) => window.panelsMotion.state().questions === n, left - 1);
			}
			ok(`${w}: the last answer closes the questions`, !(await state(p)).sheet && !(await state(p)).slot.includes("questions"));
			ok(`${w}: and the writing field is ready`, await p.evaluate(() => !!document.activeElement?.closest(".ah-composer")), await at());
			await settled(p, `${w}: after the answers`);
		}
		await p.context().close();
	},
	// The line being read, the lines on the way, typing, and dragging.
	async words() {
		const where = (p) =>
			p.evaluate(() => {
				const k = window.pmLine;
				const r = document.createRange();
				r.setStart(k.n, k.i);
				r.setEnd(k.n, k.i + 1);
				return r.getBoundingClientRect().y;
			});
		const pick = (p) =>
			p.evaluate(() => {
				const pane = document.querySelector(".product .ah-view-conversation .ah-conversation-stream"), b = pane.getBoundingClientRect();
				const goal = b.y + b.height / 3;
				for (const el of pane.querySelectorAll(".pm-said, .ah-feed p")) {
					const n = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
					if (!n || el.getBoundingClientRect().bottom <= goal) continue;
					for (let i = 0; i < n.data.trimEnd().length; i++) {
						const r = document.createRange();
						r.setStart(n, i);
						r.setEnd(n, i + 1);
						if (r.getBoundingClientRect().y >= goal - 2) {
							window.pmLine = { n, i };
							return r.getBoundingClientRect().y;
						}
					}
				}
			});
		for (const width of [1920, 1280, 900]) {
			const p = await open(width);
			for (const w of [1, 2, 3, 4])
				for (const [name, go, back] of [["panel", "m.open('c')", "m.closeSlot()"], ["terminal", "m.dock(true)", "m.dock(false)"]]) {
					// A terminal that hangs covers the line; the next part has it.
					if (name === "terminal" && w === 2) continue;
					await show(p, { mix: all(w), read: "middle" });
					const y = await pick(p);
					await hold(p, true);
					for (const [dir, act] of [["in", go], ["out", back]]) {
						await run(p, act);
						const ys = [await where(p)];
						await p.waitForTimeout(40);
						for (let i = 0; i < 8; i++) {
							ys.push(await where(p));
							await step(p, 50);
						}
						await p.waitForTimeout(120);
						ys.push(await where(p));
						ok(`${width} ${w} ${name} ${dir}: the line stays`, ys.every((v) => Math.abs(v - y) < 2), `${y.toFixed(1)}: ${ys.map((v) => v.toFixed(1))}`);
					}
					await hold(p, false);
				}
			// The same line while the width is pulled.
			await show(p, { mix: all(1), at: "middle" });
			await run(p, "m.open('c')");
			await idle(p);
			await p.waitForTimeout(200);
			const y = await pick(p), bar = await p.locator("[data-testid=resize-view]").boundingBox();
			await p.mouse.move(bar.x + 3, 400);
			await p.mouse.down();
			let worst = 0;
			for (let i = 1; i <= 12; i++) {
				await p.mouse.move(bar.x + 3 + i * 14, 400);
				await p.waitForTimeout(25);
				worst = Math.max(worst, Math.abs((await where(p)) - y));
			}
			await p.mouse.up();
			ok(`${width}: the line stays while the width is pulled`, worst < 2, worst.toFixed(1));
			await p.context().close();
		}
		const p = await open(1280);
		for (const w of [1, 2, 3, 4]) {
			await show(p, { mix: all(w) });
			await p.evaluate(() => {
				window.panelsMotion.open("a");
				document.querySelector(".product .ah-cbox-field").focus();
			});
			await p.keyboard.type("Lähdetään kympiltä");
			ok(`${w}: letters typed during the movement arrive`, (await p.locator(".product .ah-cbox-field").first().inputValue()) === "Lähdetään kympiltä");
			await p.locator("#settings").click();
			await p.locator("#reduce").click();
			await show(p, { mix: all(w) });
			const moved = await p.evaluate(async () => {
				const m = window.panelsMotion;
				let n = 0;
				for (const act of [() => m.open("a"), () => m.ask(), () => m.open("questions"), () => m.dock(true), () => m.menu(true), () => m.menu(false), () => m.dialog(true), () => m.dialog(false), () => m.closeSlot()]) {
					act();
					n += document.getAnimations().filter((a) => String(a.id).startsWith("mm-")).length + m.state().moving;
				}
				return n;
			});
			ok(`${w}: reduced motion moves nothing`, moved === 0, moved);
			await settled(p, `${w}: reduced motion rests`);
			await p.locator("#reduce").click();
			await p.locator("#settings").click();
			// Pictures of what left are nothing to a screen reader or the Tab key.
			await show(p, { mix: all(w), at: "questions" });
			await hold(p, true);
			await run(p, "m.closeSlot()");
			await run(p, "m.menu(true)");
			await run(p, "m.menu(false)");
			ok(`${w}: pictures are out of reach`, await p.evaluate(() => [...document.querySelectorAll(".pm-copy, .pm-top > *")].every((e) => e.closest("[inert]") && e.closest("[aria-hidden=true]"))));
			await hold(p, false);
		}
		await p.context().close();
	},
	// A finger on the phone, with the product's own sizes.
	async phone() {
		const p = await open(390, 860, { hasTouch: true });
		const pull = async (x, y, dx, dy, ms = 12) => {
			await p.mouse.move(x, y);
			await p.mouse.down();
			for (let i = 1; i <= 8; i++) {
				await p.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
				await p.waitForTimeout(ms);
			}
			await p.mouse.up();
		};
		const head = async (s) => {
			const b = await p.locator(s).first().boundingBox();
			return [b.x + b.width * 0.4, b.y + b.height / 2];
		};
		for (const w of [1, 2, 3, 4]) {
			const aside = w === 1 || w === 3;
			await show(p, { mix: all(w), at: "view" });
			let [x, y] = await head('[data-item="a"] .ah-editor-header');
			await pull(x, y, aside ? 40 : 0, aside ? 0 : 50, 60);
			await idle(p);
			ok(`phone ${w}: a short pull lets the view stay`, (await state(p)).slot.length === 1);
			await settled(p, `phone ${w}: view after a short pull`);
			[x, y] = await head('[data-item="a"] .ah-editor-header');
			await pull(x, y, aside ? 210 : 0, aside ? 0 : 400);
			await idle(p);
			ok(`phone ${w}: a long pull closes the view`, !(await state(p)).slot.length);
			await settled(p, `phone ${w}: view after a long pull`);
			await run(p, "m.dock(true)");
			await idle(p);
			[x, y] = await head(".pm-dock .ah-terminal-ws, .pm-dock .ah-terminal-bar");
			await pull(x + 60, y, 0, 420);
			await idle(p);
			ok(`phone ${w}: a pull closes the terminal`, !(await state(p)).dock);
			await settled(p, `phone ${w}: terminal after the pull`);
			await pull(6, 500, 250, 0);
			await idle(p);
			ok(`phone ${w}: a pull from the edge opens the menu`, (await state(p)).drawer);
			await settled(p, `phone ${w}: menu after the pull`);
			await pull(280, 500, -240, 0);
			await idle(p);
			ok(`phone ${w}: a pull closes the menu`, !(await state(p)).drawer);
			await settled(p, `phone ${w}: menu closed`);
			await show(p, { mix: all(w), at: "drawer" });
			await p.keyboard.press("Escape");
			await idle(p);
			ok(`phone ${w}: Escape closes the menu`, !(await state(p)).drawer);
			await p.waitForTimeout(60);
			ok(`phone ${w}: focus comes back to the menu's button`, await p.evaluate(() => document.activeElement?.dataset.testid === "navigation-open"));
		}
		await p.context().close();
	},
	// The same presses on a slow machine, and every width in both themes.
	async slow() {
		const p = await open(1280);
		const cdp = await p.context().newCDPSession(p);
		await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
		for (let i = 0; i < 12; i++) {
			const w = (i % 4) + 1;
			await show(p, { mix: all(w), at: "notice" });
			for (const act of ["m.open('a')", "m.open('questions')", "m.dock(true)", "m.answer('q2','Ei')", "m.back()", "m.open('b')", "m.back()"]) {
				await run(p, act);
				await p.waitForTimeout((i * 37) % 130);
			}
			await settled(p, `slow ${i} (${w})`);
		}
		await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
		for (const width of [390, 760, 900, 1280, 1920])
			for (const theme of ["light", "dark"])
				for (const mix of ["121241", "444444"]) {
					await p.setViewportSize({ width, height: 860 });
					await show(p, { mix, theme, at: "questions" });
					await p.waitForTimeout(120);
					await settled(p, `${width} ${theme} ${mix}`);
					const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
					ok(`${width} ${theme}: nothing is wider than the window`, wide <= 0, wide);
				}
		await p.context().close();
	},
};
for (const name of parts) {
	const began = Date.now();
	await suites[name]();
	console.log(`${name}: ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
await browser.close();
console.log(failures.length ? `${failures.length} of ${count} failed` : `${count} checks passed`);
process.exit(failures.length ? 1 : 0);
