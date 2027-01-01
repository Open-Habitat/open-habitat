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
	const el = (s) => f.locator(s),
		click = (s) => el(s).click(),
		show = (o) => f.evaluate((o) => window.teams.show(o), o),
		state = () => f.evaluate(() => window.teams.state());
	const key = (k) => page.keyboard.press(k);
	await el("#open").waitFor();
	assert.equal(await el("html").getAttribute("data-theme"), theme);
	assert.equal(await el("iframe").count(), 0);
	async function verify() {
		const s = await state();
		const raw = JSON.parse(await el(".ah-permission-args").textContent()).body
			.body.content;
		assert.equal(raw, s.content);
		assert.equal(await el(".ah-permission-preview-text").textContent(), raw);
		assert.equal(
			await f.evaluate(() =>
				[
					...document.querySelectorAll(
						".ah-permission, .ah-permission-preview, dialog, .toolsig, .review",
					),
				].every((e) => e.scrollWidth <= e.clientWidth + 1),
			),
			true,
		);
		return s.signature;
	}
	for (const width of [390, 760, 900, 1280, 1920]) {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
		for (const v of [1, 2, 3]) {
			console.log(theme, width, v);
			const snap = (name) =>
				page.screenshot({
					path: join(out, `${theme}-${width}-${v}-${name}.png`),
				});
			for (const at of Object.keys(
				await f.evaluate(() => window.teams.cases),
			)) {
				await show({ v, at, scroll: "end" });
				const signature = await verify();
				if (at === "first")
					assert.equal(signature, "Lähetetty tekoälyagentin avulla");
				assert.equal(!!signature, at !== "off");
				if (["first", "chat", "long", "huge", "english"].includes(at)) {
					await el("[data-testid=permission-allow]:enabled").waitFor();
					await snap(at);
				}
				if (at === "long") {
					const preview = el(".ah-permission-preview");
					// A sandboxed child needs user activation before keyboard focus.
					await preview.click();
					await el(".ah-permission-preview:focus").waitFor();
					// End can otherwise be swallowed by the unfinished Home scroll.
					await preview.evaluate((e) => {
						e.dataset.home = "pending";
						e.addEventListener(
							"scrollend",
							() => {
								e.dataset.home = "done";
							},
							{ once: true },
						);
					});
					await key("Home");
					await f.waitForFunction(
						() =>
							document.querySelector(".ah-permission-preview[data-home=done]")
								?.scrollTop === 0,
					);
					await key("End");
					await f.waitForFunction(() => {
						const e = document.querySelector(".ah-permission-preview");
						return (
							e.scrollTop > 0 &&
							e.scrollHeight - e.scrollTop - e.clientHeight < 2
						);
					});
				}
				if (at === "required") {
					await click("#open");
					assert.equal(await el("#omit").count(), 0);
					await click("#cancel");
					await click("#settings");
					assert.equal(await el("#toggle").count(), 0);
					await click("#cancel");
				}
			}
			await show({ v, at: "long", panel: v === 3 ? "list" : "edit" });
			await snap("edit");
			if (width !== 390 && width !== 900) continue;
			await show({ v, at: "first" });
			const first = await verify();
			async function edit() {
				await el("#open").focus();
				await key("Enter");
				if (v === 3) await click("#edit0");
				await el("#draft:focus").waitFor();
			}
			await edit();
			await key("Escape");
			await el("#open:focus").waitFor();
			await key("Tab");
			await el("summary:focus-visible").waitFor();
			await key("Shift+Tab");
			assert.equal(await el("#open:focus-visible").count(), 1);
			await edit();
			const field = el("#draft");
			await field.fill("  \n");
			assert.ok(await el(v === 2 ? "#save" : "#once").isDisabled());
			await click("#ready");
			assert.equal(await field.inputValue(), first);
			const custom = "Tekoälyagentti auttoi.\nAnna <3 & Sumu 123";
			await field.fill(custom);
			await key("ArrowLeft");
			assert.equal((await state()).v, v);
			if (v === 2) {
				await click("#scopeOnce");
				assert.ok((await el(".tail").textContent()).endsWith(custom));
			}
			await click(v === 2 ? "#save" : "#once");
			assert.equal(await verify(), custom);
			await click("#next");
			assert.equal(await verify(), first);
			await edit();
			await field.fill(custom);
			await click(v === 2 ? "#save" : "#always");
			assert.equal(await verify(), custom);
			await click("[data-testid=permission-allow]");
			assert.equal((await state()).decision, "allow");
			await click("#next");
			assert.equal(await verify(), custom);
			await click("#open");
			await click("#omit");
			assert.equal(await verify(), "");
			await click("#restore");
			assert.equal(await verify(), custom);
			await click("#open");
			await click("#omit");
			await click("#next");
			assert.equal(await verify(), custom);
			await click("#settings");
			await click("#toggle");
			await click("#save");
			await click("#next");
			assert.equal(await verify(), "");
			await click("#settings");
			await click("#toggle");
			assert.equal(await field.inputValue(), custom);
			await field.fill("Uusi oletus");
			await click("#save");
			assert.equal(await verify(), "Uusi oletus");
			await click("#next");
			assert.equal(await verify(), "Uusi oletus");
			if (v === 3) {
				await click("#open");
				await click("#new");
				await field.fill("Encore");
				await click("#keep");
				assert.equal(await verify(), "Encore");
				await click("#next");
				await click("#open");
				await click("#pick0");
				assert.equal(await verify(), "Encore");
			}
			await click("#old");
			await click("#oldCheck");
			assert.equal((await state()).signature, "");
			await click("#old");
			await click("#theme");
			await click("#theme");
			await el("#case").selectOption("multi");
			await verify();
			await click("[data-testid=permission-deny]");
			await click("#next");
			await click("[data-testid=permission-stop]");
			await click("#next");
			await key(String((v % 3) + 1));
			await f.waitForFunction((n) => window.teams.state().v === n, (v % 3) + 1);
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
