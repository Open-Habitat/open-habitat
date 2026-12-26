import type { DictationDeps } from "../../../../web/src/app/dictation";
import { everyTalk } from "./data";

// The host's part of the page: recaps, uploads and dictation answer from
// here, because the view has no network.

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path.startsWith("/api/v1/attachments/")) return new Response("Esimerkkitiedosto. Tuotteessa tässä näkyy liitteesi.", { headers: { "content-type": "text/plain" } });
  const id = /\/agents\/([^/]+)\/recap$/.exec(path)?.[1];
  const talk = everyTalk().find((t) => t.id === id);
  if (!id) return new Response("", { status: 404 });
  const at = Date.now() - (talk?.minutes ?? 0) * 60_000;
  return new Response(JSON.stringify({
    schema_version: 1, latest_message: "m", latest_message_at: new Date(at).toISOString(),
    recap: talk?.recap ? { recap: talk.recap, next: talk.next, through: "m", generated_at: at } : null,
  }), { headers: { "content-type": "application/json" } });
};

// A picked file is "saved" here. Every type answers as a file, never as an
// image, whose thumbnail the view could not fetch.
let uploads = 0;
class Upload {
  upload: { onprogress?: (e: { loaded: number }) => void; onload?: () => void } = {};
  status = 201;
  response = new ArrayBuffer(0);
  responseType = "";
  onload?: () => void;
  open() {}
  setRequestHeader() {}
  abort() {}
  getResponseHeader() { return "application/json"; }
  getAllResponseHeaders() { return "content-type: application/json\r\n"; }
  send(file: File) {
    const id = `22222222-2222-4222-8222-${String(++uploads).padStart(12, "0")}`;
    window.setTimeout(() => this.upload.onprogress?.({ loaded: file.size / 2 }), 150);
    window.setTimeout(() => this.upload.onload?.(), 350);
    window.setTimeout(() => {
      this.response = new TextEncoder().encode(JSON.stringify({ schema_version: 1, id, path: `/home/aino/liitteet/${id}`, content_type: "application/octet-stream", size: file.size })).buffer as ArrayBuffer;
      this.onload?.();
    }, 500);
  }
}
window.XMLHttpRequest = Upload as never;

/** What the microphone "hears": the moment's own message, word by word. */
export const heard = { text: "" };
export const dictation = {
  mint: async () => ({ schema_version: 1, api_key: "esimerkki", expires_at: new Date(Date.now() + 60_000).toISOString(), websocket_url: "wss://puhe.example/", max_session_seconds: 600 }),
  microphone: async () => ({ getTracks: () => [{ stop() {} }] }),
  capture: async (_: MediaStream, onFrame: (pcm: Int16Array, level: number) => void) => {
    const timer = window.setInterval(() => onFrame(new Int16Array(1600), 0.15 + Math.random() * 0.4), 100);
    return { sampleRate: 16000, close: () => clearInterval(timer) };
  },
  socket: () => {
    const words = heard.text.split(" ");
    let at = 0;
    let timer = 0;
    const ws: Record<string, unknown> & { onopen?: () => void; onmessage?: (e: { data: string }) => void; onclose?: () => void } = {
      send(data: unknown) {
        if (data !== "") return;
        clearInterval(timer);
        const rest = words.slice(at).join(" ");
        ws.onmessage?.({ data: JSON.stringify({ tokens: rest ? [{ text: (at ? " " : "") + rest, is_final: true }] : [], finished: true }) });
        ws.onclose?.();
      },
      close() { clearInterval(timer); },
    };
    window.setTimeout(() => {
      ws.onopen?.();
      timer = window.setInterval(() => {
        if (at >= words.length) return;
        ws.onmessage?.({ data: JSON.stringify({ tokens: [{ text: (at ? " " : "") + words[at], is_final: true }] }) });
        at++;
      }, 260);
    }, 250);
    return ws;
  },
  now: () => Date.now(),
  setInterval: (run: () => void, ms: number) => window.setInterval(run, ms),
  clearInterval: (id: number) => window.clearInterval(id),
} as unknown as DictationDeps;
