// What the production message field reads from the host, made up here: skills,
// files, a stream of dictated words and an upload that stays in this page.
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import type { DictationDeps } from "../../../../web/src/app/dictation";

const skill = (name: string, description: string) => ({
	name: `skill:${name}`,
	description,
	source: "skill" as const,
	scope: "user" as const,
	terminal_only: false,
});
const skills = [
	skill("kuvatekstit", "Kirjoittaa kuvatekstit yhtenäiseen muotoon"),
	skill("oikoluku", "Tarkistaa kielen ja ehdottaa korjaukset"),
	skill("taitto", "Taittaa vihkon tai kortit valmiiksi painoon"),
	skill("kutsulista", "Pitää vastaanottajat ja vastaukset ajan tasalla"),
	skill("tarjouspyynto", "Pyytää painotaloilta vertailukelpoiset tarjoukset"),
];
const paths = [
	"kutsu/kutsu-fi.md",
	"kutsu/kartta.svg",
	"kuvat/luettelo.csv",
	"kuvat/tekijat.md",
	"tekstit/kuvatekstit.md",
	"tekstit/seinateksti.md",
	"README.md",
];
const files: ComposerSources["files"] = async (query) => {
	const found = paths.filter((p) => p.includes(query.toLowerCase()));
	return {
		files: found.map((path) => ({ path })),
		matched: found.length,
		truncated: false,
	};
};
const preview: ComposerSources["preview"] = async (path) => ({
	path,
	kind: "text",
	text: `${path.split("/").pop()}\n\nKeksitty tiedosto tätä kokeilua varten.`,
	truncated: false,
});
/** Everything the conversation's field has, its commands included. */
export const allSources = (said: (text: string) => void): ComposerSources => ({
	commands: async () => ({
		answered_by: "running",
		commands: [
			...skills,
			{
				name: "viikkokatsaus",
				description: "Kokoaa viikon päätökset ja avoimet asiat",
				source: "prompt",
				scope: "project",
				terminal_only: false,
			},
		],
	}),
	files,
	preview,
	browserActions: [
		{
			name: "compact",
			description: "Tiivistä keskustelu",
			run: () => said("Komento /compact tiivistäisi keskustelun. Kysymys jäi auki."),
		},
		{
			name: "new",
			description: "Aloita uusi keskustelu",
			run: () => said("Komento /new avaisi uuden keskustelun. Kysymys jäi auki."),
		},
	],
	workspaceName: "kevätnäyttely",
});
/** An answer is sent as a reply, never at the start of a message, so only
 * what works as a mention is offered: skills and files. */
export const answerSources: ComposerSources = {
	commands: async () => ({ answered_by: "running", commands: skills }),
	files,
	preview,
	workspaceName: "kevätnäyttely",
};

/* ---- Dictation: production's own engine, fed with these words ---- */

export const SPOKEN =
	"Kyllä, mutta tehdään kutsun korjaukset ensin, koska kutsu lähtee jo torstaina.";
class Words {
	readyState = 1;
	binaryType = "arraybuffer";
	onopen: (() => void) | null = null;
	onmessage: ((e: { data: string }) => void) | null = null;
	onclose: (() => void) | null = null;
	private words = SPOKEN.split(" ").map((w, i) => (i ? ` ${w}` : w));
	private at = 0;
	private timer = 0;
	constructor() {
		setTimeout(() => {
			this.onopen?.();
			this.timer = window.setInterval(() => this.next(), 260);
		}, 60);
	}
	private say(tokens: object[], finished = false) {
		this.onmessage?.({ data: JSON.stringify({ tokens, finished }) });
	}
	private next() {
		if (this.at >= this.words.length) return clearInterval(this.timer);
		const word = this.words[this.at++];
		const guess = this.words[this.at];
		this.say([
			{ text: word, is_final: true },
			...(guess ? [{ text: guess, is_final: false }] : []),
		]);
	}
	send(data: unknown) {
		// An empty frame ends the stream: what was heard becomes final.
		if (data !== "" && !(data instanceof ArrayBuffer && !data.byteLength))
			return;
		clearInterval(this.timer);
		setTimeout(() => this.say([], true), 80);
	}
	close() {
		clearInterval(this.timer);
		this.onclose?.();
	}
}
const dictation: DictationDeps = {
	mint: async () => ({
		schema_version: 1,
		api_key: "example",
		expires_at: "2099-01-01T00:00:00Z",
		websocket_url: "wss://example.invalid",
		max_session_seconds: 600,
	}),
	microphone: async () => ({ getTracks: () => [] }) as unknown as MediaStream,
	capture: async (_stream, onFrame) => {
		let n = 0;
		const timer = setInterval(() => {
			n++;
			onFrame(new Int16Array(1600), 0.12 + 0.1 * Math.abs(Math.sin(n / 2)));
		}, 100);
		return { sampleRate: 16000, close: () => clearInterval(timer) };
	},
	socket: () => new Words() as unknown as WebSocket,
	now: () => Date.now(),
	setInterval: (run, ms) => window.setInterval(run, ms),
	clearInterval: (id) => window.clearInterval(id),
};
export const speech = { onOpenSettings: () => {}, deps: dictation };

/* ---- Attachments: the upload, the thumbnail and the preview stay here ---- */

const kept = new Map<string, { url: string; file: Blob }>();
const ROUTE = /\/api\/v1\/attachments\/([0-9a-f-]{36})/;
class Upload {
	upload: {
		onprogress?: (e: { loaded: number }) => void;
		onload?: () => void;
	} = {};
	responseType = "";
	status = 0;
	response = new ArrayBuffer(0);
	onload: (() => void) | null = null;
	onerror: (() => void) | null = null;
	onabort: (() => void) | null = null;
	ontimeout: (() => void) | null = null;
	onprogress: (() => void) | null = null;
	private timer = 0;
	open() {}
	setRequestHeader() {}
	getResponseHeader() {
		return "application/json";
	}
	abort() {
		clearInterval(this.timer);
		this.onabort?.();
	}
	send(file: File) {
		let part = 0;
		this.timer = window.setInterval(() => {
			part++;
			this.upload.onprogress?.({ loaded: (file.size * part) / 5 });
			if (part < 5) return;
			clearInterval(this.timer);
			this.upload.onload?.();
			const id = crypto.randomUUID();
			kept.set(id, { url: URL.createObjectURL(file), file });
			this.status = 200;
			this.response = new TextEncoder().encode(
				JSON.stringify({
					schema_version: 1,
					id,
					path: `/attachments/${id}`,
					content_type: file.type || "application/octet-stream",
					size: file.size,
				}),
			).buffer as ArrayBuffer;
			this.onload?.();
		}, 90);
	}
}
export function keepUploadsHere() {
	Object.assign(window, { XMLHttpRequest: Upload });
	const set = Element.prototype.setAttribute;
	const local = (value: unknown) => {
		const id = ROUTE.exec(String(value))?.[1];
		return (id && kept.get(id)?.url) || String(value);
	};
	HTMLImageElement.prototype.setAttribute = function (name, value) {
		set.call(this, name, name === "src" ? local(value) : value);
	};
	// React also assigns the property once a picture with onLoad is mounted.
	const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
	Object.defineProperty(HTMLImageElement.prototype, "src", {
		...src,
		set(value) {
			src.set!.call(this, local(value));
		},
	});
	const real = window.fetch.bind(window);
	window.fetch = async (input, init) => {
		const id = ROUTE.exec(String(input))?.[1];
		const hit = id && kept.get(id);
		return hit ? new Response(hit.file) : real(input, init);
	};
}
/** A drawn landscape, as if picked from the person's own files. */
export async function samplePicture() {
	const canvas = document.createElement("canvas");
	canvas.width = 640;
	canvas.height = 420;
	const c = canvas.getContext("2d")!;
	const sky = c.createLinearGradient(0, 0, 0, 260);
	sky.addColorStop(0, "#6d8fb3");
	sky.addColorStop(1, "#f1c9a0");
	c.fillStyle = sky;
	c.fillRect(0, 0, 640, 260);
	c.fillStyle = "#33524a";
	c.beginPath();
	c.moveTo(0, 260);
	c.lineTo(150, 170);
	c.lineTo(300, 250);
	c.lineTo(470, 150);
	c.lineTo(640, 240);
	c.lineTo(640, 270);
	c.lineTo(0, 270);
	c.fill();
	c.fillStyle = "#54788f";
	c.fillRect(0, 260, 640, 160);
	const blob = await new Promise<Blob>((done) =>
		canvas.toBlob((b) => done(b!), "image/png"),
	);
	return new File([blob], "jarvi-aamulla.png", { type: "image/png" });
}
