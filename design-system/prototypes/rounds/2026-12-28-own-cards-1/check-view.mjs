// node check-view.mjs <offline.html> <capture directory>
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out] = process.argv.slice(2),
	html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const errors = [];
try {
	for (const width of [900, 390, 760, 1280])
		for (const theme of ["light", "dark"]) {
			const page = await browser.newPage({
				viewport: { width, height: width === 390 ? 844 : 800 },
				reducedMotion: "reduce",
				hasTouch: width === 390,
				colorScheme: theme === "dark" ? "light" : "dark",
			});
			page.setDefaultTimeout(4000);
			page.on("pageerror", (e) => errors.push(e.message));
			page.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			await page.route("**/*", (r) => {
				const url = r.request().url();
				if (url === "https://host.test/")
					return r.fulfill({
						contentType: "text/html",
						body: `<!doctype html><style>html,body{height:100%;margin:0}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
					});
				if (url === self + "offline.html")
					return r.fulfill({
						contentType: "text/html",
						body: html,
						headers: { "content-security-policy": csp },
					});
				errors.push(url);
				return r.abort();
			});
			await page.goto("https://host.test/");
			const f = page.frames()[1],
				el = (s) => f.locator(s),
				click = (s) => el(s).click(),
				state = () => f.evaluate(() => window.ownCards.state());
			await el('[data-v="1"][data-at=ask]').waitFor();
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			await f.evaluate(() => document.fonts.ready);
			for (const v of [1, 2, 3]) {
				console.log(width, theme, v);
				const show = (at) =>
					f.evaluate((arg) => window.ownCards.show(arg), { v, at });
				const shot = (at) =>
					page.screenshot({
						path: join(out, `${width}-${theme}-${v}-${at}.png`),
					});
				for (const at of await f.evaluate(() =>
					Object.keys(window.ownCards.moments),
				)) {
					await show(at);
					if (await el("[data-testid=send]").count()) {
						const send = await el("[data-testid=send]").boundingBox();
						assert.ok(
							send && send.y + send.height <= page.viewportSize().height,
							JSON.stringify({ width, v, at, send }),
						);
					}
					const overflow = await f.evaluate(() =>
						[
							...document.querySelectorAll(
								"html,main,.own,.review,.ah-conversation-stream,.inner,.ah-composer-stack",
							),
						]
							.filter((e) => e.scrollWidth > e.clientWidth + 1)
							.map((e) => [e.className, e.scrollWidth, e.clientWidth]),
					);
					assert.deepEqual(overflow, [], at + JSON.stringify(overflow));
					if (
						["ask", "preview", "pinned", "ten", "imitation", "remove"].includes(
							at,
						)
					)
						await shot(at);
					if (
						[
							"old",
							"broken",
							"missing",
							"stopped",
							"deleted",
							"imitation",
						].includes(at)
					) {
						assert.ok(await el(".reason").isVisible());
						assert.equal(
							await el(".reading .spark").count(),
							["old", "stopped", "deleted"].includes(at) ? 1 : 0,
						);
						if (["stopped", "deleted"].includes(at)) {
							await click('[data-card="1"] .manage');
							await click("#schedule");
							assert.equal(await el(".reason").count(), 0);
						}
					}
					if (v === 3 && ["pinned", "ten"].includes(at)) {
						assert.equal(
							await el(".ncp-draft-tools").evaluate(
								(e) => e.scrollHeight <= e.clientHeight + 1,
							),
							true,
							`workspace choices clipped ${width} ${at}`,
						);
						await click(".own-start > details summary");
						assert.ok(await el(".ah-workspace-intro").isVisible());
						await click(".own-start > details summary");
					}
					if (at === "ten") {
						if (v === 1) {
							if (width > 800) {
								assert.equal(await el("[data-open]").count(), 3);
								await click("#more-cards");
							}
							await click(
								width <= 800 ? ".tabs button:last-child" : '[data-open="9"]',
							);
						} else await el('[data-card="9"]').scrollIntoViewIfNeeded();
						assert.equal(await el('[data-card="9"]').count(), 1);
					}
					if (at === "blocked") {
						assert.equal(await el("article.own,#pin,#see").count(), 0);
						assert.match(await el(".thread").innerText(), /Ylläpitäjä/);
					}
				}
				if (v === 2) {
					await show("ask");
					if (width <= 800) await click("[data-testid=navigation-open]");
					await click("[data-testid=mine]");
					assert.equal((await state()).page, "cards");
					await click("[data-testid=place-close]");
					assert.equal((await state()).page, "talk");
				}
				await show("empty");
				await click(".inner summary");
				await click("#example");
				await click("[data-testid=send]");
				await click("#reject");
				assert.deepEqual((await state()).order, []);
				await show("ask");
				await click("[data-testid=send]");
				await click("#pin");
				assert.deepEqual((await state()).order, [0, 1, 2]);
				await click('[data-card="0"] .manage');
				await click("#edit");
				await click("[data-testid=send]");
				assert.equal((await state()).changed, true);
				await click("#move");
				await click("[data-testid=send]");
				assert.equal((await state()).accepted, false);
				await click("#reject");
				assert.deepEqual((await state()).order, [0, 1, 2]);
				await show("rename");
				await click("#accept");
				assert.deepEqual((await state()).order, [1, 0, 2]);
				await el('[data-card="0"] .manage').focus();
				await page.keyboard.press("Enter");
				if (v === 2) {
					await click('[data-card="0"] [aria-label="Siirrä aiemmaksi"]');
					assert.equal((await state()).order[0], 0);
				}
				await click("#delete");
				await click("#remove");
				assert.ok((await state()).paused.includes(0));
				await click(".restore");
				await click("#schedule");
				assert.deepEqual((await state()).paused, []);
				await click('[data-card="0"] .question');
				assert.match((await state()).draft, /Mihin vastaan/);
				assert.equal((await state()).message, "");
				await click("[data-testid=send]");
				assert.match((await state()).reply, /toimitus/);
				if (width <= 800) await click("[data-testid=navigation-open]");
				await click("[data-testid=schedules]");
				await el(".inspect").first().click();
				assert.ok((await state()).manage);
				assert.deepEqual(errors, []);
			}
			await page.close();
		}
} finally {
	await browser.close();
}
