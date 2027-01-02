// node check-view.mjs <offline.html> <pictures> [button|app] [light|dark]
// The round in a sandboxed frame with Habitat's content policy.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out, part, only] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const errors = [];
const id = (name) => `[data-testid=${name}]`;
const near = (a, b, by, what) =>
	assert(Math.abs(a - b) <= by, `${what}: ${a} / ${b}`);

async function open(theme, width, query = "") {
	const page = await browser.newPage({
		viewport: { width, height: 844 },
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(5000);
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	await page.route("**/*", (route) => {
		const url = route.request().url();
		if (url === "https://host.test/")
			return route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html${query}#ah-theme=${theme}"></iframe>`,
			});
		if (url.startsWith(self + "offline.html"))
			return route.fulfill({
				contentType: "text/html",
				body: html,
				headers: { "content-security-policy": csp },
			});
		errors.push(url);
		return route.abort();
	});
	await page.goto("https://host.test/");
	const f = page.frames()[1];
	await f.locator(".stage").waitFor();
	assert.equal(await f.locator("html").getAttribute("data-theme"), theme);
	const t = {
		page,
		f,
		l: (sel) => f.locator(sel).filter({ visible: true }),
		click: (sel) => f.locator(sel).filter({ visible: true }).first().click(),
		show: (opts) => f.evaluate((o) => browserWait.show(o), { theme, ...opts }),
		state: () => f.evaluate(() => browserWait.state()),
		effects: () =>
			f.evaluate(() =>
				document
					.getAnimations()
					.filter((a) => a.id.startsWith("wait-"))
					.map((a) => a.id),
			),
		finish: () =>
			f.evaluate(async () => {
				for (const a of document.getAnimations())
					if (a.id.startsWith("wait-")) a.finish();
				await new Promise(requestAnimationFrame);
				await new Promise(requestAnimationFrame);
			}),
		settled: () =>
			f.waitForFunction(
				() =>
					browserWait.state().waits.length &&
					!document.getAnimations().some((a) => a.id.startsWith("wait-")),
			),
		pic: (name) =>
			page.screenshot({ path: join(out, `${theme}-${width}-${name}.png`) }),
	};
	return t;
}
// What the true-size button looks like at this moment.
const look = (f) =>
	f.evaluate(() => {
		const el = [...document.querySelectorAll("[data-testid=place-browser]")].find(
			(n) => n.offsetWidth && !n.closest(".large"),
		);
		const y = (n) => n.getBoundingClientRect().y;
		const css = (n, k) => getComputedStyle(n)[k];
		// Which letters and carets can be seen, in the element or its picture.
		const from = [...el.parentElement.querySelectorAll(".wait-word")].at(-1);
		const seen = (root, k) =>
			[...(root?.querySelectorAll(k) ?? [])].map((n) => (css(n, "opacity") === "1" ? 1 : 0)).join("");
		const names = [...el.parentElement.querySelectorAll(".wait-name")].filter((n) => css(n, "visibility") === "visible").at(-1);
		return {
			pic: y(el.querySelector(".ah-nsp-pic")),
			name: y(el.querySelector(".wait-name") ?? el.querySelector(".ah-nsp-name")),
			nameShown: css(el.querySelector(".ah-nsp-name"), "opacity"),
			point: y(el.querySelector(".point")),
			stem: y(el.querySelector(".stem")),
			ground: getComputedStyle(el, "::before").backgroundColor,
			typed: seen(from, ".letter"),
			// The ordinary label is plain text, and always whole.
			whole: (names ? seen(names, ".letter") : "1").replace(/^1+$/, "all"),
			carets: [...el.parentElement.querySelectorAll(".caret")].filter((n) => css(n, "opacity") === "1" && css(n, "visibility") === "visible").length,
			at: [...(from?.querySelectorAll(".letter") ?? [])].map((n) => n.getBoundingClientRect().x),
			next: [...el.parentElement.children]
				.filter((n) => !n.matches(".ghost,[data-testid=place-browser]"))
				.map(y),
		};
	});

async function button(theme) {
	// Each riff's first opening plays once, whole, by itself.
	for (const v of [1, 2, 3, 4]) {
		const t = await open(theme, 900, `?v=${v}`);
		await t.f.waitForFunction(() =>
			document.getAnimations().some((a) => a.id === "wait-clock"),
		);
		// Where the two dots and the word are, at the speed a person sees.
		const seen = await t.f.evaluate(async () => {
			const clock = document.getAnimations().find((a) => a.id === "wait-clock");
			const point = clock.effect.target.querySelector(".point");
			const list = [];
			while (clock.playState === "running") {
				await new Promise(requestAnimationFrame);
				list.push([Number(clock.currentTime), point.getBoundingClientRect().y]);
			}
			return list;
		});
		assert((await t.state()).v === v && seen.length > 20, `first ${v}: ${seen.length}`);
		await t.settled();
		await t.pic(`first-${v}`);
		if (theme === "light") {
			const gaps = seen.slice(1).map(([at], i) => at - seen[i][0]);
			console.log(v, "first opening", seen.length, "frames, longest", Math.round(Math.max(...gaps.filter(Number.isFinite))), "ms");
		}
		if (v > 1) await t.page.close();
		else {
			await t.page.close();
			await rest(theme);
		}
	}
}
async function rest(theme) {
	const t = await open(theme, 900);
	const { f, show } = t;
	for (const old of [false, true])
		for (const v of old ? [1] : [1, 2, 3, 4]) {
			const tag = old ? "old" : v;
			const caret = !old && v !== 3,
				retyped = !old && v === 4;
			await show({ v, old, at: "before", place: "strip" });
			const plain = await look(f);
			await f.evaluate(async () => {
				await browserWait.arrive();
				browserWait.seek(0);
			});
			const start = await look(f);
			for (const k of ["pic", "name", "point", "stem"])
				near(start[k], plain[k], 0.3, `${tag} starts where it was: ${k}`);
			start.next.forEach((y, i) => near(y, plain.next[i], 0.3, `${tag} neighbours at 0`));
			const total = await f.evaluate(
				() => document.getAnimations().find((a) => a.id === "wait-clock").effect.getTiming().duration,
			);
			for (let i = 1; i < 12; i++) {
				const at = (total * i) / 12;
				await f.evaluate((ms) => browserWait.seek(ms), at);
				const now = await look(f);
				assert.equal(now.nameShown, "1", `${tag}: the name never blinks`);
				if (!retyped) assert(now.whole === "all", `${tag}: the name stays whole`);
				// Letters come in order and stand in their final places; one caret at most.
				if (!old) {
					assert.match(now.typed, /^1*0*$/, `${tag}: in order at ${at}`);
					assert.deepEqual(now.at, start.at, `${tag}: nothing slides at ${at}`);
				}
				assert(now.carets <= (caret ? 1 : 0), `${tag}: ${now.carets} carets at ${at}`);
				now.next.forEach((y, j) => near(y, plain.next[j], 0.1, `${tag}: neighbours stay`));
				// A press lands on what is drawn there, all the way down the strip.
				const wrong = await f.evaluate(() => {
					const bad = [];
					for (const el of document.querySelectorAll(".strip-sample .ah-nsp-place:not(.ghost)"))
						for (const part of el.querySelectorAll(".ah-nsp-pic,.ah-nsp-name")) {
							const r = part.getBoundingClientRect();
							const hit = document
								.elementFromPoint(r.x + r.width / 2, r.y + Math.min(r.height / 2, 9))
								?.closest(".ah-nsp-place");
							if (r.y > 130 && r.y < 750 && hit !== el) bad.push(el.dataset.testid + " " + part.className);
						}
					return bad;
				});
				assert.deepEqual(wrong, [], `${tag} at ${at}`);
				if (i % 2) {
					// The agent goes on in the middle, and asks again in the middle of that.
					await f.evaluate(() => {
						browserWait.proceed();
						for (const a of document.getAnimations()) if (a.id.startsWith("wait-")) a.pause();
					});
					const turned = await look(f);
					for (const k of ["pic", "name", "point", "stem"])
						near(turned[k], now[k], 0.6, `${tag} turns at ${at}: ${k}`);
					turned.next.forEach((y, j) => near(y, now.next[j], 0.6, `${tag} turns: neighbours`));
					for (const k of ["typed", "whole"])
						assert.equal(turned[k], now[k], `${tag} turns at ${at}: ${k}`);
					await f.evaluate(() => {
						browserWait.again();
						for (const a of document.getAnimations()) if (a.id.startsWith("wait-")) a.pause();
					});
					const back = await look(f);
					for (const k of ["pic", "name", "point", "stem"])
						near(back[k], now[k], 0.6, `${tag} turns again at ${at}: ${k}`);
					for (const k of ["typed", "whole"])
						assert.equal(back[k], now[k], `${tag} turns again at ${at}: ${k}`);
				}
			}
			await t.finish();
			assert.deepEqual(await t.effects(), []);
			const done = await look(f);
			const push = done.next.at(-1) - plain.next.at(-1);
			assert(!done.typed.includes("0") && done.whole === "all" && !done.carets, `${tag} ends whole`);
			near(push, 0, 0.1, `${tag}: no push`);
			// The way back: the word is erased from its end and the name stays. Asked
			// again in the middle, the same letters stand and typing goes on.
			await f.evaluate(() => {
				browserWait.proceed();
				browserWait.seek(120);
			});
			const leaving = await look(f);
			if (!old) assert.match(leaving.typed, /^1+0+$/, `${tag} erases`);
			assert(leaving.whole === "all", `${tag}: the name stays on the way back`);
			await f.evaluate(() => {
				browserWait.again();
				for (const a of document.getAnimations()) if (a.id.startsWith("wait-")) a.pause();
			});
			const asked = await look(f);
			assert.equal(asked.typed, leaving.typed, `${tag} asked on the way back`);
			assert(asked.whole === "all", `${tag} asked: the name stays`);
			await t.finish();
			await f.evaluate(() => browserWait.proceed());
			await t.finish();
			const ended = await look(f);
			for (const k of ["pic", "name", "point", "stem"])
				near(ended[k], plain[k], 0.3, `${tag} is back: ${k}`);
			assert.equal(await f.locator(".ghost").count(), 0);
			// Another request in the middle: the same clock runs on.
			if (!old) {
				const same = await f.evaluate(async () => {
					await browserWait.arrive();
					const mine = () => document.getAnimations().filter((a) => a.id === "wait-clock" && a.playState === "running");
					const before = mine(), at = before[0].currentTime;
					browserWait.second();
					await new Promise((r) => setTimeout(r, 120));
					return [before.length, mine().every((a, i) => a === before[i]), before[0].currentTime > at, browserWait.state().waits[0]];
				});
				assert(same[0] >= 2 && same[1] && same[2] && same[3] === 2, `${tag} second ${same}`);
				await t.finish();
			}
			// A press in the middle opens the page at once.
			await f.evaluate(() => browserWait.arrive());
			await t.l(id("place-browser")).last().click({ force: false });
			await f.locator("#do").waitFor();
			await t.click(id("browser-close"));
		}
	// Every language keeps whole words on two lines in the strip's own width.
	for (const lang of ["fi", "en-US", "ja", "zh-CN", "zh-TW"]) {
		await show({ v: 1, lang, place: "strip", at: "other" });
		const lines = await f.evaluate(() =>
			[...document.querySelectorAll(".strip-sample [data-testid=place-browser] .ah-nsp-name")].map((n) =>
				[...n.children].map((c) => {
					const line = Number.parseFloat(getComputedStyle(n).lineHeight);
					return [Math.round(c.offsetHeight / line), c.scrollWidth <= 76];
				}),
			),
		);
		assert.deepEqual(lines, Array(6).fill([[1, true], [1, true]]), lang);
		await t.pic("lang-" + lang);
	}
	// One announcement for one wait, and none for the movement.
	await show({ v: 3, at: "before", place: "strip" });
	const said = await f.evaluate(async () => {
		const box = document.querySelector("[role=status].sr"), list = [];
		new MutationObserver(() => list.push(box.textContent)).observe(box, { childList: true, subtree: true, characterData: true });
		await browserWait.arrive();
		for (const a of document.getAnimations()) if (a.id.startsWith("wait-")) a.finish();
		await new Promise((r) => setTimeout(r, 60));
		const b = document.querySelector("[data-testid=place-browser]");
		return [list, b.getAttribute("aria-label")];
	});
	assert.deepEqual(said, [["Painon tarjous odottaa sinua selaimessa."], "Oma selain odottaa sinua"]);
	// No movement: all at once.
	await t.click("#reduce");
	await t.click("#start");
	await f.waitForFunction(() => browserWait.state().waits.length);
	assert.deepEqual(await t.effects(), []);
	await t.click("#reduce");
	await t.page.emulateMedia({ reducedMotion: "reduce" });
	await f.evaluate(() => browserWait.arrive());
	assert.deepEqual(await t.effects(), []);
	await f.evaluate(() => browserWait.proceed());
	assert.deepEqual(await t.effects(), []);
	await t.page.emulateMedia({ reducedMotion: "no-preference" });
	// Controls and keys.
	await show({ v: 1, place: "strip" });
	for (const c of ["#start", "#slow"]) await t.click(c);
	await f.waitForFunction(() => browserWait.state().waits.length);
	for (const c of ["#go", "#go", "#second", "#old", "#old", "#theme", "#theme", "#theme"]) await t.click(c);
	await t.l("#start").focus();
	await t.page.keyboard.press("4");
	await f.waitForFunction(() => browserWait.state().v === 4);
	await t.settled();
	await f.evaluate(() => browserWait.arrive());
	await t.l(id("place-browser")).last().focus();
	await t.page.keyboard.press("Enter");
	await f.locator("#do").waitFor();
	await t.page.close();
	console.log(theme, "button ok");
}

async function app(theme, width) {
	{
		const t = await open(theme, width);
		const { f, show } = t;
		const phone = width <= 800;
		const metrics = () =>
			f.evaluate(() =>
				[".ah-conversation-stream", ".ah-composer textarea", ".ah-conversation-stream .ah-turn-reply"].map((k) => {
					const b = document.querySelector(k)?.getBoundingClientRect();
					return b ? [b.x, b.y, b.width, b.height].map(Math.round) : null;
				}),
			);
		await show({ v: 1, place: "strip", w: 0 });
		await t.settled();
		await t.pic("strip");
		for (const v of [1, 2, 3, 4]) {
			await show({ v, at: "before", place: "all", w: 0 });
			const input = t.l(".ah-composer textarea");
			await input.fill("Luonnos 123");
			const before = await metrics();
			await f.evaluate(() => browserWait.arrive());
			const moving = await t.effects();
			assert.equal(moving.filter((m) => m === "wait-clock").length, phone ? 0 : 1, `${width}/${v}`);
			assert.deepEqual(await metrics(), before);
			assert(await input.evaluate((el) => document.activeElement === el));
			await t.finish();
			assert.equal(await t.l(id("browser-wait-header")).count(), 1);
			assert.equal(await f.locator(".product .sb-wait-flag .window-mark").count(), 3);
			await t.pic("app-" + v);
			await f.evaluate(() => browserWait.proceed());
			assert.deepEqual(await metrics(), before);
			await t.finish();
			assert.equal(await f.locator(".ghost").count(), 0);
			// Into the page through a half-made button (in the header on a phone),
			// the task, and back to the draft.
			await f.evaluate(() => browserWait.slow());
			await t.click(phone ? id("browser-wait-header") : id("place-browser"));
			await t.l("#do").waitFor();
			await t.click("#do");
			await t.click("#do");
			await t.click(id("browser-done"));
			await input.waitFor();
			assert.equal(await input.inputValue(), "Luonnos 123");
			await show({ v, place: "all", w: 0, at: phone ? "menu" : "fold" });
			await f.evaluate(() => browserWait.arrive());
			assert((await t.effects()).includes("wait-clock"), `rail ${width}/${v}`);
			await t.finish();
			if (v < 3) await t.pic("rail-" + v);
			await t.click(id("place-browser"));
			await t.l("#do").waitFor();
			await t.click(id("browser-close"));
		}
		for (const at of ["same", "quiet", "busy", "two", "open", "take", "finished", "back", "gone"]) {
			await show({ v: 1, at, place: "all", w: 0 });
			await f.evaluate(() => browserWait.arrive());
			await t.finish();
		}
		for (const place of ["row", "header", "all", "strip"]) {
			await t.click("#" + place);
			await t.settled();
			if (place === "row" || place === "header") await t.pic(place);
		}
		await t.page.close();
		console.log(theme, width, "ok");
	}
}
try {
	// Two pages of one browser at most, each taking the next piece of work.
	const jobs = [];
	for (const theme of only ? [only] : ["light", "dark"]) {
		if (part !== "app") jobs.push(() => button(theme));
		if (part !== "button")
			for (const width of [390, 760, 900, 1280, 1920])
				jobs.push(() => app(theme, width));
	}
	const worker = async () => {
		for (let job; (job = jobs.shift()); ) await job();
	};
	await Promise.all([worker(), worker()]);
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
