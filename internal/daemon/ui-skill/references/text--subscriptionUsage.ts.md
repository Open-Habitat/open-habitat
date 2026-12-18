# text/subscriptionUsage.ts

Generated from web/src/text/subscriptionUsage.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const subscriptionUsageText = catalog(
  {
    usage: "Käyttö",
    subscriptions: "Tilaukset",
    lead: "Paljonko tilauksesta on käytetty ja milloin rajat uusiutuvat. Tilauksen näet renkaana myös tilivalikossa, joka aukeaa nimestäsi.",
    refresh: "Päivitä",
    loading: "Haetaan käyttöä…",
    checkingAvailability: "Tarkistetaan, onko Käyttö käytössä…",
    preferencesUnavailable: "Asetuksia ei saatu. Yritetään pian uudelleen.",
    unknown: "Käyttötietoa ei saatu.",
    empty: "Tilaukselle ei ilmoitettu käyttörajoja.",
    signedOut: "Claudeen ei ole kirjauduttu.",
    signedOutCodex: "Kirjaudu ChatGPT-tilillesi Codexissa.",
    signedOutGo: "Yhdistä OpenCode Go Pi:ssä omalla avaimellasi.",
    reconnect: "Kirjaudu Claudeen",
    old: (at: string) => `Tieto ${at}. Uudempaa ei saatu.`,
    measured: (at: string) => `Haettu ${at}`,
    source: "Palvelun käyttöraportti",
    session: "5 tunnin jakso",
    weekly: "Viikko · kaikki mallit",
    week: "Viikko",
    monthly: "Kuukausi",
    primary: "Ensisijainen käyttöraja",
    secondary: "Toissijainen käyttöraja",
    scoped: (period: string, label: string) => `${period} · ${label}`,
    window: "Käyttöraja",
    followed: "renkaassa",
    full: "Täynnä",
    opens: (at: string) => `Aukeaa ${at}`,
    renews: (at: string) => `Uusiutuu ${at}`,
    oldReset: (at: string) => `Uusiutumisaika raportissa: ${at}`,
    passed: (percent: string) => `aikaa kulunut ${percent}`,
    early: "Jakso alkoi juuri",
    calm: "Riittää hyvin tällä tahdilla.",
    paceUnknown: "Tahtia ei voida arvioida.",
    out: (at: string) =>
      `Kuluu ajan tahtia nopeammin: tällä tahdilla loppuu noin ${at}.`,
    menuOut: (name: string, meter: string, at: string) =>
      `${name} · ${meter}: loppuu noin ${at}`,
    menuOld: (name: string, at: string) => `${name}: tieto ${at}`,
    how: "Miten luvut haetaan",
    legend:
      "Ohut viiva kertoo, missä tasainen käyttö olisi nyt. Oranssi tarkoittaa, että kiintiö loppuu tällä tahdilla ennen uusiutumista. Rengas seuraa täyttä tai tahtiaan nopeimmin kuluvaa jaksoa.",
    howBody:
      "Habitat hakee luvut palveluilta omalla kirjautumisellasi tai avaimellasi, kun avaat Käytön tai päivität sen. Luvut eivät ole arvio tulevan työn kulutuksesta.",
  },
  {
    usage: "Usage",
    subscriptions: "Subscriptions",
    lead: "See how much of your subscription you’ve used and when the limits renew. The ring also appears in the account menu under your name.",
    refresh: "Refresh",
    loading: "Reading usage…",
    checkingAvailability: "Checking whether Usage is enabled…",
    preferencesUnavailable:
      "Couldn’t read your settings. We’ll try again shortly.",
    unknown: "Usage data is unavailable.",
    empty: "No limits were reported for this subscription.",
    signedOut: "You’re not signed in to Claude.",
    signedOutCodex: "Sign in to your ChatGPT account in Codex.",
    signedOutGo: "Connect OpenCode Go in Pi with your own key.",
    reconnect: "Sign in to Claude",
    old: (at: string) => `Measured ${at}. No newer reading was available.`,
    measured: (at: string) => `Measured ${at}`,
    source: "Provider usage report",
    session: "5-hour period",
    weekly: "Week · all models",
    week: "Week",
    monthly: "Month",
    primary: "Primary usage limit",
    secondary: "Secondary usage limit",
    scoped: (period: string, label: string) => `${period} · ${label}`,
    window: "Usage limit",
    followed: "in ring",
    full: "Full",
    opens: (at: string) => `Opens ${at}`,
    renews: (at: string) => `Renews ${at}`,
    oldReset: (at: string) => `Renewal in report: ${at}`,
    passed: (percent: string) => `${percent} of time passed`,
    early: "Period just started",
    calm: "Will last at this pace.",
    paceUnknown: "Pace can’t be estimated.",
    out: (at: string) =>
      `Use is faster than time is passing: at this pace it runs out around ${at}.`,
    menuOut: (name: string, meter: string, at: string) =>
      `${name} · ${meter}: runs out around ${at}`,
    menuOld: (name: string, at: string) => `${name}: measured ${at}`,
    how: "How usage is measured",
    legend:
      "The thin line shows where usage would be at a steady pace. Amber means the quota will run out before renewal at this pace. The ring follows a full period or the one using its quota fastest relative to time.",
    howBody:
      "Habitat reads usage from providers with your own sign-in or key when you open or refresh Usage. The figures don’t predict how much your next task will use.",
  },
);

```
