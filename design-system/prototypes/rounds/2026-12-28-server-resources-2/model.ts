export const moments = {
	demo: "Päivästä varoitukseen",
	normal: "Tavallinen päivä",
	build: "Käännös · kaikki ytimet",
	low: "Muisti vähissä",
	own: "Kaksi omaa työtä",
	other: "Kuorma muualla",
	orphan: "Työ jäi käyntiin",
	runaway: "Työ kasvaa hallitsematta",
	overload: "Pitkä jono",
	silent: "Ei vastausta",
	busy: "Palvelu vastaa 503",
	back: "Yhteys palasi",
	history: "Katko klo 13.46",
	disk: "Levy täyttyy",
	missing: "Lukema puuttuu",
	limit: "Työn raja tuli vastaan",
	small: "2 säiettä · ei vaihtomuistia eikä grafiikkaa",
	large: "64 säiettä",
	absent: "btop puuttuu",
};
export type Moment = keyof typeof moments;
export type Sort = "memory" | "cpu" | "io" | "name";
export type Scene = {
	v: number;
	at: Moment;
	admin: boolean;
	people: boolean;
	privateInfo: boolean;
	open: boolean;
	glance: boolean;
	history: boolean;
	day: boolean;
	cursor?: number;
	tick: number;
	live: boolean;
	rank: number;
	inner?: Sort;
	direct: boolean;
	sort: Sort;
	asc: boolean;
	group: "accounts" | "jobs" | "processes";
	expanded: string[];
	filter: string;
	selected?: number;
	confirm?: number;
	stopped: number[];
	since?: number;
	terminal: boolean;
	draft: string;
	sent: string[];
	copy?: string;
};
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };
export const defaults: Scene = {
	v: 1,
	at: "demo",
	admin: false,
	people: false,
	privateInfo: false,
	open: true,
	glance: false,
	history: false,
	day: false,
	tick: 0,
	live: true,
	direct: false,
	rank: 0,
	sort: "memory",
	asc: false,
	group: "jobs",
	expanded: [],
	filter: "",
	stopped: [],
	terminal: false,
	draft: "Tee vielä pienet esikatselukuvat.",
	sent: [],
};
export function start(change: Partial<Scene>): Scene {
	const { v = 1, at = "demo", admin, people } = change;
	return {
		...defaults,
		direct: v === 3,
		history: at === "history",
		cursor: at === "history" ? 826 : undefined,
		group: admin || people ? "accounts" : v === 3 ? "processes" : "jobs",
		expanded:
			v === 2
				? [
						"kajo",
						"havu",
						"kuura",
						"system",
						"images",
						"album",
						"archive",
						"video",
						"loose",
					]
				: v === 3 && matchMedia("(min-width:801px)").matches
					? ["kajo", "havu", "kuura", "system"]
					: [],
		rank: change.tick ?? 0,
		...change,
	};
}
export const num = (n: number) => n.toFixed(1).replace(".", ",");
export function clock(t: number) {
	const m = (t + 1440) % 1440;
	return `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
}
export const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);
export type Proc = {
	id: number;
	account: string;
	job: string;
	title: string;
	kind: string;
	cmd: string;
	age: number;
	memory: number;
	cpu: number;
	io: number;
	loss: string;
	parent?: number;
};
export const program = (p: Proc) => p.cmd.split(" ")[0];
export const age = (seconds: number) =>
	seconds < 60
		? `${seconds} s`
		: seconds < 3600
			? `${Math.floor(seconds / 60)} min`
			: `${Math.floor(seconds / 3600)} h`;
export function usage(rows: Proc[]) {
	return rows.reduce(
		(a, p) => ({
			memory: a.memory + p.memory,
			cpu: a.cpu + p.cpu,
			io: a.io + p.io,
		}),
		{ memory: 0, cpu: 0, io: 0 },
	);
}
export function readings(s: Scene, tick = s.tick) {
	const { at } = s,
		offline = at === "silent" || at === "busy",
		past = at === "history" || at === "back";
	const t = offline ? Math.min(0, tick) : tick;
	const threads = at === "small" ? 2 : at === "large" ? 64 : 16;
	const ramp =
		at === "demo"
			? Math.min(1, Math.max(0, t / 9))
			: ["own", "low"].includes(at)
				? 1
				: 0;
	const elsewhere = at === "other" || offline,
		build = at === "build",
		over = at === "overload";
	const drift = Math.sin(t * 0.57);
	const cpuScale = threads / 16;
	const rows: Proc[] = [];
	function put(
		id: number,
		account: string,
		job: string,
		title: string,
		kind: string,
		cmd: string,
		age: number,
		memory: number,
		cpu: number,
		io: number,
		loss = "",
		parent?: number,
	) {
		if (s.stopped.includes(id) || (at === "limit" && id === 3412)) return;
		rows.push({
			id,
			account,
			job,
			title,
			kind,
			cmd,
			age: age + 2 * t,
			memory,
			cpu:
				cpuScale *
				cpu *
				(1 +
					0.29 * Math.sin(id + t * 0.42) +
					0.19 * Math.sin(id + t * 1.93) +
					0.14 * Math.sin(t * 0.61)),
			io: io * (1 + 0.17 * Math.sin(id + t * 0.3)),
			loss,
			parent,
		});
	}
	const own = "kajo",
		images = "Kuvien käsittely",
		album = "Näyttelyluettelo";
	put(3401, own, "images", images, "Keskustelu", "pi", 2460, 0.3, 0.1, 0.1);
	put(
		3412,
		own,
		"images",
		images,
		"Osatyö",
		"magick mogrify -resize 4960x7016 -quality 96 painoon/*.tif",
		830,
		(elsewhere ? 0.4 : 1.6) + ramp * 13.6,
		1.3 + ramp * 5,
		4 + ramp * 23,
		"Keskeneräiset painokuvat jäävät tekemättä. Valmiit kuvat säilyvät.",
		3401,
	);
	put(4102, own, "album", album, "Keskustelu", "pi", 940, 0.3, 0.1, 0.1);
	put(
		4120,
		own,
		"album",
		album,
		"Osatyö",
		"python3 luettelo.py --painos",
		606,
		(elsewhere ? 0.3 : 1.1) + ramp * 6.9,
		0.4 + 3 * ramp,
		1 + 6 * ramp,
		"Luettelon keskeneräinen versio menetetään.",
		4102,
	);
	if (build)
		put(
			4230,
			own,
			"album",
			album,
			"Osatyö",
			"cargo build --release",
			73,
			5.6,
			13,
			35,
			"Käännös keskeytyy. Keskeneräinen paketti ei valmistu.",
			4102,
		);
	if (["orphan", "runaway"].includes(at))
		put(
			5310,
			own,
			"loose",
			"Ilman keskustelua",
			"Ei keskustelua",
			"ffmpeg -i otos.mov esitys.webm",
			12340,
			at === "runaway" ? 20 : 6.8,
			7.4,
			32,
			"Keskeneräinen video voi jäädä lukukelvottomaksi. Työllä ei ole agenttia.",
		);
	put(
		6201,
		"havu",
		"video",
		"Linturetken kooste",
		"Keskustelu",
		"pi",
		3800,
		0.4,
		0.1,
		0.1,
	);
	put(
		6207,
		"havu",
		"video",
		"Linturetken kooste",
		"Osatyö",
		"ffmpeg -i retki/suo.mov retki/ilta.mp4",
		470,
		offline ? 30.9 : elsewhere ? 25.6 : 3.1,
		elsewhere ? 8.2 : 1,
		elsewhere ? 46 : 8,
		"",
		6201,
	);
	put(
		6452,
		"havu",
		"archive",
		"Muistikortin tuonti",
		"Keskustelu",
		"rsync -a kortti/ valokuvat/kesä/",
		162,
		0.8,
		0.2,
		17,
	);
	put(
		7234,
		"kuura",
		"index",
		"Ilman keskustelua",
		"Ei keskustelua",
		"python3 arkisto/haku.py",
		2400,
		2.1,
		over ? 9 : 0.4,
		3,
	);
	put(
		120,
		"system",
		"database",
		"Tietokanta",
		"Palvelu",
		"postgres",
		97500,
		1.8,
		0.4,
		2.6,
	);
	put(
		145,
		"system",
		"journal",
		"Loki",
		"Palvelu",
		"journald",
		97500,
		1.3,
		0.1,
		1.1,
	);
	put(
		161,
		"system",
		"kernel",
		"Ydin ja välimuistit",
		"Järjestelmä",
		"kernel",
		97500,
		1.1,
		0.2,
		0.3,
	);
	const target =
		(build && !s.stopped.includes(4230)) || over
			? threads * (build ? 1 : 0.98)
			: Math.min(threads * 0.97, usage(rows).cpu);
	const ratio = target / usage(rows).cpu;
	for (const row of rows) row.cpu *= ratio;
	const total = usage(rows),
		free = 40 - total.memory;
	const seconds =
		(offline
			? 825 * 60 + 50
			: ((
					{
						demo: 810 * 60 + 42,
						own: 811 * 60,
						low: 811 * 60,
						other: 811 * 60,
						history: 840 * 60,
						back: 829 * 60,
					} as Partial<Record<Moment, number>>
				)[at] ?? 780 * 60)) +
		2 * t;
	const end = offline ? (at === "busy" ? 827 : 826) : Math.floor(seconds / 60);
	const stamp =
		clock(Math.floor(seconds / 60)) +
		"." +
		String(seconds % 60).padStart(2, "0");
	return {
		rows,
		threads,
		total,
		free,
		offline,
		past,
		stamp,
		end,
		cpu: Math.round((target / threads) * 100),
		disk: at === "disk" ? 6 : 112,
		gpu: Math.round(27 + drift * 6),
		swap: ramp * 2.7 + 0.3,
	};
}
export function facts(s: Scene) {
	const m = readings(s),
		{ at } = s;
	const memory = m.free < 6 && !(at === "demo" && s.tick < 10);
	const runaway = at === "runaway" && !s.stopped.includes(5310);
	const recovering = s.since !== undefined && s.tick - s.since < 30 && !memory;
	const alert =
		m.offline ||
		memory ||
		at === "disk" ||
		runaway ||
		at === "overload" ||
		recovering;
	function message() {
		if (m.offline)
			return [
				at === "silent" ? "Palvelin ei vastaa" : "Palvelu vastasi 503",
				`${at === "silent" ? "Ei vastausta 15 sekuntiin." : "Palvelu ei voi nyt hoitaa pyyntöä."} Viimeinen lukema klo 13.45.50. Työn tila ei ole tiedossa. Luonnos säilyy.`,
			];
		if (memory)
			return [
				"Muisti voi loppua vartissa",
				at === "other"
					? s.admin
						? "Tili havu käyttää 26,8 Gt. Pyydä tilin käyttäjää keventämään työtä."
						: "Oma työsi vie vähän muistia. Anna sen jatkua ja odota ennen seuraavaa isoa työtä."
					: "Kaksi keskusteluasi vie suurimman osan muistista. Voit pysäyttää painokuvien teon.",
			];
		if (runaway)
			return [
				"Videon teko vie jo 20 Gt",
				"Muistin käyttö kasvoi 8 Gt viidessä minuutissa. Työ jäi käyntiin ilman keskustelua.",
			];
		if (at === "disk")
			return [
				"Palvelimen levyllä on tilaa 6 Gt",
				"Tallennus voi epäonnistua. Oma kiintiösi riittää. Odota ennen uusien kuvien tekoa.",
			];
		if (at === "overload")
			return [
				"Työt ovat jonottaneet 5 minuuttia",
				"Odota ennen uutta isoa työtä.",
			];
		if (recovering)
			return [
				"Kuorma keveni",
				"Varoitus poistuu minuutin kuluttua, jos tilanne pysyy vakaana.",
			];
		if (at === "missing")
			return [
				"Muistilukema puuttuu",
				"Palvelin vastaa. Odota uutta mittausta.",
			];
		if (at === "limit")
			return [
				"Kuvien käsittely pysähtyi",
				"Työn oma muistiraja tuli vastaan. Palvelimella on tilaa.",
			];
		if (at === "back")
			return [
				"Yhteys palasi klo 13.49",
				"Työn tila tarkistettiin. Viestiä ei lähetetty uudelleen.",
			];
		if (s.since !== undefined)
			return ["Varoitus poistui", "Kuorma on pysynyt pienempänä minuutin."];
		if (at === "demo" && !s.stopped.length)
			return [
				"Palvelimella on tilaa",
				"Kuvien käsittely ja näyttelyluettelo ovat käynnissä.",
			];
		if (at === "build" && !s.stopped.includes(4230))
			return [
				"Käännös käyttää kaikkia ytimiä",
				"Työt eivät jonota. Voit jatkaa.",
			];
		return ["Palvelimella on tilaa", ""];
	}
	const [title, advice] = message();
	return { ...m, title, advice, alert };
}
