// Run with the built offline.html and a fresh capture directory.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const html = readFileSync(file, "utf8");
const { chromium } = requireWeb("playwright");
const browser = await chromium.launch();
const self = "http://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors http://host.test`;
try {
	for (const width of [760, 900, 1280, 390])
		for (const theme of ["light", "dark"]) {
			const page = await browser.newPage({
				viewport: { width, height: width === 390 ? 844 : 800 },
				reducedMotion: "reduce",
				hasTouch: width === 390,
			});
			page.setDefaultTimeout(4000);
			const errors = [];
			page.on("pageerror", (e) => errors.push(e.message));
			page.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			await page.route("**/*", (r) => {
				const url = r.request().url();
				if (url === "http://host.test/")
					return r.fulfill({
						contentType: "text/html",
						body: `<style>body{margin:0}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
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
			await page.goto("http://host.test/");
			const frame = page.frames()[1];
			const el = (s) => frame.locator(s);
			const press = (s) => el(s).click();
			const moment = async (value) => {
				await el("select").selectOption(value);
				await el(".visit").first().waitFor({ state: "attached" });
			};
			const shot = async (label) => {
				assert.deepEqual(
					await frame.evaluate(() =>
						[
							...document.querySelectorAll(
								"html,.review,.journey,.thread,.sb-pane,.sb-card,.ah-cbox",
							),
						]
							.filter((e) => e.scrollWidth > e.clientWidth + 1)
							.map((e) => e.className),
					),
					[],
					label,
				);
				await page.screenshot({
					path: join(out, `${width}-${theme}-${label}.png`),
				});
			};
			await el(".journey").waitFor();
			assert.equal(
				await frame.evaluate(() => document.documentElement.dataset.theme),
				theme,
			);
			assert.equal(await el("iframe").count(), 0);
			await press(".review button:last-child");
			await press(".review button:last-child");
			for (let d = 1; d <= 3; d++) {
				await el(".proto-picker-item")
					.nth(d - 1)
					.click();
				await el(`[data-dir="${d}"]`).waitFor();
				await moment("open");
				await shot(`${d}-open`);
				await el("select").selectOption("start");
				assert.equal(await el(".visit").count(), 0);
				await press("#next");
				await press("[data-testid=browser-card-look]");
				await press(".chrome article");
				await press("[data-testid=browser-mid-cancel]");
				await press(".chrome article");
				await press("[data-testid=browser-take-now]");
				await press(".close-panel");
				await press("#next");
				assert.equal(await el("[data-surface-state=attention]").count(), 0);
				await press(".ah-tc-toggle");
				await el(".sb-card-detail").waitFor();
				assert.equal(await el(".sb-pane").count(), 0);
				await press(".ah-tc-toggle");
				for (let i = 0; i < 3; i++) await press("#next");
				await shot(`${d}-later`);
				assert.ok(
					await el(".visit").evaluate(
						(e) =>
							e.getBoundingClientRect().bottom <=
							e.closest(".thread").getBoundingClientRect().top,
					),
					`card still visible: ${width}`,
				);
				assert.equal(await el(".send .return").count(), d === 3 ? 1 : 0);
				await press(".return");
				await el(".sb-pane").waitFor();
				assert.match(await el(".chrome").innerText(), /17.45/);
				await shot(`${d}-panel`);
				await press(".close-panel");
				for (const [m, label, site] of [
					["closed", "Avaa selain", "Uusi välilehti"],
					["stopped", "Käynnistä selain", "Uusi välilehti"],
					["moved", "Avaa selain", "Retkisää"],
					["other", "Katso selainta", "Lukulista"],
				]) {
					await moment(m);
					assert.equal((await el(".return").innerText()).trim(), label);
					await press(".return");
					assert.ok((await el(".chrome").innerText()).includes(site));
					if (m === "other") {
						await press(".chrome article");
						await press("[data-testid=browser-take-after]");
						await el(".sb-frame[data-control=person]").waitFor();
					}
					await press(".close-panel");
				}
				await moment("five");
				await shot(`${d}-five`);
				assert.ok(
					await el(".visit")
						.last()
						.evaluate(
							(e) =>
								e.getBoundingClientRect().bottom <=
								e.closest(".thread").getBoundingClientRect().bottom + 1,
						),
					"newest visit cropped",
				);
				assert.equal(await el(".return").count(), d === 1 ? 5 : 1);
				if (d === 1)
					for (let i = 0; i < 5; i++) {
						await el(".return").nth(i).click();
						assert.equal(
							await el(".tabs button").nth(i).getAttribute("aria-pressed"),
							"true",
						);
						await el(".tabs button")
							.nth((i + 1) % 5)
							.click();
						await press(".close-panel");
					}
				await moment("off");
				assert.equal(await el(".return").count(), 0);
				await press(".ah-tc-toggle");
				await moment("guest");
				assert.equal(await el(".return,.sb-card button").count(), 0);
				await moment("panel");
				assert.equal(await el(".return").count(), 0);
				await press(".close-panel");
				await moment("phone");
				await press(".return");
				assert.equal(await el(".talk").isVisible(), false);
				await press(".close-panel");
				await moment("login");
				await press("[data-testid=browser-card-look]");
				await press(".close-panel");
				await press("[data-testid=browser-card-take]");
				await shot(`${d}-login`);
				if (width > 390) {
					await press("[data-testid=browser-card-give-back]");
					await press("[data-testid=browser-card-take]");
					await press("[data-testid=browser-card-open]");
				}
				await press(".login");
				await press(".close-panel");
				await el(".return").waitFor();
				await press("#next");
				await moment("open");
				await el("[data-testid=message-copy]").first().click();
				await el("textarea").fill("Näytä selain");
				await press(".send button:last-child");
				await frame
					.getByRole("button", { name: "Näytä selain", exact: true })
					.click();
				await press(".close-panel");
				assert.deepEqual(errors, []);
			}
			await page.close();
			console.log(width, theme, "ok");
		}
} finally {
	await browser.close();
}
