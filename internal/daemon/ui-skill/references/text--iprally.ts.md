# text/iprally.ts

Generated from web/src/text/iprally.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// IPRally through its own MCP server (mcp.iprally.com), signed in by Pi
// with the person's own IPRally account. Access depends on the licence
// (Professional or Lite) and the MCP permission a company administrator
// grants in IPRally, so the request is addressed to that administrator.
export const iprallyText = catalog(
  {
    scope:
      "Agentti hakee patentteja ja lukee tallentamiasi IPRally-töitä, mutta ei muuta mitään IPRallyssa. Tarvitset IPRallyn Professional- tai Lite-lisenssin ja yrityksesi myöntämän MCP-käyttöoikeuden. Haun tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio.",
    waiting: "Jos kirjautuminen ei onnistu tai MCP-käyttö ei ole päällä",
    help: "Kopioi pyyntö ja toimita se yrityksesi IPRally-ylläpitäjälle. Habitat ei lähetä mitään.",
    request:
      "Haluan käyttää IPRallya Open Habitatin agenttien kautta omalla IPRally-tililläni IPRallyn MCP-palvelimella (https://mcp.iprally.com/mcp). Tarkistattehan, että tililläni on Professional- tai Lite-lisenssi ja MCP-käyttöoikeus (IPRallyn yritysasetusten käyttäjäoikeuksissa). Kirjautuminen käyttää natiivia loopback-paluuosoitetta http://127.0.0.1:<vaihtuva portti>/callback/…, ja sovellus tunnistautuu Pi-asiakkaana Client ID Metadata Documentilla (https://pi.dev/oauth/…/client.json). Jos yritys käyttää kertakirjautumista, tarkistetaan, että verkkotunnuksemme on asetettu IPRallyssa.",
    copy: "Kopioi pyyntö",
    reauthorize:
      "Uusiminen käyttää ensin tallessa olevaa kirjautumista. Jos IPRally ei enää hyväksy sitä, kirjaudut uudelleen IPRallyn sivulla.",
    refused:
      "IPRally-kirjautuminen evättiin. Paluuosoite ilmoitti access_denied. Se ei yksin kerro, oliko syy oma peruutuksesi vai yrityksen asetus.",
  },
  {
    scope:
      "The agent searches patents and reads your saved IPRally work, but changes nothing in IPRally. You need an IPRally Professional or Lite licence and MCP access granted by your company. Search results are research material, not a legal opinion.",
    waiting: "If sign-in fails or MCP access is not enabled",
    help: "Copy the request and give it to your company's IPRally administrator. Habitat sends nothing.",
    request:
      "I want to use IPRally through Open Habitat agents with my own IPRally account, using IPRally's MCP server (https://mcp.iprally.com/mcp). Please check that my account has a Professional or Lite licence and MCP access (IPRally Settings › Company › Users & Roles › Permissions). Sign-in uses the native loopback redirect http://127.0.0.1:<allocated port>/callback/…, and the application identifies itself as the Pi client with a Client ID Metadata Document (https://pi.dev/oauth/…/client.json). If the company uses single sign-on, let us check that our domain is set up in IPRally.",
    copy: "Copy request",
    reauthorize:
      "Renewing first uses the stored sign-in. If IPRally no longer accepts it, you sign in again on IPRally's page.",
    refused:
      "IPRally sign-in was refused. The return URL reported access_denied. This alone does not tell whether you declined or a company setting refused it.",
  },
);

```
