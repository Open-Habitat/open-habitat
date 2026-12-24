# text/antigravityConversation.ts

Generated from web/src/text/antigravityConversation.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Antigravity",
  signInSettings: "Avaa Antigravityn kirjautumisasetukset",
  runtime: "Agentti",
  start: "Aloita Antigravityllä",
  opening: "Avataan Antigravity-keskustelua…",
  list: "Antigravity-keskustelut",
  back: "Takaisin työtilaan",
  openAgain: "Avaa historia uudelleen",
  working: "Antigravity työskentelee",
  waiting: "Antigravity odottaa lupaasi",
  cancelling: "Pysäytetään…",
  idle: "Odottaa viestiäsi",
  allowOnce: "Salli kerran",
  approval: "Lupa koskee vain tätä pyyntöä.",
  approvalUnavailable: "Tätä pyyntöä ei voi hyväksyä tässä näkymässä.",
  model: "Malli",
  thinking: "Ajattelun taso",
  tool: "Työkalu",
  toolPending: "Odottaa",
  toolWorking: "Käynnissä",
  toolDone: "Valmis",
  toolFailed: "Epäonnistui",
  historyLimited: "Tässä näkyy vain osa Antigravityn historiasta.",
  offline: "Yhteys katkesi. Avaa historia uudelleen ennen seuraavaa viestiä.",
  sendUnknown:
    "Ei tiedetä, saiko Antigravity viestin. Tarkista historia ennen kuin lähetät sen uudelleen.",
  createUnknown:
    "Ei tiedetä, avautuiko keskustelu. Tarkista työtilan Antigravity-keskustelut ennen kuin aloitat uuden.",
  errors: {
    acp_missing:
      "Antigravity puuttuu palvelimelta. Asenna Googlen agy ja aseta daemonin OPEN_HABITAT_AGY sen absoluuttiseen polkuun. Käynnistä daemon uudelleen.",
    acp_signed_out: "Antigravity ei ole kirjautunut sisään.",
    acp_session_missing:
      "Antigravity ei löydä tätä keskustelua. Uutta keskustelua ei luotu sen tilalle.",
    capability_off:
      "Palvelimen sääntö on asettanut Antigravityn tauolle. Käynnissä oleva vuoro saa valmistua, mutta uutta ei voi aloittaa. Keskustelu säilyy.",
    acp_unavailable: "Antigravity ei vastannut odotetusti.",
    acp_incompatible:
      "Tämä Antigravity-versio ei tarjoa keskusteluhistoriaa, jota Habitat tarvitsee.",
    acp_workspace: "Keskustelun työtilaa ei voi avata.",
    acp_interrupted:
      "Yhteys Antigravityyn katkesi tai vuoro aikakatkaistiin. Viestiä ei lähetetty uudelleen.",
    acp_cancelled: "Vuoro pysäytettiin.",
    acp_turn_limited: "Antigravity lopetti vuoron ennen tavallista loppua.",
    acp_stale_view:
      "Tämä näkymä ei ole enää ajan tasalla. Avaa historia uudelleen.",
    acp_stale_permission:
      "Lupapyyntö ei ole enää voimassa tai vastausta ei voi valita.",
    acp_busy:
      "Antigravity ei voi ottaa toimintoa nyt. Odota vuoron päättymistä tai vapauta paikka sulkemalla toinen agentti.",
    acp_attachments:
      "Antigravity voi ottaa vain tukemiaan kuvia ja tekstitiedostoja (yhteensä enintään 4 Mt, tekstitiedosto enintään 128 kt).",
    invalid_request:
      "Lähetä tavallinen viesti (enintään 8 kt). Komennot eivät ole käytössä Antigravity-keskustelussa.",
    resource_not_found:
      "Antigravity-keskustelu ei ole käytettävissä. Tarkista kokeilun asetus.",
  },
};

export const antigravityText = catalog(fi, {
  title: "Antigravity",
  signInSettings: "Open Antigravity sign-in settings",
  runtime: "Agent",
  start: "Start with Antigravity",
  opening: "Opening the Antigravity conversation…",
  list: "Antigravity conversations",
  back: "Back to workspace",
  openAgain: "Reload history",
  working: "Antigravity is working",
  waiting: "Antigravity is waiting for permission",
  cancelling: "Stopping…",
  idle: "Waiting for your message",
  allowOnce: "Allow once",
  approval: "Permission applies only to this request.",
  approvalUnavailable: "This request can't be approved from this view.",
  model: "Model",
  thinking: "Thinking level",
  tool: "Tool",
  toolPending: "Pending",
  toolWorking: "Running",
  toolDone: "Done",
  toolFailed: "Failed",
  historyLimited: "Only part of the Antigravity history is shown here.",
  offline:
    "The connection dropped. Reload history before sending another message.",
  sendUnknown:
    "Habitat can't tell whether Antigravity received your message. Check the history before sending it again.",
  createUnknown:
    "Habitat can't tell whether the conversation opened. Check the workspace's Antigravity conversations before starting another.",
  errors: {
    acp_missing:
      "Antigravity is missing on the server. Install Google's agy, set OPEN_HABITAT_AGY to its absolute path for the daemon, and restart the daemon.",
    acp_signed_out: "Antigravity is signed out.",
    acp_session_missing:
      "Antigravity can't find this conversation. No new conversation was created in its place.",
    capability_off:
      "A server rule has paused Antigravity. A turn in progress can finish, but you can't start a new one. The conversation is kept.",
    acp_unavailable: "Antigravity didn't respond as expected.",
    acp_incompatible:
      "This version of Antigravity doesn't provide the conversation history Habitat needs.",
    acp_workspace: "The conversation's workspace can't be opened.",
    acp_interrupted:
      "Antigravity disconnected or the turn timed out. Your message was not sent again.",
    acp_cancelled: "The turn was stopped.",
    acp_turn_limited:
      "Antigravity stopped the turn before it finished normally.",
    acp_stale_view:
      "This view is out of date. Reload history before continuing.",
    acp_stale_permission:
      "This permission request has expired or that response isn't available.",
    acp_busy:
      "Antigravity can't take that action now. Wait for the turn to finish or free a place by closing another agent.",
    acp_attachments:
      "Antigravity accepts only supported images and text files (up to 4 MB total, up to 128 KB per text file).",
    invalid_request:
      "Send a plain message (up to 8 KB). Commands aren't available in Antigravity conversations.",
    resource_not_found:
      "The Antigravity conversation isn't available. Check the experiment setting.",
  },
});

```
