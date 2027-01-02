// What the shared round check cannot know: that the field is never lost, the
// text being read stays still, one sentence is said, and a movement that is cut
// short ends where it should. node check-motion.mjs [width …]
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(resolve(here, "../../../../web/package.json"))("playwright");
const page = pathToFileURL(resolve(here, "../../dist/2027-01-02-handoff-motion-1/offline.html")).href;
const widths = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ executablePath: process.env.PROTO_CHROMIUM || undefined });
const bad = [];
let said = 0;
const ok = (what, good, found = "") => {
	said++;
	if (!good) bad.push(`${what} ${JSON.stringify(found)}`);
};
for (const w of widths.length ? widths : [1280, 390]) {
	const p = await browser.newPage({ viewport: { width: w, height: 844 } });
	p.on("pageerror", (e) => ok(`${w}: virhe`, false, e.message));
	p.on("console", (m) => m.type() === "error" && ok(`${w}: konsoli`, false, m.text()));
	await p.goto(page);
	await p.waitForFunction(() => window.handoffMotion);
	await p.evaluate(() => {
		const m = window.handoffMotion;
		window.$ = (s) => document.querySelector(`.product ${s}`);
		const y = (e) => e && Math.round(e.getBoundingClientRect().top * 10) / 10;
		window.at = () => ({
			field: y($("[data-testid=message-input]")),
			text: y([...document.querySelectorAll(".hm-past .ah-feed > *")].find((e) => e.textContent.includes("Kartta on tekeillä"))),
			focus: document.activeElement?.dataset.testid ?? document.activeElement?.tagName,
			moving: m.state().moving,
			left: document.querySelectorAll(".hm-ghost, .hm-mask").length,
			mode: m.state().mode,
			value: $("[data-testid=message-input]")?.value ?? $("[data-testid=message-input]")?.textContent,
		});
		window.spoken = [];
		new MutationObserver(() => {
			const t = document.querySelector(".sr").textContent;
			if (t && t !== spoken.at(-1)) spoken.push(t);
		}).observe(document.querySelector(".sr"), { childList: true, characterData: true, subtree: true });
	});
	const go = (o) => p.evaluate((o) => void window.handoffMotion.show(o), o).then(() => p.waitForTimeout(120));
	const see = () => p.evaluate(() => window.at());
	const step = (ms) => p.evaluate((ms) => window.handoffMotion.step(ms), ms).then(() => p.waitForTimeout(25)).then(see);
	for (const v of [0, 1, 2, 3, 4]) {
		const n = `${w}/${v}`;
		await p.evaluate(() => window.handoffMotion.hold());
		// A start of three seconds, written into from the first moment.
		await go({ v, at: "offer", delay: 3000, case: "plain", draft: "Mainitse" });
		await p.evaluate(() => (spoken.length = 0));
		const first = await see();
		await p.evaluate(() => $("[data-testid=handoff-start]").focus());
		await p.keyboard.press("Enter");
		let a = await see();
		ok(`${n} painallus avaa odotuksen`, a.mode === "wait", a);
		if (v) ok(`${n} kohdistus kentässä heti`, a.focus === "message-input", a.focus);
		await p.evaluate(() => $("[data-testid=message-input]").focus());
		await p.keyboard.press("End");
		// A scroll position stands on a whole pixel, so the text may differ by one.
		for (let i = 0; i < 60; i++) {
			if (i === 4) await p.keyboard.type(" myös");
			if (i === 50) await p.keyboard.type(" parkki");
			a = await step(50);
			ok(`${n} kenttä paikallaan ${i * 50}`, Math.abs(a.field - first.field) < 1, [first.field, a.field]);
			if (i < 58 && v !== 1) ok(`${n} luettava teksti paikallaan ${i * 50}`, Math.abs(a.text - first.text) < 1.05, [first.text, a.text]);
		}
		a = await step(900);
		ok(`${n} auki`, a.mode === "open" && a.focus === "message-input" && a.value.includes("Mainitse myös parkki"), a);
		a = await step(4200);
		a = await step(1000);
		ok(`${n} liike loppui eikä jätä kopioita`, a.moving === 0 && a.left === 0, a);
		ok(`${n} yksi ilmoitus`, (await p.evaluate(() => spoken)).length === 1, await p.evaluate(() => spoken));
		// Away and back.
		await p.evaluate(() => window.handoffMotion.back());
		ok(`${n} takaisin: kohdistus`, (await see()).focus === "archived-foot-successor", (await see()).focus);
		await step(120);
		await p.evaluate(() => window.handoffMotion.forward());
		await step(900);
		a = await step(300);
		ok(`${n} kesken käännetty palaa uuteen`, a.mode === "open" && a.moving === 0 && a.left === 0, a);
		// Sent during the wait, then the start fails: the text returns.
		await go({ v, at: "offer", delay: 3000, case: "fails", draft: "Eka" });
		await p.evaluate(() => window.handoffMotion.press());
		await step(300);
		await p.evaluate(() => window.handoffMotion.send());
		a = await step(100);
		ok(`${n} odottaessa lähetetty jää jonoon`, (await p.evaluate(() => window.handoffMotion.state().queue.length)) === 1);
		await step(2700);
		await step(600);
		a = await step(300);
		ok(`${n} epäonnistunut palauttaa`, a.mode === "offer" && a.value === "Eka" && a.moving === 0 && a.left === 0, a);
		// The server answers in the middle of the first movement.
		for (const which of ["plain", "fails"]) {
			await go({ v, at: "offer", delay: 150, case: which });
			await p.evaluate(() => window.handoffMotion.press());
			await step(160);
			await step(1100);
			a = await step(1200);
			const moved = await see();
			ok(`${n} ${which} kesken liikkeen`, a.mode === (which === "plain" ? "open" : "offer") && a.moving === 0 && a.left === 0, a);
			if (which === "fails") ok(`${n} ehdotus takaisin`, await p.evaluate(() => $("[data-testid=handoff-start]").getBoundingClientRect().height > 10), moved);
		}
		// Without movement everything is in place at once.
		await go({ v, at: "offer", delay: 500, case: "plain", reduce: true });
		await p.evaluate(() => window.handoffMotion.press());
		a = await see();
		ok(`${n} liike pois`, a.mode === "wait" && a.moving === 0 && (await p.evaluate(() => document.querySelector(".product").getAnimations({ subtree: true }).length)) === 0, a);
		await go({ reduce: false });
	}
	await p.close();
}
await browser.close();
console.log(`${said} tarkistusta, ${bad.length} virhettä`);
const seen = new Set();
for (const b of bad) {
	const name = b.replace(/\d+ [[{].*/, "");
	if (!seen.has(name)) console.log("  ", b);
	seen.add(name);
}
process.exit(bad.length ? 1 : 0);
