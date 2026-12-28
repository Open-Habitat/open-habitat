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
	for (const width of [760, 900, 1280, 1600, 390])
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

			await el('[data-v="1"][data-at=demo]').waitFor();
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			const show = (s) =>
				f.evaluate((s) => window.resources.show({ live: false, ...s }), s);
			const shot = (label) =>
				page.screenshot({ path: join(out, `${width}-${theme}-${label}.png`) });
			const fit = async (state) => {
				const overflow = await f.evaluate(() =>
					[
						...document.querySelectorAll(
							"html,main,.panel,.board,.usage,.inside,.machine,.controls,.work,.plots,.review",
						),
					]
						.filter((e) => e.scrollWidth > e.clientWidth + 1)
						.map((e) => [e.className, e.scrollWidth, e.clientWidth]),
				);
				assert.deepEqual(
					overflow,
					[],
					JSON.stringify({ width, theme, state, overflow }),
				);
				assert.ok(
					await f.evaluate(
						() =>
							document.querySelector(".proto-picker").getBoundingClientRect()
								.bottom <=
							document.querySelector(".product").getBoundingClientRect().top +
								1,
					),
				);
			};
			await shot("first");
			if (width === 900 && theme === "light") {
				const job = el("[data-row=images]");
				await job.hover();
				const before = await job.boundingBox();
				const handle = await job.elementHandle();
				await el("[data-testid=place-server] .alarm-dot").waitFor({
					timeout: 24000,
				});
				assert.deepEqual(await job.boundingBox(), before);
				assert.ok(await handle.evaluate((e) => e.isConnected));
				await shot("live");
			}
			const moments = await f.evaluate(() =>
				Object.keys(window.resources.moments),
			);
			for (const v of [1, 2, 3]) {
				for (const admin of [true, false])
					for (const at of moments) {
						const state = { v, at, admin };
						await show(state);
						await fit(state);
						if (width > 800 && v === 3 && admin && at === "other") {
							await shot("board");
							assert.deepEqual(
								await el(".board").boundingBox(),
								await el("#main").boundingBox(),
							);
							assert.ok((await el(".usage.process").count()) >= 10);
							assert.equal(
								await el(".usage.process .pid:visible").count(),
								await el(".usage.process").count(),
							);
							await page.setViewportSize({ width, height: 630 });
							const header = await el(".heads").boundingBox();
							const scroll = await el(".roster").evaluate((e) => {
								e.scrollTop = e.scrollHeight;
								return e.scrollTop;
							});
							assert.ok(scroll > 0);
							assert.equal((await el(".heads").boundingBox()).y, header.y);
							await page.setViewportSize({ width, height: 800 });
							await el(".roster").evaluate((e) => {
								e.scrollTop = 0;
							});
						}
						const txt = await el(".panel").innerText();
						if (!admin) {
							assert.doesNotMatch(txt, /havu|kuura|postgres|rsync|retki/);
							if (at !== "history") assert.match(txt, /Muu käyttö/);
						} else assert.doesNotMatch(txt, /Linturetken|retki\/|Muistikortin/);
						const alarm = [
							"low",
							"own",
							"other",
							"silent",
							"busy",
							"runaway",
							"overload",
							"disk",
						].includes(at);
						assert.equal(
							await el(".panel .alarm-dot").count(),
							Number(alarm),
							JSON.stringify(state),
						);
						if (width > 800)
							assert.equal(
								(
									await el("[data-testid=place-server]").getAttribute(
										"aria-label",
									)
								).includes("varoitus"),
								alarm,
							);
						if (at === "missing")
							assert.match(txt, /Ei lukemaa|lukema puuttuu/);
						if (at === "busy") assert.match(txt, /503/);
						if (at === "limit") assert.match(txt, /oma muistiraja/);
						if (at === "small" || at === "large")
							assert.equal(
								await el(".threads i").count(),
								v === 2 ? 0 : at === "small" ? 2 : 64,
							);
						if (at === "build") assert.match(txt, /100 %/);
						if (at === "history") {
							if (admin) await shot(`${v}-history`);
							assert.match(txt, /13.46.05/);
							assert.equal(
								await el(".plots b")
									.allTextContents()
									.then((xs) => xs.filter((x) => x === "Ei lukemaa").length),
								4,
							);
							await click("#day");
							await click("#gap");
							await click("#now");
						}
						if (
							(at === "other" && admin) ||
							(at === "own" && !admin) ||
							(at === "large" && !admin) ||
							(at === "normal" && admin)
						)
							await shot(`${v}-${at}`);
					}
				await show({ v, at: "own", open: false });
				await shot(`${v}-closed`);
				if (width <= 800) await click("[data-testid=navigation-open]");
				await click("[data-testid=place-server]");
				if (v === 3) await click(".more");
				if (v === 1) await click("[data-row=images]");
				await click('[data-row="3412"]');
				await click("[data-testid=stop]");
				await shot(`${v}-confirm`);
				assert.match(await el(".decision").innerText(), /painokuvat/);
				await click("[data-testid=confirm]");
				assert.match(await el(".panel").innerText(), /Agentti sai tiedon/);
				const stopped = await f.evaluate(() => window.resources.state());
				await show({ ...stopped, tick: 30 });
				assert.equal(await el(".panel .alarm-dot").count(), 0);
				await show({ v, at: "orphan", group: "processes" });
				await click('[data-row="5310"]');
				await click("[data-testid=stop]");
				assert.match(await el(".decision").innerText(), /ei ole agenttia/);
				await show({
					v,
					at: "other",
					admin: true,
					expanded: ["havu", "video"],
				});
				await shot(`${v}-accounts`);
				await click('[aria-label="Järjestä: Tili"]');
				assert.deepEqual(
					await el(".usage.account").evaluateAll((rows) =>
						rows.map((r) => r.dataset.row),
					),
					["havu", "kajo", "kuura", "system"],
				);
				await click('[aria-label="Järjestä: Levy"]');
				assert.equal(
					await el(".usage.account").first().getAttribute("data-row"),
					"havu",
				);
				await el('[aria-label="Tilin sisällä"]').selectOption("cpu");
				await click("#direct");
				await click('[data-row="6207"]');
				assert.doesNotMatch(
					await el(".panel").innerText(),
					/Linturetken|retki\//,
				);
				assert.equal(await el("[data-testid=stop]").count(), 0);
				await click("#privacy");
				assert.match(await el(".panel").innerText(), /retki\//);
				await click("#privacy");
				assert.doesNotMatch(await el(".panel").innerText(), /retki\//);
				await click("#role");
				assert.doesNotMatch(await el(".panel").innerText(), /havu/);
				await click("#privacy");
				assert.match(await el(".panel").innerText(), /havu/);
				assert.doesNotMatch(await el(".panel").innerText(), /ffmpeg/);
				if (v === 3) {
					await show({ v, admin: true, group: "processes" });
					await el("[type=search]").fill("rsync");
					assert.equal(await el(".usage.process").count(), 1);
				}
				for (const at of ["normal", "absent"]) {
					await show({ v, at });
					await click("#btop");
					assert.match(
						await el(".btop").innerText(),
						at === "absent" ? /ei ole asennettuna/ : /magick/,
					);
					await fit(at);
				}
				await show({ v, at: "silent", open: false });
				await el("[data-testid=message-input]").fill("Jatka huomenna.");
				assert.ok(await el("[data-testid=send]").isDisabled());
				await click(".prompt");
				await click("[data-testid=retry]");
				await click(".panel .close");
				assert.equal(
					await el("[data-testid=message-input]").inputValue(),
					"Jatka huomenna.",
				);
				assert.equal(await el("[data-testid=user-content]").count(), 3);
				await click("[data-testid=send]");
				assert.equal(await el("[data-testid=user-content]").count(), 4);
			}
			assert.deepEqual(errors, []);
			console.log(width, theme, "ok");
			await page.close();
		}
} finally {
	await browser.close();
}
