// Fictional site "Tammi": five people, one administrator. Every count below
// is what the broker would count from the daemons' own markers, never names.

export type Level = "full" | "nosend" | "drafts" | "read";
export const levels: { id: Level; name: string; short: string }[] = [
  { id: "full", name: "Täysi", short: "Täysi" },
  { id: "nosend", name: "Kaikki paitsi viestien lähetys", short: "Ei lähetystä" },
  { id: "drafts", name: "Luonnokset, muu vain luku", short: "Luonnokset" },
  { id: "read", name: "Vain luku", short: "Vain luku" },
];
export const levelIndex = (l: Level) => levels.findIndex((x) => x.id === l);
export const levelName = (l: Level) => levels[levelIndex(l)].name;

export type ProviderId = "anthropic" | "openai" | "google" | "moonshot" | "deepseek" | "zai";
export const providers: { id: ProviderId; name: string; users: number }[] = [
  { id: "anthropic", name: "Anthropic (Claude)", users: 4 },
  { id: "openai", name: "OpenAI (ChatGPT)", users: 3 },
  { id: "google", name: "Google (Gemini)", users: 1 },
  { id: "moonshot", name: "Moonshot (Kimi)", users: 1 },
  { id: "deepseek", name: "DeepSeek", users: 0 },
  { id: "zai", name: "Z.ai (GLM)", users: 0 },
];
export const providerName = (id: ProviderId) => providers.find((p) => p.id === id)!.name;

export type Rules = { mail: boolean; own: boolean; read: boolean; ms: Level; ai: ProviderId[] };
export type Key = keyof Rules;
export type Source = "default" | "browser" | "file";

export const initial: Rules = {
  mail: true,
  own: true,
  read: true,
  ms: "full",
  ai: providers.map((p) => p.id),
};
/** What site.json declares when the round's "site.json" switch is on. */
export const declared: Partial<Rules> = { read: false, ms: "drafts" };

/** Microsoft 365 accounts by level; Leena's is the full one shown in her view. */
const msAccounts: Record<Level, number> = { full: 2, nosend: 1, drafts: 0, read: 1 };
export const msAbove = (ceiling: Level) =>
  levels.filter((l) => levelIndex(l.id) < levelIndex(ceiling)).reduce((n, l) => n + msAccounts[l.id], 0);

export const usage = { mail: 3, own: 2 };

export type Meta = { key: Key; label: string; desc: string; group: "people" | "agents" };
export const meta: Record<Key, Meta> = {
  mail: {
    key: "mail",
    label: "Sähköposti, kalenteri ja yhteystiedot",
    desc: "Henkilöt voivat yhdistää IMAP-, CalDAV- ja CardDAV-tilejä, ja agentit lukevat niitä.",
    group: "people",
  },
  own: {
    key: "own",
    label: "Omat koneet",
    desc: "Henkilöt voivat antaa agentilleen SSH-pääsyn omalle koneelleen oman Tailscale-verkkonsa kautta.",
    group: "people",
  },
  ms: {
    key: "ms",
    label: "Microsoft 365: korkein taso",
    desc: "Henkilö valitsee tason yhdistäessään. Tätä korkeampia tasoja ei tarjota.",
    group: "people",
  },
  ai: {
    key: "ai",
    label: "Tekoälypalvelut",
    desc: "Palveluntarjoajat, joiden tilauksen tai API-avaimen henkilö voi liittää.",
    group: "people",
  },
  read: {
    key: "read",
    label: "Verkkosivujen luku",
    desc: "Agentti avaa osoitteen palvelimen selaimessa ja lukee sivun tekstin. Verkkohaku on erillinen.",
    group: "agents",
  },
};

/** What a change does to people already using the capability; empty when
 * it widens or nobody is affected. */
export function effects(key: Key, from: Rules, to: Rules): string[] {
  switch (key) {
    case "mail":
      return from.mail && !to.mail
        ? [
            `${usage.mail} henkilöllä on yhdistetty sähköposti-, kalenteri- tai yhteystietotili. Tilit ja salasanat jäävät heidän tililleen, mutta agentit eivät käytä niitä.`,
            "Kun otat tämän takaisin käyttöön, tilit toimivat ilman uutta kirjautumista.",
          ]
        : [];
    case "own":
      return from.own && !to.own
        ? [
            `${usage.own} henkilön Tailscale-solmu pysähtyy, ja avoimet SSH-yhteydet katkeavat.`,
            "Pääsy heidän koneilleen jää voimaan koneiden omiin asetuksiin (authorized_keys). Jokainen näkee Omat koneet -sivulla komennon, jolla rivin poistaa.",
          ]
        : [];
    case "read":
      return from.read && !to.read
        ? [
            "Agentit eivät enää lue verkkosivuja. Käynnissä oleva luku valmistuu; seuraava saa vastauksen, ettei luku ole käytössä tällä palvelimella.",
            "Verkkohaku toimii edelleen.",
          ]
        : [];
    case "ms": {
      if (levelIndex(to.ms) <= levelIndex(from.ms)) return [];
      const n = msAbove(to.ms) - msAbove(from.ms);
      return n > 0
        ? [
            `${n} Microsoft 365 -tiliä on tätä korkeammalla tasolla. Ne keskeytyvät, kunnes henkilö vaihtaa tason; kirjautumiset säilyvät.`,
            "Pysyvän rajan saat poistamalla ylempien tasojen sovellukset Palvelinintegraatioista. Silloin niille ei voi saada tunnusta.",
          ]
        : [];
    }
    case "ai":
      return from.ai
        .filter((p) => !to.ai.includes(p))
        .filter((p) => providers.find((x) => x.id === p)!.users > 0)
        .map((p) => {
          const n = providers.find((x) => x.id === p)!.users;
          return `${providerName(p)}: ${n} ${n === 1 ? "henkilö" : "henkilöä"} on liittänyt tämän. Yhteys säilyy, mutta mallit poistuvat valikosta, ja seuraava vuoro niillä pysähtyy ilmoitukseen.`;
        });
  }
}

/** One line of what the rule is now, for summaries. */
export function valueText(key: Key, r: Rules): string {
  switch (key) {
    case "mail":
    case "own":
    case "read":
      return r[key] ? "Käytössä" : "Ei käytössä";
    case "ms":
      return levelName(r.ms);
    case "ai":
      return r.ai.length === providers.length ? "Kaikki" : `${r.ai.length}/${providers.length} sallittu`;
  }
}

export const isNarrowed = (key: Key, r: Rules) =>
  key === "ms" ? r.ms !== "full" : key === "ai" ? r.ai.length < providers.length : !r[key];

/** The direction 3 starting points. */
export const presets: { id: string; name: string; desc: string; rules: Rules }[] = [
  { id: "avoin", name: "Kaikki käytössä", desc: "Habitatin oletus", rules: initial },
  {
    id: "rajattu",
    name: "Rajattu",
    desc: "Ei omia koneita eikä sivujen lukua, Microsoft luonnoksiin asti, kaksi tekoälypalvelua",
    rules: { mail: true, own: false, read: false, ms: "drafts", ai: ["anthropic", "openai"] },
  },
  {
    id: "vainluku",
    name: "Vain luku",
    desc: "Agentit lukevat, eivät lähetä eivätkä muuta",
    rules: { mail: true, own: false, read: true, ms: "read", ai: providers.map((p) => p.id) },
  },
];
