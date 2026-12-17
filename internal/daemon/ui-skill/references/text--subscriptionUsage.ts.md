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
    unknown: "Käyttötietoa ei saatu.",
    empty: "Tilaukselle ei ilmoitettu käyttörajoja.",
    signedOut: "Claudeen ei ole kirjauduttu.",
    reconnect: "Kirjaudu Claudeen",
    old: (at: string) => `Tieto ${at}. Uudempaa ei saatu.`,
    measured: (at: string) => `Haettu ${at}`,
    source: "Claude · käyttöraportti",
    session: "5 tunnin jakso",
    weekly: "Viikko · kaikki mallit",
    scoped: (label: string) => `Viikko · ${label}`,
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
    menuOut: (meter: string, at: string) => `${meter}: loppuu noin ${at}`,
    menuOld: (at: string) => `Claude: tieto ${at}`,
    how: "Miten luvut haetaan",
    legend:
      "Ohut viiva kertoo, missä tasainen käyttö olisi nyt. Oranssi tarkoittaa, että kiintiö loppuu tällä tahdilla ennen uusiutumista. Rengas seuraa täyttä tai tahtiaan nopeimmin kuluvaa jaksoa.",
    howBody:
      "Habitat lukee luvut Clauden käyttöraportista omalla kirjautumisellasi, kun avaat tämän näkymän tai päivität sen. Luvut eivät ole arvio tulevan työn kulutuksesta.",
  },
  {
    usage: "Usage",
    subscriptions: "Subscriptions",
    lead: "See how much of your subscription you’ve used and when the limits renew. The ring also appears in the account menu under your name.",
    refresh: "Refresh",
    loading: "Reading usage…",
    unknown: "Usage data is unavailable.",
    empty: "No limits were reported for this subscription.",
    signedOut: "You’re not signed in to Claude.",
    reconnect: "Sign in to Claude",
    old: (at: string) => `Measured ${at}. No newer reading was available.`,
    measured: (at: string) => `Measured ${at}`,
    source: "Claude · usage report",
    session: "5-hour period",
    weekly: "Week · all models",
    scoped: (label: string) => `Week · ${label}`,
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
    menuOut: (meter: string, at: string) => `${meter}: runs out around ${at}`,
    menuOld: (at: string) => `Claude: measured ${at}`,
    how: "How usage is measured",
    legend:
      "The thin line shows where usage would be at a steady pace. Amber means the quota will run out before renewal at this pace. The ring follows a full period or the one using its quota fastest relative to time.",
    howBody:
      "Habitat reads Claude’s usage report with your own sign-in when you open or refresh this view. The figures don’t predict how much your next task will use.",
  },
);

```
