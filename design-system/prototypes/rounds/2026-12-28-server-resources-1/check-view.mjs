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
	for (const width of [760, 900, 1280, 390])
		for (const theme of ["light", "dark"]) {
			const page = await browser.newPage({
				viewport: { width, height: width === 390 ? 844 : 800 },
				reducedMotion: "reduce",
				hasTouch: width === 390,
				colorScheme: theme === "dark" ? "light" : "dark",
			});
			page.setDefaultTimeout(5000);
			page.on("pageerror", (e) => errors.push(e.message));
			page.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			await page.route("**/*", (r) => {
				const url = r.request().url();
				if (url === "https://host.test/")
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
			await page.goto("https://host.test/");
			const f = page.frames()[1],
				el = (s) => f.locator(s),
				click = (s) => el(s).click();
			await el('[data-v="1"][data-at=low]').waitFor();
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			assert.ok(
				await f.evaluate(
					() =>
						document.querySelector(".proto-picker").getBoundingClientRect()
							.bottom <=
						document.querySelector(".product").getBoundingClientRect().top + 1,
				),
			);
			if (width === 1280)
				assert.ok(
					await f.evaluate(
						() =>
							document.querySelector(".scrub").getBoundingClientRect().bottom <
							innerHeight,
					),
				);
			const shot = (label) =>
				page.screenshot({ path: join(out, `${width}-${theme}-${label}.png`) });
			await shot("first");
			await click("[data-testid=settings-close]");
			await el("#admin").waitFor();
			await shot("admin-chat");
			if (width <= 800) await click("[data-testid=navigation-open]");
			await click("[data-testid=account-menu-trigger]");
			await f.getByText("Palvelimen ylläpito", { exact: true }).last().click();
			await el(".s-main").waitFor();
			const moments = await f.evaluate(() =>
				Object.keys(window.resources.moments),
			);
			for (const v of [1, 2, 3]) {
				for (const admin of [true, false])
					for (const at of moments) {
						const state = { v, admin, at, people: true };
						await f.evaluate((s) => window.resources.show(s), state);
						if (at === "low" && admin) await shot(`${v}-start`);
						if (v === 2) {
							if (width <= 800 && at === "normal")
								await click("[data-testid=navigation-open]");
							if (at === "normal" && admin) await shot("sign");
							const before = await el(".ah-rail-content").first().boundingBox();
							await click("#sign");
							if (width > 800)
								assert.deepEqual(
									await el(".ah-rail-content").first().boundingBox(),
									before,
								);
						}
						if (await el("#details").count()) await click("#details");
						const text = await el(v === 2 ? ".flyout" : "main").innerText();
						if (!admin) assert.doesNotMatch(text, /Havu|Kajo|%|PSI|Tileittäin/);
						if (at === "normal" && v === 3)
							assert.doesNotMatch(text, /Palvelin/);
						if (at === "limit") assert.match(text, /oma muistiraja/);
						if (at === "busy" && admin) assert.match(text, /503/);
						if (at === "missing" && admin) assert.match(text, /Ei lukemaa/);
						if (at === "history") {
							assert.match(text, /13.46.05/);
							if (admin) {
								await click("#gap");
								assert.equal(
									await el(".plots b")
										.allTextContents()
										.then((xs) => xs.filter((x) => x === "Ei lukemaa").length),
									4,
								);
								await click("#day");
							}
						}
						if (at === "silent" && !admin) {
							await el("[data-testid=message-input]").fill("Jatka huomenna.");
							assert.ok(await el("[data-testid=send]").isDisabled());
							await click("[data-testid=retry]");
							assert.equal(
								await el("[data-testid=message-input]").inputValue(),
								"Jatka huomenna.",
							);
							if (v === 2) await click('.flyout [aria-label="Sulje tiedot"]');
							assert.equal(await el("[data-testid=user-content]").count(), 3);
							await click("[data-testid=send]");
							assert.equal(await el("[data-testid=user-content]").count(), 4);
						}
						if (at === "own" && !admin) {
							await click("[data-testid=stop]");
							await click("[data-testid=confirm]");
							assert.match(await el(".situation").innerText(), /vahvistettiin/);
						}
						const overflow = await f.evaluate(() =>
							[
								...document.querySelectorAll(
									"html,main,.flyout,.situation,.plots,.ah-composer,.ah-people",
								),
							]
								.filter((e) => e.scrollWidth > e.clientWidth + 1)
								.map((e) => e.className || e.tagName),
						);
						assert.deepEqual(
							overflow,
							[],
							JSON.stringify({ width, theme, ...state }),
						);
						if ((at === "history" && admin) || (at === "other" && !admin)) {
							await f.evaluate(() => scrollTo(0, 0));
							await shot(`${v}-${at}`);
						}
					}
			}
			assert.deepEqual(errors, []);
			console.log(width, theme, "ok");
			await page.close();
		}
} finally {
	await browser.close();
}
