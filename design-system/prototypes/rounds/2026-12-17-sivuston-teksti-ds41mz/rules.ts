// Every capability of issues/site-capability-switches/inventory.md as one
// rule. Fictional site "Tammi": seven people, administrator Aino Virtanen.
// Counts are what the broker would count from the daemons' own markers,
// never names or addresses.

/** A value step, most open first. `off` is always the last step. */
export type Step = { id: string; label: string; note?: string };
export type Kind =
  /** on / off */
  | "switch"
  /** ordered ceiling, last step is off */
  | "ladder"
  /** allow list (AI providers) */
  | "allow"
  /** the value lives on another administration page */
  | "elsewhere"
  /** listed so the administrator sees it, but not a rule */
  | "fixed";

/** Subject group (direction 1). */
export type Topic = "tiedot" | "koodi" | "ai" | "tyokalut" | "jako" | "editori" | "kokeilut";
/** Who acts (direction 2). */
export type Actor = "liittaa" | "agentti" | "jakaa" | "maksaa";
/** Person's own Settings page where the rule shows (direction 3). */
export type Page =
  | "tiedot" | "koodipalvelut" | "omatkoneet" | "tekoaly" | "sanelu" | "editori" | "kokeelliset" | "keskustelu";

export type Rule = {
  id: string;
  label: string;
  desc: string;
  kind: Kind;
  steps?: Step[];
  initial?: string;
  topic: Topic;
  actor: Actor;
  page: Page;
  /** How many people use it now (the confirmation names this). */
  users?: number;
  /** What happens to them when narrowed; shown under the row before saving. */
  effect?: string;
  /** Whether the daemon or gateway refuses, or it can only be hidden. */
  enforce: "daemon" | "gateway" | "hide" | "upstream";
  /** site.json key when the installation can declare it (locked in the browser). */
  file?: string;
  /** Today's control already exists and is read here. */
  existing?: boolean;
  /** For elsewhere: the administration section and the value shown. */
  link?: { section: string; label: string; value: string };
};

const ON: Step[] = [
  { id: "on", label: "Käytössä" },
  { id: "off", label: "Ei käytössä" },
];

export const rules: Rule[] = [
  // ---- Tiedot agenteille
  {
    id: "google", label: "Google", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "Gmail, Drive, kalenteri ja yhteystiedot agentin käyttöön.",
    steps: [{ id: "full", label: "Täysi" }, { id: "read", label: "Vain luku" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 3, enforce: "daemon",
    effect: "Rajan ylittävät tilit jäävät tauolle; tunnukset säilyvät, ja henkilö voi vaihtaa tason.",
  },
  {
    id: "microsoft", label: "Microsoft 365", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "OneDrive, SharePoint, posti, kalenteri, yhteystiedot ja Teams.",
    steps: [
      { id: "full", label: "Täysi" },
      { id: "nosend", label: "Ei lähetystä", note: "Kaikki paitsi viestien lähetys" },
      { id: "drafts", label: "Luonnokset", note: "Luonnokset, muu vain luku" },
      { id: "read", label: "Vain luku" },
      { id: "off", label: "Ei käytössä" },
    ],
    initial: "full", users: 4, enforce: "daemon",
    effect: "2 tiliä on rajaa korkeammalla tasolla. Ne jäävät tauolle (synkronointi ja työkalut pysähtyvät, tunnukset säilyvät), kunnes henkilö vaihtaa tason.",
  },
  {
    id: "ms-shared", label: "Jaetut Outlook-postilaatikot", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "switch", steps: ON,
    desc: "Agentti lukee jaettuja postilaatikoita, joihin henkilöllä on oikeus.", initial: "on", users: 1, enforce: "upstream",
    effect: "Jaettujen laatikoiden luku loppuu; oma postilaatikko toimii.",
  },
  {
    id: "dropbox", label: "Dropbox", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "Dropboxin tiedostot palvelimelle.",
    steps: [{ id: "full", label: "Koko Dropbox" }, { id: "read", label: "Vain luku" }, { id: "app", label: "Sovelluskansio" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 1, enforce: "daemon",
    effect: "Rajan ylittävä tili jää tauolle; kopio palvelimella säilyy.",
  },
  {
    id: "mail", label: "Sähköposti, kalenteri ja yhteystiedot", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "IMAP-, CalDAV- ja CardDAV-tilit sekä Apple (iCloud) sovellussalasanalla.",
    steps: [{ id: "full", label: "Täysi" }, { id: "read", label: "Vain luku", note: "Ei lähetystä eikä muutoksia" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 3, enforce: "daemon",
    effect: "3 henkilön tilit jäävät tauolle. Tilit ja salasanat säilyvät; agentin työkalut lakkaavat toimimasta seuraavasta kutsusta.",
  },
  {
    id: "atlassian", label: "Atlassian (Jira, Confluence)", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "Jira-tiketit ja Confluence-sivut.",
    steps: [{ id: "full", label: "Luku ja kirjoitus" }, { id: "read", label: "Vain luku" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 1, enforce: "daemon", effect: "Yhteys jää tauolle.",
  },
  {
    id: "trello", label: "Trello", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "Taulut ja kortit.",
    steps: [{ id: "full", label: "Luku ja kirjoitus" }, { id: "read", label: "Vain luku" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 2, enforce: "daemon", effect: "2 yhteyttä jää tauolle.",
  },
  {
    id: "iprally", label: "IPRally", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "switch", steps: ON,
    desc: "Patenttihaku. Henkilö ottaa sen käyttöön Kokeellisista.", initial: "on", users: 0, enforce: "daemon",
  },
  {
    id: "slack", label: "Slack", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "switch", steps: ON,
    desc: "Kanavien ja viestien luku henkilön tunnuksella. Aina vain luku.", initial: "on", users: 2, enforce: "daemon",
    effect: "2 henkilön tunnukset säilyvät; luku loppuu.",
  },
  {
    id: "signal", label: "Signal ja WhatsApp", topic: "tiedot", actor: "liittaa", page: "tiedot", kind: "ladder",
    desc: "Linkitetty laite: agentti lukee ja lähettää valituissa keskusteluissa.",
    steps: [{ id: "full", label: "Luku ja lähetys" }, { id: "read", label: "Vain luku" }, { id: "off", label: "Ei käytössä" }],
    initial: "off", enforce: "daemon",
  },
  {
    id: "search", label: "Verkkohaku", topic: "ai", actor: "maksaa", page: "tiedot", kind: "elsewhere",
    desc: "Brave-hakuavain malleille, joilla ei ole omaa hakua.", enforce: "gateway", existing: true,
    link: { section: "palvelinintegraatiot", label: "Palvelinintegraatiot", value: "Yhteinen avain kaikille" },
  },
  // ---- Koodipalvelut ja koneet
  {
    id: "github", label: "GitHub-julkaisu", topic: "koodi", actor: "agentti", page: "koodipalvelut", kind: "switch", steps: ON,
    desc: "Agentti voi luoda uuden GitHub-repositorion työtilasta. Kloonaus toimii aina.", initial: "on", users: 5, enforce: "hide",
    effect: "Julkaise-painike poistuu. gh toimii yhä henkilön omassa terminaalissa.",
  },
  {
    id: "gitea", label: "Gitea ja GitLab", topic: "koodi", actor: "liittaa", page: "koodipalvelut", kind: "ladder",
    desc: "Henkilön oma palvelin tai gitlab.com henkilökohtaisella avaimella.",
    steps: [{ id: "any", label: "Mikä tahansa palvelin" }, { id: "listed", label: "Vain git.tammi.example" }, { id: "off", label: "Ei käytössä" }],
    initial: "any", users: 2, enforce: "daemon", effect: "Muiden palvelinten yhteydet jäävät tauolle; avaimet säilyvät.",
  },
  {
    id: "own", label: "Omat koneet", topic: "koodi", actor: "liittaa", page: "omatkoneet", kind: "ladder",
    desc: "SSH henkilön omalle koneelle hänen Tailscale-verkkonsa kautta.",
    steps: [{ id: "any", label: "Ei aikarajaa" }, { id: "90", label: "Enintään 90 pv" }, { id: "30", label: "Enintään 30 pv" }, { id: "off", label: "Ei käytössä" }],
    initial: "any", users: 2, enforce: "daemon",
    effect: "2 henkilön solmu pysähtyy. Lupa henkilön omalla koneella jää voimaan, joten kukin näkee poistokomennon omalla sivullaan.",
  },
  {
    id: "ssh", label: "SSH-kirjautuminen palvelimelle", topic: "koodi", actor: "liittaa", page: "omatkoneet", kind: "fixed",
    desc: "Henkilö kirjautuu tilille SSH:lla.", enforce: "gateway", file: "identities.login_shell", existing: true,
    link: { section: "", label: "", value: "2 henkilöllä" },
  },
  // ---- Tekoäly
  {
    id: "ai", label: "Tekoälypalvelut", topic: "ai", actor: "liittaa", page: "tekoaly", kind: "allow",
    desc: "Mitkä palvelut henkilöt voivat liittää omilla tunnuksillaan.", users: 6, enforce: "daemon",
    effect: "Kiellettyjen palvelujen mallit poistuvat valitsimista. Tunnukset säilyvät; seuraava vuoro niillä estetään ja tilalle ehdotetaan sallittua mallia.",
  },
  {
    id: "own-keys", label: "Omat API-avaimet", topic: "ai", actor: "liittaa", page: "tekoaly", kind: "switch", steps: ON,
    desc: "Henkilö voi tallentaa oman API-avaimen. Pois päältä vain sivuston avain ja tilaukset.", initial: "on", users: 2, enforce: "gateway",
    effect: "2 avainta jää käyttämättä; ne säilyvät.",
  },
  {
    id: "site-key", label: "Sivuston AI-avain", topic: "ai", actor: "maksaa", page: "tekoaly", kind: "elsewhere",
    desc: "Palvelimen yhteinen avain henkilöille.", enforce: "gateway", existing: true,
    link: { section: "aiavain", label: "AI-avain", value: "Anthropic · 5 henkilöllä" },
  },
  {
    id: "speech", label: "Sanelu", topic: "ai", actor: "maksaa", page: "sanelu", kind: "elsewhere",
    desc: "Puheentunnistus kirjoituskentässä.", enforce: "gateway", existing: true,
    link: { section: "saneluavain", label: "Saneluavain", value: "Yhteinen Soniox-avain" },
  },
  {
    id: "multiplayer", label: "Jaettujen keskustelujen malli", topic: "ai", actor: "maksaa", page: "keskustelu", kind: "fixed",
    desc: "Malli, jolla agentti vastaa kutsutuille osallistujille.", enforce: "gateway", file: "multiplayer", existing: true,
    link: { section: "", label: "", value: "claude-sonnet · asetustiedostossa" },
  },
  // ---- Agentin työkalut
  {
    id: "read-page", label: "Verkkosivujen luku", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "switch", steps: ON,
    desc: "Agentti avaa osoitteen palvelimen selaimessa ilman kirjautumista ja lukee sivun.", initial: "on", enforce: "daemon",
    effect: "Seuraava kutsu kertoo, että sivujen luku ei ole käytössä tällä palvelimella. Verkkohaku toimii.",
  },
  {
    id: "browser", label: "Palvelimen selain", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "ladder",
    desc: "Henkilön oma Chrome palvelimella; hän kirjautuu siihen ja agentti käyttää sitä.",
    steps: [{ id: "full", label: "Täysi" }, { id: "nosave", label: "Ei tallennettuja kirjautumisia" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 4, enforce: "daemon",
    effect: "4 henkilön selain pysähtyy; profiili säilyy. Selain-paneeli piiloutuu.",
  },
  {
    id: "workers", label: "Taustatyöntekijät", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "ladder",
    desc: "Agentti käynnistää Taskfleet-työntekijöitä ja apureita omiin työpuihinsa.",
    steps: [{ id: "any", label: "Ei rajaa" }, { id: "4", label: "Enintään 4 kerrallaan" }, { id: "1", label: "Yksi kerrallaan" }, { id: "off", label: "Ei käytössä" }],
    initial: "any", users: 3, enforce: "hide",
    effect: "Käynnissä olevat työntekijät jatkavat loppuun. taskfleet on henkilön oma komento, joten raja on tuotteen sääntö, ei este.",
  },
  {
    id: "schedules", label: "Ajastetut ajot", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "ladder",
    desc: "Agentti aloittaa toistuvan työn ajallaan.",
    steps: [{ id: "20", label: "Enintään 20" }, { id: "5", label: "Enintään 5" }, { id: "off", label: "Ei käytössä" }],
    initial: "20", users: 3, enforce: "daemon", file: "scheduled_runs", existing: true,
    effect: "Ajastukset pysyvät listassa, mutta ajoja ei aloiteta.",
  },
  {
    id: "wakes", label: "Herätykset", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "ladder",
    desc: "Agentti herättää itsensä myöhemmin samassa keskustelussa.",
    steps: [{ id: "any", label: "Ei rajaa" }, { id: "1d", label: "Enintään vuorokausi" }, { id: "off", label: "Ei käytössä" }],
    initial: "any", users: 4, enforce: "daemon", effect: "Odottavat herätykset eivät käynnisty; ne näkyvät keskustelussa peruttuina.",
  },
  {
    id: "terminal", label: "Pääte ja komennot", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "fixed",
    desc: "Agentti ja henkilö ajavat komentoja omalla tilillään. Ei säädettävä: agentit tarvitsevat komentorivin.", enforce: "hide",
    link: { section: "", label: "", value: "Aina käytössä" },
  },
  {
    id: "live", label: "Samanaikaiset keskustelut", topic: "tyokalut", actor: "agentti", page: "keskustelu", kind: "elsewhere",
    desc: "Muistiraja henkilöä kohden.", enforce: "daemon", existing: true,
    link: { section: "keskustelut", label: "Keskustelut", value: "4 kerrallaan" },
  },
  // ---- Jakaminen
  {
    id: "views", label: "Näkymät", topic: "jako", actor: "jakaa", page: "keskustelu", kind: "fixed",
    desc: "Agentin HTML-sivut keskustelun vieressä. Vaatii osoiteavaruuden.", enforce: "daemon", file: "views.origin_template", existing: true,
    link: { section: "", label: "", value: "Käytössä · asetustiedostossa" },
  },
  {
    id: "public", label: "Julkiset linkit", topic: "jako", actor: "jakaa", page: "keskustelu", kind: "ladder",
    desc: "Näkymä tai tiedostot kenelle tahansa, jolla on linkki.",
    steps: [{ id: "90", label: "Enintään 90 pv" }, { id: "30", label: "Enintään 30 pv" }, { id: "7", label: "Enintään 7 pv" }, { id: "off", label: "Ei käytössä" }],
    initial: "30", users: 3, enforce: "gateway", file: "views.link_max_days", existing: true,
    effect: "5 linkkiä keskeytyy. Ne palaavat, kun sallit linkit uudelleen, ellei aika ole umpeutunut.",
  },
  {
    id: "internal", label: "Jako palvelimen ihmisille", topic: "jako", actor: "jakaa", page: "keskustelu", kind: "ladder",
    desc: "Näkymä tai tiedostot nimetyille ihmisille tai kaikille tällä palvelimella.",
    steps: [{ id: "all", label: "Nimetyille tai kaikille" }, { id: "named", label: "Vain nimetyille" }, { id: "off", label: "Ei käytössä" }],
    initial: "all", users: 0, enforce: "gateway",
  },
  {
    id: "shared-conv", label: "Jaetut keskustelut", topic: "jako", actor: "jakaa", page: "keskustelu", kind: "ladder",
    desc: "Henkilö kutsuu muita palvelimen ihmisiä keskusteluunsa.",
    steps: [{ id: "full", label: "Täydet oikeudet sallittu" }, { id: "talk", label: "Vain keskustelu" }, { id: "off", label: "Ei käytössä" }],
    initial: "full", users: 2, enforce: "gateway",
    effect: "2 jaetun keskustelun osallistujat poistuvat; historia säilyy omistajalla.",
  },
  {
    id: "offers", label: "Tiedostotarjoukset ja liitteet", topic: "jako", actor: "jakaa", page: "keskustelu", kind: "ladder",
    desc: "Agentti tarjoaa tiedostoja ladattavaksi, henkilö liittää tiedostoja viestiin.",
    steps: [{ id: "512", label: "Enintään 512 Mt" }, { id: "100", label: "Enintään 100 Mt" }, { id: "20", label: "Enintään 20 Mt" }],
    initial: "512", enforce: "daemon",
  },
  // ---- Editori ja tila
  {
    id: "editor", label: "Editori", topic: "editori", actor: "agentti", page: "editori", kind: "fixed",
    desc: "Työtilan editori keskustelun vieressä. Vaatii osoiteavaruuden.", enforce: "gateway", file: "editor.origin_template", existing: true,
    link: { section: "", label: "", value: "Käytössä · asetustiedostossa" },
  },
  {
    id: "extensions", label: "Editorin laajennukset", topic: "editori", actor: "liittaa", page: "editori", kind: "ladder",
    desc: "Laajennusvalikoima vai vain editorin omat laajennukset.",
    steps: [{ id: "gallery", label: "Valikoima" }, { id: "builtin", label: "Vain sisäänrakennetut" }],
    initial: "gallery", users: 3, enforce: "daemon", file: "editor.extensions", existing: true,
    effect: "3 henkilön asentamat laajennukset eivät lataudu seuraavassa käynnistyksessä. Mitään ei poisteta.",
  },
  {
    id: "storage", label: "Tallennustila", topic: "editori", actor: "maksaa", page: "editori", kind: "elsewhere",
    desc: "Henkilön levyraja.", enforce: "gateway", existing: true,
    link: { section: "levy", label: "Levytila", value: "20 Gt henkilölle" },
  },
  // ---- Kokeilut
  {
    id: "experiments", label: "Kokeelliset ominaisuudet", topic: "kokeilut", actor: "liittaa", page: "kokeelliset", kind: "ladder",
    desc: "Henkilö ottaa itse kokeiluja käyttöön.",
    steps: [{ id: "all", label: "Kaikki kokeilut" }, { id: "safe", label: "Vain valmiit" }, { id: "off", label: "Ei käytössä" }],
    initial: "all", users: 4, enforce: "daemon",
    effect: "Kokeilut piiloutuvat seuraavassa latauksessa. Jo käynnissä oleva synkronointi jatkuu, kunnes henkilö lopettaa sen.",
  },
];

export const byId = Object.fromEntries(rules.map((r) => [r.id, r])) as Record<string, Rule>;

export type AiId = "anthropic" | "openai" | "google" | "deepseek" | "moonshot" | "zai";
export const aiProviders: { id: AiId; name: string; users: number }[] = [
  { id: "anthropic", name: "Anthropic (Claude)", users: 5 },
  { id: "openai", name: "OpenAI (ChatGPT)", users: 3 },
  { id: "google", name: "Google (Gemini)", users: 1 },
  { id: "deepseek", name: "DeepSeek", users: 0 },
  { id: "moonshot", name: "Moonshot (Kimi)", users: 1 },
  { id: "zai", name: "Z.ai (GLM)", users: 0 },
];

export type Values = Record<string, string> & { ai?: never };
export type State = { v: Record<string, string>; ai: AiId[]; src: Record<string, "default" | "browser" | "file"> };

export const initialState = (): State => ({
  v: Object.fromEntries(rules.filter((r) => r.initial).map((r) => [r.id, r.initial!])),
  ai: aiProviders.map((p) => p.id),
  src: {},
});

/** What site.json declares when the round's "asetustiedosto" switch is on. */
export const declared: Record<string, string> = { schedules: "5", public: "7", extensions: "builtin" };

export const stepIndex = (r: Rule, id: string) => r.steps!.findIndex((s) => s.id === id);
export const stepLabel = (r: Rule, id: string) => r.steps?.find((s) => s.id === id)?.label ?? id;

export type Status = "open" | "limited" | "off" | "info";
export function status(r: Rule, s: State): Status {
  if (r.kind === "fixed" || r.kind === "elsewhere") return "info";
  if (r.kind === "allow") return s.ai.length === aiProviders.length ? "open" : s.ai.length ? "limited" : "off";
  const val = s.v[r.id];
  if (val === "off") return "off";
  return stepIndex(r, val) === 0 ? "open" : "limited";
}

export function valueText(r: Rule, s: State): string {
  if (r.kind === "allow")
    return s.ai.length === aiProviders.length ? "Kaikki palvelut" : `${s.ai.length}/${aiProviders.length} sallittu`;
  if (r.link) return r.link.value;
  return stepLabel(r, s.v[r.id]);
}

/** Narrowing a rule someone uses needs a look at the consequences first. */
export function narrows(r: Rule, s: State, next: string | AiId[]): boolean {
  if (!r.users) return false;
  if (r.kind === "allow") {
    const removed = aiProviders.filter((p) => s.ai.includes(p.id) && !(next as AiId[]).includes(p.id));
    return removed.some((p) => p.users > 0);
  }
  return stepIndex(r, next as string) > stepIndex(r, s.v[r.id]);
}

export const topics: { id: Topic; label: string; lead: string }[] = [
  { id: "tiedot", label: "Tiedot agenteille", lead: "Tilit, joita henkilöt liittävät agenttiensa käyttöön." },
  { id: "koodi", label: "Koodipalvelut ja koneet", lead: "Repositoriot, koodipalvelimet ja henkilöiden omat koneet." },
  { id: "ai", label: "Tekoäly", lead: "Palvelut ja avaimet, joilla agentit ajavat." },
  { id: "tyokalut", label: "Agentin työkalut", lead: "Mitä agentti voi tehdä keskustelussa ja sen ulkopuolella." },
  { id: "jako", label: "Jakaminen", lead: "Mitä henkilöt voivat näyttää muille." },
  { id: "editori", label: "Editori ja tila", lead: "" },
  { id: "kokeilut", label: "Kokeilut", lead: "" },
];
export const actors: { id: Actor; label: string; lead: string }[] = [
  { id: "liittaa", label: "Mitä ihmiset voivat liittää", lead: "Tilit, avaimet ja koneet, jotka henkilö yhdistää itse." },
  { id: "agentti", label: "Mitä agentit voivat tehdä", lead: "Työkalut ja taustatyö." },
  { id: "jakaa", label: "Mitä voi jakaa", lead: "Kenelle henkilön näkymät, tiedostot ja keskustelut näkyvät." },
  { id: "maksaa", label: "Mitä palvelin antaa", lead: "Yhteiset avaimet ja rajat; muutetaan omilla sivuillaan." },
];
export const pages: { id: Page; label: string }[] = [
  { id: "tiedot", label: "Tiedot agenteille" },
  { id: "koodipalvelut", label: "Koodipalvelut" },
  { id: "omatkoneet", label: "Omat koneet" },
  { id: "tekoaly", label: "Tekoäly" },
  { id: "sanelu", label: "Sanelu" },
  { id: "keskustelu", label: "Keskustelussa" },
  { id: "editori", label: "Editori" },
  { id: "kokeelliset", label: "Kokeelliset ominaisuudet" },
];
