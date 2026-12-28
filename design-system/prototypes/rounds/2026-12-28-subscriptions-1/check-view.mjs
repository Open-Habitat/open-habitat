// node check-view.mjs <offline.html> <fresh capture directory>
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const errors = [];
try {
	for (const width of [390, 760, 900, 1280])
		for (const theme of ["light", "dark"]) {
			const page = await browser.newPage({
				viewport: { width, height: width === 390 ? 844 : 800 },
				reducedMotion: "reduce",
				hasTouch: width === 390,
				colorScheme: theme === "light" ? "dark" : "light",
			});
			page.setDefaultTimeout(4500);
			page.on("pageerror", (e) => errors.push(e.message));
			page.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			await page.route("**/*", (r) => {
				const url = r.request().url();
				if (url === "https://host.test/")
					return r.fulfill({
						contentType: "text/html",
						body: `<!DOCTYPE html><style>body{margin:0}iframe{display:block;width:100%;height:100vh;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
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
			const f = page.frames()[1];
			const el = (x) => f.locator(x),
				click = (x) => el(x).click(),
				state = () => f.evaluate(() => window.subscriptions.state()),
				shot = (x) =>
					page.screenshot({ path: join(out, `${width}-${theme}-${x}.png`) });
			await el("#next").waitFor();
			await f.evaluate(() => document.fonts.ready);
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			assert.equal((await state()).v, 1);
			await click("#theme");
			await click("#theme");
			for (const v of [1, 2, 3]) {
				const show = (at) =>
					f.evaluate((s) => window.subscriptions.show(s), { v, at });
				const check = async (label) => {
					const overflow = await f.evaluate(() =>
						[
							...document.querySelectorAll(
								"html,main,.sheet,.paper,.leaf,.review,.notice,.context,.ah-agent-header,.ah-composer-stack",
							),
						]
							.filter((e) => e.scrollWidth > e.clientWidth + 1)
							.map((e) => [e.className, e.scrollWidth, e.clientWidth]),
					);
					assert.deepEqual(
						overflow,
						[],
						JSON.stringify({ width, theme, v, label, overflow }),
					);
					assert.deepEqual(errors, []);
				};
				for (const at of await f.evaluate(() =>
					Object.keys(window.subscriptions.moments),
				)) {
					await show(at);
					await check(at);
					if (
						[
							"chat",
							"quota",
							"assign",
							"change",
							"wrong",
							"confirm",
							"add",
							"worker",
							"schedule",
							"personal",
							"many",
						].includes(at)
					)
						await shot(`${v}-${at}`);
				}
				await show("single");
				assert.equal(await el("#payer").count(), 0);
				const nav = async (selector) => {
					if (width <= 800) await click("[data-testid=navigation-open]");
					await click(selector);
				};
				await nav("[data-testid=account-menu-trigger]");
				await click("[role=menuitem]");
				await click("#add");
				await click("#signin");
				await el("#name").fill("Oma");
				assert.ok(await el("#next").isDisabled());
				await el("#name").fill("Kiertue");
				await click("#next");
				if (v === 1) {
					for (const i of [0, 1])
						await el(`[data-space="${i}"]`).selectOption("1");
				}
				if (v === 2) {
					for (const i of [0, 1]) await click(`[data-move="${i}"]`);
				}
				if (v === 3) {
					await click('[data-id="0"]');
					await click('button:text-is("Edellinen työtila")');
					for (const i of [1, 1, 0]) await click(`[data-id="${i}"]`);
				} else await click("#review");
				await click("#save");
				assert.deepEqual((await state()).owners, [1, 1, 0]);
				assert.match(await el("#payer").innerText(), /Kiertue/);
				await click("#worker");
				assert.match(await el(".sheet").innerText(), /ei ole tiedossa/);
				await click("#back");
				await click("#schedule");
				await click("#resume");
				await click("#restart");
				assert.equal((await state()).paused, false);
				await show("chat");
				await click("#payer");
				await click("#manage");
				if (v === 2) await click('[data-edit="0"]');
				await click('[data-id="0"]');
				await click("#preview");
				assert.equal((await state()).owners[0], 1);
				await click('button:text-is("Peruuta")');
				assert.equal((await state()).owners[0], 1);
				await show("confirm");
				await click("#approve");
				assert.equal(await el("[data-testid=message-input]").count(), 0);
				await click("#fresh");
				assert.equal((await state()).owners[0], 0);
				assert.doesNotMatch(await el("main").innerText(), /Säästät/);
				await click('button:text-is("Lue aiempi keskustelu")');
				await click("#fresh");
				await click("#worker");
				assert.match(await el(".sheet").innerText(), /Lava/);
				await click('button:text-is("Avaa keskustelu")');
				await show("chat");
				await f.evaluate(() => window.subscriptions.set({ page: "model" }));
				await click(".leaf button[aria-pressed=false]");
				assert.equal((await state()).owners[0], 1);
				await show("quota");
				const input = el("[data-testid=message-input]");
				const draft = (await state()).draft;
				assert.equal(await input.inputValue(), draft);
				await input.press("Enter");
				assert.equal((await state()).sent.length, 0);
				await click("#payer");
				assert.equal(await el("#manage").count(), 0);
				await click("#back");
				await nav('a[href="/c/2"]');
				assert.match(await el("#payer").innerText(), /Oma/);
				assert.equal(await input.inputValue(), "");
				await nav('a[href="/c/0"]');
				assert.equal(await input.inputValue(), draft);
				await show("expired");
				await click("#renew");
				await click("#wrong");
				assert.equal((await state()).fault, "expired");
				await click("#right");
				assert.equal(await input.inputValue(), draft);
				await input.press("Enter");
				assert.deepEqual((await state()).sent, [draft]);
				for (const at of ["create", "clone"]) {
					await show(at);
					await click("#create");
					assert.ok(await el("#finish").isDisabled());
					await click('[data-id="1"]');
					await click("#finish");
					assert.equal((await state()).owners[3], 1);
					await check(at);
				}
				await nav("[data-testid=place-spaces]");
				await click('button:text-is("Uusi työtila")');
				await click("#back");
				await nav("[data-testid=place-spaces]");
				await click('button:text-is("Kloonaa lipunmyynti")');
				await click("#back");
				await nav("[data-testid=place-schedules]");
				await click("#back");
				await check("end");
				console.log(width, theme, v, "ok");
			}
			await page.close();
		}
} finally {
	await browser.close();
}
