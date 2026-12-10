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
      "Agentit voivat hakea patentteja ja lukea tallentamiasi IPRally-töitä. Ne eivät voi muuttaa mitään IPRallyssa.",
    signIn: "Kirjaudu IPRallyyn",
    approve: "Kirjaudu uudella välilehdellä ja hyväksy pyyntö.",
    expected:
      "Viimeinen sivu ei ehkä lataudu. Se on tässä vaiheessa normaalia.",
    paste:
      "Kopioi viimeisen sivun osoite kokonaan selaimen osoiteriviltä ja liitä se tähän.",
    correctAddress: "Liitä viimeisen sivun koko osoite selaimen osoiteriviltä.",
    expired: "IPRally-kirjautuminen ei ole enää voimassa.",
    trouble: "Ongelmia kirjautumisessa?",
    cancelled: "Peruutin kirjautumisen",
    reopen: "Avaa IPRally uudelleen ja hyväksy pyyntö.",
    retryHelp: "Valitse Yritä uudelleen, kirjaudu IPRallyyn ja hyväksy pyyntö.",
    retry: "Yritä uudelleen",
    access: "Tarvitsen käyttöoikeuden",
    accessHelp:
      "Tarvitset IPRallyn Professional- tai Lite-lisenssin ja yrityksesi myöntämän käyttöoikeuden.",
    company: "Yrityksen kirjautuminen ei onnistu",
    companyHelp:
      "Jos yrityksesi käyttää kertakirjautumista, pyydä IPRally-ylläpitäjää tarkistamaan yrityksesi kirjautumisasetukset.",
    show: "Näytä pyyntö",
    copied: "Pyyntö kopioitu.",
    help: "Kopioi pyyntö ja toimita se yrityksesi IPRally-ylläpitäjälle. Habitat ei lähetä mitään.",
    request:
      "Haluan käyttää IPRallya Open Habitatin agenttien kautta omalla IPRally-tililläni IPRallyn MCP-palvelimella (https://mcp.iprally.com/mcp). Tarkistattehan, että tililläni on Professional- tai Lite-lisenssi ja MCP-käyttöoikeus (IPRallyn yritysasetusten käyttäjäoikeuksissa). Kirjautuminen käyttää natiivia loopback-paluuosoitetta http://127.0.0.1:<vaihtuva portti>/callback/…, ja sovellus tunnistautuu Pi-asiakkaana Client ID Metadata Documentilla (https://pi.dev/oauth/…/client.json). Jos yritys käyttää kertakirjautumista, tarkistetaan, että verkkotunnuksemme on asetettu IPRallyssa.",
    copy: "Kopioi pyyntö",
    reauthorize:
      "Uusiminen käyttää ensin tallessa olevaa kirjautumista. Jos IPRally ei enää hyväksy sitä, kirjaudut uudelleen IPRallyn sivulla.",
    refused: "IPRally-kirjautumista ei voitu viimeistellä.",
  },
  {
    scope:
      "Agents can search patents and read your saved IPRally work. They can't change anything in IPRally.",
    signIn: "Sign in to IPRally",
    approve: "Sign in on the new tab and approve the request.",
    expected: "The final page may not load. That's expected.",
    paste:
      "Copy the whole address of the final page from your browser's address bar and paste it here.",
    correctAddress:
      "Paste the whole address of the final page from your browser's address bar.",
    expired: "This IPRally sign-in has expired.",
    trouble: "Having trouble?",
    cancelled: "I canceled sign-in",
    reopen: "Open IPRally again and approve the request.",
    retryHelp: "Choose Try again, sign in to IPRally, and approve the request.",
    retry: "Try again",
    access: "I need access",
    accessHelp:
      "You need an IPRally Professional or Lite license and access granted by your company.",
    company: "Company sign-in isn't working",
    companyHelp:
      "If your company uses single sign-on, ask your IPRally administrator to check your company's sign-in setup.",
    show: "Show request",
    copied: "Request copied.",
    help: "Copy the request and give it to your company's IPRally administrator. Habitat sends nothing.",
    request:
      "I want to use IPRally through Open Habitat agents with my own IPRally account, using IPRally's MCP server (https://mcp.iprally.com/mcp). Please check that my account has a Professional or Lite licence and MCP access (IPRally Settings › Company › Users & Roles › Permissions). Sign-in uses the native loopback redirect http://127.0.0.1:<allocated port>/callback/…, and the application identifies itself as the Pi client with a Client ID Metadata Document (https://pi.dev/oauth/…/client.json). If the company uses single sign-on, let us check that our domain is set up in IPRally.",
    copy: "Copy request",
    reauthorize:
      "Renewing first uses the stored sign-in. If IPRally no longer accepts it, you sign in again on IPRally's page.",
    refused: "IPRally sign-in couldn't be completed.",
  },
  {
    cancelled: "I cancelled sign-in",
    accessHelp:
      "You need an IPRally Professional or Lite licence and access granted by your company.",
  },
);

```
