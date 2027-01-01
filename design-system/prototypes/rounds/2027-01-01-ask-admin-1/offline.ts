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
