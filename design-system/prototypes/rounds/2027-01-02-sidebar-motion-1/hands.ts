// The person's hand in the list: when it is at work there, the swipe of a
// phone, and the drawn pointer of the replays.
import { hand } from "./list";
import { rowOf, unswipe } from "./motion";
import { swipe } from "./pace";
import { wait } from "./clock";
import * as story from "./story";

const region = ".ah-rail-convs, .ah-now-dots";
const rowIn = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.ah-rail li[data-testid^="agent-item-"]') : null);
const skin = (li: HTMLElement) => li.querySelector<HTMLElement>(".ah-now-row")!;
let drag: { li: HTMLElement; x: number; y: number; at: number; dx: number; on: boolean; k: number; pointer: number } | undefined;
export const hands = { phone: false };

/** The row under the finger follows it, and its shade tells how high it is. */
function pull(li: HTMLElement, dx: number) {
	const el = skin(li),
		x = Math.min(0, dx);
	el.style.transform = x ? `translateX(${x}px)` : "";
	el.style.setProperty("--sm-up", String(Math.min(1, -x / swipe.done)));
	el.dataset.swipe = String(x);
	li.toggleAttribute("data-pulled", !!x);
	li.toggleAttribute("data-ready", -x >= swipe.done);
	let under = li.querySelector<HTMLElement>(".sm-under");
	if (x && !under) {
		under = document.createElement("span");
		under.className = "sm-under";
		under.setAttribute("aria-hidden", "true");
		under.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 8v11h16V8M3 4h18v4H3zM10 12h4"/></svg>Arkistoi';
		li.prepend(under);
	}
	if (!x) under?.remove();
}
function release(li: HTMLElement, dx: number, done: boolean) {
	const el = skin(li),
		id = li.dataset.testid!.slice(11);
	if (done) story.archive(id);
	else if (dx < 0) unswipe(el, dx, swipe.back);
	pull(li, 0);
	delete el.dataset.swipe;
}

export function listen(product: HTMLElement) {
	const inRegion = (e: Event) => e.target instanceof Element && !!e.target.closest(region);
	const kind = (e: PointerEvent) => (e.pointerType === "touch" ? "touch" : "mouse") as "touch" | "mouse";
	const on: [string, (e: never) => void][] = [
		["pointerdown", (e: PointerEvent) => {
			if (!inRegion(e) || e.button) return;
			hand.press(kind(e));
			const li = rowIn(e.target);
			if (hands.phone && li && (li.dataset.phase ?? "here") === "here" && !li.hasAttribute("data-draft"))
				drag = { li, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, on: false, k: product.getBoundingClientRect().width / product.offsetWidth || 1, pointer: e.pointerId };
		}],
		["pointermove", (e: PointerEvent) => {
			if (drag && e.pointerId === drag.pointer) {
				const dx = (e.clientX - drag.x) / drag.k,
					dy = (e.clientY - drag.y) / drag.k;
				if (!drag.on && Math.abs(dy) > swipe.from) drag = undefined;
				else if (!drag.on && dx < -swipe.from) {
					drag.on = true;
					drag.li.setPointerCapture?.(e.pointerId);
				}
				if (drag?.on) {
					drag.dx = dx + swipe.from;
					pull(drag.li, drag.dx);
				}
			}
			if (inRegion(e)) {
				if (e.pointerType !== "touch") hand.move("mouse");
			} else if (e.pointerType !== "touch" && !drag) hand.leave();
		}],
		["pointerup", (e: PointerEvent) => {
			const d = drag;
			drag = undefined;
			hand.up();
			if (!d?.on) return;
			const fast = -d.dx / Math.max(1, e.timeStamp - d.at) > swipe.fling && d.dx < -40;
			release(d.li, d.dx, d.dx <= -swipe.done || fast);
			// The press that ends a swipe opens nothing.
			const eat = (c: Event) => {
				c.stopPropagation();
				c.preventDefault();
			};
			window.addEventListener("click", eat, { capture: true, once: true });
			setTimeout(() => window.removeEventListener("click", eat, true), 60);
		}],
		["pointercancel", () => {
			if (drag?.on) release(drag.li, drag.dx, false);
			drag = undefined;
			hand.up();
		}],
		["keydown", (e: KeyboardEvent) => {
			if (inRegion(e)) hand.key();
		}],
	];
	for (const [n, fn] of on) product.addEventListener(n, fn as EventListener, true);
	const away = () => hand.leave();
	product.addEventListener("pointerleave", away);
	return () => {
		for (const [n, fn] of on) product.removeEventListener(n, fn as EventListener, true);
		product.removeEventListener("pointerleave", away);
	};
}

// ---- the drawn hand of the replays -------------------------------------------------
let shown: HTMLElement | undefined;
let at = { x: 0, y: 0 };
const product = () => document.querySelector<HTMLElement>(".product")!;
function put(x: number, y: number) {
	at = { x, y };
	if (shown) shown.style.translate = `${x}px ${y}px`;
}
export function pointer(x: number, y: number) {
	shown?.remove();
	shown = document.createElement("i");
	shown.className = "sm-pointer";
	shown.toggleAttribute("data-finger", hands.phone);
	shown.setAttribute("aria-hidden", "true");
	shown.innerHTML = hands.phone ? "" : '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M3 2l15 13-7 .8 4 7.4-3.3 1.7-3.8-7.5L3 22z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
	product().append(shown);
	put(x, y);
}
export function noPointer() {
	shown?.remove();
	shown = undefined;
	for (const li of document.querySelectorAll("[data-hover]")) li.removeAttribute("data-hover");
}
const middle = (el: Element) => {
	const p = product(),
		k = p.getBoundingClientRect().width / p.offsetWidth || 1,
		o = p.getBoundingClientRect(),
		b = el.getBoundingClientRect();
	return { x: (b.x + b.width / 2 - o.x) / k, y: (b.y + b.height / 2 - o.y) / k };
};
function touchAt() {
	if (!shown || hands.phone) return;
	const p = product(),
		k = p.getBoundingClientRect().width / p.offsetWidth || 1,
		o = p.getBoundingClientRect();
	const el = document.elementFromPoint(o.x + at.x * k, o.y + at.y * k),
		li = rowIn(el);
	for (const x of document.querySelectorAll("[data-hover]")) if (x !== li) x.removeAttribute("data-hover");
	li?.setAttribute("data-hover", "");
	if (el?.closest(region)) hand.move("mouse");
	else hand.leave();
}
/** Steps of a drawn move; false when the replay has been given up. */
export async function go(to: Element | { x: number; y: number } | null | undefined, ms: number, goes: () => boolean) {
	if (!to || !shown) return goes();
	const end = to instanceof Element ? middle(to) : to,
		from = { ...at },
		n = Math.max(1, Math.round(ms / 16));
	for (let i = 1; i <= n; i++) {
		await wait(16);
		if (!goes()) return false;
		const p = i / n,
			e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
		put(from.x + (end.x - from.x) * e, from.y + (end.y - from.y) * e);
		touchAt();
	}
	return true;
}
export async function press(goes: () => boolean, act: () => void) {
	shown?.setAttribute("data-press", "");
	await wait(90);
	if (!goes()) return false;
	act();
	await wait(60);
	shown?.removeAttribute("data-press");
	return goes();
}
/** A finger pulls a row aside. */
export async function pullAway(id: string, goes: () => boolean) {
	const li = rowOf(id);
	if (!li || !shown) return goes();
	hand.press("touch");
	shown.setAttribute("data-press", "");
	const from = at.x,
		n = 15;
	for (let i = 1; i <= n; i++) {
		await wait(16);
		if (!goes()) {
			pull(li, 0);
			hand.up();
			return false;
		}
		const p = i / n,
			dx = -150 * (1 - (1 - p) ** 2);
		put(from + dx, at.y);
		pull(li, dx);
	}
	hand.up();
	release(li, -150, true);
	shown.removeAttribute("data-press");
	return goes();
}
