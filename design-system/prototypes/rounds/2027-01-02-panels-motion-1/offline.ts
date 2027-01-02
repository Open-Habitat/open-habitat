// What the host would answer. The page is one file without a network.
let n = 0;
Object.defineProperty(crypto, "randomUUID", { value: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {}, readText: async () => "" } });
window.fetch = async () => new Response("{}", { status: 404 });
