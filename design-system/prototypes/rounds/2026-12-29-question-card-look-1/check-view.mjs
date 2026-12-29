// node check-view.mjs <offline.html> <fresh capture directory>
// The page as a Habitat view: a sandboxed frame under the view host's policy.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";

const [file, out] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
mkdirSync(out, { recursive: true });
const self = "https://view.test/demo/";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self} data: blob:; child-src ${self} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://host.test`;
const browser = await requireWeb("playwright").chromium.launch();
const table = {};
try {
	// Two views at a time in the one browser: quicker, and still a light load.
	const views = [390, 760, 900, 1280].flatMap((w) => [
		[w, "light"],
		[w, "dark"],
	]);
	const worker = async () => {
		for (let next = views.shift(); next; next = views.shift()) {
			const [width, theme] = next;
			const errors = [];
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
			const show = (s) => f.evaluate((s) => window.questions.show(s), s);
			const state = () => f.evaluate(() => window.questions.state());
			const shot = (label) =>
				page.screenshot({ path: join(out, `${width}-${theme}-${label}.png`) });
			const fit = async (label) => {
				const bad = await f.evaluate(() => {
					const wide = [
						...document.querySelectorAll(
							"html,.review,.qp,.qp-card,.qp-page,.qp-answers,.qp-row,.qp-word,.qp-other,.qp-first,.ah-question-panel-body",
						),
					]
						.filter((e) => e.scrollWidth > e.clientWidth + 1)
						.map((e) => `wide ${e.className}`);
					// Nothing pressable sticks out of its card.
					for (const card of document.querySelectorAll(".qp-card")) {
						const c = card.getBoundingClientRect();
						for (const b of card.querySelectorAll("button, svg")) {
							const r = b.getBoundingClientRect();
							if (r.right > c.right || r.left < c.left)
								wide.push(`out ${b.className?.baseVal ?? b.className}`);
						}
					}
					const picker = document
						.querySelector(".proto-picker")
						.getBoundingClientRect();
					const product = document
						.querySelector(".product")
						.getBoundingClientRect();
					if (picker.bottom > product.top + 1) wide.push("picker covers");
					for (const box of document.querySelectorAll(".tools, .height")) {
						const r = box.getBoundingClientRect();
						if (r.right > picker.left && r.bottom > picker.top)
							wide.push(`picker over ${box.className}`);
					}
					return wide;
				});
				assert.deepEqual(bad, [], `${width} ${theme} ${label}`);
				assert.deepEqual(errors, []);
			};

			// Opens on direction 1 with the case of the picture, in Habitat's theme.
			await el(".qp-card").waitFor();
			const first = await state();
			assert.deepEqual([first.v, first.at, first.now], [1, "picture", false]);
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			await shot("first");
			const cases = await f.evaluate(() => Object.keys(window.questions.cases));

			for (const v of [1, 2, 3]) {
				for (const at of cases) {
					await show({ v, at });
					await fit(`${v} ${at}`);
					await shot(`${v}-${at}`);
					if (theme === "light") {
						table[at] ??= {};
						const h = await f.evaluate(() => window.questions.heights());
						table[at][width] ??= [h.today];
						table[at][width].push(h.card);
					}
					await show({ v, at, page: true });
					await el(".qp-page").waitFor();
					await fit(`${v} ${at} page`);
					await shot(`${v}-${at}-page`);
				}

				// One press answers; the message is in the conversation and the
				// second press of a double-click answers nothing else.
				await show({ v, at: "several" });
				await el("[data-question=store] [data-answer]").nth(1).dblclick();
				assert.deepEqual((await state()).answers, { store: "Pilveen" });
				assert.deepEqual((await state()).sent, ["Pilveen"]);
				assert.ok(
					await el("[data-question=store] .qp-done").evaluate(
						(e) => e === document.activeElement,
					),
				);

				// Keyboard: what opens comes first, then the answers in their order.
				await show({ v, at: "picture" });
				await el(".ah-view-pane header button").last().focus();
				await page.keyboard.press("Tab");
				const order = [];
				for (let i = 0; i < 6; i++) {
					order.push(
						await f.evaluate(() => {
							const a = document.activeElement;
							const s = getComputedStyle(a);
							return [
								a.getAttribute("aria-label") ??
									(a.querySelector("strong") ?? a).textContent.trim(),
								s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2,
							];
						}),
					);
					await page.keyboard.press("Tab");
				}
				assert.deepEqual(
					order.map((x) => x[0]),
					[
						"Kuvat rinnakkain",
						"Avaa uudessa välilehdessä: Kuvat rinnakkain",
						"Lisätietoa: Minne tallennan kuvien painokelpoiset versiot?",
						"Kansioon",
						"Pilveen",
						"Levylle",
					],
				);
				assert.ok(
					order.every((x) => x[1]),
					`focus ring ${JSON.stringify(order)}`,
				);
				await el("[data-answer]").nth(1).focus();
				await page.keyboard.press("Shift+Tab");
				await page.keyboard.press("Tab");
				await shot(`${v}-focus`);
				await page.keyboard.press("Enter");
				assert.equal((await state()).answers.store, "Pilveen");

				// The card's links, the page and the way back.
				await show({ v, at: "links3" });
				assert.equal(await el(".qp-gone").count(), 1);
				await el(".qp-view .qp-link").first().click();
				await el(".hint").waitFor();
				await el(".qp-tab").first().click();
				assert.match(await el(".hint").innerText(), /välilehteen/);
				await el("[data-more]").click();
				await el("[data-testid=qp-ask]").click();
				await el(".qp-page textarea").fill("Onko painos sama?");
				await el("[data-testid=qp-ask-send]").click();
				assert.match(await el(".qp-asked").innerText(), /Jonossa/);
				assert.deepEqual((await state()).answers, {});
				await el(".qp-own").click();
				await el(".qp-page textarea").fill("Pysty, mutta vain 80 kappaletta");
				await shot(`${v}-own`);
				await el("[data-testid=qp-back]").click();
				assert.ok(
					await el("[data-more]").evaluate((e) => e === document.activeElement),
				);
				// The unsent answer is on the card, and opens where it was.
				assert.match(await el(".qp-draft").innerText(), /80 kappaletta/);
				await el(".qp-own").click();
				assert.equal(
					await el(".qp-page textarea").inputValue(),
					"Pysty, mutta vain 80 kappaletta",
				);
				await el("[data-testid=qp-send]").click();
				assert.equal(
					(await state()).answers.draft3,
					"Pysty, mutta vain 80 kappaletta",
				);

				// Closing the panel and opening it again.
				await show({ v, at: "two" });
				await page.keyboard.press("Tab");
				await el("[data-answer]").first().focus();
				await page.keyboard.press("Escape");
				await el(".qp").waitFor({ state: "detached" });
				await shot(`${v}-closed`);
				await el("[data-testid=open-questions-notice]").click();
				await el(".qp-card").waitFor();

				if (width === 390) {
					await show({ v, at: "links3" });
					// A press near a control's edge reaches it: 44 px everywhere.
					const small = await f.evaluate(() =>
						[...document.querySelectorAll(".qp button")]
							.map((b) => {
								const r = b.getBoundingClientRect();
								const after = getComputedStyle(b, "::after");
								const reach =
									after.content === "none" || after.content === "normal"
										? r.height
										: parseFloat(after.height);
								return [b.textContent, r.width, reach];
							})
							.filter((x) => x[1] < 44 || x[2] < 44),
					);
					assert.deepEqual(small, []);
				}
				// Today's look for the same case, on the card and the page.
				await show({ v, at: "picture" });
				await el("#now").click();
				await el(".qp .ah-question-item").waitFor();
				if (v === 1) await shot("today");
				await el(".qp [data-testid=open-question-details]").click();
				await el(".qp .ah-question-page").waitFor();
				if (v === 1) await shot("today-page");
				await el("#now").click();
				await el(".qp-card").waitFor();
			}
			await el("#theme").click();
			assert.notEqual(await el("html").getAttribute("data-theme"), theme);
			assert.deepEqual(errors, []);
			await page.close();
			console.log("ok", width, theme);
		}
	};
	await Promise.all([worker(), worker()]);
	writeFileSync(join(out, "heights.json"), JSON.stringify(table, null, 1));
	for (const [at, row] of Object.entries(table))
		console.log(at.padEnd(10), JSON.stringify(row));
} finally {
	await browser.close();
}
