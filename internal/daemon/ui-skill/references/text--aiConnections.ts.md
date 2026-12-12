# text/aiConnections.ts

Generated from web/src/text/aiConnections.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const aiConnectionsText = catalog(
  {
    availableSubscriptions: "Kytke tilaus",
    availableKeys: "Lisää API-avain",
    otherChinese: "Muut palvelut: kiinalaiset",
    otherWestern: "Muut palvelut: länsimaiset",
    otherReason:
      "Palvelimen ylläpitäjä on valinnut oletukseksi toisen mallimaailman. Voit silti kytkeä nämä palvelut omalla tililläsi. Palvelu laskuttaa sinua.",
    unavailable: "Ei saatavilla Manner-Kiinassa",
    unavailableReason: "Nämä palvelut eivät toimi tältä palvelimelta.",
    unavailableRow: "Ei toimi tältä palvelimelta.",
    subscriptionKey: "Tilaus avaimella",
    googleExistingOnly:
      "Google AI Ultra -tilauksia ei voi kytkeä uutena. Vain aiemmin kytketty tilaus näkyy tässä.",
    superGrok: (apiAvailable: boolean): string =>
      apiAvailable
        ? "SuperGrok-tilausta ei voi kytkeä, koska xAI:n ehdot eivät ole selviä Pi-käytölle. Grokin voi kytkeä API-avaimella."
        : "SuperGrok-tilausta ei voi kytkeä, koska xAI:n ehdot eivät ole selviä Pi-käytölle.",
    bills: (name: string) => `${name} laskuttaa sinua.`,
    serviceSite: "Palvelun sivu",
    serviceLink: (name: string) => `Avaa palvelun sivu: ${name}`,
    region: "Tilisi alue",
    providerId: "Pi:n tarjoaja-id",
    connectedRegion: (region: string) => `${region} (kytketty)`,
    qwenConflict:
      "Voit kytkeä vain yhden Qwen Token Plan -paketin kullakin alueella. Poista nykyinen paketti ennen kuin kytket toisen.",
    conflict:
      "Tälle tarjoajalle on jo tallennettu toisenlainen tunnus. Avainta ei muutettu.",
    qwenLimit:
      "Vain yksi Qwen Token Plan -paketti voi olla kytkettynä kullakin alueella.",
    notOffered: "Tätä kytkentää ei voi lisätä uudelleen näissä asetuksissa.",
    retry: "Tarkista uudelleen",
    catalogFailed: "Palvelutarjontaa ei voitu tarkistaa.",
    loading: "Tarkistetaan palvelutarjontaa…",
    add: (name: string) => `Kytke ${name}`,
    plan: { personal: "Henkilöpaketti", team: "Tiimipaketti" },
  },
  {
    availableSubscriptions: "Connect a subscription",
    availableKeys: "Add an API key",
    otherChinese: "Other providers: Chinese",
    otherWestern: "Other providers: Western",
    otherReason:
      "Your administrator has chosen a different model world as the default. You can still connect these providers with your own account. The provider bills you.",
    unavailable: "Unavailable in Mainland China",
    unavailableReason: "These providers do not work from this server.",
    unavailableRow: "Does not work from this server.",
    subscriptionKey: "Subscription with a key",
    googleExistingOnly:
      "New Google AI Ultra connections are not offered. Only an existing connection appears here.",
    superGrok: (apiAvailable) =>
      apiAvailable
        ? "SuperGrok subscriptions are not offered because xAI's terms are unclear about using Pi. You can connect Grok with an API key."
        : "SuperGrok subscriptions are not offered because xAI's terms are unclear about using Pi.",
    bills: (name) => `${name} bills you.`,
    serviceSite: "Provider website",
    serviceLink: (name) => `Open provider website: ${name}`,
    region: "Your account region",
    providerId: "Pi provider ID",
    connectedRegion: (region) => `${region} (connected)`,
    qwenConflict:
      "You can connect only one Qwen Token Plan per region. Remove the current plan before connecting the other.",
    conflict:
      "A different kind of credential is already stored for this provider. The key was not changed.",
    qwenLimit: "Only one Qwen Token Plan can be connected per region.",
    notOffered: "You cannot add this connection again from these settings.",
    retry: "Check again",
    catalogFailed: "Could not check which providers are available.",
    loading: "Checking which providers are available…",
    add: (name) => `Connect ${name}`,
    plan: { personal: "Personal plan", team: "Team plan" },
  },
);

```
