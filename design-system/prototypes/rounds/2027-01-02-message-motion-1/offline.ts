import { after } from "./clock";

// What the host would answer. The page is one file without a network: an
// uploaded picture stays in this tab and its address is turned to its bytes.
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
Object.defineProperty(crypto, "randomUUID", { value: uuid });
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
Object.defineProperty(navigator, "clipboard", {
	value: { writeText: async () => {}, readText: async () => "" },
});
window.fetch = async () => new Response("{}", { status: 404 });

const files = new Map<string, string>();
const sizes = new Map<string, [number, number]>();
/** A picture the page already holds has its size at once in the sent message,
 * so the room made for the message is right from the first frame. */
export function size(list: Iterable<HTMLImageElement>) {
	for (const img of list) {
		const known = sizes.get(img.src);
		if (!known || img.style.width) continue;
		const most = getComputedStyle(img);
		const k = Math.min(1, Number.parseFloat(most.maxWidth) / known[0], Number.parseFloat(most.maxHeight) / known[1]);
		img.style.width = `${known[0] * k}px`;
		img.style.height = `${known[1] * k}px`;
	}
}
const address = /^\/api\/v1\/attachments\/([0-9a-f-]{36})(?:\/thumbnail)?$/;
const bytes = (url: string) => files.get(address.exec(url)?.[1] ?? "") ?? url;
const put = Element.prototype.setAttribute;
Element.prototype.setAttribute = function (name: string, value: string) {
	put.call(this, name, name === "src" ? bytes(value) : value);
};
// React sets a mounted picture's address once more, as a property.
const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
Object.defineProperty(HTMLImageElement.prototype, "src", {
	...src,
	set(value: string) {
		src.set!.call(this, bytes(value));
	},
});

/** An upload of half a second, with the steps a real one reports. */
class Upload {
	upload: { onprogress?: (e: { loaded: number }) => void; onload?: () => void } = {};
	status = 0;
	response = new ArrayBuffer(0);
	responseType = "";
	onload?: () => void;
	onerror?: () => void;
	onabort?: () => void;
	private gone = false;
	open() {}
	setRequestHeader() {}
	getResponseHeader = () => "application/json";
	abort() {
		this.gone = true;
		this.onabort?.();
	}
	send(file: File) {
		const id = uuid();
		const data = new FileReader();
		const read = new Promise<void>((ok) => {
			data.onload = () => {
				files.set(id, String(data.result));
				const image = new Image();
				image.onload = () => {
					sizes.set(image.src, [image.naturalWidth, image.naturalHeight]);
					ok();
				};
				image.onerror = () => ok();
				image.src = String(data.result);
			};
		});
		data.readAsDataURL(file);
		const at = (ms: number, fn: () => void) => after(ms, () => this.gone || fn());
		for (const i of [1, 2, 3])
			at(i * 110, () => this.upload.onprogress?.({ loaded: (file.size * i) / 4 }));
		at(440, () => this.upload.onload?.());
		at(520, () => {
			void read.then(() => {
				this.status = 200;
				this.response = new TextEncoder().encode(
					JSON.stringify({
						schema_version: 1,
						id,
						path: `/example/attachments/${id}`,
						content_type: file.type || "application/octet-stream",
						size: file.size,
					}),
				).buffer as ArrayBuffer;
				this.onload?.();
			});
		});
	}
}
window.XMLHttpRequest = Upload as unknown as typeof XMLHttpRequest;

/** A drawn map for the replays; no photograph. */
export async function picture(): Promise<File> {
	const c = document.createElement("canvas");
	c.width = 480;
	c.height = 320;
	const g = c.getContext("2d")!;
	g.fillStyle = "#cfe0c4";
	g.fillRect(0, 0, 480, 320);
	g.fillStyle = "#8fb7cf";
	g.beginPath();
	g.ellipse(350, 220, 120, 70, -0.3, 0, 7);
	g.fill();
	g.fillStyle = "#5f8f5a";
	for (let i = 0; i < 26; i++) {
		const x = (i * 97) % 300, y = 20 + ((i * 61) % 260);
		g.beginPath();
		g.moveTo(x, y + 26);
		g.lineTo(x + 11, y);
		g.lineTo(x + 22, y + 26);
		g.fill();
	}
	g.strokeStyle = "#b4512f";
	g.lineWidth = 7;
	g.setLineDash([16, 11]);
	g.beginPath();
	g.moveTo(30, 290);
	g.bezierCurveTo(140, 150, 240, 300, 300, 120);
	g.stroke();
	const bytes = Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0));
	return new File([bytes], "reitti.png", { type: "image/png" });
}

// The field's bottom row measures whether its labels fit (useRowFit), and a
// chip still on its way would count as not fitting. It is asked about places,
// not about what moves on top of them. Production needs the same.
const wide = Object.getOwnPropertyDescriptor(Element.prototype, "scrollWidth")!;
Object.defineProperty(Element.prototype, "scrollWidth", {
	...wide,
	get() {
		const row = (this as Element).closest<HTMLElement>(".ah-crow");
		if (!row) return wide.get!.call(this);
		row.dataset.measured = "";
		const w = wide.get!.call(this);
		delete row.dataset.measured;
		return w;
	},
});

// The same for a card, which measures the corner its icons need (OfferCard):
// a card laid down is a little larger than its place when it is asked.
const rect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () {
	const card = this.matches(".ah-offer-acts, .ah-offer-title") && this.closest<HTMLElement>(".ah-offer");
	if (!card) return rect.call(this);
	card.dataset.measured = "";
	const r = rect.call(this);
	delete card.dataset.measured;
	return r;
};
