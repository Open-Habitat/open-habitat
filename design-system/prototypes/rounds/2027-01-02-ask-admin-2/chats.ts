import { needTitle, taskTitle } from "./model";

export const label = {
	waiting: "Odottaa sinua",
	working: "Työskentelee",
	idle: "Hiljainen",
};
export type Chat = {
	id: string;
	title: string;
	space: string;
	activity: keyof typeof label;
	minutes: number;
	messages: string[];
};
const asked = [
	"Milloin lainatyöt haetaan?",
	"Muistiossa lukee vain, että kuljetusliike vahvistaa ajan sähköpostilla.",
	"Katso, onko vahvistus tullut työpostiini.",
];
/** The conversation where the work account was needed. In 2 the agent goes on
 * from there; in the others it says what today's agent says. */
export const needChat = (v: number): Chat => ({
	id: "need",
	title: needTitle,
	space: "kevätnäyttely",
	activity: "idle",
	minutes: 4,
	messages:
		v === 2
			? asked
			: [
					...asked,
					"Työpostiasi ei ole yhdistetty, joten en pääse siihen. Voit yhdistää sen kohdasta Asetukset › Tiedot agenteille.",
				],
});
export const taskChat: Chat = {
	id: "task",
	title: taskTitle,
	space: "kevätnäyttely",
	activity: "idle",
	minutes: 0,
	messages: [],
};
export const chats: Chat[] = [
	{
		id: "1",
		title: "Avajaisten kutsu",
		space: "kevätnäyttely",
		activity: "waiting",
		minutes: 12,
		messages: [
			"Tee luonnos avajaisten kutsusta.",
			"Luonnos on valmis. Alkaako tilaisuus kello 14 vai 15?",
		],
	},
	{
		id: "2",
		title: "Tuotekuvien rajaus",
		space: "verkkokauppa",
		activity: "working",
		minutes: 2,
		messages: [
			"Rajaa kevään tuotekuvat neliöiksi.",
			"Käyn kuvat läpi yksi kerrallaan. Kuusi on valmiina.",
		],
	},
	{
		id: "3",
		title: "Jatkokurssin ilmoittautumiset",
		space: "kurssit",
		activity: "idle",
		minutes: 95,
		messages: ["Montako ilmoittautui?", "Yhdeksän. Kolme paikkaa on vapaana."],
	},
	{
		id: "4",
		title: "Joulukuun kulut",
		space: "talous",
		activity: "idle",
		minutes: 1500,
		messages: ["Mikä oli suurin kulu?", "Savi ja lasitteet, 312 euroa."],
	},
	{
		id: "5",
		title: "Lasitteiden täydennys",
		space: "varasto",
		activity: "idle",
		minutes: 2900,
		messages: [
			"Mitä lasitteita puuttuu?",
			"Valkoista ja kuparinvihreää on jäljellä vain yksi purkki.",
		],
	},
];
