# app/settingsIndex.ts

Generated from web/src/app/settingsIndex.ts; do not edit.

```tsx
import type { IconName } from "../components/Icon";
import { currentLanguage, type Language } from "../i18n";
import {
  type SettingsIndexNames,
  settingsIndexEnglish,
  settingsIndexNames,
} from "../text/settingsIndex";
import { settingsSearchText } from "../text/settingsSearch";
import type { ExperimentalFeatureId } from "./accountPreferences";
import { wordHits as findWordHits, fold, unspaced } from "./searchText";

export { fold };

/** One setting row as the search knows it: its name, the words a person
 * might type for it, and a short description. This is a list of the rows'
 * names only; their values stay with the components that read them. */
type RowEntry = {
  /** The row's `data-settings-row`, which a result jumps to. */
  readonly id: string;
  readonly label: string;
  /** The h3 the row sits under, shown in the result's path. */
  readonly group?: string;
  /** Synonyms, Finnish and English. */
  readonly kw: readonly string[];
  readonly desc: string;
  /** The row shown in its place while this one is folded away (Oma's
   * number rows appear only when Oma is the chosen level). */
  readonly within?: string;
  /** The row is visible only to a server administrator. */
  readonly admin?: boolean;
  /** Why the row is not always on the page; absent means it always is once
   * its section has read its data. */
  readonly when?: string;
  /** Unlike `when`, an off experiment hides the row from search too. */
  readonly requiresExperiment?: ExperimentalFeatureId;
  /** This row stays on the page to show its saved state when paused. */
  readonly showWhenExperimentPaused?: true;
};
type SectionEntry = {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  /** Palvelimen ylläpito: listed and searched only for an administrator. */
  readonly admin?: boolean;
  readonly experimental?: string;
  readonly kw: readonly string[];
  readonly intro?: string;
  readonly rows: readonly RowEntry[];
};

/** Every settings section in the sidebar's order, and every row in it. A
 * browser test checks this list against the rows the page draws. */
export const settingsSections = [
  {
    id: "tili",
    label: "Tili",
    icon: "user",
    kw: ["account", "profiili", "profile", "oma tili"],
    rows: [
      {
        id: "account",
        label: "Profiili ja uloskirjautuminen",
        kw: [
          "kirjaudu ulos",
          "uloskirjautuminen",
          "logout",
          "sign out",
          "nimi",
          "kuva",
          "avatar",
        ],
        desc: "Nimesi ja kuvasi GitHubista. Kirjaudu ulos tästä selaimesta.",
      },
      {
        id: "git-identity",
        label: "Git-identiteetti",
        kw: [
          "git",
          "commit",
          "author",
          "tekijä",
          "user.name",
          "user.email",
          "sähköposti",
          "email",
        ],
        desc: "Commitien tekijä. Tallentuu globaaliin ~/.gitconfig-tiedostoon.",
      },
      {
        id: "sign-in",
        label: "Kirjautuminen",
        kw: ["pääsyavain", "passkey", "kirjautuminen", "sign-in"],
        desc: "Nimeä ja poista pääsyavaimia tai lisää uusi.",
        when: "local-sign-in",
      },
      {
        id: "instructions",
        label: "Ohjeet agentille",
        kw: [
          "ohjeet",
          "muistilappu",
          "instructions",
          "agents.md",
          "claude.md",
          "muisti",
          "memory",
          "omat ohjeet",
        ],
        desc: "Muistilappu, jonka agentti lukee jokaisen keskustelun alussa. Pi ja Claude lukevat saman tiedoston.",
      },
    ],
  },
  {
    id: "laitteet",
    label: "Laitteet",
    icon: "devices",
    kw: ["devices", "istunnot", "sessions"],
    rows: [
      {
        id: "device-link",
        label: "Kirjaudu puhelimella",
        kw: [
          "qr",
          "qr-koodi",
          "puhelin",
          "mobiili",
          "phone",
          "mobile",
          "toinen laite",
          "tabletti",
        ],
        desc: "Näytä koodi ja avaa Habitat toisella laitteella ilman uutta GitHub-kirjautumista.",
      },
      {
        id: "sessions",
        label: "Kirjautuneet laitteet",
        kw: ["istunnot", "sessions", "kirjaa ulos", "selain", "logout"],
        desc: "Selaimet ja puhelimet, joilla olet kirjautunut. Laitteen voi kirjata ulos.",
      },
    ],
  },
  {
    id: "avaimet",
    label: "Avaimet",
    icon: "key",
    kw: ["keys", "avain", "ssh", "age", "sops", "julkinen avain", "public key"],
    intro:
      "Tilin julkiset SSH- ja age-avaimet, jotka ylläpitäjä tarvitsee pääsyä tai salaisuuksia varten.",
    rows: [
      {
        id: "account-keys",
        label: "Tilin julkiset avaimet",
        kw: [
          "ssh",
          "ssh-avain",
          "ssh key",
          "id_ed25519",
          "age",
          "age-avain",
          "sops",
          "salaisuudet",
          "secrets",
          "sormenjälki",
          "fingerprint",
          "luo avain",
          "ylläpitäjä",
        ],
        desc: "SSH- ja age-avainten julkiset osat ja sormenjäljet. Puuttuvan avaimen voi luoda tililtä.",
      },
    ],
  },
  {
    // With the account's security sections, far from Kokeelliset: one says
    // whether a feature is risky, the other whether it is finished.
    id: "vaaralliset",
    label: "Vaaralliset toiminnot",
    icon: "shield",
    kw: [
      "risky",
      "dangerous",
      "vaarallinen",
      "riski",
      "salli",
      "allow",
      "turvallisuus",
      "security",
    ],
    intro:
      "Oletuksena pois. Jokainen antaa jonkin Habitatin ulkopuolisen vaikuttaa siihen, mitä agenttisi tekee.",
    rows: [
      {
        id: "conversation-links",
        label: "Keskustelulinkit",
        kw: [
          "linkki",
          "link",
          "valmis viesti",
          "prepared message",
          "luonnos",
          "draft",
          "uusi keskustelu",
          "new conversation",
        ],
        desc: "Linkki avaa uuden keskustelun työtilaasi ja kirjoittaa kenttään valmiin viestin.",
      },
    ],
  },
  {
    id: "tekoaly",
    label: "Tekoäly",
    icon: "agent",
    kw: ["ai", "mallit", "models", "llm"],
    intro:
      "Mallit, joita agentit käyttävät, ja tilaukset tai avaimet, joilla ne saadaan.",
    rows: [
      {
        id: "default-model",
        label: "Oletusmalli",
        kw: [
          "malli",
          "model",
          "kielimalli",
          "llm",
          "ajattelu",
          "thinking",
          "reasoning",
          "päättely",
        ],
        desc: "Uusien keskustelujen malli ja ajattelun taso.",
      },
      {
        id: "models",
        label: "Mallit",
        kw: [
          "mallit",
          "models",
          "oma lista",
          "my list",
          "malli",
          "model",
          "pikavalinta",
        ],
        desc: "Oma lista malleista ja niiden oletustasot.",
        requiresExperiment: "quick-model-choice",
      },
      {
        id: "agent-work",
        label: "Agentin työ",
        kw: [
          "näytä työ",
          "työkalut",
          "tool calls",
          "ajattelu näkyviin",
          "thinking",
        ],
        desc: "Ajattelu ja työkalut keskustelussa oletuksena.",
      },
      {
        id: "chatgpt",
        group: "Tilaukset",
        label: "ChatGPT-tilaus",
        kw: ["openai", "codex", "gpt", "tilaus", "subscription"],
        desc: "Kirjaudu ChatGPT-tilauksella (Codex), niin sen mallit tulevat mallivalitsimeen.",
      },
      {
        id: "claude",
        group: "Tilaukset",
        label: "Claude-tilaus",
        kw: ["anthropic", "claude max", "claude pro", "tilaus", "subscription"],
        desc: "Kirjaudu Claude-tilauksella, niin sen mallit tulevat mallivalitsimeen.",
      },
      {
        id: "google-ai",
        group: "Tilaukset",
        label: "Google AI Ultra -tilaus",
        kw: ["gemini", "google", "ai ultra", "tilaus", "subscription"],
        desc: "Jos Google AI Ultra on jo kytketty, näet sen tilan ja voit kirjautua uudelleen.",
        when: "a Google AI Ultra connection exists, or the row is opened directly",
      },
      {
        id: "api-keys",
        group: "API-avaimet",
        label: "API-avaimet",
        kw: [
          "api key",
          "token",
          "avain",
          "deepseek",
          "gemini",
          "google",
          "openrouter",
          "anthropic",
          "openai",
        ],
        desc: "Oma avain palveluntarjoajalle. Käyttö laskutetaan avaimen omistajalta.",
      },
    ],
  },
  {
    id: "tilannekatsaus",
    label: "Tilannekatsaus",
    icon: "recap",
    kw: ["recap", "yhteenveto", "summary", "tiivistelmä", "katsaus", "kortti"],
    intro:
      "Lyhyt katsaus keskustelun tilanteesta, kun palaat siihen. Se tallentuu keskustelun historiaan, mutta ei mene agentin muistiin.",
    rows: [
      {
        id: "recap-automatic",
        label: "Automaattinen tilannekatsaus",
        kw: ["automatic", "automaattinen", "pois", "off", "päälle"],
        desc: "Tee tilannekatsaus automaattisesti tai poista automaattinen katsaus käytöstä.",
      },
      {
        id: "recap-delay",
        label: "Hiljaisuus ennen katsausta",
        kw: ["viive", "delay", "odotus", "minuutit", "aika"],
        desc: "Kortti tulee keskustelun yläpuolelle itsestään, kun keskustelu on ollut näin kauan hiljaa.",
      },
      {
        id: "recap-model",
        label: "Malli",
        kw: ["model", "kielimalli", "taustamalli"],
        desc: "Malli, jolla katsaus tehdään. Ei koskaan Fable- tai Opus-malleja.",
      },
      {
        id: "recap-level",
        group: "Laajuus",
        label: "Katsauksen laajuus",
        kw: ["taso", "level", "lyhyt", "tavallinen", "perusteellinen", "oma"],
        desc: "Kuinka paljon katsaus lukee ja kirjoittaa.",
      },
      {
        id: "recap-messages",
        group: "Laajuus",
        label: "Luettavat viestit",
        kw: ["viestimäärä", "messages", "konteksti"],
        desc: "Viimeisimmät viestisi ja agentin vastaukset.",
        within: "recap-level",
      },
      {
        id: "recap-history",
        group: "Laajuus",
        label: "Luettava historia enintään",
        kw: ["tokenit", "tokens", "history", "konteksti"],
        desc: "Vanhimmat viestit jäävät pois, kun raja tulee vastaan.",
        within: "recap-level",
      },
      {
        id: "recap-message",
        group: "Laajuus",
        label: "Yhdestä viestistä enintään",
        kw: ["tokenit", "tokens", "viestin pituus"],
        desc: "Pitkästä viestistä luetaan alku.",
        within: "recap-level",
      },
      {
        id: "recap-turns",
        group: "Laajuus",
        label: "Ensimmäinen katsaus aikaisintaan",
        kw: ["vuorot", "turns", "kysymykset"],
        desc: "Kun keskustelussa on näin monta kysymystä ja vastausta.",
        within: "recap-level",
      },
      {
        id: "recap-words",
        group: "Laajuus",
        label: "Katsauksen pituus",
        kw: ["sanat", "words", "length", "lyhyt"],
        desc: "Yksi tai muutama virke siitä, mitä tehtiin.",
        within: "recap-level",
      },
      {
        id: "recap-next",
        group: "Laajuus",
        label: "Seuraavaksi-rivi",
        kw: ["seuraava askel", "next", "sanat", "words"],
        desc: "Yksi seuraava askel tai este.",
        within: "recap-level",
      },
      {
        id: "recap-response",
        group: "Laajuus",
        label: "Vastauksen yläraja",
        kw: ["tokenit", "tokens", "max tokens", "raja", "limit"],
        desc: "Mallin vastaus katkaistaan tähän.",
        within: "recap-level",
      },
    ],
  },
  {
    id: "sanelu",
    label: "Sanelu",
    icon: "mic",
    kw: ["dictation", "speech", "puhe", "ääni", "mikrofoni", "voice"],
    rows: [
      {
        id: "speech-key",
        label: "Soniox-avain",
        kw: ["soniox", "avain", "api key", "alue", "region", "eu", "usa"],
        desc: "Oma tai ylläpitäjän avain, jolla sanelu kirjoittaa puheesi viestikenttään.",
      },
    ],
  },
  {
    id: "kaytto",
    label: "Käyttö",
    icon: "gauge",
    experimental: "subscription-usage",
    kw: ["tilaukset", "kiintiö", "Claude", "subscription", "quota"],
    rows: [
      {
        id: "site-api-own-use",
        label: "Palvelimen palvelut",
        kw: ["päiväraja", "pyyntöraja", "daily limit", "429"],
        desc: "Oma käyttösi palvelimen palveluista ja päiväraja, joka sinua koskee.",
        requiresExperiment: "site-api-keys",
      },
    ],
  },
  {
    id: "koodipalvelut",
    label: "Koodipalvelut",
    icon: "code",
    kw: ["git", "code hosts", "repot", "repositories"],
    intro: "Palvelut, joista työtilat kloonataan ja joihin agentit pushaavat.",
    rows: [
      {
        id: "github",
        label: "GitHub",
        kw: ["gh", "repo", "push", "pull", "token", "git"],
        desc: "Kirjautuminen, jolla työtilat kloonataan ja agentit pushaavat.",
      },
      {
        id: "gitea",
        label: "Gitea",
        kw: ["forgejo", "tea", "oma git-palvelin", "pääsytunnus", "token"],
        desc: "Oman Gitea-palvelimen pääsytunnus.",
        when: "the installation ships tea or a connection exists",
      },
      {
        id: "gitlab",
        label: "GitLab",
        kw: ["gitlab.com", "glab", "pääsytunnus", "token"],
        desc: "GitLab-palvelimen pääsytunnus.",
        when: "the installation ships glab or a connection exists",
      },
      {
        id: "workspaces",
        group: "Tuodut työtilat",
        label: "Tuodut työtilat",
        kw: ["kloonatut", "repot", "workspaces", "työtilat"],
        desc: "Minkä palvelun tunnuksella kukin työtila synkronoi.",
      },
    ],
  },
  {
    id: "tiedot",
    label: "Tiedot agenteille",
    icon: "plug",
    kw: ["integraatiot", "integrations", "yhteydet", "tilit", "accounts"],
    intro:
      "Sähköposti, kalenterit, yhteystiedot ja tiedostot, joita agenttisi saavat käyttää.",
    rows: [
      {
        id: "google",
        label: "Google",
        kw: [
          "gmail",
          "google drive",
          "kalenteri",
          "calendar",
          "contacts",
          "yhteystiedot",
          "sähköposti",
          "mail",
        ],
        desc: "Gmail, Kalenteri, Yhteystiedot ja Drive.",
      },
      {
        id: "atlassian",
        label: "Atlassian",
        kw: ["jira", "confluence"],
        desc: "Jira ja Confluence agenttien käyttöön.",
      },
      {
        id: "trello",
        label: "Trello",
        kw: ["trello", "kanban", "kortit", "cards"],
        desc: "Trello-taulut ja -kortit agenttien käyttöön.",
      },
      {
        id: "iprally",
        label: "IPRally",
        kw: ["iprally", "patentti", "patent", "prior art", "tekniikan taso"],
        desc: "Patenttihaku omalla IPRally-tililläsi agenttien käyttöön.",
        when: "the experimental IPRally switch is on",
      },
      {
        id: "microsoft",
        label: "Microsoft 365",
        kw: [
          "outlook",
          "onedrive",
          "sharepoint",
          "office 365",
          "m365",
          "kalenteri",
          "sähköposti",
          "mail",
        ],
        desc: "Outlook, kalenteri, yhteystiedot, OneDrive ja SharePoint.",
      },
      {
        id: "protected-microsoft",
        label: "Suojattu Microsoft-yhteys",
        kw: ["sharepoint", "m365", "oikeudet", "rajaus", "permissions"],
        desc: "Päätä, mitä agentti saa tehdä Microsoft-tililläsi.",
        requiresExperiment: "microsoft-protected",
      },
      {
        id: "apple",
        label: "Apple (iCloud)",
        kw: [
          "icloud",
          "sovelluskohtainen salasana",
          "app-specific password",
          "kalenteri",
          "sähköposti",
          "mail",
        ],
        desc: "iCloud Mail, Kalenteri ja Yhteystiedot sovelluskohtaisella salasanalla.",
      },
      {
        id: "dropbox",
        label: "Dropbox",
        kw: ["tiedostot", "files", "pilvi", "cloud"],
        desc: "Tiedostot synkronoidaan kotihakemistoosi.",
      },
      {
        id: "imap",
        label: "Sähköposti (IMAP)",
        kw: ["imap", "smtp", "fastmail", "posti", "mail"],
        desc: "Postipalvelin käyttäjätunnuksella ja salasanalla.",
      },
      {
        id: "caldav",
        label: "Kalenteri (CalDAV)",
        kw: ["caldav", "calendar", "nextcloud"],
        desc: "Kalenteri muualta, esimerkiksi Fastmail tai Nextcloud.",
      },
      {
        id: "carddav",
        label: "Yhteystiedot (CardDAV)",
        kw: ["carddav", "contacts", "nextcloud"],
        desc: "Yhteystiedot muualta, esimerkiksi Fastmail tai Nextcloud.",
      },
      {
        id: "slack",
        label: "Slack",
        kw: ["slack", "viestit", "messages", "kanavat", "channels"],
        desc: "Slackin kanavat ja viestit agentin luettavaksi.",
      },
      {
        id: "web-search",
        label: "Verkkohaku (Brave)",
        kw: [
          "web search",
          "haku",
          "hakuavain",
          "search key",
          "brave",
          "deepseek",
          "gemini",
          "google",
          "api key",
          "avain",
        ],
        desc: "Hakuavain malleille, joilla ei ole omaa verkkohakua.",
      },
    ],
  },
  {
    id: "omatkoneet",
    label: "Omat koneet",
    icon: "laptop",
    kw: ["own machines", "my computer", "oma kone", "tietokone", "mac", "kone"],
    intro:
      "Agentti voi käyttää omaa tietokonettasi SSH:lla oman Tailscale-verkkosi kautta.",
    rows: [
      {
        id: "own-machines-tailscale",
        label: "Tailscale",
        kw: ["tailscale", "tailnet", "vpn", "verkko", "network"],
        desc: "Habitatin oma laite Tailscale-verkossasi: yhdistä tai irrota.",
      },
      {
        id: "own-machines",
        label: "Koneet",
        kw: [
          "ssh",
          "etäkirjautuminen",
          "remote login",
          "authorized_keys",
          "lisää kone",
          "add machine",
          "macbook",
          "linux",
        ],
        desc: "Koneet, joille agentti pääsee: lisää, uusi pääsy tai poista.",
      },
    ],
  },
  {
    id: "ulkoasu",
    label: "Ulkoasu",
    icon: "eye",
    kw: ["appearance", "look", "näkymä"],
    rows: [
      {
        id: "theme",
        label: "Teema",
        kw: [
          "tumma tila",
          "dark mode",
          "vaalea tila",
          "light mode",
          "yötila",
          "väri",
          "värit",
          "theme",
        ],
        desc: "Järjestelmä seuraa laitteen asetusta. Koskee tätä selainta.",
      },
      {
        id: "language",
        label: "Kieli",
        kw: [
          "language",
          "kieli",
          "suomi",
          "finnish",
          "englanti",
          "english",
          "lang",
        ],
        desc: "Käyttöliittymän kieli. Koskee kaikkia laitteitasi.",
      },
    ],
  },
  {
    id: "aanet",
    label: "Äänet",
    icon: "music",
    kw: [
      "sounds",
      "ääni",
      "äänimerkki",
      "huomioääni",
      "pling",
      "kilahdus",
      "ilmoitus",
      "notification",
      "chime",
    ],
    rows: [
      {
        id: "attention-sound-on",
        label: "Äänet",
        kw: ["päällä", "pois", "on", "off"],
        desc: "Lyhyt ääni, kun agentti on valmis tai haluaa huomiosi. Oletuksena pois; koskee kaikkia laitteitasi.",
      },
      {
        id: "attention-sound-default",
        label: "Ääni",
        kw: ["kalimba", "marimba", "oletusääni", "default sound"],
        desc: "Kymmenen ääntä; painettu ääni soi ja valitaan.",
      },
      {
        id: "attention-sound-length",
        label: "Äänten pituus",
        kw: ["lyhyt", "pitkä", "short", "long", "length"],
        desc: "Lyhyet tai pitkät, yksi valinta kaikille äänille.",
      },
      {
        id: "attention-sound-in-view",
        group: "Milloin soi",
        label: "Keskustelu, jota katsot",
        kw: ["avoin keskustelu", "open conversation", "hiljaa", "quiet"],
        desc: "Hiljaa, kun keskustelu on jo edessäsi, tai soi silti.",
      },
      {
        id: "attention-sound-night",
        group: "Milloin soi",
        label: "Hiljennä yöllä",
        kw: ["yö", "night", "kello", "clock", "hiljaisuus", "aika", "hours"],
        desc: "Hiljaa valitsemanasi aikana laitteen paikallisen kellon mukaan.",
      },
      {
        id: "attention-sound-workspaces",
        group: "Työtilojen äänet",
        label: "Työtilojen äänet",
        kw: ["työtila", "workspace", "repository", "repo"],
        desc: "Eri ääni eri työtilalle, jotta kuulet, mikä valmistui.",
      },
      {
        id: "attention-sound-device",
        group: "Tällä laitteella",
        label: "Tämän laitteen äänet",
        kw: ["mykistä", "mute", "hiljennä", "puhelin", "phone"],
        desc: "Mykistää vain tämän selaimen.",
      },
      {
        id: "attention-sound-volume",
        group: "Tällä laitteella",
        label: "Voimakkuus",
        kw: ["volume", "äänenvoimakkuus", "kovuus", "testaa ääni", "test"],
        desc: "Tämän selaimen äänenvoimakkuus ja ääniteesti.",
      },
    ],
  },
  {
    id: "editori",
    label: "Editori",
    icon: "editor",
    kw: ["editor", "muokkain"],
    rows: [
      {
        id: "editor",
        label: "Työtilan editori",
        kw: ["vscode", "vs code", "codemirror", "ide", "koodieditori"],
        desc: "Puhelimessa aina CodeMirror 6.",
      },
    ],
  },
  {
    id: "tila",
    label: "Tallennustila",
    icon: "disk",
    kw: ["storage", "levy", "disk", "tila"],
    rows: [
      {
        id: "usage",
        label: "Käyttö",
        kw: ["kiintiö", "quota", "levytila", "disk", "tilaa", "vapaana"],
        desc: "Kuinka paljon kotihakemistosi vie ja paljonko tilaa on jäljellä.",
      },
      {
        id: "trash",
        group: "Roskakori",
        label: "Roskakori",
        kw: ["poistetut", "deleted", "palauta", "restore", "trash", "tyhjennä"],
        desc: "Poistetut työtilat, jotka voi palauttaa.",
      },
    ],
  },
  {
    id: "kokeelliset",
    label: "Kokeelliset ominaisuudet",
    icon: "flask",
    kw: [
      "experimental",
      "kokeilu",
      "kokeellinen",
      "beta",
      "labs",
      "ominaisuus",
      "feature",
    ],
    intro:
      "Keskeneräisiä ominaisuuksia, joita voit kokeilla jo nyt. Valinnat koskevat kaikkia laitteitasi.",
    rows: [
      {
        id: "quick-model-choice",
        label: "Pikavalinta",
        kw: [
          "malli",
          "mallit",
          "model",
          "mallin valinta",
          "pikavalinta",
          "quick",
        ],
        desc: "Valitse malli ja sen ajattelutaso nopeasti ilman pitkää listaa.",
      },
      {
        id: "subscription-usage",
        label: "Tilauksen käyttö",
        kw: ["tilaus", "kiintiö", "Claude", "subscription", "quota"],
        desc: "Katso, paljonko Claude-tilausta on käytetty.",
      },
      {
        id: "multiplayer",
        label: "Muut ihmiset keskustelussa",
        kw: [
          "kutsu",
          "invite",
          "osallistuja",
          "participant",
          "jaettu",
          "shared",
          "täydet oikeudet",
          "full rights",
        ],
        desc: "Kutsu toinen tämän palvelimen käyttäjä mukaan keskusteluusi agentin kanssa.",
      },
      {
        id: "conversation-handoff",
        label: "Jatkumo",
        kw: [
          "jatka",
          "uusi keskustelu",
          "handoff",
          "continue",
          "new conversation",
        ],
        desc: "Agentti voi ehdottaa seuraavaa työvaihetta uudessa keskustelussa samassa työtilassa.",
      },
      {
        id: "microsoft-protected",
        label: "Suojattu Microsoft-yhteys",
        kw: ["sharepoint", "m365", "oikeudet", "permissions"],
        desc: "Kirjaudu niin, ettei agentti näe kirjautumista, ja rajaa sen toiminnot.",
      },
      {
        id: "microsoft-folder-pin",
        label: "Microsoft-kansio palvelimella",
        kw: ["onedrive", "sharepoint", "kansio", "folder", "pin"],
        desc: "Pidä yksi OneDrive- tai SharePoint-kansio palvelimella.",
      },
      {
        id: "open-question-pages",
        label: "Avoimen kysymyksen sivu",
        kw: [
          "avoimet kysymykset",
          "lisätietoa",
          "open questions",
          "answer options",
        ],
        desc: "Lue agentin selitys ja vastaa napilla tai omin sanoin.",
      },
      {
        id: "reply-display-hint",
        label: "Vihje agentille näytetyistä vastauksista",
        kw: ["vastauksen loppu", "näkyvyys", "reply ending", "reply display"],
        desc: "Viestisi voi kertoa agentille, monenko viime vastauksen loppu näkyi tässä välilehdessä.",
      },
      {
        id: "line-review",
        label: "Muutosten katselmointi",
        kw: ["rivikommentti", "diff", "line comment", "review"],
        desc: "Kommentoi muuttuneiden tiedostojen rivejä.",
      },
      {
        id: "internal-sharing",
        label: "Jakaminen palvelimen sisällä",
        kw: ["tuotokset", "jako", "valitut henkilöt", "outputs", "sharing"],
        desc: "Jaa tuotos valitsemillesi palvelimen käyttäjille.",
      },
      {
        id: "following-shares",
        label: "Jako seuraa uusia versioita",
        kw: ["tuotokset", "jako", "päivitys", "versio", "update", "version"],
        desc: "Valitut henkilöt näkevät agentin uuden version samasta jaosta.",
      },
      {
        id: "antigravity-conversations",
        label: "Antigravity-keskustelut",
        kw: ["Antigravity", "agy", "keskustelu", "conversation"],
        desc: "Kokeile Antigravityä keskusteluissa.",
      },
      {
        id: "site-rules",
        label: "Säännöt-asetussivu",
        kw: ["rules", "säännöt", "ylläpito"],
        desc: "Voimassa olevat säännöt, niiden lähteet ja muokkaus ylläpitäjälle.",
        admin: true,
      },
      {
        id: "site-text",
        label: "Palvelimen säännöt",
        kw: ["sääntöteksti", "käyttöönotto", "site rules", "onboarding"],
        desc: "Avaa ylläpitäjälle yhteisen sääntötekstin editorin.",
      },
      {
        id: "site-api-keys",
        label: "Palveluavaimet",
        kw: ["api-avaimet", "service keys", "shared api"],
        desc: "Näytä yhteisten API-avainten asetukset palvelimen ylläpitäjälle.",
      },
      {
        id: "taskfleet-owner-pi",
        label: "Oma Pi-kokeilu",
        kw: ["Pi", "oma keskustelu", "private", "trial"],
        desc: "Kokeile Pi:tä erillisessä keskustelussa, jonka vain sinä voit avata.",
      },
      {
        id: "worktree-cleanup-rule",
        label: "Worktreiden siivoussääntö",
        kw: ["worktree", "työkopio", "siivous", "cleanup", "review date"],
        desc: "Katso worktreiden tarkistuspäivät ja syyt, joiden vuoksi työkopio jää paikalleen.",
      },
      {
        id: "explain-in-ordinary-use",
        label: "Selitys tavallisessa käytössä",
        kw: [
          "selitys",
          "vihje",
          "osoitin",
          "kiinnitetty",
          "explain",
          "tooltip",
        ],
        desc: "Kohdan nimi kasvaa selitykseksi ja selityksen voi kiinnittää kohtaansa.",
      },
      {
        id: "agent-show",
        label: "Agentti näyttää",
        kw: ["näytä", "selain", "selitys", "show", "browser", "explain"],
        desc: "Pyydä agenttia näyttämään Selain tai selittämään painike.",
      },
      {
        id: "new-shell",
        label: "Uusi kuori",
        kw: ["paikat", "reuna", "työtilat", "arkisto", "places", "workspaces"],
        desc: "Paikat reunassa ja Työtilat-sivu, jolla odottavat, työtilat ja yhteinen arkisto.",
      },
      {
        id: "side-answer",
        label: "Sivuvastaus",
        kw: ["sivu", "sivukysymys", "kysy sivussa", "side answer", "aside"],
        desc: "Kysy yksi kysymys sivussa kesken työn; vastaus tulee viestikentän ylle.",
      },
    ],
  },
  {
    id: "palvelin",
    label: "Palvelin",
    icon: "server",
    admin: true,
    kw: ["server", "ylläpito", "admin"],
    rows: [
      {
        id: "server-name",
        label: "Palvelimen nimi",
        kw: ["nimi", "name", "otsikko"],
        desc: "Näkyy kaikille sivupalkissa.",
      },
      {
        id: "server-language",
        label: "Oletuskieli",
        kw: [
          "language",
          "kieli",
          "suomi",
          "english",
          "englanti",
          "default language",
        ],
        desc: "Kieli niille, jotka eivät ole valinneet omaansa.",
      },
      {
        id: "server-version",
        label: "Versio",
        kw: ["version", "päivitys", "release", "julkaisu"],
        desc: "Palvelimella nyt käynnissä oleva versio.",
      },
      {
        id: "server-release",
        label: "Palvelinpäivitykset",
        kw: ["päivitys", "uudet julkaisut", "release", "update"],
        desc: "Tarkista, onko käytössä olevaa Open Habitat -versiota uudempi julkaisu.",
      },
      {
        id: "server-ai",
        label: "Tekoäly palvelimella",
        kw: ["model world", "mallit", "sijainti", "china", "kiina"],
        desc: "Palvelimen sijainti ja käyttöönotossa tarjottavat mallit.",
      },
      {
        id: "server-site-api-keys",
        label: "Palveluavaimet",
        kw: ["api-avaimet", "service keys", "shared api"],
        desc: "Määritä yhteiset API-avaimet ja osoitteet, joissa niitä voi käyttää.",
        requiresExperiment: "site-api-keys",
        showWhenExperimentPaused: true,
      },
    ],
  },
  {
    id: "palvelinintegraatiot",
    label: "Integraatiot",
    icon: "plug",
    admin: true,
    kw: ["oauth", "palvelinintegraatiot", "server integrations", "sovellukset"],
    rows: [
      ...(
        [
          ["google", "Google", ["gmail", "client id", "client secret"]],
          ["microsoft", "Microsoft 365", ["azure", "entra", "client id"]],
          ["apple", "Apple (iCloud)", ["icloud"]],
          ["imap", "Sähköposti (IMAP)", ["imap", "posti"]],
          ["caldav", "Kalenteri (CalDAV)", ["caldav"]],
          ["carddav", "Yhteystiedot (CardDAV)", ["carddav"]],
          ["dropbox", "Dropbox", ["app key"]],
        ] as const
      ).map(([id, label, kw]) => ({
        id: `server-${id}` as const,
        label,
        kw: ["oauth", "sovellus", "tunnukset", ...kw],
        desc: "Onko palvelu henkilöiden käytettävissä tällä palvelimella.",
      })),
      {
        id: "server-brave",
        label: "Brave (verkkohaku)",
        kw: [
          "web search",
          "verkkohaku",
          "hakuavain",
          "search key",
          "yhteinen avain",
          "api key",
        ],
        desc: "Yhteinen hakuavain malleille, joilla ei ole omaa verkkohakua.",
      },
    ],
  },
  {
    id: "aiavain",
    label: "AI-avain",
    icon: "key",
    admin: true,
    kw: ["site key", "yhteinen avain", "sivuston avain"],
    rows: [
      {
        id: "site-key",
        label: "Sivuston AI-avain",
        kw: ["api key", "avain", "anthropic", "openai", "jaettu", "token"],
        desc: "Avain henkilöille, joilla ei ole omaa tilausta tai avainta.",
      },
      {
        id: "site-key-copies",
        label: "Jo liittyneet",
        kw: ["kopiot", "anna avain", "liittyneet"],
        desc: "Henkilöt, jotka liittyivät ennen avainta tai saivat aiemman avaimen.",
      },
    ],
  },
  {
    id: "saneluavain",
    label: "Saneluavain",
    icon: "mic",
    admin: true,
    kw: ["speech key", "sanelu", "soniox", "dictation"],
    rows: [
      {
        id: "site-speech-key",
        label: "Yhteinen Soniox-avain",
        kw: ["soniox", "avain", "api key", "sanelu", "dictation"],
        desc: "Kaikki, joilla ei ole omaa avainta, sanelevat tällä.",
      },
    ],
  },
  {
    id: "kayttoonotto",
    label: "Käyttöönotto",
    // A turn on a route, not the chevron that marks a menu (Jari 24.10.2026).
    icon: "steer",
    admin: true,
    kw: ["onboarding", "uusi käyttäjä", "ensimmäinen kirjautuminen"],
    rows: [
      {
        id: "onboarding-route",
        label: "Käyttöönoton vaiheet",
        kw: [
          "reitti",
          "vaiheet",
          "steps",
          "oletusrepot",
          "repot",
          "ai-tili",
          "pakollinen",
          "voi ohittaa",
        ],
        desc: "Mitä uusi henkilö käy läpi ensimmäisellä kirjautumisella.",
      },
      {
        id: "onboarding-preview",
        label: "Henkilön näkymä",
        kw: ["esikatselu", "preview"],
        desc: "Käyttöönotto sellaisena kuin uusi henkilö sen näkee.",
      },
    ],
  },
  {
    id: "kayttajat",
    label: "Käyttäjät ja pääsy",
    icon: "users",
    admin: true,
    kw: ["users", "access", "pääsy", "kutsu", "invite"],
    rows: [
      {
        id: "access-add",
        label: "Salli GitHub-tunnus",
        kw: ["allowlist", "hyväksy", "kutsu", "invite", "lisää käyttäjä"],
        desc: "Kuka saa kirjautua palvelimelle.",
      },
      {
        id: "access-people",
        label: "Henkilöt",
        kw: ["käyttäjät", "users", "liittyneet", "poista"],
        desc: "Liittyneet, kirjautumattomat ja poistetut henkilöt.",
      },
      {
        id: "view-links-admin",
        label: "Jaetut linkit",
        kw: ["linkki", "link", "jaa", "share", "väärinkäyttö", "abuse"],
        desc: "Henkilöiden jakamat näkymälinkit; poista väärinkäytetty.",
        when: "the site offers shared view links or some remain",
      },
    ],
  },
  {
    id: "saannot",
    label: "Säännöt",
    icon: "shield",
    admin: true,
    experimental: "site-rules",
    kw: ["rules", "site policy", "rajat", "säännöt"],
    rows: [
      {
        id: "rule-ai-routes",
        label: "Tekoälypalvelut",
        kw: ["ai providers", "claude", "openai", "mallit"],
        desc: "Mitä tilauksia ja API-avaimia Habitatissa voi käyttää.",
      },
      {
        id: "rule-own-keys",
        label: "Omat API-avaimet",
        kw: ["own api keys"],
        desc: "Saavatko ihmiset käyttää omia, käytön mukaan laskutettavia avaimiaan.",
      },
      {
        id: "rule-microsoft",
        label: "Microsoft 365:n käyttöraja",
        kw: ["microsoft", "entra", "sharepoint", "m365"],
        desc: "Korkein Microsoft 365 -taso, jonka Habitat sallii.",
      },
      {
        id: "rule-google",
        label: "Googlen käyttöraja",
        kw: ["google", "gmail", "drive"],
        desc: "Salli täydet oikeudet tai vain luku tai poista Google-yhteydet käytöstä.",
      },
      {
        id: "rule-dropbox",
        label: "Dropboxin käyttöraja",
        kw: ["dropbox", "sync", "sovelluskansio"],
        desc: "Vain luku kattaa koko Dropboxin ilman kirjoitusoikeutta. Vain sovelluskansio sallii muutokset siinä kansiossa, mutta ei pääsyä muihin kansioihin.",
      },
      {
        id: "rule-mail",
        label: "Sähköposti, kalenteri ja yhteystiedot",
        kw: ["imap", "caldav", "carddav", "icloud", "mail accounts"],
        desc: "Voiko Habitatissa käyttää IMAP-, CalDAV- ja CardDAV-tilejä, myös iCloudia.",
      },
      {
        id: "rule-server-browser",
        label: "Palvelimen selain",
        kw: ["server browser", "nosave"],
        desc: "Salli tavallinen selainistunto, käytä kertakäyttöistä istuntoa tai poista palvelimen selain käytöstä.",
      },
      {
        id: "rule-own-machines",
        label: "Omat koneet",
        kw: ["tailscale", "own machines", "ssh"],
        desc: "Saako Habitatin Tailscale-yhteyttä käyttää omiin koneisiin.",
      },
      {
        id: "rule-read-page",
        label: "Sivunlukija",
        kw: ["read_page"],
        desc: "Saako agentti käyttää erillistä työkalua verkkosivujen lukemiseen.",
      },
      {
        id: "rule-vscode",
        label: "Työtilan VS Code",
        kw: ["editor", "code-server"],
        desc: "Voiko työtilan avata palvelimen VS Codessa. Tekstieditori toimii tästä riippumatta.",
      },
      {
        id: "rule-editor",
        label: "Editorin laajennukset",
        kw: ["extensions"],
        desc: "Mitä laajennuksia Habitatin editori voi ladata.",
      },
      {
        id: "rule-schedules",
        label: "Ajastetut ajot",
        kw: ["schedules"],
        desc: "Aktiivisten ajastusten määrä henkilöä kohden.",
      },
      {
        id: "rule-links",
        label: "Julkiset linkit",
        kw: ["public links"],
        desc: "Näkymien ja tiedostotarjousten julkisten linkkien voimassaoloaika.",
      },
      {
        id: "rule-shared",
        label: "Yhteiset keskustelut",
        kw: ["multiplayer", "moninpeli", "shared conversations", "kutsu"],
        desc: "Voiko keskusteluun kutsua muita, ja voiko heille antaa täydet oikeudet.",
      },
      {
        id: "rule-experiments",
        label: "Kokeelliset ominaisuudet",
        kw: ["experiments", "kokeilut", "beta"],
        desc: "Mitä kokeiluja ihmiset voivat ottaa käyttöön itselleen.",
      },
      {
        id: "rule-files",
        label: "Tiedostotarjoukset",
        kw: ["file offers"],
        desc: "Yhden tiedostotarjouksen suurin kokonaiskoko.",
      },
    ],
  },
  {
    id: "keskustelut",
    label: "Keskustelut",
    icon: "agent",
    admin: true,
    kw: ["conversations", "samanaikaiset", "raja", "limit", "muisti", "memory"],
    rows: [
      {
        id: "live-limit-memory",
        label: "Muisti",
        kw: ["memory", "ram", "arvio"],
        desc: "Palvelimen muisti ja paljonko rajat voisivat viedä.",
      },
      {
        id: "live-limit-default",
        label: "Raja henkilöä kohden",
        kw: ["samanaikaiset keskustelut", "työskentelee", "limit"],
        desc: "Montako keskustelua yksi henkilö voi pitää työssä yhtä aikaa.",
      },
      {
        id: "live-limit-people",
        label: "Henkilöt",
        kw: ["poikkeus", "oma raja", "exception"],
        desc: "Henkilön oma raja.",
      },
    ],
  },
  {
    id: "levy",
    label: "Levytila",
    icon: "disk",
    admin: true,
    kw: ["disk", "levy", "storage"],
    rows: [
      {
        id: "disk",
        label: "Levy",
        kw: ["levytila", "vapaana"],
        desc: "Kotihakemistojen levy.",
      },
      {
        id: "default-limit",
        label: "Oletusraja",
        kw: ["kiintiö", "quota", "raja", "limit"],
        desc: "Uusien käyttäjien raja. Ei muuta nykyisiä.",
        when: "per-user limits are in use",
      },
      {
        id: "user-limits",
        label: "Käyttäjien rajat",
        kw: ["kiintiö", "quota", "käyttäjät", "raja", "limit"],
        desc: "Kunkin käyttäjän tallennustila ja raja.",
      },
    ],
  },
] as const satisfies readonly SectionEntry[];

export type SettingsSection = (typeof settingsSections)[number];
export type SettingsRowId =
  | SettingsSection["rows"][number]["id"]
  | "antigravity";

/** A section as the page shows it: its names in the interface's language.
 * The ids, icon and synonyms are the same in every language; a search
 * also finds a section or row by its name in the other language. */
export type ShownSection = {
  readonly id: SettingsSection["id"];
  readonly label: string;
  readonly icon: IconName;
  readonly admin?: boolean;
  readonly kw: readonly string[];
  readonly intro?: string;
  readonly rows: readonly RowEntry[];
};

/** The sections named in a language other than Finnish. A search also
 * finds a section or row by its Finnish and English names. */
function namedSections(names: SettingsIndexNames): readonly ShownSection[] {
  return settingsSections.map((section) => {
    const own = names[section.id] as {
      label: string;
      intro?: string;
      rows: Record<string, { label: string; desc: string; group?: string }>;
    };
    const en = settingsIndexEnglish[section.id] as {
      label: string;
      rows: Record<string, { label: string }>;
    };
    return {
      ...section,
      label: own.label,
      intro: own.intro,
      kw: [...new Set([...section.kw, section.label, en.label])],
      rows: section.rows.map((row) => ({
        ...row,
        ...own.rows[row.id],
        kw: [...new Set([...row.kw, row.label, en.rows[row.id].label])],
      })),
    };
  });
}
const finnish: readonly ShownSection[] = settingsSections.map((section) => {
  const en = settingsIndexEnglish[section.id] as {
    label: string;
    rows: Record<string, { label: string }>;
  };
  return {
    ...section,
    kw: [...section.kw, en.label],
    rows: section.rows.map((row) => ({
      ...row,
      kw: [...row.kw, en.rows[row.id].label],
    })),
  };
});
const shown = new Map<SettingsIndexNames, readonly ShownSection[]>();

/** Every section in the sidebar's order, named in `language`. A language's
 * names are present once it is loaded, which happens before it is current. */
export function shownSettingsSections(
  language: Language = currentLanguage(),
): readonly ShownSection[] {
  if (language === "fi") return finnish;
  const names = settingsIndexNames[language];
  if (!names) throw new Error(`settings names for ${language} not loaded`);
  let sections = shown.get(names);
  if (!sections) {
    sections = namedSections(names);
    shown.set(names, sections);
  }
  return sections;
}

const rowOf = new Map<string, { row: RowEntry; section: SectionEntry }>(
  settingsSections.flatMap((section) =>
    section.rows.map((row) => [row.id, { row, section }] as const),
  ),
);

/** The row that stands in for `id` while it is folded away, if any. */
export function settingsRowWithin(id: string): string | undefined {
  return rowOf.get(id)?.row.within;
}

// ---- Matching ----

const terms = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** Where `term` (folded) starts in `text`. A short term must begin a word;
 * from four letters it may sit inside one, because Finnish compounds
 * ("Oletusmalli", "Saneluavain") hide the word a person types. A term in an
 * unspaced script ("模型") may sit anywhere. */
function wordHits(text: string, term: string) {
  return findWordHits(text, term, 4);
}

export type SettingsHit = {
  kind: "section" | "row";
  section: SettingsSection["id"];
  row?: SettingsRowId;
  icon: IconName;
  label: string;
  /** Where it is: "Tekoäly › API-avaimet". */
  path: string;
  /** The synonym that matched, when the name did not. */
  synonym?: string;
  /** The description, when only it matched. */
  desc?: string;
  score: number;
};

/** Sections and rows whose name, synonyms or description hold every typed
 * word, best first. Personal and server Settings each search their own area. */
export function searchSettings(
  query: string,
  {
    admin,
    scope = "all",
    subscriptionUsage = false,
    experiments,
    pausedExperiments,
    language = currentLanguage(),
  }: {
    admin: boolean;
    scope?: "all" | "personal" | "server";
    subscriptionUsage?: boolean;
    experiments?: Readonly<Record<string, true>>;
    pausedExperiments?: Readonly<Record<string, boolean>>;
    language?: Language;
  },
): SettingsHit[] {
  const ts = terms(query);
  if (!ts.length) return [];
  const hits: SettingsHit[] = [];
  const where = settingsSearchText[language];
  for (const section of shownSettingsSections(language)) {
    if (
      section.id === "kaytto" &&
      !subscriptionUsage &&
      !experiments?.["site-api-keys"]
    )
      continue;
    if (section.id === "saannot" && !experiments?.["site-rules"]) continue;
    if (section.admin ? !admin || scope === "personal" : scope === "server")
      continue;
    const entries = [
      {
        kind: "section" as const,
        label: section.label,
        path: section.admin ? where.administration : where.settings,
        kw: section.kw,
        desc: section.intro ?? "",
        row: undefined,
      },
      ...section.rows
        .filter(
          (row) =>
            (!row.admin || admin) &&
            (!row.requiresExperiment ||
              experiments?.[row.requiresExperiment] ||
              (row.showWhenExperimentPaused &&
                pausedExperiments?.[row.requiresExperiment])),
        )
        .map((row) => ({
          kind: "row" as const,
          label: row.label,
          path: [
            section.admin ? where.administrationShort : "",
            section.label,
            row.group,
          ]
            .filter(Boolean)
            .join(" › "),
          kw: row.kw,
          desc: row.desc,
          row: row.id,
        })),
    ];
    for (const e of entries) {
      let score = 0;
      let synonym: string | undefined;
      let byDesc = false;
      const ok = ts.every((t) => {
        if (wordHits(e.label, t).length) {
          score += fold(e.label).startsWith(t) ? 120 : 100;
          return true;
        }
        const k = e.kw.find((k) => wordHits(k, t).length);
        if (k) {
          score += 60;
          synonym ??= k;
          return true;
        }
        // A section's name alone finds the section, not every row in it;
        // with more words it narrows to the section's rows.
        if (
          e.kind === "row" &&
          ts.length > 1 &&
          wordHits(section.label, t).length
        ) {
          score += 30;
          return true;
        }
        if (
          (t.length >= 3 || (t.length >= 2 && unspaced.test(t))) &&
          wordHits(e.desc, t).length
        ) {
          score += 20;
          byDesc = true;
          return true;
        }
        return false;
      });
      if (!ok) continue;
      hits.push({
        kind: e.kind,
        section: section.id as SettingsSection["id"],
        row: e.row as SettingsRowId | undefined,
        icon: section.icon,
        label: e.label,
        path: e.path,
        synonym,
        desc: byDesc && !synonym ? e.desc : undefined,
        // The person's own settings come before the server's at an equal
        // match; a section before its own rows.
        score:
          score + (e.kind === "section" ? 5 : 0) - (section.admin ? 25 : 0),
      });
    }
  }
  // Array sort is stable: equal scores keep the sidebar's order.
  return hits.sort((a, b) => b.score - a.score);
}

/** `text` split into the parts the query matched and the rest. */
export function highlight(text: string, query: string) {
  const marked = new Array<boolean>(text.length).fill(false);
  for (const t of terms(query))
    for (const i of wordHits(text, t))
      for (let j = i; j < i + t.length; j++) marked[j] = true;
  const parts: { text: string; hit: boolean }[] = [];
  const chars = [...text];
  chars.forEach((c, i) => {
    const last = parts[parts.length - 1];
    if (last && last.hit === marked[i]) last.text += c;
    else parts.push({ text: c, hit: marked[i] });
  });
  return parts;
}

```
