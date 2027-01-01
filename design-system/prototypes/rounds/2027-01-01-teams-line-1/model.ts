export const cases = {
	chat: "Keskustelu",
	exact: "Oma teksti",
	dictated: "Saneltu",
	channel: "Kanava",
	reply: "Vastaus ketjuun",
	edit: "Korjattu luonnos",
	long: "Pitkä viesti",
	off: "Rivi pois",
	required: "Pakollinen rivi",
};
export const roles = ["Kirjoitti", "Viimeisteli", "Vain lähetti"];
export const names = ["Viestissä", "Oma rivi", "Työnjako"];
export const axes = [
	"Näet koko viestin sellaisena kuin se lähtee.",
	"Rivillä on oma valinta tai ylläpitäjän sääntö.",
	"Kerrot vastaanottajalle, mitä agentti teki.",
];
export const reasons = [
	"Lähetys tiedetään varmasti, myös kun sanat ovat omasi. Nimeä ei tarvita, jos Teams jo näyttää sen.",
	"Minä-muoto sopii viestiin, joka näkyy omalla nimelläsi. Lyhyempi vaihtoehto jättää puhujan auki.",
	"Valitse työ, jonka agentti teki. Ensimmäinen muoto kertoo myös, kenen agentista on kyse.",
];
export const lines = [
	[
		["Lähetetty Annan agentin avulla", "Sent with the help of Anna’s agent"],
		["Lähetetty tekoälyagentin avulla", "Sent with the help of an AI agent"],
	],
	[
		[
			"Lähetin tämän tekoälyagenttini avulla.",
			"I sent this with the help of my AI agent.",
		],
		["Lähetetty agentin avulla", "Sent with an agent’s help"],
	],
];
const contributions = [
	[
		["Annan agentti kirjoitti viestin.", "Anna’s agent wrote this message."],
		["Tekoäly kirjoitti viestin.", "AI wrote this message."],
	],
	[
		[
			"Annan agentti viimeisteli tekstin.",
			"Anna’s agent polished the wording.",
		],
		["Tekoäly viimeisteli tekstin.", "AI polished the wording."],
	],
	[
		[
			"Teksti on Annan oma. Agentti vain lähetti viestin.",
			"These are Anna’s own words. The agent only sent the message.",
		],
		[
			"Omat sanani. Agentti vain lähetti viestin.",
			"My words, sent by my agent.",
		],
	],
];
export type Scene = {
	v: number;
	at: keyof typeof cases;
	en: boolean;
	now: boolean;
	required: boolean;
	enabled: boolean;
	once?: boolean;
	role: number;
	wording: number;
	panel?: "personal" | "admin" | "words";
	decision?: "allow" | "deny" | "stop";
};
export function start(input: Partial<Scene>): Scene {
	const { at = "chat" } = input;
	return {
		v: 1,
		at,
		now: false,
		en: false,
		required: at === "required",
		enabled: at !== "off",
		once: undefined,
		role: at === "exact" || at === "dictated" ? 2 : at === "edit" ? 1 : 0,
		wording: 0,
		panel: undefined,
		decision: undefined,
		...input,
	};
}
const short = [
	"Saimme salin perjantaiksi klo 14 alkaen. Pääsettekö silloin ripustamaan teoksia?",
	"We have the hall from 2 pm on Friday. Can you come and help hang the artwork then?",
];
const more = [
	`\n\nTavataan sisäpihan puolella lastausovella. Haen avaimet vahtimestarilta ja avaan oven varttia vaille kaksi. Jos tulet myöhemmin, soita minulle.\n\nTuon mukanani ripustuskiskot ja nimilaput. Tarvitsemme vielä kahdet tikkaat ja vatupassin. Kuka voisi tuoda ne?\n\nAloitetaan isoista töistä ikkunaseinällä ja jätetään pienet käytävän puolelle. Otetaan lopuksi kuvat luetteloon ennen kuin siirrämme pöydät paikoilleen.\n\nSali pitää jättää siistiksi kuuteen mennessä. Ilmoitattehan torstaina, jos ette pääse mukaan, niin ehdin pyytää lisää apua.`,
	`\n\nLet’s meet at the loading door in the courtyard. I’ll collect the keys from the caretaker and open the door at 1:45. Call me if you arrive later.\n\nI’ll bring the hanging rails and labels. We still need two ladders and a spirit level. Could someone bring those?\n\nLet’s start with the big pieces by the windows and keep the smaller ones near the corridor. We’ll take photos for the catalogue before we move the tables into place.\n\nWe need to leave the hall tidy by six. Please let me know by Thursday if you can’t make it so I have time to find someone else.`,
];
export function message(s: Scene) {
	const { at, v, role, en } = s;
	const lang = Number(en);
	const body = short[lang] + (at === "long" ? more[lang] : "");
	const reply = at === "reply",
		channel = at === "channel" || reply;
	const where = "’Kevätnäyttely › Ripustus’";
	const action = reply
		? `Vastaa viestiketjuun Teams-kanavalla ${where}`
		: channel
			? `Kirjoita Teams-kanavalle ${where}`
			: "Lähetä Teams-viesti keskusteluun ’Talkoot’";
	const stake = reply
		? "Vastaus näkyy heti sinun nimissäsi kaikille kanavan jäsenille ketjussa, jonka aloitti Sumu."
		: channel
			? "Viesti näkyy heti sinun nimissäsi kaikille kanavan jäsenille."
			: "Viesti lähtee heti sinun nimissäsi keskustelun 3 jäsenelle: Anna, Sumu, Paju.";
	const prompt =
		at === "exact" || at === "dictated"
			? `${at === "dictated" ? "Sanelen" : "Kirjoitan"} viestin itse. Lähetä Talkoisiin sanatarkasti: ${body}`
			: at === "edit"
				? "Korjaa vielä luonnostani ennen lähetystä Talkoisiin: saamme salin jo klo 14, emme vasta kolmelta."
				: `${reply ? "Vastaa Sumun ketjuun Ripustus-kanavalla" : channel ? "Kirjoita Ripustus-kanavalle" : "Kirjoita Talkoot-ryhmään"}${en ? " englanniksi" : ""} ja kysy, ketkä pääsevät ripustamaan perjantaina.${at === "long" ? " Lisää kaikki käytännön ohjeet." : ""}`;
	const options = v === 3 ? contributions[role] : lines[v - 1];
	const active = !s.now && (s.required || (s.once ?? s.enabled));
	const line = active ? options[s.wording][lang] : "";
	const content = body + (line ? "\n\n" + line : "");
	const tool = reply
		? "reply-to-channel-message"
		: channel
			? "send-channel-message"
			: "send-chat-message";
	const target = channel
		? {
				teamId: "kevat",
				channelId: "ripustus",
				...(reply && { chatMessageId: "123" }),
			}
		: { chatId: "talkoot" };
	const call = {
		area: "ms-teams",
		tool,
		arguments: JSON.stringify(
			{ ...target, body: { body: { contentType: "text", content } } },
			null,
			2,
		),
	};
	const flat = body.replace(/\s+/g, " ");
	return {
		prompt,
		action,
		stake,
		body,
		options,
		line,
		content,
		call,
		today: `${stake} Teksti: ”${flat.length > 240 ? flat.slice(0, 239) + "…" : flat}”`,
	};
}
