# text/serverAI.ts

Generated from web/src/text/serverAI.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const serverAIText = catalog(
  {
    title: "Tekoäly palvelimella",
    region: "Palvelimen sijainti",
    world: "Mallien maailma",
    regions: { global: "Muu maailma", mainland_china: "Manner-Kiina" },
    worlds: {
      cn: "Kiinalaiset mallit",
      west: "Länsimaiset mallit",
      both: "Molemmat",
    },
    endpoints: {
      world: "Maailma",
      "mainland-china": "Manner-Kiina",
      singapore: "Singapore",
      beijing: "Peking",
    },
    accountRegion: "Tilin alue",
    regionAndPlan: "Tilin alue ja paketti",
    lead: "Valinta rajaa uusille käyttäjille tarjottavat AI-tilit. Se ei irrota eikä estä jo käytössä olevia malleja.",
    china: "Manner-Kiinassa käyttöönotto tarjoaa vain kiinalaisia malleja.",
    save: "Tallenna",
    saved: "Tallennettu.",
    loading: "Ladataan tekoälyasetuksia…",
    unavailable:
      "Tekoälyasetuksia ei saatu. Lue asetukset uudelleen ennen muutoksia.",
    saveUnknown:
      "Ei saatu varmistettua, tallentuivatko tekoälyasetukset. Tarkista asetusten tila.",
    retry: "Lue uudelleen",
    refused: "Palvelin ei hyväksynyt muutosta.",
    conflict:
      "Vaihda ensin käyttöönoton oletusehdotus tai poista sivuston avain. Nykyinen valinta ei kuulu tähän mallien maailmaan.",
    open: "Muuta palvelimen asetuksissa",
    summary: (region: string, world: string) => `${region} · ${world}`,
    plan: "Tilaus avaimella",
    providerLink: "Avaa palvelun sivu",
    billedBy: (name: string) => `Tilauksen laskuttaa ${name}.`,
    subscriptionNote:
      "SuperGrok-kirjautumista ei tarjota, koska sen käyttöehdot eivät selvästi kata Habitatia. Google AI Pro ei tarjoa tähän sopivaa kirjautumista.",
  },
  {
    title: "AI on this server",
    region: "Server location",
    world: "Model world",
    regions: {
      global: "Outside mainland China",
      mainland_china: "Mainland China",
    },
    worlds: { cn: "Chinese models", west: "Western models", both: "Both" },
    endpoints: {
      world: "Global",
      "mainland-china": "Mainland China",
      singapore: "Singapore",
      beijing: "Beijing",
    },
    accountRegion: "Account region",
    regionAndPlan: "Account region and plan",
    lead: "This choice limits the AI accounts offered to new users. It doesn't disconnect or block models already in use.",
    china:
      "Onboarding offers only Chinese models on servers in mainland China.",
    save: "Save",
    saved: "Saved.",
    loading: "Loading AI settings…",
    unavailable:
      "AI settings are unavailable. Read them again before making changes.",
    saveUnknown:
      "It’s not clear whether the AI settings were saved. Read the current settings to check.",
    retry: "Read again",
    refused: "The server refused the change.",
    conflict:
      "Change the onboarding suggestion or remove the site key first. The current choice is outside this model world.",
    open: "Change in Server settings",
    summary: (region: string, world: string) => `${region} · ${world}`,
    plan: "Subscription key",
    providerLink: "Open the provider's site",
    billedBy: (name: string) => `${name} bills for the subscription.`,
    subscriptionNote:
      "SuperGrok sign-in isn't offered because its terms don't clearly cover Habitat. Google AI Pro doesn't offer a sign-in suitable for this setup.",
  },
);

```
