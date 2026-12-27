// NewConversationTools imports firstMessages, which claims an ID at module load.
// This page has no outbox or other tabs, including in an opaque review frame.
if (!crypto.randomUUID)
	Object.defineProperty(crypto, "randomUUID", {
		value: () => "00000000-0000-4000-8000-000000000001",
	});
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
window.fetch = async () => new Response(null, { status: 404 });

// A fixed utterance, without microphone permissions or a speech connection.
import type { DictationDeps } from "../../../../web/src/app/dictation";
export const speech: DictationDeps = {
	mint: async () => ({
		schema_version: 1,
		api_key: "demo",
		expires_at: new Date(Date.now() + 600000).toISOString(),
		websocket_url: "",
		max_session_seconds: 600,
	}),
	microphone: async () => new MediaStream(),
	capture: async () => ({ sampleRate: 48000, close() {} }),
	socket() {
		const socket = {
			readyState: 1,
			close() {
				Object.assign(socket, { readyState: 3 });
			},
			send(data: string) {
				if (data === "") queueMicrotask(() => reply({ finished: true }));
			},
		} as unknown as WebSocket;
		function reply(body: object) {
			socket.onmessage?.(
				new MessageEvent("message", { data: JSON.stringify(body) }),
			);
		}
		queueMicrotask(() => {
			socket.onopen?.(new Event("open"));
			reply({ tokens: [{ text: "Tee ensin lyhyt luonnos.", is_final: true }] });
		});
		return socket;
	},
	now: Date.now,
	setInterval: (fn, ms) => window.setInterval(fn, ms),
	clearInterval: (id) => window.clearInterval(id),
};
