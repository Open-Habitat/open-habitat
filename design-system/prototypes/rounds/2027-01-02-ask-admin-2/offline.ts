// The production tools claim a document id at load, also on the checker's
// plain HTTP origin, and this page must not coordinate with other tabs.
if (!crypto.randomUUID)
	Object.defineProperty(crypto, "randomUUID", {
		value: () => "00000000-0000-4000-8000-000000000001",
	});
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
// A sandboxed view may not use the clipboard; the copy buttons still answer.
Object.defineProperty(navigator, "clipboard", {
	value: { writeText: async () => {}, readText: async () => "" },
});
// The story has its own calendar: it starts on a Thursday and goes on the next
// Monday, whatever the day it is looked at.
const Real = Date;
const loaded = Real.now();
let base = Real.parse("2027-01-07T13:05:00");
class StoryDate extends Real {
	constructor(...a: unknown[]) {
		// @ts-expect-error The native constructor's own overloads.
		super(...(a.length ? a : [StoryDate.now()]));
	}
	static now() {
		return base + (Real.now() - loaded);
	}
}
window.Date = StoryDate as DateConstructor;
export function setNow(iso: string) {
	base = Real.parse(iso) - (Real.now() - loaded);
}
