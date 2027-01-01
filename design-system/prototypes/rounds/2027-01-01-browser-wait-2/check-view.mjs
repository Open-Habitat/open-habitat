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
	for (const theme of quick ? ["light"] : ["light", "dark"]) {
		const page = await browser.newPage({
			viewport: { width: 900, height: 844 },
			colorScheme: theme === "dark" ? "light" : "dark",
		});
		page.setDefaultTimeout(3000);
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
		for (const width of [390, 760, 900, 1280, 1920]) {
			await page.setViewportSize({ width, height: 844 });
			const phone = width <= 800,
				door = phone ? "[data-door]" : test("place-browser");
			const effects = () =>
				f.evaluate(() =>
					document
						.getAnimations()
						.filter((a) => a.id.startsWith("wait-"))
						.map((a) => a.id),
				);
			for (const v of [1, 2, 3, 4]) {
				await show(v, "other");
				const moving = await effects();
				const id = ["", "wait-swing", "wait-edge", "wait-swing", "wait-near"][
					v
				];
				assert.equal(
					moving.filter((m) => m === id).length,
					phone || v === 4 ? 1 : 3,
					`${width} / ${v}: ${moving}`,
				);
				if (width === 900 && theme === "light") {
					const frames = await f.evaluate(async () => {
						const frames = [];
						const active = document
							.getAnimations()
							.filter((a) => a.id.startsWith("wait-"));
						const nodes = [
							".knock",
							".sb-rowmark[data-state=ask]",
							".door",
						].map((sel) => document.querySelector(sel));
						while (active.some((a) => a.playState === "running")) {
							await new Promise(requestAnimationFrame);
							frames.push([
								Math.round(Math.max(...active.map((a) => a.currentTime))),
								...nodes.map((node) => {
									const flag = node.closest(".ah-nsp-place") ?? node;
									return [
										getComputedStyle(flag).transform,
										getComputedStyle(node.querySelector("svg")).transform,
										getComputedStyle(flag).boxShadow,
									];
								}),
							]);
						}
						return frames;
					});
					console.log(
						v,
						frames
							.filter((_, i) => i % 5 === 0)
							.map(([time, ...nodes]) =>
								[
									time,
									...nodes.map(([t, r, b]) =>
										t !== "none"
											? t.split(", ").at(-2)
											: r !== "none"
												? Number(r.split(", ")[1]).toFixed(2)
												: b === "none"
													? "-"
													: b.split(") ")[1]?.split(" ")[0],
									),
								].join(" "),
							)
							.join("\n"),
					);
				}
				await pic(`${width}-${v}`);
				if (width === 900 && theme === "light") {
					const b = await l(".door").boundingBox();
					await click("#start");
					// Capture the header at real speed. In Viesti it is last.
					await page.waitForTimeout(v === 3 ? 825 : 385);
					for (let i = 0; i < 13; i++)
						await page.screenshot({
							path: join(out, `frame-${v}-${String(i).padStart(2, "0")}.png`),
							clip: {
								x: b.x - 12,
								y: b.y - 5,
								width: b.width + 24,
								height: b.height + 10,
							},
						});
				}
				assert(await l(door).isVisible(), `${width}/${v}`);
				if (v === 3) {
					assert(
						await l("[data-door]").evaluate(
							(el) => el.scrollWidth <= el.clientWidth + 1,
						),
						`clipped header at ${width}`,
					);
				}
				if (quick) continue;
				await show(v, "before");
				const field = l(".ah-composer textarea").first();
				await field.fill("Keskeneräinen");
				const stream = l(".ah-conversation-stream").first();
				const streamBox = await stream.boundingBox();
				const position = await field.boundingBox();
				await f.evaluate(() => window.browserWait.arrive());
				await l("[data-door]").waitFor();
				assert.deepEqual(await field.boundingBox(), position);
				assert.deepEqual(await stream.boundingBox(), streamBox);
				assert(await field.evaluate((e) => document.activeElement === e));
				await click(door);
				await click("#take");
				await click("#do");
				await click(test("browser-done"));
				assert.equal(await field.inputValue(), "Keskeneräinen");
				assert.deepEqual((await state()).waits, []);
				await show(v, "other");
				await click("#second");
				assert.deepEqual((await state()).waits, [1, 2]);
				assert.equal(
					(await effects()).filter((m) => m === id).length,
					phone || v === 4 ? 1 : v === 3 ? 3 : 2,
				);
				await click("#slow");
				assert((await state()).slow);
				assert(
					await f.evaluate(() =>
						document
							.getAnimations()
							.some((a) => a.id.startsWith("wait-") && a.playbackRate === 0.25),
					),
				);
				await click("#start");
				assert(!(await state()).slow);
				await click(door);
				assert.equal((await state()).page, 1);
				await click(".another");
				assert.equal((await state()).page, 2);
				await click("#take");
				await click("#do");
				await click(test("browser-done"));
				assert.deepEqual((await state()).waits, [1]);
				await click(door);
				await click(test("browser-close"));
				await click("#go");
				assert.deepEqual((await state()).waits, []);
				await show(v, "same");
				await pic(`${width}-${v}-same`);
				await click(test("browser-card-toggle"));
				await click(test("browser-card-toggle"));
				await click(test("browser-card-look"));
				await click(test("browser-close"));
				await click(test("browser-card-take"));
				await click("#do");
				await click(test("browser-done"));
				await show(v, "open");
				assert(
					await l(".here").evaluate((el) =>
						el
							.getAnimations({ subtree: true })
							.some((a) => a.id.startsWith("wait-")),
					),
				);
				await pic(`${width}-${v}-open`);
				await click("#go");
				assert.equal(await l("#take").count(), 0);
				await show(v, "ring");
				await pic(`${width}-${v}-ring`);
				await show(v, "hour");
				assert.equal(
					await l(".knock").evaluate(
						(el) => getComputedStyle(el).animationName,
					),
					"none",
				);
				await click("#now");
				assert.deepEqual(await effects(), []);
				await click("#start");
				assert.deepEqual([...new Set(await effects())], ["wait-land"]);
				await click("#now");
				if (phone) {
					await click(test("navigation-open"));
					await click(test("place-browser"));
					await click(test("browser-close"));
				} else {
					await l(test("place-schedules")).focus();
					await page.keyboard.press("ArrowDown");
					assert(await l(door).evaluate((el) => el.matches(":focus-visible")));
					await page.keyboard.press("Enter");
					await click(test("browser-close"));
				}
				assert.deepEqual(errors, []);
			}
		}
		await page.setViewportSize({ width: 900, height: 820 });
		for (const w of [390, 760, 900, 1280, 1920]) {
			await show(3, "two", w);
			await pic(`scaled-${w}`);
			if (!quick) await click(w <= 800 ? "[data-door]" : test("place-browser"));
		}
		if (!quick) {
			await show(3, "two");
			await click('a[href="/c/2"]');
			assert.equal((await state()).page, 2);
			await page.setViewportSize({ width: 1280, height: 844 });
			await show(1, "other");
			for (const id of [
				"place-spaces",
				"place-shares",
				"place-schedules",
				"place-search",
				"place-resources",
				"place-server",
				"new-conversation-plus",
				"header-details",
				"header-details",
				"account-menu-trigger",
			])
				await click(test(id));
			await page.keyboard.press("Escape");
			await click(".ah-editor-toggle");
			await click(".ah-terminal-toggle");
			await page.setViewportSize({ width: 900, height: 820 });
			await show(2, "other");
			await click("#theme");
			await click("#theme");
			await click("#reduce");
			await click("#start");
			await click("#go");
			await click("#start");
			await click("#reduce");
			await click(test("close-navigation"));
			await click(test("navigation-open") + ":visible");
			await click(test("rail-quiet-fold"));
			await click(test("rail-quiet-fold"));
			await click('a[href="/c/1"]');
			assert.equal((await state()).current, 1);
			await l("#width").selectOption("390");
			await l("#case").selectOption("open");
			await click(test("browser-more"));
			await page.keyboard.press("Escape");
			await click(test("browser-close"));
			await l("#width").selectOption("0");
			await show(1, "before");
			await click("#start");
			await click(test("place-browser"));
			await click("#take");
			await click(test("browser-more"));
			await click(test("browser-menu-give-keep"));
			await click(test("browser-close"));
			await show(1, "open");
			await click(test("browser-more"));
			await click(test("browser-menu-take"));
			await click(test("browser-done"));
			await show(1, "other");
			await click(test("place-browser"));
			await click(test("browser-more"));
			await click(test("browser-stop"));
			await show(1, "other");
			await l(".ah-composer textarea").first().fill("Luonnos");
			await click(".proto-picker-replay");
			await page.keyboard.press("r");
			await f.waitForFunction(() => window.browserWait.state().pulse >= 3);
			assert.equal(
				await l(".ah-composer textarea").first().inputValue(),
				"Luonnos",
			);
			await page.keyboard.press("2");
			await l('[data-v="2"]').waitFor();
			await page.keyboard.press("ArrowRight");
			await l('[data-v="3"]').waitFor();
			await show(2, "other");
			await l(".ah-composer textarea").first().fill("Viesti");
			await page.keyboard.press("Enter");
			assert.deepEqual((await state()).sent[0], ["Viesti"]);
			await show(3, "open");
			await click("#go");
			await click("#start");
			assert(await l("#take").isVisible());
			for (const id of ["cut", "copy", "paste"]) {
				await click(test("browser-more"));
				await click(test("browser-menu-" + id));
			}
			await show(1, "take", 390);
			await click(test("browser-keys"));
			await click(test("browser-done"));
			await show(3, "same", 390);
			await click(test("conversation-menu"));
			await page.keyboard.press("Escape");
			await click(test("new-conversation-plus-phone"));
			await show(2, "same");
			await click(test("browser-card-take"));
			await click(test("browser-card-give-back"));
			await show(3, "back");
			await click(test("browser-card-open"));
			await click(test("browser-close"));
			await page.emulateMedia({ reducedMotion: "reduce" });
			await show(1, "other", 390);
			await click("#slow");
			assert(await l(".door").isVisible());
			assert(
				!(await f.evaluate(() =>
					document.getAnimations().some((a) => a.id.startsWith("wait-")),
				)),
			);
			for (const v of [1, 2, 3, 4]) {
				for (const at of Object.keys(
					await f.evaluate(() => window.browserWait.cases),
				)) {
					await show(v, at);
					assert.equal(
						await f.evaluate(
							() =>
								document.getAnimations().filter((a) => a.id.startsWith("wait-"))
									.length,
						),
						0,
					);
				}
			}
		}
		await page.close();
		assert.deepEqual(errors, []);
		console.log(`${theme}: ok`);
	}
} finally {
	await browser.close();
}
