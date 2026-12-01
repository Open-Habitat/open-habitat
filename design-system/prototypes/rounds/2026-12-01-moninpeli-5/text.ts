// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace, repository, key suffix and message is synthetic.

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
export type ModelId = "gpt" | "sonnet";
export const MODEL_FOR: Record<"own" | "site", ModelId> = { own: "gpt", site: "sonnet" };

export const T = {
  title: "Moninpeli 5: painike C2a-otsakkeessa",
  intro:
    "Työtilan etusivu on tässä uudella C2a-otsakkeella (Kuvake, Nimi ja Ääni sekä toiminnot niiden oikealla puolella), joka on tulossa vakio-otsakkeeksi. Vain Moninpeli-toiminnon paikka otsakkeen toiminnoissa vaihtelee. Kaikissa suunnissa painike jatkuu kierroksen 3 Ketä kutsut -valikkoon ja samaan moninpeliin.",
  directions: ["1 Sanana", "2 Kuvakkeena", "3 Nuolena"],
  lines: [
    "Moninpeli on sanallinen painike Uusi keskustelu -painikkeen alla, ja Uusi worktree siirtyy pieneksi kuvakkeeksi. Puhelimessa molemmat sanat ovat rinnakkain ja kuvakkeet rivi alempana.",
    "Moninpeli on pieni kuvakepainike pienten painikkeiden rivin alussa, ja muuten otsake on ennallaan. Puhelimessakin se on pelkkä kuvake, ja pienet painikkeet siirtyvät toiselle riville.",
    "Uusi keskustelu -painikkeen kylkeen tulee nuoli, jonka valikossa ovat Uusi keskustelu ja Moninpeli…. Muuten otsake on ennallaan; puhelimessa pienet painikkeet siirtyvät toiselle riville.",
  ],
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
  toFront: "Etusivulle",
  reset: "Alusta",
  notInRound: "Tavallinen keskustelu toimii kuten nyt; ei tällä kierroksella.",
  goalNotInRound: "Tavoite aloittaa tavallisen keskustelun kuten nyt; ei tällä kierroksella.",
  toSettings: "Prototyyppi: tästä aukeaa Asetukset › Moninpeli.",
  notHere: "Tämä toiminto ei kuulu kierrokseen.",

  // The synthetic workspace.
  workspace: "yhdistys-sivut",
  workspacePath: "~/src/yhdistys-sivut",
  fullPath: "/home/aino/src/yhdistys-sivut",
  repo: "esimerkkiyhdistys/yhdistys-sivut",
  startTitle: "Yhdistyksen sivut",
  startBody:
    "Yhdistyksen **verkkosivut ja jäsenrekisteri**. Sivut rakennetaan komennolla `make site`, ja jäsenrekisteri on tiedostossa `data/jasenet.csv`.\n\nRekisteriin ei kirjoiteta henkilötunnuksia eikä puhelinnumeroita.",
  goals: [
    { title: "Päivitä tapahtumasivu", when: "Kun tulossa on kokous tai talkoot.", prompt: "Päivitä tapahtumasivu." },
    { title: "Siivoa jäsenrekisteri", when: "Ennen jäsenmaksulaskutusta.", prompt: "Siivoa jäsenrekisteri." },
    { title: "Korjaa sivun virhe", when: "Kun joku huomasi rikkinäisen linkin tai kuvan.", prompt: "Korjaa sivun virhe." },
    { title: "Kirjoita uutinen", when: "Kun yhdistyksellä on kerrottavaa.", prompt: "Kirjoita uutinen." },
  ],
  open: [
    { id: "jasen", title: "Jäsenrekisterin siivous" },
    { id: "talkoot", title: "Kevättalkoiden ilmoitus" },
  ],
  ordinaryModel: "gpt-5.5-codex",
  newConversation: "Uusi keskustelu",

  // The button and its menu.
  mpButton: "Moninpeli",
  mpStartLabel: "Aloita moninpeli",
  mpHint: "Aloita moninpeli: kutsu ihmisiä samaan keskusteluun",
  splitLabel: "Muut tavat aloittaa keskustelu",
  menuOrdinary: "Uusi keskustelu",
  menuOrdinaryNote: "Vain sinä ja agentti",
  menuMp: "Moninpeli…",
  menuMpNote: "Kutsu ihmisiä samaan keskusteluun",
  mpMark: "Moninpeli",

  models: { gpt: "GPT-5.5 · oma OpenAI-avain", sonnet: "Claude Sonnet 5.5 · ylläpitäjän antama avain" } as Record<ModelId, string>,
  modelShort: { gpt: "GPT-5.5", sonnet: "Claude Sonnet 5.5" } as Record<ModelId, string>,
  route: { gpt: "oma OpenAI-avain", sonnet: "ylläpitäjän antama avain" } as Record<ModelId, string>,
  modelFromSettings: (m: string) => `Malli Moninpeli-asetuksista: ${m}`,

  // Ketä kutsut (chosen in round 3).
  popTitle: "Aloita moninpeli",
  inviteLabel: "Kutsu",
  pickerNote: "Listalla ovat tämän palvelimen ihmiset, jotka ottavat kutsuja vastaan.",
  pickerNone: "Kaikki, jotka ottavat kutsuja vastaan, on jo kutsuttu.",
  startAndInvite: (n: number) => (n ? `Aloita ja kutsu (${n})` : "Aloita kutsumatta"),
  cancel: "Peruuta",

  // No API key.
  noKeyTitle: "Moninpeli tarvitsee API-avaimen",
  noKeyBody:
    "Agentti vastaa moninpelissä kaikille API-avaimella, koska muiden viestit eivät saa kuluttaa tilaustasi. Lisää API-avain ja valitse moninpelin malli Moninpeli-asetuksissa.",
  openSettings: "Avaa Moninpeli-asetukset",

  // The owner's new multiplayer conversation (round 3's choices).
  defaultTitle: (owner: string) => `${owner}n moninpeli`,
  lineStarted: (model: string, route: string) => `Aloitit moninpelin. Agentti vastaa kaikille mallilla ${model} (${route}).`,
  lineInvited: (names: string) => `Kutsuit: ${names}. Kutsu näkyy heillä kohdassa Jaettu kanssasi.`,
  lineJoined: (name: string) => `${name} liittyi.`,
  lineDeclined: (name: string) => `${name} ei liity.`,
  present: (here: number, invited: number) => (invited ? `${here} paikalla · ${invited} kutsuttu` : `${here} paikalla`),
  invite: "Kutsu",
  peopleTitle: "Kutsu lisää",
  sendInvites: "Lähetä kutsut",
  waitingNobody: "Kukaan ei ole vielä liittynyt. Voit kirjoittaa jo nyt; kutsutut näkevät koko keskustelun liityttyään.",
  waitingNoInvites: "Et ole vielä kutsunut ketään. Kutsu-painike on ylhäällä.",
  waitingAllDeclined: "Kukaan kutsutuista ei liittynyt. Voit kutsua jonkun muun.",
  ownerReply: "Hyvä, aloitetaan. Kerro, mitä sivulle pitää saada, niin teen luonnoksen. Kutsutut näkevät tämän liityttyään.",
  railMp: (n: number) => `Moninpeli · ${n} kutsuttu`,
  railMpJoined: (n: number) => `Moninpeli · ${n} paikalla`,
  railOrdinary: "Valmis",
  firstMessage: "Tehdään kevätkokouksen sivu: aika, paikka ja esityslista.",
};
