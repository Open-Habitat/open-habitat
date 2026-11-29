// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace, key suffix and message is synthetic.

export type Who = "aino" | "ville" | "maija" | "sanna" | "juha";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  maija: "Maija Koski",
  sanna: "Sanna Niemi",
  juha: "Juha Mäkelä",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];
/** People on the server who accept invitations (Moninpeli-asetukset: Kuka voi kutsua sinut). */
export const INVITABLE: Who[] = ["ville", "maija", "sanna", "juha"];
export const list = (who: Who[]) =>
  who.length < 2 ? who.map(first).join("") : `${who.slice(0, -1).map(first).join(", ")} ja ${first(who[who.length - 1])}`;

export type Keys = "own" | "site" | "none" | "off";
export type ModelId = "gpt" | "mini" | "sonnet" | "haiku";
export const MODELS: Record<"own" | "site", ModelId[]> = { own: ["gpt", "mini"], site: ["sonnet", "haiku"] };

export const T = {
  title: "Moninpeli 3: aloitus",
  intro:
    "Moninpeli on kokeellinen keskustelulaji, jossa useampi tämän palvelimen ihminen kirjoittaa samaan keskusteluun ja omistajan agentti vastaa jokaiselle API-avaimella Moninpeli-asetuksissa valitulla mallilla. Tämä kierros päättää vain aloituksen: kuinka paljon Moninpeli-painike kysyy ennen kuin keskustelu syntyy, miten kutsu tulee perille ja mitä omistaja näkee, kunnes joku liittyy.",
  directions: ["1 Heti", "2 Ketä kutsut", "3 Ikkuna"],
  lines: [
    "Painike avaa moninpelin heti asetusten mallilla, ja kutsut lähetetään keskustelun alun paneelista.",
    "Painike avaa viereensä valikon, jossa valitaan vain kutsuttavat; malli tulee asetuksista sellaisenaan.",
    "Painike avaa ikkunan, jossa annetaan nimi, malli, kutsuttavat ja saate kutsutuille ennen kuin keskustelu syntyy.",
  ],
  view: "Näkymä",
  views: { owner: "Aino aloittaa", guest: "Ville saa kutsun" },
  keys: "Ainon tilanne",
  keyStates: {
    own: "Oma API-avain",
    site: "Ylläpitäjän antama avain",
    none: "Ei API-avainta",
    off: "Moninpeli ei käytössä",
  } as Record<Keys, string>,
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  villeJoins: "Ville liittyy",
  maijaDeclines: "Maija kieltäytyy",
  reset: "Alusta",
  notInRound: "Ei tällä kierroksella.",
  toSettings: "Prototyyppi: tästä aukeaa Asetukset › Moninpeli (kierros 2, Oma osio).",

  workspace: "yhdistys-sivut",
  workspacePath: "~/src/yhdistys-sivut",
  newConversation: "Uusi keskustelu",
  mpButton: "Moninpeli",
  mpStartLabel: "Aloita moninpeli",
  mpConvertLabel: "Tee tästä moninpeli",
  mpMark: "Moninpeli",
  ordinaryTitle: "Jäsenrekisterin siivous",
  ordinaryModel: "gpt-5.5-codex",
  ordinaryRoute: "ChatGPT-tilaus",
  defaultTitle: (owner: string) => `${owner}n moninpeli`,
  namedTitle: "Kevätkokouksen sivu",
  saate: "Katsotaan yhdessä kevätkokouksen sivu kuntoon ennen torstaita. Agentti tekee luonnoksen.",
  railOrdinary: "Valmis",
  railMp: (n: number) => `Moninpeli · ${n} kutsuttu`,
  railMpJoined: (n: number) => `Moninpeli · ${n} paikalla`,
  sharedWithYou: "Jaettu kanssasi",
  inviteBadge: "Kutsu",
  conversations: "Keskustelut",

  models: {
    gpt: "GPT-5.5 · oma OpenAI-avain",
    mini: "GPT-5.5 mini · oma OpenAI-avain",
    sonnet: "Claude Sonnet 5.5 · ylläpitäjän antama avain",
    haiku: "Claude Haiku 5.5 · ylläpitäjän antama avain",
  } as Record<ModelId, string>,
  modelShort: { gpt: "GPT-5.5", mini: "GPT-5.5 mini", sonnet: "Claude Sonnet 5.5", haiku: "Claude Haiku 5.5" } as Record<ModelId, string>,
  route: { gpt: "oma OpenAI-avain", mini: "oma OpenAI-avain", sonnet: "ylläpitäjän antama avain", haiku: "ylläpitäjän antama avain" } as Record<ModelId, string>,
  modelFromSettings: (m: string) => `Malli Moninpeli-asetuksista: ${m}`,
  modelLabel: "Malli",
  modelHelp: "Oletus tulee Moninpeli-asetuksista. Vaihto koskee vain tätä keskustelua; valittavana on vain API-avainten malleja.",

  // The people picker.
  inviteLabel: "Kutsu",
  pickerNote: "Listalla ovat tämän palvelimen ihmiset, jotka ottavat kutsuja vastaan.",
  pickerNone: "Kaikki, jotka ottavat kutsuja vastaan, on jo kutsuttu.",

  // 1 Heti: the panel at the start of the new conversation.
  panelTitle: "Kutsu ihmisiä",
  panelLead: "Kutsu näkyy heillä kohdassa Jaettu kanssasi. Voit kirjoittaa jo ennen kuin kukaan liittyy.",
  sendInvites: "Lähetä kutsut",
  hidePanel: "Piilota",

  // 2 Ketä kutsut: the menu beside the button.
  popTitle: "Aloita moninpeli",
  startAndInvite: (n: number) => (n ? `Aloita ja kutsu (${n})` : "Aloita kutsumatta"),

  // 3 Ikkuna.
  startTitle: "Aloita moninpeli",
  startLead: "Agentti, työtila ja yhteydet ovat sinun. Agentti vastaa kaikille API-avaimella, ei tilauksellasi.",
  nameLabel: "Nimi",
  saateLabel: "Saate kutsutuille",
  saateHelp: "Näkyy kutsussa. Vapaaehtoinen.",
  cancel: "Peruuta",
  start: "Aloita moninpeli",

  // No API key.
  noKeyTitle: "Moninpeli tarvitsee API-avaimen",
  noKeyBody:
    "Agentti vastaa moninpelissä kaikille API-avaimella, koska muiden viestit eivät saa kuluttaa tilaustasi. Lisää API-avain ja valitse moninpelin malli Moninpeli-asetuksissa.",
  openSettings: "Avaa Moninpeli-asetukset",

  // Converting an ordinary conversation.
  convertTitle: "Tehdäänkö tästä moninpeli?",
  convertLead: "Keskustelu jatkuu moninpelinä, eikä siitä tule enää tavallista. Historia säilyy, ja kutsutut näkevät sen liityttyään.",
  convertModel: (to: string) => `Malli vaihtuu: gpt-5.5-codex (ChatGPT-tilaus) → ${to}. Seuraava vastaus lukee koko historian kerran uudelleen.`,
  convert: "Tee moninpeli",

  // The owner's new conversation until someone joins.
  lineStarted: (model: string, route: string) => `Aloitit moninpelin. Agentti vastaa kaikille mallilla ${model} (${route}).`,
  lineConverted: (model: string, route: string) =>
    `Keskustelu on nyt moninpeli. Malli vaihtui: ${"gpt-5.5-codex"} (ChatGPT-tilaus) → ${model} (${route}).`,
  lineInvited: (names: string) => `Kutsuit: ${names}. Kutsu näkyy heillä kohdassa Jaettu kanssasi.`,
  lineJoined: (name: string) => `${name} liittyi.`,
  lineDeclined: (name: string) => `${name} ei liity.`,
  present: (here: number, invited: number) => (invited ? `${here} paikalla · ${invited} kutsuttu` : `${here} paikalla`),
  invite: "Kutsu",
  peopleTitle: "Kutsu lisää",
  waitingNobody: "Kukaan ei ole vielä liittynyt. Voit kirjoittaa jo nyt; kutsutut näkevät koko keskustelun liityttyään.",
  waitingNoInvites: "Et ole vielä kutsunut ketään. Kutsu-painike on ylhäällä.",
  waitingAllDeclined: "Kukaan kutsutuista ei liittynyt. Voit kutsua jonkun muun.",
  placeholder: "Kirjoita viesti",
  ownerReply: "Hyvä, aloitetaan. Kerro, mitä sivulle pitää saada, niin teen luonnoksen. Kutsutut näkevät tämän liityttyään.",

  // The invitee.
  invitedBy: (name: string) => `${name} kutsui sinut moninpeliin`,
  inviteWhose: (owner: string, ws: string) =>
    `Agentti ja työtila ${ws} ovat ${owner}n. Agentti vastaa sinulle tekstillä; pyynnöt, jotka tarvitsevat työkaluja, odottavat, kunnes ${owner} sallii ne.`,
  inviteCost: "Viestisi eivät kuluta omaa tilaustasi eivätkä avaimiasi.",
  inviteHistory: "Liityttyäsi näet koko keskustelun, myös sen, mitä siinä on jo kirjoitettu.",
  join: "Liity",
  decline: "Kieltäydy",
  inviteLater: "Kutsu odottaa tässä, kunnes vastaat.",
  joined: (title: string) => `Liityit moninpeliin ${title}.`,
  joinedNext: "Itse keskustelu on seuraavan kierroksen aihe.",
  declined: "Kieltäydyit kutsusta.",
  declinedNext: (owner: string) => `${owner} näkee, ettet liity. Kutsu poistui listaltasi.`,
  toAll: "Kaikki keskustelut",
  guestEmpty: "Valitse keskustelu.",
};
