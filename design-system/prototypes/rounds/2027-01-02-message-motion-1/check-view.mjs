// Behaviour of the round that pictures do not show. One browser, four pages
// at a time. node check-view.mjs <page.html> [--slow <cpu rate>] [--only <word>]
// The page may also be a joined view; it is then opened in its round.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(here, "../../../../web/package.json"))("playwright");
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const file = resolve(args[0]);
const slow = +(option("--slow") ?? 1);
const only = option("--only");
const html = readFileSync(file);
// The same frame as a shown view: no origin of its own, scripts only.
const server = createServer((q, r) => {
	r.setHeader("content-type", "text/html; charset=utf-8");
	if (q.url.startsWith("/frame")) return r.end(`<body style="margin:0"><iframe id="f" sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" src="/page${q.url.slice(6)}"></iframe>`);
	r.end(html);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });

const ways = [1, 2, 3, 4];
const tests = [];
const test = (name, run, o = {}) => (!only || name.includes(only)) && tests.push({ name, run, ...o });
const api = (p, name, ...a) => p.evaluate(([n, a]) => window.messageMotion[n](...a), [name, a]);
const open = (p, o) => api(p, "show", o);
const field = ".product .ah-cbox-field";
const ok = (x, text) => {
	if (!x) throw new Error(text);
};
const still = (p) => p.waitForFunction(() => window.messageMotion.state().moving === 0, null, { timeout: 15000 });
const focused = (p) => p.evaluate(() => document.activeElement?.matches(".product .ah-cbox-field"));
/** Everything visible: words, places and sizes, without what moves above it. */
const standing = (p) =>
	p.evaluate(() =>
		[...document.querySelectorAll(".product *")]
			.filter((e) => !e.closest(".mm-layer, svg") && e.getClientRects().length)
			.map((e) => {
				const r = e.getBoundingClientRect(), s = getComputedStyle(e);
				return [e.className, ...[r.x, r.y, r.width, r.height].map((n) => Math.round(n)), s.opacity, s.transform, s.translate, s.clipPath].join("|");
			})
			.join("\n"),
	);

for (const w of ways) {
	const mix = String(w).repeat(5);
	test(`kirjoita, Enter ja heti toinen · ${w}`, async (p) => {
		await open(p, { mix, at: "start" });
		await p.click(field);
		await p.keyboard.type("Ensimmäinen rivi");
		await p.keyboard.press("Shift+Enter");
		await p.keyboard.type("toinen rivi");
		await p.keyboard.press("Enter");
		await p.keyboard.type("Heti perään");
		ok((await p.inputValue(field)) === "Heti perään", `field ${await p.inputValue(field)}`);
		ok(await focused(p), "focus left the field");
		await p.keyboard.press("Enter");
		const s = await api(p, "state");
		ok(s.queue.join() === "Heti perään", `queue ${s.queue}`);
		ok(s.draft === "", "draft left");
		const text = await p.locator(".product .ah-feed li[data-kind=user] [data-testid=user-content]").last().innerText();
		ok(text.trim() === "Ensimmäinen rivi\ntoinen rivi", `line break: ${JSON.stringify(text)}`);
		ok(await focused(p), "focus left the field");
		await still(p);
		ok((await p.locator(".mm-layer > *").count()) === 0, "pictures left behind");
	});
	test(`Pysäytä heti lähetyksen jälkeen · ${w}`, async (p) => {
		await open(p, { mix, at: "typed" });
		await p.click(".product [data-testid=send]");
		await p.click(".product [data-testid=composer-stop]", { force: true });
		await p.waitForFunction(() => !window.messageMotion.state().working);
		await p.click(field);
		await p.keyboard.type("Uudestaan");
		await p.keyboard.press("Enter");
		ok(await api(p, "state").then((s) => s.working), "did not start again");
		await p.waitForSelector(".product [data-testid=composer-stop]");
		await api(p, "stop");
		await p.waitForFunction(() => !window.messageMotion.state().working);
		await still(p);
		ok((await p.locator(".product [data-testid=composer-stop]").count()) === 0, "stop stays");
		ok((await p.locator(".mm-layer > *").count()) === 0, "pictures left behind");
	});
	test(`vastaus valmistuu viestin ollessa matkalla · ${w}`, async (p) => {
		await open(p, { mix, at: "typed" });
		await p.evaluate(() => {
			const m = window.messageMotion;
			m.send();
			m.card();
			m.ready();
		});
		await still(p);
		const moved = await standing(p);
		ok((await p.locator(".product .ah-offer").count()) === 1, "no card");
		await p.evaluate(() => window.messageMotion.mix(window.messageMotion.mix()));
		ok(moved === (await standing(p)), "end differs from the standing page");
	});
	test(`loppu on sama kuin ilman liikettä · ${w}`, async (p) => {
		const end = async (reduce) => {
			await open(p, { mix, at: "typed", reduce });
			await p.evaluate(() => {
				window.messageMotion.only();
				window.messageMotion.send();
				window.messageMotion.card();
			});
			await p.waitForTimeout(60);
			await api(p, "ready");
			await still(p);
			await p.waitForTimeout(60);
			await p.mouse.move(2, 2);
			return standing(p);
		};
		const a = await end(false), b = await end(true);
		const x = a.split("\n"), y = b.split("\n"), i = x.findLastIndex((l, n) => l !== y[n]);
		ok(a === b, `differs: ${x[i]} // ${y[i]}`);
	});
	test(`luettu kohta pysyy · ${w}`, async (p) => {
		await open(p, { mix, at: "working", w: 1280, reduce: false });
		await p.mouse.move(800, 400);
		await p.mouse.wheel(0, -260);
		await p.waitForTimeout(250);
		await p.evaluate(() => {
			const row = [...document.querySelectorAll(".product .ah-feed > li")].find((e) => e.getBoundingClientRect().top > 260);
			const log = (window.seen = new Set());
			const look = () => (log.add(Math.round(row.getBoundingClientRect().top)), requestAnimationFrame(look));
			look();
		});
		await api(p, "card");
		await p.waitForTimeout(200);
		await api(p, "ready");
		await p.waitForTimeout(900);
		const seen = await p.evaluate(() => [...window.seen]);
		ok(seen.length === 1, `row stood at ${seen}`);
	});
	test(`lähtevä viesti ja sen kuva eivät peitä edellistä · ${w}`, async (p) => {
		await open(p, { mix, at: "typed" });
		await api(p, "attach");
		await p.waitForSelector(".product [data-testid=attachment-remove]");
		await p.waitForTimeout(700);
		await p.evaluate(() => {
			window.messageMotion.hold(true);
			window.messageMotion.send();
		});
		await p.waitForTimeout(120);
		for (let t = 0; t < 500; t += 40) {
			const gap = await p.evaluate(() => {
				window.messageMotion.step(40);
				const rows = [...document.querySelectorAll(".product .ah-feed > li")].filter((e) => !e.closest(".mm-layer"));
				const above = rows.at(-3).getBoundingClientRect().bottom;
				const plate = document.querySelector(".mm-plate"), part = plate && /inset\(([\d.-]+)px/.exec(getComputedStyle(plate).clipPath);
				return (plate ? plate.getBoundingClientRect().top + +part[1] : getComputedStyle(rows.at(-2).querySelector(".ah-message")).opacity > 0.25 ? rows.at(-2).getBoundingClientRect().top : above) - above;
			});
			ok(gap > -1, `covers ${gap} px at ${t}`);
		}
	});
	test(`liike pois · ${w}`, async (p) => {
		await open(p, { mix, at: "typed", reduce: true });
		const before = await p.evaluate(() => document.getAnimations().filter((a) => a.id.startsWith("mm-")).length);
		await api(p, "send");
		await api(p, "card");
		await api(p, "attach");
		const during = await p.evaluate(() => [document.getAnimations().filter((a) => a.id.startsWith("mm-")).length, document.querySelectorAll(".mm-layer > *").length]);
		ok(!before && !during[0] && !during[1], `moves ${during}`);
	});
	test(`vain kevyet ominaisuudet, ruudunlukija ja kopiot · ${w}`, async (p) => {
		await open(p, { mix, at: "typed" });
		await api(p, "hold", true);
		await api(p, "attach");
		for (const act of ["send", "card", "ready"]) {
			await api(p, act);
			await p.waitForTimeout(40);
			const bad = await p.evaluate(() => {
				const light = new Set(["transform", "translate", "opacity", "clipPath", "backgroundColor", "offset", "computedOffset", "easing", "composite"]);
				const heavy = document.getAnimations().filter((a) => a.id.startsWith("mm-")).flatMap((a) => a.effect.getKeyframes().flatMap(Object.keys)).filter((k) => !light.has(k));
				const layer = document.querySelector(".mm-layer");
				const twins = layer.querySelectorAll("[id], [data-testid], [name]").length;
				return [heavy, layer.inert && layer.ariaHidden === "true" ? 0 : "layer is read", twins].flat().filter(Boolean);
			});
			ok(!bad.length, bad.join());
		}
	});
	test(`liitä kuva leikepöydältä, pudota ja poista · ${w}`, async (p) => {
		await open(p, { mix, at: "typed" });
		await p.click(field);
		await p.evaluate(async () => {
			const c = document.createElement("canvas");
			c.width = c.height = 40;
			c.getContext("2d").fillRect(0, 0, 40, 40);
			const bytes = Uint8Array.from(atob(c.toDataURL().split(",")[1]), (x) => x.charCodeAt(0));
			const data = new DataTransfer();
			data.items.add(new File([bytes], "kaivo.png", { type: "image/png" }));
			document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
		});
		await p.waitForSelector(".product [data-testid=attachment-chip]");
		await p.keyboard.type(" Kuva mukana.");
		ok(await focused(p), "focus left the field");
		await p.waitForFunction(() => document.querySelector(".product .ah-attachment-chips-draft img")?.naturalWidth === 40);
		await api(p, "attach");
		await p.waitForFunction(() => document.querySelectorAll(".product [data-testid=attachment-remove]").length === 2);
		await p.locator(".product [data-testid=attachment-remove]").first().click();
		await p.waitForTimeout(1500);
		ok((await p.locator(".product .ah-attachment-chips-draft > li").count()) === 1, "one chip expected");
		await p.click(".product [data-testid=send]");
		await p.waitForFunction(() => document.querySelector(".product .ah-feed .ah-attachment-thumb img")?.naturalWidth === 480);
	});
}
for (const w of [390, 760, 900, 1280, 1920])
	for (const theme of ["light", "dark"])
		test(`leveys ${w} ${theme}`, async (p) => {
			for (const at of ["typed", "twenty", "queue", "done"]) {
				await open(p, { at, w: 0, theme, keyboard: w === 390 });
				const x = await p.evaluate(() => {
					const e = document.scrollingElement, c = document.querySelector(".product .ah-cbox").getBoundingClientRect(), s = document.querySelector(".product").getBoundingClientRect();
					return [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight, c.bottom - s.bottom, s.right - innerWidth, c.width].map(Math.round);
				});
				ok(x[0] <= 0 && x[1] <= 0 && x[2] <= 0 && x[3] <= 0 && x[4] > 200, `${at}: ${x}`);
			}
		}, { w });
test("napit, yhdistelmä ja neljäsosa", async (p) => {
	await p.selectOption("#way5", "3");
	ok((await p.innerText("#mix")).includes("1-1-3-1-1"), await p.innerText("#mix"));
	await p.waitForFunction(() => window.messageMotion.state().now === 5);
	await p.click("#m4");
	await p.waitForFunction(() => window.messageMotion.state().working);
	await p.click("#slow");
	await p.waitForFunction(() => document.getAnimations().some((a) => a.id.startsWith("mm-") && a.playbackRate === 0.25));
	// One's own typing ends the replay and the slow speed at once.
	await p.click(field);
	await p.keyboard.type("Oma");
	ok((await api(p, "state")).now === undefined, "replay goes on");
	await p.click("#recommended");
	ok((await p.innerText("#mix")).includes("suositus"), await p.innerText("#mix"));
	await p.click("#today");
	ok((await p.innerText("#mix")).includes("0-0-0-0-0"), await p.innerText("#mix"));
});
test("koko sarja päättyy", async (p) => {
	await api(p, "mix", "11223");
	await p.click("#all");
	await p.waitForFunction(() => window.messageMotion.state().working, null, { timeout: 20000 });
	await p.waitForFunction(() => window.messageMotion.state().now === undefined, null, { timeout: 60000 });
	ok((await api(p, "state")).messages > 8, "the sequence ended early");
	ok((await p.locator(".mm-layer > *").count()) === 0, "pictures left behind");
});
test("osoite pitää yhdistelmän", async (p) => {
	ok((await api(p, "mix")) === "1-2-3-4-0", await api(p, "mix"));
	ok((await api(p, "state")).working === false && (await p.inputValue(field)) !== "", "place");
}, { query: "?mix=12340&at=typed" });

let failed = 0;
const began = Date.now();
async function worker() {
	for (let t = tests.shift(); t; t = tests.shift()) {
		const ctx = await browser.newContext({ viewport: { width: t.w ?? 1280, height: t.w === 390 ? 844 : 900 }, reducedMotion: "no-preference" });
		const page = await ctx.newPage();
		const wrong = [];
		page.on("pageerror", (e) => wrong.push(e.message));
		page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.location().url) && wrong.push(m.text()));
		try {
			if (slow > 1) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
			await page.goto(`${base}/frame${t.query ?? ""}`);
			const frame = await (await page.waitForSelector("#f")).contentFrame();
			await frame.waitForFunction(() => window.messageMotion && document.querySelector(".product .ah-cbox"));
			await frame.waitForTimeout(150);
			const p = new Proxy(frame, { get: (f, k) => (k === "keyboard" || k === "mouse" ? page[k] : typeof f[k] === "function" ? f[k].bind(f) : f[k]) });
			await t.run(p);
			ok(!wrong.length, wrong.join("; "));
			console.log(`ok   ${t.name}`);
		} catch (e) {
			failed++;
			console.log(`FAIL ${t.name}: ${e.message.split("\n")[0]}`);
		}
		await ctx.close();
	}
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
server.close();
console.log(`${failed ? `${failed} failed` : "all passed"} in ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(failed ? 1 : 0);
