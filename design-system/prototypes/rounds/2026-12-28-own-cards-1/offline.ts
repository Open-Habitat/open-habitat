import type { DictationDeps } from "../../../../web/src/app/dictation";
import { ask } from "./model";
// Like the start-page round: NewConversationTools imports firstMessages,
// which claims an ID at load even on the checker's plain HTTP origin.
// This isolated fixture must never coordinate with other tabs.
if (!crypto.randomUUID)
	Object.defineProperty(crypto, "randomUUID", {
		value: () => "00000000-0000-4000-8000-000000000001",
	});
Object.defineProperty(window, "BroadcastChannel", { value: undefined });

// Exercise the real composer without opening the microphone or a socket.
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
			reply({ tokens: [{ text: ask, is_final: true }] });
		});
		return socket;
	},
	now: Date.now,
	setInterval: (fn, ms) => window.setInterval(fn, ms),
	clearInterval: (id) => window.clearInterval(id),
};
