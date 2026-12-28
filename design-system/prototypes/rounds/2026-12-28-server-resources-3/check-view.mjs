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
				colorScheme: theme === "dark" ? "light" : "dark",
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
				click = (s) => el(s).click(),
				input = el("[data-testid=message-input]");
			const show = (s) =>
				f.evaluate((s) => window.resources.show({ live: false, ...s }), s);
			const shot = (label) =>
				page.screenshot({ path: join(out, `${width}-${theme}-${label}.png`) });
			const rail = async () => {
				if (width <= 800) await click("[data-testid=navigation-open]");
				await click("[data-testid=place-server]");
			};
			const fit = async (state) => {
				const overflow = await f.evaluate(() =>
					[
						...document.querySelectorAll(
							"html,main,.panel,.board,.usage,.inside,.machine,.controls,.work,.plots,.review,.summary,.ah-view-slot,.sb-bar,.panel header",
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
				assert.deepEqual(errors, []);
			};
			await el('[data-v="1"][data-at=own][data-open=false]').waitFor();
			assert.equal(await el("html").getAttribute("data-theme"), theme);
			assert.equal(await el("iframe").count(), 0);
			await shot("first");
			await fit("first");
			const moments = await f.evaluate(() =>
				Object.keys(window.resources.moments),
			);
			for (const v of [1, 2, 3]) {
				console.log(width, theme, v);
				await show({ v, open: false });
				await input.fill("Jätä vielä");
				await rail();
				await shot(`${v}-entry`);
				if (v === 3) {
					const title = await el(".sb-bar-title span").first().boundingBox();
					const dot = await el(".sb-bar-title .alarm-dot").boundingBox();
					assert.ok(dot.x > title.x + title.width);
				}
				if (v === 2 && width === 390) {
					const header = await el(".panel header").boundingBox();
					assert.ok(header.height < 64);
					assert.ok(
						(await el(".more").boundingBox()).y >= header.y + header.height,
					);
				}
				await fit("entry");
				if (v === 3) {
					assert.equal(await input.isVisible(), width === 1280);
					if (width === 1280) {
						await input.fill("Jätä vielä");
						const handle = el("[role=separator]");
						await handle.press("Home");
						await el(".board").waitFor();
						await shot("split");
						await fit("split");
						await handle.press("End");
						await el(".summary").waitFor();
						await handle.dblclick();
					}
				}
				if (v !== 1) {
					await click(".more");
					await shot(`${v}-full`);
					await click(".less");
				}
				await rail();
				await input.waitFor();
				assert.equal(await input.inputValue(), "Jätä vielä");
				await click(".prompt");
				await el(".panel").waitFor();
				await page.evaluate(() => history.back());
				await el(".panel").waitFor({ state: "detached" });
				await input.waitFor();
				assert.equal(await el(".panel").count(), 0);
				assert.equal(await input.inputValue(), "Jätä vielä");
				await click(".prompt");
				if (v !== 1) await click("[data-row=images]");
				await click('[data-row="3412"]');
				await click("[data-testid=stop]");
				await shot(`${v}-confirm`);
				assert.match(await el(".decision").innerText(), /painokuvat/);
				await click("[data-testid=confirm]");
				assert.match(await el(".panel").innerText(), /Agentti sai tiedon/);
				const stopped = await f.evaluate(() => window.resources.state());
				await show({ ...stopped, tick: 30 });
				assert.equal(
					await el(".panel .alarm-dot,.sb-bar-title .alarm-dot").count(),
					0,
				);
				for (const admin of [true, false])
					for (const at of moments) {
						const state = {
							v,
							at,
							admin,
							glance: false,
							expanded: ["havu", "kajo", "kuura", "system"],
						};
						await show(state);
						await fit(state);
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
							await el(".panel .alarm-dot,.sb-bar-title .alarm-dot").count(),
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
								at === "small" ? 2 : 64,
							);
						if (at === "build") assert.match(txt, /100 %/);
						if (at === "history") {
							assert.match(txt, /13.46.05/);
							assert.equal(
								(await el(".plots b").allTextContents()).filter(
									(x) => x === "Ei lukemaa",
								).length,
								4,
							);
							await shot(`${v}-history`);
							await click("#day");
							await click("#gap");
							await click("#now");
						}
						if (admin && at === "other") await shot(`${v}-admin`);
					}
				await show({ v, at: "other", admin: true });
				if (v !== 1) await click(".more");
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
				await click("[data-row=havu]");
				await click('[data-row="6207"]');
				assert.doesNotMatch(
					await el(".panel").innerText(),
					/Linturetken|retki\//,
				);
				assert.equal(await el("[data-testid=stop]").count(), 0);
				await click("#role");
				assert.doesNotMatch(await el(".panel").innerText(), /havu|ffmpeg/);
				await show({ v, at: "orphan", glance: false });
				await click('[data-row="5310"]');
				await click("[data-testid=stop]");
				assert.match(await el(".decision").innerText(), /ei ole agenttia/);
				await show({ v, admin: true, group: "processes", glance: false });
				await el("[type=search]").fill("rsync");
				assert.equal(await el(".usage.process").count(), 1);
				for (const at of ["normal", "absent"]) {
					await show({ v, at });
					await shot(`${v}-${at}`);
					await click("#btop");
					assert.match(
						await el(".btop").innerText(),
						at === "absent" ? /ei ole asennettuna/ : /magick/,
					);
					await fit(at);
				}
				await show({ v, at: "silent", open: false });
				await input.fill("Jatka huomenna.");
				assert.ok(await el("[data-testid=send]").isDisabled());
				await click(".prompt");
				await click("[data-testid=retry]");
				await click(v === 3 ? "[data-testid=close-view]" : ".return");
				assert.equal(await input.inputValue(), "Jatka huomenna.");
				assert.equal(await el("[data-testid=user-content]").count(), 3);
				await click("[data-testid=send]");
				assert.equal(await el("[data-testid=user-content]").count(), 4);
				const cdp = await page.context().newCDPSession(page);
				await cdp.send("Emulation.setCPUThrottlingRate", {
					rate: Number(process.env.OH_CPU_THROTTLE ?? 1),
				});
				for (const open of [false, true]) {
					await show({ v, at: "demo", tick: 9, open, live: true });
					const dot = open
						? ".panel .alarm-dot,.sb-bar-title .alarm-dot"
						: width > 800
							? "[data-testid=place-server] .alarm-dot"
							: ".phone-status .alarm-dot";
					assert.equal(await el(dot).count(), 0);
					await el(dot).waitFor();
					if (!open) await click(".prompt");
					await el(".notice.warn").waitFor();
				}
				await cdp.detach();
			}
			assert.deepEqual(errors, []);
			await page.close();
		}
} finally {
	await browser.close();
}
