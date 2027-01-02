// Behaviour of the round that pictures do not show. One browser, two pages at a
// time. node check-view.mjs <page.html> [--slow <cpu rate>] [--only <word>] [--part 0/2]
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(here, "../../../../web/package.json"))("playwright");
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const slow = +(option("--slow") ?? 1),
	only = option("--only"),
	html = readFileSync(resolve(args[0]));
// The same frame as a shown view: no origin of its own, scripts only.
const server = createServer((q, r) => {
	r.setHeader("content-type", "text/html; charset=utf-8");
	if (q.url.startsWith("/frame")) return r.end(`<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe id="f" sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" src="/page${q.url.slice(6)}"></iframe>`);
	r.end(html);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
const tests = [];
const test = (name, run, o = {}) => (!only || name.includes(only)) && tests.push({ name, run, ...o });
const api = (p, name, ...a) => p.evaluate(([n, a]) => window.sidebarMotion[n](...a), [name, a]);
const ok = (x, text) => {
	if (!x) throw new Error(text);
};
const still = (p) => p.waitForFunction(() => { const s = window.sidebarMotion.state(); return !s.moving && !s.hand.held; }, null, { timeout: 15000 });
const field = ".product .ah-cbox-field";
const row = (id) => `.product [data-testid="agent-item-${id}"]`;
const bin = (id) => `${row(id)} [data-testid=rail-archive-conversation]`;
const at = async (p, sel) => {
	const b = await p.locator(sel).boundingBox();
	return [b.x + b.width / 2, b.y + b.height / 2];
};
const rows = (p) => api(p, "state").then((s) => Object.values(s.rows).flat().join());
/** Places, sizes and words of everything seen in the list. */
const standing = (p) =>
	p.evaluate(() =>
		[...document.querySelectorAll(".product .ah-rail *, .product .ah-agent-header *")]
			.filter((e) => !e.closest("svg, .sm-mask") && e.getClientRects().length)
			.map((e) => {
				const r = e.getBoundingClientRect(), s = getComputedStyle(e);
				return [e.className, ...[r.x, r.y, r.width, r.height].map(Math.round), s.opacity, s.transform, s.translate, s.clipPath, s.visibility, e.children.length ? "" : e.textContent].join("|");
			})
			.join("\n"),
	);

for (const w of [1, 2, 3]) {
	const mix = String(w).repeat(3);
	test(`arkistoi kolme peräkkäin, tähdätty rivi pysyy · ${w}`, async (p) => {
		await api(p, "show", { mix });
		const spots = {};
		for (const id of ["k6", "k7", "k9"]) spots[id] = await at(p, row(id));
		const right = (await p.locator(row("k6")).boundingBox());
		const x = right.x + right.width - 18;
		await p.evaluate(() => {
			const seen = (window.seen = new Set());
			const look = () => (seen.add(Math.round(document.querySelector('[data-testid="agent-item-k10"] .ah-nav-label').getBoundingClientRect().top)), requestAnimationFrame(look));
			look();
		});
		for (const id of ["k6", "k7", "k9"]) {
			await p.mouse.move(x, spots[id][1], { steps: 4 });
			await p.mouse.down();
			await p.mouse.up();
			// A row elsewhere changes its section in the middle of it.
			if (id === "k7") await api(p, "finish");
		}
		const seen = await p.evaluate(() => [...window.seen]);
		ok(seen.length === 1, `the last row stood at ${seen}`);
		const s = await rows(p);
		for (const id of ["k6", "k7", "k9"]) ok(s.includes(`${id}:`), `${id} not archived: ${s}`);
		ok(!s.includes("k8:") && !s.includes("k10:"), `another was: ${s}`);
		await p.mouse.move(900, 300);
		await still(p);
		ok((await rows(p)) === "k4,k1,k2,k3,k5,k8,k10", await rows(p));
	});
	test(`kaksoispainallus arkistoi yhden · ${w}`, async (p) => {
		await api(p, "show", { mix });
		await p.hover(row("k6"));
		const [x, y] = await at(p, bin("k6"));
		await p.mouse.dblclick(x, y);
		await p.waitForTimeout(250);
		await p.mouse.move(900, 300);
		await still(p);
		const s = await rows(p);
		ok(!s.includes("k6") && s.includes("k7"), s);
	});
	test(`kumoa vie omalle paikalle ja kohdistus seuraa · ${w}`, async (p) => {
		await api(p, "show", { mix });
		await p.hover(row("k7"));
		await p.click(bin("k7"));
		if (w === 3) await p.waitForTimeout(550);
		if (w === 3) await p.click(`${row("k7")} .sm-undo`);
		else await p.click(".product [data-testid=restore-notice]");
		await p.mouse.move(900, 300);
		await still(p);
		ok((await rows(p)) === "k1,k2,k3,k4,k5,k6,k7,k8,k9,k10", await rows(p));
		ok(await p.evaluate(() => !!document.activeElement?.closest('[data-testid="agent-item-k7"]')), "focus");
	});
	test(`näppäimistöllä kohdistus siirtyy seuraavalle · ${w}`, async (p) => {
		await api(p, "show", { mix });
		await p.focus(bin("k6"));
		await p.keyboard.press("Enter");
		const where = await p.evaluate(() => document.activeElement?.closest("li")?.dataset.testid);
		ok(where === "agent-item-k7", `focus on ${where}`);
		await p.focus(bin("k10"));
		await p.keyboard.press("Enter");
		ok((await p.evaluate(() => document.activeElement?.closest("li")?.dataset.testid)) === "agent-item-k9", "focus after the last");
		await still(p);
		ok((await rows(p)) === "k1,k2,k3,k4,k5,k7,k8,k9", await rows(p));
	});
	test(`ensimmäinen viesti, nimi ja heti jatkoa · ${w}`, async (p) => {
		await api(p, "show", { mix, at: "new" });
		await api(p, "nameAfter", 500);
		await p.click(field);
		await p.keyboard.type("Listaa kevään tapahtumat");
		await p.keyboard.press("Enter");
		await p.keyboard.type("Ja kesän");
		ok((await p.inputValue(field)) === "Ja kesän", await p.inputValue(field));
		ok(await p.evaluate(() => document.activeElement?.matches(".product .ah-cbox-field")), "focus left the field");
		await p.waitForFunction(() => window.sidebarMotion.state().said.startsWith("Keskustelun nimi"));
		await still(p);
		const s = await api(p, "state");
		const label = await p.innerText(`${row(s.open)} .ah-nav-label`);
		ok(label === "Listaa kevään tapahtumat", label);
		ok((await p.innerText(".product .sm-talk [data-testid=workspace-title]")) === label, "title");
		ok((await p.locator(".sm-mask").count()) === 0, "a mask was left");
		ok(await p.evaluate(() => getComputedStyle(document.querySelector(".product [aria-current=page] .ah-nav-label")).color !== "rgba(0, 0, 0, 0)"), "name not seen");
	});
	test(`loppu on sama kuin ilman liikettä · ${w}`, async (p) => {
		const end = async (reduce) => {
			await api(p, "show", { mix, at: "typed", reduce });
			await api(p, "nameAfter", 200);
			await p.evaluate(() => {
				const m = window.sidebarMotion;
				m.send();
				m.arrive();
				m.archive("k6");
				m.archive("k8");
				m.finish("k4");
				m.restore("k8");
				m.wake("k9");
			});
			await p.waitForFunction(() => window.sidebarMotion.state().said.startsWith("Keskustelun nimi"));
			await still(p);
			await p.waitForTimeout(120);
			await p.evaluate(() => document.activeElement?.blur());
			return standing(p);
		};
		const a = (await end(false)).split("\n"), b = (await end(true)).split("\n");
		const i = a.findIndex((l, n) => l !== b[n]);
		ok(a.join() === b.join(), `${a[i]} // ${b[i]}`);
	});
	test(`liike pois, kevyet ominaisuudet ja kopiot · ${w}`, async (p) => {
		const count = () => p.evaluate(() => document.getAnimations().filter((a) => a.id.startsWith("sm-")).length);
		await api(p, "show", { mix, at: "typed", reduce: true });
		await api(p, "send");
		await api(p, "archive", "k6");
		await api(p, "arrive");
		ok(!(await count()), "moves");
		await api(p, "show", { mix, at: "typed", reduce: false });
		await api(p, "hold");
		for (const [act, arg] of [["send"], ["archive", "k6"], ["arrive"], ["finish", "k3"], ["name"], ["restore"]]) {
			await api(p, act, arg);
			const bad = await p.evaluate(() => {
				const light = new Set(["transform", "translate", "opacity", "clipPath", "visibility", "zIndex", "offset", "computedOffset", "easing", "composite"]);
				return [
					...document.getAnimations().filter((a) => a.id.startsWith("sm-")).flatMap((a) => a.effect.getKeyframes().flatMap(Object.keys)).filter((k) => !light.has(k)),
					...[...document.querySelectorAll(".sm-mask, .sm-new, .sm-under")].filter((e) => e.ariaHidden !== "true" || e.querySelector("[id], [data-testid]")).map((e) => e.className),
				];
			});
			ok(!bad.length, `${act}: ${bad}`);
			await api(p, "step", 50);
		}
	});
	test(`60 riviä, vieritetty kohta pysyy · ${w}`, async (p) => {
		await api(p, "show", { mix, rows: 60 });
		await p.evaluate(() => (document.querySelector(".ah-rail-convs").scrollTop = 600));
		await p.waitForTimeout(150);
		await p.evaluate(() => {
			const box = document.querySelector(".ah-rail-convs").getBoundingClientRect();
			const li = [...document.querySelectorAll(".ah-rail li[data-testid^=agent-item]")].find((e) => e.getBoundingClientRect().top > box.top + 90);
			const seen = (window.seen = new Set());
			const look = () => (seen.add(Math.round(li.querySelector(".ah-nav-label").getBoundingClientRect().top)), requestAnimationFrame(look));
			look();
		});
		await api(p, "arrive");
		await api(p, "finish");
		await p.waitForTimeout(900);
		const seen = await p.evaluate(() => [...window.seen]);
		ok(Math.max(...seen) - Math.min(...seen) <= 1, `row stood at ${seen}`);
	});
	test(`puhelin: pyyhkäisy · ${w}`, async (p, page) => {
		await api(p, "show", { mix, drawer: true, w: 390 });
		const cdp = await page.context().newCDPSession(page);
		const drag = async (id, dx, dy = 0) => {
			await p.locator(row(id)).scrollIntoViewIfNeeded();
			const [x, y] = await at(p, row(id));
			const send = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
			await send("touchStart", x, y);
			for (let i = 1; i <= 8; i++) {
				await send("touchMove", x + (dx * i) / 8, y + (dy * i) / 8);
				await p.waitForTimeout(18);
			}
			await p.waitForTimeout(80);
			await send("touchEnd");
		};
		await drag("k6", -50);
		ok(!(await rows(p)).includes("k6:"), "a short swipe archived");
		await drag("k6", -4, -70);
		ok(!(await rows(p)).includes(":"), "scrolling archived");
		await p.waitForTimeout(300);
		await drag("k5", -150);
		ok((await rows(p)).includes("k5:"), `a long swipe did not: ${await rows(p)}`);
		ok((await api(p, "state")).open === "k3", "the swipe opened a row");
		await still(p);
		ok(!(await rows(p)).includes("k5"), await rows(p));
		ok((await p.locator(".sm-under").count()) === 0, "something left under");
		await p.tap(`${row("k7")} .ah-nav-link`);
		ok((await api(p, "state")).open === "k7", "a tap did not open");
		await p.waitForFunction(() => !window.sidebarMotion.state().drawer);
	}, { w: 390 });
	test(`kapea sivupalkki · ${w}`, async (p) => {
		await api(p, "show", { mix, folded: true, at: "typed" });
		await api(p, "send");
		await api(p, "finish", "k4");
		await still(p);
		const n = await p.locator(".product .ah-now-dots li").count();
		ok(n === 5, `${n} dots`);
	});
}
test("uusi odottaa, kunnes hiiri lähtee", async (p) => {
	await api(p, "show", { mix: "333" });
	await p.hover(row("k7"));
	await api(p, "arrive");
	await p.waitForTimeout(800);
	ok(!(await rows(p)).includes("k11"), "came under the hand");
	ok((await p.innerText(".sm-new")) === "1 uusi", "no word of it");
	await p.mouse.move(900, 300);
	await still(p);
	ok((await rows(p)).includes("k11"), "did not come");
});
for (const w of [390, 760, 900, 1280, 1920])
	test(`leveys ${w}`, async (p) => {
		for (const theme of ["light", "dark"])
			for (const o of [{ at: "typed" }, { at: "list", rows: 60, drawer: true }]) {
				await api(p, "show", { ...o, theme, w: 0 });
				const x = await p.evaluate(() => {
					const e = document.scrollingElement, s = document.querySelector(".product").getBoundingClientRect(), c = document.querySelector(".product .ah-cbox").getBoundingClientRect();
					return [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight, c.bottom - s.bottom, s.right - innerWidth].map(Math.round);
				});
				ok(x.every((n) => n <= 0), `${theme} ${JSON.stringify(o)}: ${x}`);
			}
	}, { w });
for (const mix of ["111", "222", "333", "132"])
	for (const w of [1280, 390])
		test(`koko sarja päättyy · ${mix} ${w}`, async (p) => {
			await api(p, "mix", mix);
			await p.click("#all");
			await p.waitForFunction(() => window.sidebarMotion.state().now === "all");
			await p.waitForFunction(() => window.sidebarMotion.state().now === undefined, null, { timeout: 45000 });
			await still(p);
			ok((await p.locator(".sm-pointer, .sm-mask").count()) === 0, "pictures left");
			const s = await rows(p);
			ok(!s.includes(":") && s.includes("k11") === false && s.includes("k12"), s);
			ok(s.includes("n11"), s);
		}, { w });
test("napit, yhdistelmä ja neljäsosa", async (p) => {
	await p.selectOption("#way2", "3");
	ok((await p.innerText("#mix")).includes("1-3-1"), await p.innerText("#mix"));
	await p.click("#m1");
	await p.click("#slow");
	await p.waitForFunction(() => document.getAnimations().some((a) => a.id.startsWith("sm-") && a.playbackRate === 0.25), null, { timeout: 8000 });
	await p.click(row("k5"));
	ok((await api(p, "state")).now === undefined, "the replay goes on");
	await p.click("#recommended");
	ok((await p.innerText("#mix")).includes("suositus"), await p.innerText("#mix"));
	await p.click("#today");
	ok((await p.innerText("#mix")).includes("0-0-0"), await p.innerText("#mix"));
});
test("osoite pitää yhdistelmän", async (p) => {
	ok((await api(p, "mix")) === "0-4-2" && (await p.inputValue(field)) !== "", await api(p, "mix"));
}, { query: "?mix=042&at=typed" });

let failed = 0;
const began = Date.now();
const [part, parts] = (option("--part") ?? "0/1").split("/").map(Number);
tests.splice(0, tests.length, ...tests.filter((_, i) => i % parts === part));
async function worker() {
	for (let t = tests.shift(); t; t = tests.shift()) {
		const phone = t.w === 390;
		const ctx = await browser.newContext({ viewport: { width: t.w ?? 1280, height: phone ? 844 : 900 }, reducedMotion: "no-preference", hasTouch: phone, isMobile: phone });
		const page = await ctx.newPage();
		const wrong = [];
		page.on("pageerror", (e) => wrong.push(e.message));
		page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.location().url) && wrong.push(m.text()));
		try {
			if (slow > 1) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
			await page.goto(`${base}/frame${t.query ?? ""}`);
			const frame = await (await page.waitForSelector("#f")).contentFrame();
			await frame.waitForFunction(() => window.sidebarMotion && document.querySelector(".product .ah-cbox"));
			await frame.waitForTimeout(120);
			const p = new Proxy(frame, { get: (f, k) => (k === "keyboard" || k === "mouse" ? page[k] : typeof f[k] === "function" ? f[k].bind(f) : f[k]) });
			await t.run(p, page);
			ok(!wrong.length, wrong.join("; "));
			console.log(`ok   ${t.name}`);
		} catch (e) {
			failed++;
			console.log(`FAIL ${t.name}: ${e.message.split("\n").slice(0, 2).join(" ")} ${wrong.slice(0, 2)}`);
		}
		await ctx.close();
	}
}
await Promise.all([worker(), worker()]);
await browser.close();
server.close();
console.log(`${failed ? `${failed} failed` : "all passed"} in ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(failed ? 1 : 0);
