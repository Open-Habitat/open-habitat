// node check-view.mjs <offline.html> <pictures> [quick]
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out, quick] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const errors = [];
try {
	// Two pages of one browser: each theme has its own context and pictures.
	const run = async (theme) => {
		const page = await browser.newPage({
			viewport: { width: 900, height: 844 },
			colorScheme: theme === "dark" ? "light" : "dark",
		});
		page.setDefaultTimeout(5000);
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.route("**/*", (route) => {
			const url = route.request().url();
			if (url === "https://host.test/")
				return route.fulfill({
					contentType: "text/html",
					body: `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
				});
			if (url === self + "offline.html")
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
		const l = (sel) => f.locator(sel),
			click = (sel) => l(sel).first().click(),
			test = (id) => `[data-testid=${id}]`;
		const show = (v, at, w = 0) =>
			f.evaluate((opts) => window.browserWait.show(opts), { v, at, w, theme });
		const state = () => f.evaluate(() => window.browserWait.state());
		const pic = async (name) => {
			await f.evaluate(() =>
				Promise.all(
					document
						.getAnimations()
						.filter((a) => a.id.startsWith("wait-"))
						.map((a) => a.finished),
				),
			);
			return page.screenshot({ path: join(out, `${theme}-${name}.png`) });
		};
		await l(".product").waitFor();
		assert.equal(await l("html").getAttribute("data-theme"), theme);
		assert.equal(await l("iframe").count(), 0);
		const effects = () =>
			f.evaluate(() =>
				document
					.getAnimations()
					.filter((a) => a.id.startsWith("wait-"))
					.map((a) => a.id),
			);
		const ready = () =>
			f.waitForFunction(() => window.browserWait.state().waits.length);
		const metrics = () =>
			f.evaluate(() =>
				[
					".ah-conversation-stream",
					".ah-composer textarea",
					".ah-conversation-stream .ah-user-content",
					".ah-conversation-stream .ah-turn-reply",
				].map((k) => {
					const b = document.querySelector(k)?.getBoundingClientRect();
					return b ? [b.x, b.y, b.width, b.height].map(Math.round) : null;
				}),
			);
		const settle = () =>
			f.evaluate(async () => {
				await Promise.all(
					document
						.getAnimations()
						.filter((a) => a.id.startsWith("wait-"))
						.map((a) => a.finished),
				);
				await new Promise(requestAnimationFrame);
			});
		const fastEnd = () =>
			f.evaluate(async () => {
				for (const a of document.getAnimations())
					if (a.id.startsWith("wait-")) a.finish();
				await new Promise(requestAnimationFrame);
				await new Promise(requestAnimationFrame);
			});
		for (const width of quick ? [390, 900] : [390, 760, 900, 1280, 1920]) {
			await page.setViewportSize({ width, height: 844 });
			for (const v of [1, 2, 3, 4]) {
				const id = ["", "wait-stem", "wait-blind", "wait-disc", "wait-hand"][v];
				await show(v, "before");
				const input = l(".ah-composer textarea");
				await input.fill("Luonnos 123");
				const before = await metrics();
				await f.evaluate(() => browserWait.arrive());
				const moving = await effects();
				assert.equal(
					moving.filter((m) => m === id).length,
					width <= 800 ? 0 : 1,
					width + " / " + v + " " + moving,
				);
				assert.equal(
					moving.filter((m) => m === "wait-slide").length,
					width <= 800 ? 1 : 2,
				);
				assert.deepEqual(await metrics(), before);
				assert(await input.evaluate((el) => document.activeElement === el));
				if (width === 900 && theme === "light") {
					const frames = await f.evaluate(async (id) => {
						const active = document
							.getAnimations()
							.filter((a) => a.id.startsWith("wait-"));
						const frames = [];
						while (active.some((a) => a.playState === "running")) {
							await new Promise(requestAnimationFrame);
							frames.push([
								Math.round(Math.max(...active.map((a) => a.currentTime))),
								...active
									.filter((a) => [id, "wait-slide"].includes(a.id))
									.map((a) => {
										const n = a.effect.target;
										const css = getComputedStyle(n);
										return [css.clipPath, css.transform, css.opacity];
									}),
							]);
						}
						return frames;
					}, id);
					console.log(
						v,
						"real time",
						frames.length,
						frames[Math.floor(frames.length / 3)],
					);
					assert(frames.length >= 4);
					for (const ms of [0, 170, 230, 290, 350, 440]) {
						if (ms === 0)
							await f.evaluate(async () => {
								await browserWait.arrive();
								browserWait.seek(0);
							});
						else await f.evaluate((t) => browserWait.seek(t), ms);
						await page.screenshot({
							path: join(out, `movement-${v}-${ms}.png`),
							clip: { x: 0, y: 124, width: 900, height: 325 },
						});
					}
					await fastEnd();
				} else await fastEnd();
				assert.equal(await input.inputValue(), "Luonnos 123");
				assert.equal(await l(test("browser-wait-header")).count(), 1);
				assert.equal(
					await l(
						test("rail-yours") + " " + test("agent-item-1") + " .sb-wait-flag",
					).count(),
					1,
				);
				assert.equal(await l(".sb-wait-flag .window-mark").count(), 3);
				await pic(width + "-" + v);
				await f.evaluate(() => browserWait.proceed());
				assert.deepEqual(await metrics(), before);
				assert((await effects()).includes("wait-leave"));
				await fastEnd();
				assert.equal(await l(".ghost").count(), 0);
				await f.evaluate(() => browserWait.slow());
				assert(
					await f.evaluate(() =>
						document
							.getAnimations()
							.some(
								(a) =>
									a.id.startsWith("wait-") &&
									a.effect.getTiming().duration >= 1200,
							),
					),
				);
				// The final control can be pressed even under a still-invisible picture.
				await click(test("browser-wait-header"));
				await l("#do").waitFor();
				await click("#do");
				await click("#do");
				await click(test("browser-done"));
				await l(".ah-composer textarea").waitFor();
				assert.equal((await state()).page, 0);
				assert.equal(await input.inputValue(), "Luonnos 123");
			}
			await show(1, "other");
			await click("#second");
			assert.deepEqual((await state()).waits, [2]);
			await fastEnd();
			assert.equal(
				await l(test("rail-yours") + " " + test("agent-item-2")).count(),
				1,
			);
			await click("#go");
			await fastEnd();
			await show(2, "open");
			await f.evaluate(() => browserWait.arrive());
			await pic(width + "-open");
			await click("#do");
			await click(test("browser-done"));
			await show(4, width <= 800 ? "menu" : "fold");
			await f.evaluate(() => browserWait.arrive());
			await pic(width + "-rail");
			await click(test("place-browser"));
			await l("#do").waitFor();
			await click(test("browser-close"));
			await show(1, "other");
			await click("#now");
			await ready();
			assert.equal(await l(".sb-wait-flag .window-mark").count(), 0);
			assert.deepEqual(await effects(), []);
			await click("#now");
			await ready();
			await click("#reduce");
			await click("#start");
			await ready();
			assert.deepEqual(await effects(), []);
			await click("#reduce");
			assert.deepEqual(errors, []);
			console.log(theme, width, "ok");
		}
		for (const width of [390, 900]) {
			await page.setViewportSize({ width, height: 844 });
			for (const at of [
				"same",
				"quiet",
				"busy",
				"two",
				"before",
				"gone",
				"take",
				"finished",
				"back",
			]) {
				await show(1, at);
				if (["same", "quiet", "busy"].includes(at)) {
					const initial = await metrics();
					await f.evaluate(() => browserWait.arrive());
					await pic(width + "-" + at);
					assert.deepEqual(await metrics(), initial, at + " " + width);
				}
			}
			await show(1, "other");
			for (const place of ["strip", "row", "header", "all"]) {
				await click("#" + place);
				await ready();
				await pic(width + "-" + place);
				if (place !== "all") {
					const sel = {
						strip: test("place-browser"),
						row: test("row-browser"),
						header: test("browser-wait-header"),
					}[place];
					const b = await l(sel).first().boundingBox();
					assert(
						b &&
							b.x >= 0 &&
							b.x + b.width <= width &&
							b.y > 0 &&
							b.y + b.height < 844,
						place + " " + JSON.stringify(b),
					);
				}
			}
			await click("#slow");
			await ready();
			await click("#go");
			await fastEnd();
			await click("#theme");
			await click("#theme");
			await l("#width").selectOption("1280");
			await ready();
			await l("#case").selectOption("quiet");
			await ready();
			await l("#width").selectOption("900");
			await ready();
			await click("#row");
			await ready();
			await fastEnd();
			await click(test("agent-item-1") + " a");
			await l("#do").waitFor();
			assert.equal((await state()).current, 1);
			await click(test("browser-close"));
			await show(1, "other");
			await l(test("browser-wait-header")).focus();
			await page.keyboard.press("Enter");
			await l("#do").waitFor();
			await click(test("browser-close"));
			await show(1, "before");
			await l("#start").focus();
			await page.keyboard.press("2");
			await ready();
			assert.equal((await state()).v, 2);
			await page.keyboard.press("r");
			await f.waitForFunction(
				() => window.browserWait.state().waits.length === 0,
			);
			await ready();
			await settle();
			await page.emulateMedia({ reducedMotion: "reduce" });
			await f.evaluate(() => browserWait.arrive());
			assert.deepEqual(await effects(), []);
			await page.emulateMedia({ reducedMotion: "no-preference" });
		}

		for (const v of [1, 2, 3, 4]) {
			await show(v, "other");
			await click("#icon");
			await ready();
			await pic("icon-" + v);
			await click("#go");
			await settle();
			await click("#slow");
			await ready();
			await fastEnd();
			assert.deepEqual(
				await l(".sizes svg.window-mark").evaluateAll((els) =>
					els.map((e) => e.getBoundingClientRect().width),
				),
				[16, 112, 20, 140],
			);
			if (theme === "light") {
				await click("#theme");
				await pic("contrast-" + v);
			}
			await click("#all");
			await ready();
		}
		await page.close();
	};
	await Promise.all((quick ? ["light"] : ["light", "dark"]).map(run));
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
