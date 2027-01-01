// Exercise the approval under the view gateway policy, not just file://.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const [file, out] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const errors = [];
async function sweep(theme) {
	const page = await browser.newPage({
		reducedMotion: "reduce",
		colorScheme: theme === "dark" ? "light" : "dark",
	});
	page.setDefaultTimeout(5000);
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		if (
			m.type() === "error" &&
			!m.text().includes("focus-without-user-activation")
		)
			errors.push(m.text());
	});
	await page.route("**/*", (r) => {
		const url = r.request().url();
		if (url === "https://host.test/")
			return r.fulfill({
				contentType: "text/html",
				body: `<style>body{margin:0}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="${self}offline.html#ah-theme=${theme}"></iframe>`,
			});
		if (url === `${self}offline.html`)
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
	const el = (s) => f.locator(s);
	const click = (s) => el(s).click();
	const show = (o) => f.evaluate((o) => window.teams.show(o), o);
	const state = () => f.evaluate(() => window.teams.state());
	await el("#settings").waitFor();
	assert.equal(await el("html").getAttribute("data-theme"), theme);
	assert.equal(await el("iframe").count(), 0);
	for (const width of [390, 760, 900, 1280, 1920]) {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
		for (const v of [1, 2, 3]) {
			const snap = (name) =>
				page.screenshot({
					path: join(out, `${theme}-${width}-${v}-${name}.png`),
				});
			await show({ v });
			await el("[data-testid=permission-allow]:enabled").waitFor();
			await snap("chat");
			for (const at of Object.keys(
				await f.evaluate(() => window.teams.cases),
			)) {
				await show({ v, at, en: at === "reply", scroll: "end" });
				const s = await state();
				const raw = JSON.parse(await el(".ah-permission-args").textContent())
					.body.body.content;
				assert.equal(raw, s.content);
				assert.equal(await el(".paper > span:first-child").innerText(), s.body);
				assert.equal(raw.split(s.line || "not-in-body").length, s.line ? 2 : 1);
				assert.equal(!!s.line, at !== "off");
				if (s.line)
					assert.equal(
						await el(
							"[aria-live=polite]:is(.line,.separate span)",
						).textContent(),
						s.line,
					);
				if (at === "reply") assert.match(s.line, /agent/i);
				if (at === "long") {
					await snap("end");
					assert.ok(raw.length > 500);
					assert.ok(
						await el("[data-testid=permission-allow]").evaluate(
							(e) => e.getBoundingClientRect().bottom <= innerHeight + 1,
						),
					);
				}
				assert.deepEqual(
					await f.evaluate(() =>
						[
							...document.querySelectorAll(
								"html,.review,.ah-permission,.ah-composer-stack,.paper",
							),
						]
							.filter((e) => e.scrollWidth > e.clientWidth + 1)
							.map((e) => e.className),
					),
					[],
				);
			}
			if (width === 390 && v === 1) {
				await click("[data-testid=navigation-open]");
				await el("[data-testid=rail-yours]").waitFor();
				await click("[data-testid=close-navigation]");
			}
			if (width === 1280 && v === 1) {
				for (const id of [
					"spaces",
					"shares",
					"schedules",
					"browser",
					"resources",
					"search",
					"server",
				])
					await click(`[data-testid=place-${id}]`);
				await click("#back");
				await click("[data-testid=account-menu-trigger]");
				await f.getByText("Asetukset", { exact: true }).click();
				await click("#back");
			}
			if (width !== 390 && width !== 900) continue;
			await click("#settings");
			assert.ok(await el("#enabled").isDisabled());
			await snap("locked");
			await click("#back");
			if (v === 2) assert.ok(await el("#once").isDisabled());
			await click("#admin");
			await click("#required");
			await click("#back");
			await click("#settings");
			await click("#enabled");
			await click("#back");
			assert.equal((await state()).line, "");
			await click("#settings");
			await click("#enabled");
			await click("#back");
			if (v === 2) {
				await click("#once");
				assert.equal((await state()).line, "");
				await click("#once");
			}
			if (v === 3) {
				for (const i of [1, 2, 0]) {
					await click(`#role${i}`);
					assert.equal((await state()).role, i);
				}
			}
			await click("#words");
			await click("#choice1");
			await snap("words");
			await click("#choice0");
			await page.keyboard.press("Escape");
			await el("dialog").waitFor({ state: "detached" });
			await click("#language");
			assert.equal(await el(".paper").getAttribute("lang"), "en");
			await click("#theme");
			await click("#theme");
			await el("select[aria-label=Tilanne]").selectOption("long");
			await click("#now");
			assert.match(await el(".ah-permission-stake").innerText(), /…”$/);
			await click("#now");
			await click("summary");
			await click("summary");
			for (const answer of ["allow", "deny", "stop"]) {
				await click(`[data-testid=permission-${answer}]`);
				await el(".ah-composer").waitFor();
				if (answer === "allow") {
					await snap("composer");
					await el(".ah-composer textarea").fill("Tarkista aikataulu vielä.");
					await el(".ah-composer textarea").press("Enter");
					await f
						.getByText("Tarkista aikataulu vielä.", { exact: true })
						.first()
						.waitFor();
				}
				await click("#again");
			}
			await show({ v });
			await el("#language").focus();
			await page.keyboard.press("Tab");
			assert.ok(
				await el("#now").evaluate(
					(e) =>
						e.matches(":focus-visible") &&
						getComputedStyle(e).outlineStyle !== "none",
				),
			);
			await page.keyboard.press("ArrowRight");
			await el(
				`.proto-picker-item:nth-of-type(${(v % 3) + 1})[data-active]`,
			).waitFor();
		}
		console.log(theme, width, "ok");
		assert.deepEqual(errors, []);
	}
	await page.close();
}
try {
	for (const t of ["light", "dark"]) await sweep(t);
} finally {
	await browser.close();
	assert.deepEqual(errors, []);
}
