import type { CardId } from "../../../../web/src/components/explainParts";
import { explainModeText } from "../../../../web/src/text/explainMode";
import type { Look } from "./place";
// Everything is invented: a small club's trip and a summer cottage.

export const LOOKS: Look[] = ["line", "beak", "raised"];
export const NAMES = ["1 Viiva", "2 Nokka", "3 Nosto"];
export const LINES = [
  "Kehys kohdan ympärillä, ja viiva vie laatikkoon. Laatikko voi olla kauempana, missä on tilaa.",
  "Laatikon nokka koskee kohtaa. Muuta ei piirretä, joten laatikko on aina kohdan vieressä.",
  "Kohta ja selitys ovat samaa korotettua vihreää pintaa.",
];

const cards = explainModeText.fi.cards as Record<CardId, { name: string; lead: string; know?: string; grey?: string }>;
export type Group = "buttons" | "rows" | "large" | "cards" | "over" | "states" | "edges" | "phone";
export const GROUPS: [Group, string][] = [
  ["buttons", "Painikkeet"], ["rows", "Rivit, otsikot ja merkit"], ["large", "Leveä ja korkea"], ["cards", "Kortit, joissa on omia painikkeita"],
  ["over", "Valikko, välilehti, asetus ja ponnahdusikkuna"], ["states", "Kohdan tilat"], ["edges", "Reunat, kulmat ja ahtaat paikat"], ["phone", "Puhelin"],
];
export type Kind = {
  id: string;
  group: Group;
  label: string;
  /** The product's own explanation: a card, or a settings row's own words. */
  card: CardId;
  says?: { name: string; lead: string };
  /** The control in the real view: a selector, and what must be open. */
  sel: string;
  prep?: Prep[];
  /** On a phone too; "only" is a phone's own place. */
  phone?: true | "only";
  /** What to look at, when it is not obvious. */
  note?: string;
};
/** What the real view shows for a kind before it is pinned. */
export type Prep = "workspace" | "home" | "settings" | "browser" | "file" | "question" | "offer" | "busy" | "terminal" | "focus" | "draft" | "account" | "filter" | "drawer" | "more" | "half";
const id = (t: string) => `[data-testid="${t}"]`;

export const KINDS: Kind[] = [
  { id: "header", group: "buttons", label: "Kuvake yläpalkissa", card: "Y07", sel: id("toggle-editor") },
  { id: "strip", group: "buttons", label: "Kuvake reunassa", card: "B07", sel: ".pe-edge [data-place=browser]", note: "Kierroksen Paikkojen oma reuna 3 versio Kevyt." },
  { id: "text", group: "buttons", label: "Tekstipainike", card: "T04", sel: id("rename-workspace"), prep: ["workspace"] },
  { id: "send", group: "buttons", label: "Lähetä, ruudun reunassa", card: "V06", sel: id("send"), prep: ["draft"], phone: true },
  { id: "file", group: "buttons", label: "Kentän alarivin painike", card: "V04", sel: id("file-picker"), phone: true },
  { id: "ring", group: "buttons", label: "Kontekstirengas", card: "Y05", sel: id("context-ring") },
  { id: "row", group: "rows", label: "Keskustelun rivi", card: "S09", sel: '.ah-rail [data-testid="rail-yours"] li:nth-child(2) [data-testid="agent-link"]' },
  { id: "heading", group: "rows", label: "Otsikko ja sen luku", card: "S05", sel: '.ah-rail section[data-testid="rail-yours"] h2' },
  { id: "mark", group: "rows", label: "Muutaman pikselin tilamerkki", card: "S10", sel: '.ah-rail [data-testid="rail-yours"] .ah-row-mark', note: "Tuotteen pisimpiä selityksiä: kuusi riviä näkyy, loput napista." },
  { id: "field", group: "large", label: "Viestikenttä", card: "V01", sel: id("message-input"), phone: true },
  { id: "reply", group: "large", label: "Kokonainen vastaus", card: "K11", sel: "[data-reply]", phone: true },
  { id: "browser", group: "large", label: "Selaimen paneeli", card: "B07", sel: id("browser-view"), prep: ["browser"] },
  { id: "column", group: "large", label: "Koko lista palstassa", card: "S07", sel: id("rail-quiet") },
  { id: "offer", group: "cards", label: "Tuotos", card: "V14", sel: id("file-offer"), prep: ["offer"], phone: true },
  { id: "question", group: "cards", label: "Kysymys kentän paikalla", card: "V39", sel: id("permission-question"), prep: ["question"], phone: true },
  { id: "menu", group: "over", label: "Avoimen valikon rivi", card: "S22", sel: id("menu-settings"), prep: ["account"] },
  { id: "tab", group: "over", label: "Välilehti", card: "V45", sel: '[role="tab"]:nth-child(2)', prep: ["file"] },
  { id: "switch", group: "over", label: "Asetuksen kytkin", card: "M29", says: { name: "Äänet", lead: "Oletuksena pois. Koskee kaikkia laitteitasi." }, sel: id("sound-enabled"), prep: ["settings"], note: "Asetusriveillä ei ole omaa selitystä. Tässä on rivin oma teksti." },
  { id: "popover", group: "over", label: "Painike ponnahdusikkunassa", card: "S28", sel: '[data-testid="rail-quiet-tile-kesamokki"]', prep: ["filter"] },
  { id: "half", group: "states", label: "Puoliksi vieritetty", card: "S09", sel: '[data-testid="rail-quiet"] li:nth-child(4) [data-testid="agent-link"]', prep: ["half"], note: "Merkki piirtyy näkyvän osan ympärille. Kun alle puolet näkyy, selitys lähtee." },
  { id: "disabled", group: "states", label: "Ei käytössä", card: "Y11", sel: id("header-archive"), prep: ["busy"], note: "Selitys kertoo myös, miksi painike on harmaa." },
  { id: "primary", group: "states", label: "Valmiiksi vihreä", card: "S15", sel: `.pe-page ${id("workspace-create")}`, prep: ["home"], note: "Kohdan ja merkin väliin jää aina rako." },
  { id: "pressed", group: "states", label: "Pohjassa", card: "Y08", sel: id("toggle-terminal"), prep: ["terminal"] },
  { id: "focused", group: "states", label: "Kohdistettu näppäimistöllä", card: "V02", sel: id("attach-file"), prep: ["focus"] },
  { id: "tl", group: "edges", label: "Vasen ylä", card: "S04", sel: id("close-navigation") },
  { id: "t", group: "edges", label: "Ylhäällä", card: "Y01", sel: '.ah-agent-header [data-testid="conversation-rename"]' },
  { id: "tr", group: "edges", label: "Oikea ylä", card: "Y11", sel: id("header-archive") },
  { id: "l", group: "edges", label: "Vasemmalla", card: "J01", sel: ".pe-edge [data-place=shares]" },
  { id: "r", group: "edges", label: "Oikealla", card: "B08", sel: id("browser-close"), prep: ["browser"] },
  { id: "bl", group: "edges", label: "Vasen ala", card: "S21", sel: id("account-menu-trigger") },
  { id: "b", group: "edges", label: "Alhaalla", card: "V03", sel: id("command-palette") },
  { id: "br", group: "edges", label: "Oikea ala", card: "V05", sel: id("dictation-mic") },
  { id: "close", group: "edges", label: "Kaksi vierekkäin", card: "V03", sel: id("command-palette"), note: "Kumpi on kyseessä? Nokka ja viiva osuvat yhteen, Noston pinta ottaa sen mukaansa." },
  { id: "covers", group: "edges", label: "Ahdas paikka", card: "T05", sel: id("workspace-archive"), prep: ["workspace"], note: "Laatikko menee sinne, missä se peittää vähiten painikkeita. Lähetä ja kenttä painavat eniten." },
  { id: "drawer", group: "phone", label: "Sivupalkissa", card: "B07", sel: `.ah-mobile-open ${id("browser-rail-row")}`, prep: ["drawer"], phone: "only" },
  { id: "more", group: "phone", label: "⋯-valikossa", card: "Y11", sel: `.ah-header-menu ${id("menu-archive")}`, prep: ["more"], phone: "only" },
  { id: "thumb", group: "phone", label: "Peukalon alla", card: "V05", sel: id("dictation-mic"), phone: "only", note: "Kosketuksella laatikko on kohdan yläpuolella, ettei käsi peitä sitä." },
];
export const kindOf = (k: string | null | undefined) => KINDS.find((x) => x.id === k);
export const words = (k: Kind, disabled = false) => {
  const c = k.says ?? cards[k.card];
  const grey = (c as { grey?: string }).grey;
  return { name: c.name, lead: disabled && grey ? `${c.lead} ${grey}` : c.lead };
};
/** Where a kind can be shown in the real view. */
export const inPlace = (k: Kind, phone: boolean) => (phone ? !!k.phone : k.phone !== "only");

export const T = {
  others: "Selitä muutkin kohdat",
  notHere: "Tämä paikka ei ole mukana prototyypissä.",
  said: (name: string, lead: string) => `Selitys avattu. ${name}: ${lead} Esc sulkee.`,
};
export const TITLE = "Kevätretken bussi";
export const SAID = [
  { id: "q1", who: "you", text: "Montako ilmoittautunutta retkelle on, ja mahtuvatko kaikki yhteen bussiin?", time: "10.02" },
  { id: "a1", who: "agent", text: "Ilmoittautuneita on **46**, ja bussissa on 49 paikkaa, joten kaikki mahtuvat.\n\n- Neljä pyysi kasvisruokaa.\n- Kaksi nousee kyytiin vasta huoltoasemalta.\n\nPäivitin osallistujalistan. Haluatko, että kirjoitan muistutuksen niille, jotka eivät ole vielä maksaneet?", time: "10.04" },
  { id: "q2", who: "you", text: "Kirjoita. Pidä se lyhyenä.", time: "10.06" },
  { id: "a2", who: "agent", text: "Muistutus on valmis. En ole lähettänyt sitä kenellekään.", time: "10.07" },
] as const;
export const CONVERSATIONS = [
  { id: "retki", title: TITLE, ws: "kevatretki", state: "waiting", age: 4 },
  { id: "kutsu", title: "Kutsu jäsenille", ws: "kevatretki", state: "waiting", age: 32 },
  { id: "laituri", title: "Laiturin puutavara", ws: "kesamokki", state: "working", age: 2 },
  { id: "kasvimaa", title: "Kasvimaan suunnitelma", ws: "kesamokki", state: "quiet", age: 1500 },
  { id: "budjetti", title: "Yhdistyksen budjetti", ws: "yhdistys", state: "quiet", age: 2900 },
  { id: "sauna", title: "Saunan piipun mitat", ws: "kesamokki", state: "quiet", age: 4400 },
  { id: "kokous", title: "Syyskokouksen pöytäkirja", ws: "yhdistys", state: "quiet", age: 5900 },
  { id: "eväät", title: "Eväslista ja allergiat", ws: "kevatretki", state: "quiet", age: 7300 },
  { id: "vene", title: "Veneen talvisäilytys", ws: "kesamokki", state: "quiet", age: 8800 },
] as const;
export const SPACES = ["kesamokki", "kevatretki", "yhdistys"];
export const OFFER = { offer_id: "fabcdefghijklmnopqrstuvwxyz", title: "osallistujat.csv", files: 1, bytes: 97_280, created_at: "2026-12-26T08:07:00Z", conversation_id: "pi:11111111-1111-4111-8111-111111111111" };
export const PERMISSION = { action: "Poista postikansio ’Laskut 2024’", consequence: "Kansio ja sen 37 viestiä poistetaan postilaatikosta.", account: { provider: "Microsoft", address: "aino@example.invalid" }, call: { area: "ms-admin", tool: "delete-mail-folder", arguments: '{"mailFolderId":"AAMk…Laskut2024"}' } };
