// Exercise the settings and approval under the view gateway policy, not just file://.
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
	const el = (s) => f.locator(s),
		click = (s) => el(s).click(),
		show = (o) => f.evaluate((o) => window.teams.show(o), o),
		state = () => f.evaluate(() => window.teams.state());
	const key = (k) => page.keyboard.press(k);
	await el("#draft").waitFor();
	assert.equal(await el("html").getAttribute("data-theme"), theme);
	assert.equal(await el("iframe").count(), 0);
	await click("#theme");
	await click("#theme");
	const field = el("#draft");
	const ready = "Lähetetty tekoälyagentin avulla";
	const custom = "Tekoälyagentti auttoi.\nAnna <3 & Sumu 123\nKevätnäyttely";
	async function verify(signature) {
		const s = await state();
		const expected = s.body + (signature ? "\n\n" + signature : "");
		assert.equal(
			JSON.parse(await el(".ah-permission-args").textContent()).body.body
				.content,
			expected,
		);
		assert.equal(
			await el(".ah-permission-preview-text").textContent(),
			expected,
		);
		assert.equal(
			await el(
				".ah-permission :is(a,textarea,input,button:not([data-testid^=permission-]))",
			).count(),
			0,
		);
		await el("[data-testid=permission-allow]:enabled").waitFor();
	}
	for (const width of [1920, 1280, 900, 760, 390]) {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
		for (const v of [1, 2, 3]) {
			console.log(theme, width, v);
			const snap = async (name) => {
				assert.deepEqual(
					await f.evaluate(() =>
						[
							...document.querySelectorAll(
								".review,.s-main,.ah-settings-layer,.signature,.ah-permission,.ah-permission-preview",
							),
						]
							.filter((e) => e.scrollWidth > e.clientWidth + 1)
							.map((e) => e.className),
					),
					[],
				);
				await page.screenshot({
					path: join(out, `${theme}-${width}-${v}-${name}.png`),
				});
			};
			const toggle = (on) =>
				click(
					v === 2
						? "[data-testid=segment-" + (on ? "on" : "off") + "]"
						: "#toggle",
				);
			await show({ v });
			assert.equal(await field.inputValue(), ready);
			await snap("first");
			await click("#next");
			await verify(ready);
			await snap("card");
			await click("#settings");
			await key("Tab");
			await el(
				v === 2
					? "[data-testid=segment-on]:focus-visible"
					: "#draft:focus-visible",
			).waitFor();
			if (v === 2) {
				await key("Tab");
				await key("Tab");
			}
			await el("#draft:focus-visible").waitFor();
			await field.fill(custom);
			await key("ArrowLeft");
			assert.equal((await state()).v, v);
			await snap("focus");
			await click("#next");
			await verify(custom);
			await snap("signed");
			await click("#settings");
			assert.equal(await field.inputValue(), custom);
			if (v === 1) await field.fill("  \n");
			else await toggle(false);
			await snap("off");
			await click("#next");
			await verify("");
			await snap("unsigned");
			await click("#settings");
			if (v === 1) {
				assert.equal(await field.inputValue(), "");
				await field.fill(custom);
			} else {
				await toggle(true);
				assert.equal(await field.inputValue(), custom);
			}
			await click(".s-close");
			await verify(custom);
			await show({ v, at: "required" });
			assert.equal(
				await el("#toggle,[data-ah-primitive=segmented]").count(),
				0,
			);
			await snap("required");
			await field.fill(" \n\u200b");
			await click("#next");
			await verify(ready);
			await click("#settings");
			await field.fill(custom);
			await click("#next");
			await verify(custom);
			await show({ v, at: "multi" });
			assert.ok((await field.inputValue()).includes("\n"));
			await show({ v, at: "off", view: "card" });
			await verify("");
			if (width === 1920) {
				await click("[data-testid=account-menu-trigger]");
				await click("[role=menuitem]");
				await el(".s-search input").waitFor();
				await f
					.getByRole("button", { name: "Tiedot agenteille", exact: true })
					.click();
				await el(".s-main")
					.getByRole("button", { name: "Teams", exact: true })
					.click();
				await el(".signature").waitFor();
				await key("Escape");
				await verify("");
			}
			if (width !== 390 && width !== 900) continue;
			await click("#settings");
			if (width === 390) await click(".s-back");
			else await key("/");
			const search = el(".s-search input");
			await search.fill("Lähetetty tekoälyagentin avulla");
			await el(".s-result").first().waitFor();
			await snap("search");
			await key("Enter");
			await el(".s-main h2:focus").waitFor();
			await key("/");
			await click("[data-testid=settings-search-clear]");
			await search.fill("allekirjoitus");
			await click(".s-result");
			await el(".signature").waitFor();
			await el("#case").selectOption("multi");
			await click("#next");
			await click("summary");
			await click("summary");
			for (const decision of ["allow", "deny", "stop"]) {
				await click("[data-testid=permission-" + decision + "]");
				assert.equal((await state()).decision, decision);
				await click("#next");
			}
			await key(String((v % 3) + 1));
			await f.waitForFunction((n) => window.teams.state().v === n, (v % 3) + 1);
			assert.deepEqual(errors, []);
		}
	}
	await page.close();
}
try {
	for (const t of ["light", "dark"]) await sweep(t);
	assert.deepEqual(errors, []);
	console.log("sandbox ok");
} finally {
	await browser.close();
}
