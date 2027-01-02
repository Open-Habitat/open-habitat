import {
	type At,
	client,
	code,
	device,
	type Entry,
	host,
	type Letter,
	levelNames,
	link,
	mailbox,
	type Ms,
	needTitle,
	type Options,
	type Q,
	type Scene,
} from "./model";

// The agent's words and the story's order. Every moment is reached by taking
// the same steps as a person does, so a moment opened by its address and one
// reached by hand are the same.

const can: Record<Ms, string> = {
	full: "Agentti voi lukea ja muokata postiani, kalenteriani, yhteystietojani ja tiedostojani sekä lukea Teams-viestejäni. Se voi myös lähettää viestejä, mutta hyväksyn jokaisen ensin.",
	nosend:
		"Agentti voi lukea ja muokata postiani, kalenteriani, yhteystietojani ja tiedostojani sekä lukea Teams-viestejäni. Se ei voi lähettää viestejä, mutta kalenterimuutos voi lähettää kutsun.",
	drafts:
		"Agentti voi lukea postiani, kalenteriani, yhteystietojani, tiedostojani ja Teams-viestejäni, järjestellä postia ja kirjoittaa luonnoksia. Se ei voi lähettää mitään.",
	read: "Agentti voi lukea postiani, kalenteriani, yhteystietojani, tiedostojani ja Teams-viestejäni. Se ei voi muuttaa eikä lähettää mitään.",
};
/** What the agent says of the level to the person. */
const me: Record<Ms, string> = {
	full: "voin lukea, muokata ja luvallasi lähettää",
	nosend: "voin lukea ja muokata, mutta en lähettää viestejä",
	drafts: "voin lukea ja kirjoittaa luonnoksia, mutta en lähettää",
	read: "voin vain lukea",
};
const first = (who: string) => who.split(" ")[0];
/** Mirvalle: enough for the sample and for a typed first name. */
const to = (who: string) =>
	who ? `${first(who)}${/[aeiouyäö]$/i.test(first(who)) ? "" : "i"}lle` : "pääkäyttäjälle";

export const request = (level: Ms, who: string): Letter => ({
	head: `Hei${who ? ` ${first(who)}` : ""},\n\notan käyttöön Open Habitatin (${host}), jossa tekoälyagentti auttaa minua. Microsoft pyytää siihen pääkäyttäjän hyväksynnän. Voisitko antaa sen tästä?\n`,
	url: link(level),
	tail: `\n\nTaso on ${levelNames[level]}. ${can[level]} Hyväksyntä koskee koko organisaatiota, mutta agentti näkee vain sen tiedot, joka itse kirjautuu.\n\nSivulla lukee Unverified, koska Microsoft ei ole tarkistanut julkaisijaa. Oikean sovelluksen tunnus on ${client[level]}. Sen voi varmistaa Habitatin ylläpitäjältä. Hyväksynnän jälkeen avautuva sivu voi varoittaa tietojenkalastelusta. Sulje se, äläkä jaa sen osoitetta.\n\nVastaa, kun olet hyväksynyt tai jos jokin arveluttaa.\n\nTerveisin Kajo`,
});
const reminder = (who: string): Letter => ({
	head: `Hei${who ? ` ${first(who)}` : ""},\n\nehditkö katsoa torstaista pyyntöäni? Hyväksyntälinkki on siinä viestissä. Kerro myös, jos et halua hyväksyä sitä.\n\nTerveisin Kajo`,
});
const facts = (level: Ms, who: string): Letter => ({
	head: `Hei${who ? ` ${first(who)}` : ""},\n\nhyväksyntä ei vielä avaa kenenkään tietoja. Kun joku kirjautuu itse, hänen agenttinsa pääsee hänen omaan postiinsa, kalenteriinsa, yhteystietoihinsa, tiedostoihinsa ja Teams-viesteihinsä. ${level === "full" ? "Tällä tasolla agentti voi myös muuttaa tietoja ja lähettää viestejä, jotka ihminen on ensin hyväksynyt." : level === "nosend" ? "Tällä tasolla agentti voi muuttaa tietoja, mutta ei lähettää viestejä." : level === "drafts" ? "Tällä tasolla agentti voi kirjoittaa postiluonnoksia, mutta ei lähettää mitään." : "Tällä tasolla agentti voi vain lukea."}\n\nUnverified tarkoittaa, ettei Microsoft ole tarkistanut julkaisijaa. Se ei kerro, onko sovellus turvallinen. Sovelluksen tunnus on ${client[level]}, ja Habitatin ylläpitäjä voi vahvistaa sen.\n\nVoit perua hyväksynnän myöhemmin Microsoft Entrassa.\n\nTerveisin Kajo`,
});

const signIn = (s: Scene) =>
	`[Avaa Microsoftin kirjautuminen](${device}) ja anna koodi:\n\n\`\`\`\n${code}\n\`\`\`\n\nTaso on ${levelNames[s.level]}: ${me[s.level]}. Koodi on voimassa 15 minuuttia.`;
const agent = (time: string, text: string, more: Partial<Entry> = {}): Entry => ({
	who: "agent",
	time,
	text,
	...more,
});
const wake = (text: string): Entry => ({ who: "wake", time: "9.00", text });

const whoQuestion = (s: Scene): Q => {
	const own = s.v === 2;
	return {
		id: "who",
		text: "Kuka on organisaatiosi Microsoft-pääkäyttäjä?",
		options: [
			...(s.mail ? ["Mirva Lahti"] : []),
			"Minä itse",
			...(s.mail ? [] : ["En tiedä"]),
			...(own ? ["Hoidan pyynnön itse"] : []),
		],
		effects: [
			...(s.mail ? ["mirva@savipaja.example"] : []),
			"Saat hyväksyntälinkin",
			...(s.mail ? [] : ["Saat viestin ilman nimeä"]),
			...(own ? ["Saat viestin kopioitavaksi"] : []),
		],
	};
};
const sendQuestion = (s: Scene, text: string, letter: Letter, why = ""): Q => ({
	id: "send",
	text: s.v === 3 ? `${text} Viesti on lisätiedoissa.` : text,
	options: ["Lähetä", "Lähetän itse"],
	effects: [`Osoitteesta ${mailbox}`, "Luonnos jää postiisi"],
	// On the card in Settings the message is read from the question's own page.
	details:
		s.v === 3
			? `${why}Vastaanottaja: mirva@savipaja.example\n\n${letter.head}${letter.url ? `[Hyväksyntälinkki](${letter.url})` : ""}${letter.tail ?? ""}`
			: undefined,
});
const connectQuestion: Q = {
	id: "connect",
	text: "Yhdistetäänkö työtilisi nyt?",
	options: ["Yhdistä", "Myöhemmin"],
	effects: ["Saat koodin kirjautumiseen", "Kysymys jää odottamaan"],
};

type Beat = { entries?: Entry[]; need?: Entry[]; patch?: Partial<Scene> };
export const monday = ["reply", "question", "narrow", "refused", "noreply", "nomailback"];
const note = (s: Scene) =>
	`Katso, onko ${s.who ? `${first(s.who)} vastannut` : "pääkäyttäjä vastannut"} työtilin hyväksynnästä.`;
const fromTheNeed = (s: Scene): Pick<Beat, "need"> =>
	s.v === 2
		? {}
		: {
				need: [
					{
						who: "peer",
						time: "9.12",
						text: "Työtili kajo@savipaja.example on nyt yhdistetty. Voit jatkaa siitä, mihin Kajon kanssa jäitte.",
					},
					agent("9.13", delivery),
				],
			};
const delivery =
	"Kuljetusliike vahvisti noudon: **keskiviikkona 13.1. klo 10–12**. Töiden pitää olla silloin pakattuina lastauslaiturilla.\n\nLisäsin ajan näyttelyn muistioon.";

/** What the agent does at a step. */
export function beat(s: Scene, step: At): Beat {
	const { level, who, mail } = s;
	const name = first(who) || "Pääkäyttäjä";
	switch (step) {
		case "start":
			return s.v === 2
				? {
						entries: [
							agent(
								"13.04",
								`Työpostiasi ei ole vielä yhdistetty. Kirjaudu, niin katson sen saman tien.\n\n${signIn(s)}\n\nJos Microsoft pyytää pääkäyttäjän hyväksyntää, kerro se tässä. Hoidan pyynnön kanssasi.`,
							),
						],
						patch: { signing: true },
					}
				: { patch: { page: "settings", stage: "code" } };
		case "back":
			return s.v === 2
				? { patch: { typed: "Microsoft pyytää pääkäyttäjän hyväksyntää." } }
				: s.v === 3
					? { patch: { stage: "none", left: true } }
					: {};
		case "expired":
			return s.v === 2
				? {
						entries: [
							agent(
								"13.20",
								"Koodi vanheni, eikä tiliä yhdistetty. En näe, mitä Microsoft sinulle näytti.",
							),
						],
						patch: {
							signing: false,
							typed: "",
							q: {
								id: "expired",
								text: "Pyysikö Microsoft pääkäyttäjän hyväksyntää?",
								options: ["Pyysi", "Ei pyytänyt"],
								effects: ["Laadin pyynnön", "Saat uuden koodin"],
							},
						},
					}
				: s.v === 3
					? { patch: { stage: "none", left: true } }
					: { patch: { stage: "failed", failure: "expired" } };
		case "ask":
			return {
				entries: [
					agent(
						"13.07",
						mail
							? `Hoidan tämän. ${s.v === 2 ? "" : `Yhteys jäi kesken tasolla ${levelNames[level]}. `}Mirva Lahti lähetti sinulle joulukuussa uudet Microsoft-tunnukset, joten hän voi olla oikea ihminen. Jos se on joku muu, kirjoita nimi tähän.`
							: `Hoidan tämän. ${s.v === 2 ? "" : `Yhteys jäi kesken tasolla ${levelNames[level]}. `}Tarvitsen vain tiedon siitä, kenelle pyyntö lähtee.`,
					),
				],
				patch: { q: whoQuestion(s), signing: false, typed: "" },
			};
		case "draft":
			if (!mail)
				return {
					entries: [
						agent(
							"13.09",
							who
								? `Tässä on viesti ${to(who)}. Kopioi se Teamsiin tai sähköpostiin. En vielä pääse postiisi, joten en voi lähettää sitä.`
								: "Tässä on viesti. Lähetä se sille, joka antoi sinulle työsähköpostin, tai IT-tuelle. He tietävät, kuka hyväksyy.",
							{
								letter: request(level, who),
								after:
									"Kysyn maanantaina klo 9, miten kävi. Jos saat vastauksen aiemmin, kerro se tässä.",
							},
						),
					],
					patch: { q: undefined, wake: true, step: "draft" },
				};
			return {
				entries: [
					agent(
						"13.09",
						`Tein viestistä luonnoksen postiisi ${mailbox}. Työpostistasi en vielä voi lähettää. Jos ${first(who)} luottaa paremmin työosoitteeseesi, kopioi teksti sinne.`,
						{ letter: request(level, who) },
					),
				],
				patch: {
					q: sendQuestion(s, `Lähetänkö viestin ${to(who)}?`, request(level, who)),
				},
			};
		case "sent":
			return {
				entries: [
					agent(
						"13.11",
						s.bySelf
							? `Selvä, luonnos odottaa postissasi. Katson maanantaina klo 9, onko ${first(who)} vastannut.`
							: `Viesti lähti ${to(who)}. Katson maanantaina klo 9, onko hän vastannut.`,
					),
				],
				patch: { q: undefined, wake: true, bySelf: false },
			};
		case "reply":
			return {
				entries: [
					...(s.day === "monday" && s.step !== "sent" ? [] : [wake(note(s))]),
					agent(
						"9.01",
						mail
							? `${name} vastasi aamulla:\n\n> Hyväksytty. Terv. ${name}\n\nVoit nyt kirjautua työtililläsi.${s.v === 3 ? " Jatka kortista asetuksissa." : ""}`
							: `Hyvä. Voit nyt kirjautua työtililläsi.${s.v === 3 ? " Jatka kortista asetuksissa." : ""}`,
					),
				],
				patch: {
					q: s.v === 3 ? undefined : connectQuestion,
					wake: false,
					approved: true,
				},
			};
		case "nomailback":
			return {
				entries: [
					wake(note(s)),
					agent("9.01", "Lupasin palata työtilin hyväksyntään."),
				],
				patch: {
					wake: false,
					q: {
						id: "outcome",
						text: `Mitä ${who ? name : "pääkäyttäjä"} vastasi?`,
						options: ["Hyväksyi", "Haluaa suppeamman tason", "Ei vastannut", "Kieltäytyi"],
						effects: ["Voit kirjautua heti", "Teen uuden viestin", "Teen muistutuksen", "Lopetan tähän"],
					},
				},
			};
		case "noreply":
			return {
				entries: [
					...(s.step === "nomailback" ? [] : [wake(note(s))]),
					agent(
						"9.01",
						mail
							? `${name} ei ole vielä vastannut. Tein muistutuksesta luonnoksen.`
							: "Tässä on muistutus kopioitavaksi. Kysyn uudelleen torstaina.",
						{ letter: reminder(who) },
					),
				],
				patch: {
					wake: !mail,
					q: mail
						? {
								...sendQuestion(s, "Lähetänkö muistutuksen?", reminder(who)),
								options: ["Lähetä", "Odotetaan vielä"],
								effects: [`Osoitteesta ${mailbox}`, "Katson uudelleen torstaina"],
							}
						: undefined,
				},
			};
		case "question":
			return {
				entries: [
					wake(note(s)),
					agent(
						"9.02",
						`${name} kysyi:\n\n> Mitä tämä oikeasti näkee? Ja miksi siinä lukee Unverified?\n\nTein vastauksesta luonnoksen. Tiedot ovat Habitatin omasta kuvauksesta.`,
						{ letter: facts(level, who) },
					),
				],
				patch: {
					wake: false,
					q: sendQuestion(
						s,
						`Lähetänkö vastauksen ${to(who)}?`,
						facts(level, who),
						`${name} kysyi:\n\n> Mitä tämä oikeasti näkee? Ja miksi siinä lukee Unverified?\n\n`,
					),
				},
			};
		case "narrow": {
			const lower: Ms = "read";
			return {
				entries: [
					...(s.step === "nomailback" ? [] : [wake(note(s))]),
					agent(
						"9.02",
						`${mail ? `${name} vastasi:\n\n> ${levelNames[level]} on liikaa. Pelkkä lukeminen käy.\n\n` : ""}Taso Vain luku riittää kuljetuksen vahvistukseen. Luonnoksia en sillä voi kirjoittaa. Jokaisella tasolla on oma linkki, joten tein uuden viestin.`,
						{
							letter: request(lower, who),
							after: mail ? undefined : "Kysyn torstaina klo 9, miten kävi.",
						},
					),
				],
				patch: {
					wake: !mail,
					level: lower,
					q: mail
						? {
								...sendQuestion(
									s,
									`Vaihdanko tasoksi Vain luku ja lähetänkö viestin ${to(who)}?`,
									request(lower, who),
									`${name} vastasi:\n\n> ${levelNames[level]} on liikaa. Pelkkä lukeminen käy.\n\n`,
								),
								effects: [`Osoitteesta ${mailbox}`, "Taso vaihtuu, luonnos jää postiisi"],
							}
						: undefined,
				},
			};
		}
		case "refused":
			return {
				entries: [
					...(s.step === "nomailback" ? [] : [wake(note(s))]),
					agent(
						"9.01",
						`${mail ? `${name} vastasi:\n\n> Meillä ei anneta tekoälylle pääsyä postiin.\n\n` : ""}Työtiliä ei siis yhdistetä, enkä pyydä uudelleen. Jos hyväksyntä myöhemmin tulee, pyydä minua jatkamaan.\n\nKuljetuksen ajan voit kertoa minulle itse, niin jatkan siitä.`,
					),
				],
				patch: { wake: false, q: undefined },
			};
		case "self":
			return {
				entries: [
					agent(
						"13.09",
						`Avaa [Microsoftin hyväksyntäsivu](${link(level)}), tarkista oikeudet ja paina **Accept**.\n\n- Taso on ${levelNames[level]}: ${me[level]}.\n- Sovelluksen tunnus on \`${client[level]}\`.\n- Hyväksyntä koskee koko organisaatiota, mutta näen vain sinun tietosi.\n- Sulje sen jälkeen avautuva sivu. Se voi varoittaa tietojenkalastelusta.${s.v === 3 ? "\n\nJatka sitten kortista asetuksissa." : ""}`,
					),
				],
				patch: {
					q:
						s.v === 3
							? undefined
							: {
									...connectQuestion,
									text: "Hyväksyitkö pyynnön? Yhdistetään sitten tilisi.",
									options: ["Hyväksyin, yhdistä", "Myöhemmin"],
								},
				},
			};
		case "manual":
			return s.v === 2
				? {
						entries: [
							agent(
								"13.09",
								"Selvä. Kopioi viesti ja lähetä se pääkäyttäjälle.",
								{
									letter: request(level, ""),
									after:
										"En palaa tähän itse. Kun hyväksyntä on tullut, pyydä minua yhdistämään tili.",
								},
							),
						],
						patch: { q: undefined },
					}
				: { patch: { message: true } };
		case "code":
			return s.v === 3
				? { patch: { page: "settings", stage: "code", approved: true } }
				: {
						entries: [agent(s.day === "monday" ? "9.10" : "13.14", signIn(s))],
						patch: { q: undefined, signing: true, approved: true },
					};
		case "done":
			return {
				...fromTheNeed(s),
				entries:
					s.v === 2
						? [agent(s.day === "monday" ? "9.12" : "13.16", `Työtilisi on yhdistetty.\n\n${delivery}`)]
						: [
								...(s.v === 3
									? [
											{
												who: "habitat",
												time: "9.11",
												text: "kertoi agentille, että työtili on yhdistetty.",
											} as Entry,
										]
									: []),
								agent(
									"9.12",
									`Työtilisi on yhdistetty. Kerroin siitä keskusteluun [${needTitle}](https://${host}/workspaces/nayttely?conversation=need), ja työ jatkuu siellä.`,
								),
							],
				patch: {
					q: undefined,
					signing: false,
					connected: level,
					left: false,
					wake: false,
				},
			};
	}
	return {};
}
export const merge = (s: Scene, b: Beat): Scene => ({
	...s,
	...b.patch,
	log: [...s.log, ...(b.entries ?? [])],
	need: [...s.need, ...(b.need ?? [])],
});
/** The agent's own conversation begins with what the browser knew. */
export const task = (s: Scene): Partial<Entry> => ({
	text: `Hoida työtilini yhdistäminen loppuun. Yritin tasolla ${levelNames[s.level]}, mutta Microsoft pyytää pääkäyttäjän hyväksyntää. Kun tili on yhdistetty, kerro siitä keskusteluun ${needTitle}.`,
});
export const said = (s: Scene, e: Partial<Entry>): Scene => {
	const last = s.log[s.log.length - 1]?.time ?? "13.05";
	const [h, m] = last.split(".").map(Number);
	return {
		...s,
		q: undefined,
		log: [
			...s.log,
			{
				who: "me",
				time: `${h}.${String(m + 1).padStart(2, "0")}`,
				text: "",
				...e,
				quote: e.quote ?? (e.text && s.q ? s.q.text : undefined),
			},
		],
	};
};

const before: Partial<Record<At, At[]>> = {
	microsoft: ["start"],
	back: ["start"],
	expired: ["start"],
	ask: ["start", "back"],
	draft: ["start", "back", "ask"],
	sent: ["start", "back", "ask", "draft"],
	reply: ["start", "back", "ask", "draft", "sent"],
	question: ["start", "back", "ask", "draft", "sent"],
	narrow: ["start", "back", "ask", "draft", "sent"],
	refused: ["start", "back", "ask", "draft", "sent"],
	noreply: ["start", "back", "ask", "draft", "sent"],
	code: ["start", "back", "ask", "draft", "sent", "reply"],
	done: ["start", "back", "ask", "draft", "sent", "reply", "code"],
	nomail: ["start", "back", "ask"],
	nomailback: ["start", "back", "ask", "draft"],
	self: ["start", "back", "ask"],
	adminpage: ["start", "back", "ask", "self"],
	manual: ["start", "back"],
	noagent: ["start"],
};
const replies: Partial<Record<At, string>> = {
	draft: "Mirva Lahti",
	sent: "Lähetä",
	self: "Minä itse",
	manual: "Hoidan pyynnön itse",
	code: "Yhdistä",
};
/** One step as a person takes it by hand. */
export function take(s: Scene, step: At): Scene {
	let next = s;
	if (step === "ask") {
		if (s.v === 2)
			next = said(s, {
				text: s.typed || (s.step === "expired" ? "Pyysi" : "Microsoft pyytää pääkäyttäjän hyväksyntää."),
				...(s.step === "expired" ? {} : { quote: "" }),
			});
		else
			next = {
				...said({ ...s, log: [] }, task(s)),
				task: true,
				// 1 goes to the conversation; 3 stays on the card.
				...(s.v === 1 ? { page: "talk" as const, current: "task" } : { left: true }),
				stage: "none",
				message: false,
			};
	} else if (replies[step] && !(step === "code" && s.v === 3) && !(step === "manual" && s.v !== 2)) {
		if (step === "draft") next = { ...s, who: "Mirva Lahti" };
		next = said(next, { text: replies[step] });
	}
	if (monday.includes(step)) next = { ...next, day: "monday" };
	return { ...merge(next, beat(next, step)), step };
}

export function start(o: Options): Scene {
	const noagent = o.at === "noagent";
	const nomail = o.at === "nomail" || o.at === "nomailback";
	let s: Scene = {
		...o,
		chosen: o.level,
		wanted: o.mail,
		mail: o.mail && !nomail,
		q: undefined,
		connected: undefined,
		asked: undefined,
		page: "talk",
		current: "need",
		task: false,
		log: [],
		need: [],
		wake: false,
		day: "thursday",
		busy: false,
		signing: false,
		who: "",
		step: "start",
		stage: "none",
		failure: "tool_failed",
		message: false,
		copied: "",
		bySelf: false,
		left: false,
		approved: false,
		outside: "",
		typed: "",
		open: false,
		expires: "",
		hint: "",
	};
	if (o.now || noagent) {
		// Round 1's Koodin alla, and what stands in every direction when no agent
		// can take the matter.
		s = { ...s, page: "settings", stage: o.v === 3 && noagent ? "none" : "code", left: o.v === 3 && noagent };
		if (o.now && o.at === "manual") s.message = true;
		if (o.at === "microsoft") s.outside = "person";
		return s;
	}
	const steps = [...(before[o.at] ?? [])];
	// The person who writes the message oneself never meets the agent.
	if (o.at === "manual" && o.v === 2) steps.push("ask");
	for (const step of steps) {
		if (step === "sent" && !s.mail) continue;
		s = take(s, step);
	}
	if (o.at === "microsoft") s = { ...s, outside: "person" };
	else if (o.at === "adminpage") s = { ...s, outside: "admin" };
	else s = take(s, o.at === "nomail" ? "draft" : o.at);
	// 2 and 1 end where the work goes on.
	if (o.at === "done" && o.v === 3) s = { ...s, stage: "none" };
	return { ...s, open: o.panel && !!s.q };
}
