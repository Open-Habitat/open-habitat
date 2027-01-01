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
						.filter((a) =>
							["knock", "flag", "unfold"].includes(a.animationName),
						)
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
			for (const v of [1, 2, 3]) {
				await show(v, "other");
				const moving = await f.evaluate(() =>
					document.getAnimations().map((a) => a.animationName),
				);
				assert(
					moving.includes(["", "knock", "unfold", "flag"][v]),
					`${width} / ${v}: ${moving}`,
				);
				await pic(`${width}-${v}`);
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
				await f.evaluate(() => window.browserWait.arrive());
				await l(door).waitFor();
				assert(await field.evaluate((e) => document.activeElement === e));
				await click(door);
				await click("#take");
				await click("#do");
				await click(test("browser-done"));
				assert.equal(await field.inputValue(), "Keskeneräinen");
				assert.deepEqual((await state()).waits, []);
				await show(v, "two");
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
				assert.equal(await l(".knock").count(), 0);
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
			await click(".proto-picker-replay");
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
			for (const v of [1, 2, 3]) {
				for (const at of Object.keys(
					await f.evaluate(() => window.browserWait.cases),
				)) {
					await show(v, at);
					assert.equal(
						await f.evaluate(
							() =>
								document
									.getAnimations()
									.filter((a) =>
										["knock", "flag", "unfold"].includes(a.animationName),
									).length,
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
