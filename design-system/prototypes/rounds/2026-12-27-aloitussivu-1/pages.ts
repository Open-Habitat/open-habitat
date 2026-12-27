import type { StartGoal } from "../../../../web/src/app/composerReads";
import type { WorkspaceIconModel } from "../../../../web/src/components/WorkspaceIcon";

const places = [
	["Kylälehti", "📰"],
	["Retket", "🛶"],
	["Vihko", "📓"],
	["Kesäteatteri", "🎭"],
	["Kuvat", "📷"],
	["Verstas", "🪚"],
];
export const workspaces = places.map(([name]) => ({ id: name, name }));
export const icons = new Map<string, WorkspaceIconModel>(
	places.map(([name, value]) => [
		name,
		{
			name,
			glyph: { letters: name.slice(0, 2), hue: 120 },
			show: { kind: "emoji", value },
			source: "emoji",
		},
	]),
);

function goal(
	title: string,
	what: string,
	prompt: string,
	...steps: string[]
): StartGoal {
	return { title, what, prompt, steps };
}
export type Page = { title: string; body: string; goals: StartGoal[] };
export const pages: Record<string, Page | undefined> = {
	Kylälehti: {
		title: "Seuraava numero",
		body: "Kokoamme kylän uutiset ja menot kerran kuussa.\n\nPainoon lähtee kahdeksan sivua. Takasivu on varattu tapahtumille, keskiaukeama kuville.",
		goals: [
			goal(
				"Suunnittele jutut",
				"Saat ehdotuksen sivujaosta.",
				"Tee toimituksen muistiinpanoista juttulista ja ehdota kullekin jutulle sivua.",
				"Kokoa aiheet",
				"Jaa sivut",
			),
			goal(
				"Tarkista tapahtumat",
				"Näet, mistä puuttuu aika tai paikka.",
				"Vertaa menopalstaa ilmoituksiin. Mitkä ajat tai paikat pitää vielä tarkistaa?",
				"Vertaa ilmoituksia",
				"Listaa puutteet",
			),
			goal(
				"Oikolue lehti",
				"Saat korjausehdotukset sivuittain.",
				"Oikolue uusin vedos. Luettele korjaukset sivuittain muuttamatta tekstiä.",
				"Lue vedos",
				"Merkitse korjaukset",
			),
		],
	},
	Retket: {
		title: "Vesille viikonlopuksi",
		body: "Suunnittelemme melontaretkiä lähisaarille.",
		goals: [
			goal(
				"Valitse reitti",
				"Kaksi vaihtoehtoa matkoineen.",
				"Etsi retkivihkosta kaksi aloittelijoille sopivaa päiväretkeä ja vertaa niiden pituuksia.",
				"Rajaa päiväretkiin",
				"Vertaa matkoja",
			),
			goal(
				"Kokoa varustelista",
				"Omat ja yhteiset tavarat erikseen.",
				"Tee viime retken muistiinpanoista pakkauslista. Erottele yhteiset tavarat.",
				"Lue retkivihko",
				"Ryhmittele tavarat",
			),
		],
	},
	Kesäteatteri: {
		title: "Saaren kesänäyttämö",
		body: "Valmistelemme uutta näytelmää vanhan laiturin kupeeseen.\n\nEnsimmäisellä viikolla luemme tekstin yhdessä. Sitten siirrymme ulos. Harjoitusten ajat löytyvät kalenterista, kohtausjako käsikirjoituksen lopusta.\n\nLauantain harjoitus alkaa jo aamulla. Jos sataa, harjoittelemme venevajassa. Sinne mahtuu vain puoli ryhmää kerrallaan.\n\nEnsi-illan jälkeen tarvitsemme joka iltaan myös lipunmyyjän ja kaksi kahvinkeittäjää.",
		goals: [
			[
				"Jaa roolit",
				"Roolit ja vuorosanamäärät näyttelijöittäin.",
				"Laske repliikit ja ehdota tasapuolista roolijakoa.",
			],
			[
				"Tee harjoituskalenteri",
				"Kunkin illan kohtaukset ja osallistujat.",
				"Sovita kohtaukset vapaisiin harjoitusiltoihin.",
			],
			[
				"Listaa tarpeisto",
				"Lainattavat tavarat kohtauksittain.",
				"Poimi tekstistä lavalla tarvittavat esineet.",
			],
			[
				"Suunnittele puvut",
				"Pukuvaihdot ja niihin jäävä aika.",
				"Merkitse nopeat pukuvaihdot käsikirjoitukseen.",
			],
			[
				"Merkitse äänet",
				"Ääniajon muistilista.",
				"Kokoa äänitehosteet esitysjärjestykseen.",
			],
			[
				"Laadi sadevara",
				"Kaksi harjoitusryhmää venevajaan.",
				"Jaa näyttelijät kahteen ryhmään sateen varalta.",
			],
			[
				"Kirjoita käsiohjelma",
				"Lyhyt esittely yleisölle.",
				"Esittele näytelmä käsiohjelmaan paljastamatta loppua.",
			],
			[
				"Jaa talkoovuorot",
				"Näet myös vuorot, joista puuttuu tekijä.",
				"Laadi lipunmyynnin ja kahvion vuorot ilmoittautumisten perusteella.",
			],
		].map(([title, what, prompt]) =>
			goal(title, what, prompt, "Kokoa tiedot", "Tee ehdotus"),
		),
	},
};
