export const moments = {
	normal: "Tavallinen päivä",
	low: "Muisti vähissä",
	own: "Oma työ vie muistia",
	other: "Oma työ on kevyt",
	silent: "Ei vastausta",
	busy: "Palvelu vastaa 503",
	back: "Yhteys palasi",
	history: "Mitä tapahtui klo 13.46?",
	disk: "Levy täyttyy",
	missing: "Lukema puuttuu",
	limit: "Työn raja tuli vastaan",
};
export type Moment = keyof typeof moments;
export type Scene = {
	v: number;
	at: Moment;
	admin: boolean;
	people: boolean;
	day: boolean;
	open: boolean;
	talk: boolean;
	detail: boolean;
	confirm: boolean;
	stopped: boolean;
	draft: string;
	sent: string[];
	cursor?: number;
	copy?: string;
};
export const defaults: Scene = {
	v: 1,
	at: "low",
	admin: true,
	people: false,
	day: false,
	open: false,
	talk: false,
	detail: false,
	confirm: false,
	stopped: false,
	draft: "Tee vielä pienet esikatselukuvat.",
	sent: [],
};
export const times = {
	normal: 780,
	low: 811,
	own: 821,
	other: 821,
	silent: 826,
	busy: 827,
	back: 829,
	history: 840,
	disk: 820,
	missing: 820,
	limit: 820,
};
export function clock(t: number) {
	const minute = (t + 1440) % 1440;
	return `${String(Math.floor(minute / 60)).padStart(2, "0")}.${String(minute % 60).padStart(2, "0")}`;
}
export function facts({ at, stopped }: Scene) {
	const offline = at === "silent" || at === "busy";
	const past = at === "history" || at === "back";
	const alert = ["low", "own", "other"].includes(at) && !stopped;
	const end = stopped ? 822 : times[at];
	const read = offline ? 825 : end;
	const stamp = offline ? "13.45.50" : clock(end);
	const own = at === "own" && !stopped;
	const title = stopped
		? "Kuvien käsittely pysähtyi"
		: {
				normal: "Palvelimella on tilaa",
				low: "Palvelimen muisti on vähissä",
				own: "Kuvien käsittely vie paljon muistia",
				other: "Palvelimen muisti on vähissä",
				silent: "Palvelin ei vastaa · 13.46",
				busy: "Palvelu ei ole käytettävissä",
				back: "Yhteys palasi klo 13.49",
				history: "Yhteys katkesi klo 13.46",
				disk: "Palvelimen levy on melkein täynnä",
				missing: "Muistin määrä ei ole tiedossa",
				limit: "Kuvien käsittely pysähtyi",
			}[at];
	const advice = stopped
		? "Pysäytys vahvistettiin klo 13.42. Voit jatkaa pienemmissä erissä."
		: {
				normal: "Voit jatkaa työtäsi.",
				low: "Odota ennen kuin aloitat uuden ison työn. Muisti voi loppua vartissa, jos käyttö kasvaa samaa tahtia.",
				own: "Tämä työ käyttää 18 Gt muistia. Voit pysäyttää sen ja pyytää käsittelemään kuvat pienemmissä erissä.",
				other:
					"Tämä työ käyttää vain vähän muistia. Anna sen jatkua ja odota ennen seuraavaa isoa työtä.",
				silent:
					"Vastausta ei ole tullut 15 sekuntiin. Viimeksi muisti oli vähissä. Työn tilasta ei ole tietoa.",
				busy: "Palvelin vastasi klo 13.47, mutta ei voi nyt hoitaa pyyntöä. Viimeksi muisti oli vähissä. Työn tilasta ei ole tietoa.",
				back: "Työn tila tarkistettiin. Kuvien käsittely jatkuu. Viestiä ei lähetetty uudelleen.",
				history: "Palvelin vastasi taas klo 13.49. Katkon syy ei selvinnyt.",
				disk: "Uusien tiedostojen tallennus voi epäonnistua. Odota ennen kuin teet lisää kuvia. Oma tallennustilasi ei ole täynnä.",
				missing:
					"Palvelin vastaa. Odota uutta mittausta ennen kuin aloitat ison työn.",
				limit:
					"Työn oma muistiraja tuli vastaan. Palvelimella on tilaa. Pyydä käsittelemään kuvat pienemmissä erissä.",
			}[at];
	return { offline, past, alert, end, read, stamp, own, title, advice };
}

// One synthetic time line for all four plots and the incident record.
export function sample(s: Scene, t: number): (number | null)[] {
	const { offline, past, alert, read } = facts(s);
	if ((past || offline) && t > 825 && t < 829) return [null, null, null, null];
	const ramp =
		(alert || past || offline || s.stopped) &&
		t >= 765 &&
		t <= (s.stopped ? 821 : 825);
	const wave = (Math.sin(t / 19) + Math.sin(t / 7)) / 2;
	const memory =
		s.at === "missing" && t >= read - 3
			? null
			: ramp
				? 5.6 + (811 - t) * 0.38
				: 20 + wave * 3;
	return [
		memory,
		Math.round(ramp ? 77 + wave * 12 : 29 + wave * 20),
		s.at === "disk"
			? Math.min(130, 6 + (820 - t) * 2)
			: Math.round(112 + wave * 4),
		ramp && t > 816 ? (t - 816) * 2 : 0.1,
	];
}
export const metrics = [
	"Käytettävissä oleva muisti",
	"Suorittimen käyttö",
	"Vapaa levytila",
	"Muistipaine · PSI, 10 s",
];
export const max = [40, 100, 200, 100];
export function figure(n: number | null, i: number) {
	if (n === null) return "Ei lukemaa";
	const value = Number(n.toFixed(1)).toLocaleString("fi");
	return i === 0
		? `${value} / 40 Gt · ${Math.round(n * 2.5)} %`
		: i === 2
			? `${value} / 200 Gt`
			: `${value} %`;
}
