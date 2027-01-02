# text/askAdmin.ts

Generated from web/src/text/askAdmin.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The Microsoft administrator-approval help in the sign-in dialog
// (components/Integrations.tsx) and the task handed to the agent from it
// (app/App.tsx). The approval message's link, app ID and level come from the
// daemon's approval view, the same source as the agent's approval command;
// the same level abilities and Unverified explanation are worded here in the
// person's interface language.
const fi = {
  line: (failed: boolean): string =>
    failed
      ? "Pyysikö Microsoft pääkäyttäjän hyväksyntää?"
      : "Pyytääkö Microsoft pääkäyttäjän hyväksyntää?",
  take: "Anna agentin hoitaa",
  showMessage: "Näytä viesti",
  showMessageThem: "Näytä viesti hänelle",
  messageTitle: "Viesti pääkäyttäjälle",
  messageIntro:
    "Hei,\n\npyydän hyväksyntää Open Habitatin Microsoft 365 -sovellukselle organisaatiossamme. Voisitko antaa sen tästä linkistä?",
  messageLevel: (levelName: string) => `Taso on ${levelName}.`,
  messageAppId: (clientId: string) => `Sovelluksen tunnus on ${clientId}.`,
  messageThanks: "Kiitos.",
  allows: {
    full: "Agentti voi lukea ja muokata postia, kalenteria, yhteystietoja ja tiedostoja, lukea Teams-viestejä sekä lähettää postia tai Teams-viestejä käyttäjän nimissä. Jokainen lähetys kysyy ensin käyttäjältä luvan; kalenterimuutos lähettää silti kutsuja ja tiedoston voi jakaa.",
    nosend:
      "Agentti voi lukea ja muokata postia, kalenteria, yhteystietoja ja tiedostoja sekä lukea Teams-viestejä ja kirjoittaa postiluonnoksia, mutta ei lähettää postia tai Teams-viestejä. Kalenterimuutos lähettää silti kutsuja ja tiedoston voi jakaa.",
    drafts:
      "Agentti voi lukea postia, Teams-viestejä, kalenteria, yhteystietoja ja tiedostoja, järjestellä postia ja kirjoittaa postiluonnoksia. Tililtä ei lähde mitään: ei postia, Teams-viestiä, kalenterikutsua eikä jakolinkkiä.",
    read: "Agentti voi lukea postia, Teams-viestejä, kalenteria, yhteystietoja ja tiedostoja, mutta ei muuttaa tai lähettää mitään.",
  },
  unverified:
    "Microsoft näyttää merkinnän ”Unverified”, kun se ei ole varmistanut sovelluksen julkaisijan henkilöllisyyttä. Se ei kerro, onko sovellus turvallinen. Ennen hyväksyntää tarkista, että viestissä oleva sovelluksen tunnus täsmää linkin client_id-arvoon, tai varmista sovellus palvelimen ylläpitäjältä; jos tunnus tai pyydetyt oikeudet eivät täsmää valittuun tasoon, lopeta. Hyväksynnän jälkeen Microsoftin sivu voi varoittaa tietojenkalastelusta ja sanoa ”This is not the right page.” Se on odotettua tämän uudelleenohjauksen jälkeen. Sulje sivu jakamatta sen osoitetta.",
  notSent: "Habitat ei lähetä viestiä itse.",
  afterCopied:
    "Lähetä viesti pääkäyttäjälle. Kun hän on hyväksynyt, yhdistä tili uudelleen.",
  adminQuestion: "Oletko itse pääkäyttäjä?",
  adminLink: "Avaa hyväksyntäsivu",
  backToCode: "Takaisin koodiin",
  restart: "Aloita alusta",
  close: "Sulje",
  done: "Valmis",
  cancelFailed:
    "Kirjautumista ei voitu perua, joten asiaa ei siirretty agentille. Yritä uudelleen.",
  workspaceError:
    "Uutta keskustelua ei voitu avata, koska työtilaa ei saatu. Yritä uudelleen tai luo työtila Työtilat-näkymässä.",
  conversationError:
    "Keskustelua ei voitu avata. Tarkista työtilan keskustelut ja agentin kirjautuminen ennen uutta yritystä.",
  sendError:
    "Keskustelu avattiin, mutta tehtävän perillemenoa ei voitu vahvistaa. Tarkista keskustelu ennen uutta yritystä.",
  unavailable: "Agenttia ei ole juuri nyt käytettävissä.",
  task: (levelName: string, conversation?: string) =>
    conversation
      ? `Hoida työtilini yhdistäminen loppuun. Yritin tasolla ${levelName}, mutta Microsoft pyytää pääkäyttäjän hyväksyntää. Kun tili on yhdistetty, kerro siitä keskusteluun ${conversation}.`
      : `Hoida työtilini yhdistäminen loppuun. Yritin tasolla ${levelName}, mutta Microsoft pyytää pääkäyttäjän hyväksyntää.`,
};

export const askAdminText = catalog(
  fi,
  {
    line: (failed) =>
      failed
        ? "Did Microsoft ask for an administrator's approval?"
        : "Is Microsoft asking for an administrator's approval?",
    take: "Let an agent handle it",
    showMessage: "Show the message",
    showMessageThem: "Show them the message",
    messageTitle: "Message for the administrator",
    messageIntro:
      "Hello,\n\nplease approve Open Habitat's Microsoft 365 application for our organization. Could you approve it with this link?",
    messageLevel: (levelName) => `The level is ${levelName}.`,
    messageAppId: (clientId) => `The application ID is ${clientId}.`,
    messageThanks: "Thank you.",
    allows: {
      full: "Agents can read and edit mail, calendar, contacts and files, read Teams messages, and send mail or Teams messages in the person's name. Every send asks the person for permission first; a calendar change still sends invitations and a file can be shared.",
      nosend:
        "Agents can read and edit mail, calendar, contacts and files and read Teams messages, and can write mail drafts, but cannot send mail or Teams messages. A calendar change still sends invitations and a file can be shared.",
      drafts:
        "Agents can read mail, Teams messages, calendar, contacts and files, organize mail and write mail drafts. Nothing leaves the account: no mail, Teams message, calendar invitation or sharing link.",
      read: "Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.",
    },
    unverified:
      "Microsoft shows “Unverified” when it has not verified the publisher's identity for the app. It does not say whether the app is safe. Before approving, check that the application ID in the message matches the link's client_id, or confirm the app with the site's operator; if the ID or the requested permissions do not match the chosen level, stop. After approval, Microsoft's page may warn about phishing and say “This is not the right page.” That is expected after this redirect. Close that page without sharing its address.",
    notSent: "Habitat does not send the message itself.",
    afterCopied:
      "Send the message to your administrator. Once they have approved it, connect the account again.",
    adminQuestion: "Are you the administrator?",
    adminLink: "Open the approval page",
    backToCode: "Back to the code",
    restart: "Start over",
    close: "Close",
    done: "Done",
    cancelFailed:
      "The sign-in could not be canceled, so the matter was not handed to an agent. Try again.",
    workspaceError:
      "The new conversation could not be opened because the workspace was not available. Try again or create a workspace in Workspaces.",
    conversationError:
      "The conversation could not be opened. Check the workspace's conversations and the agent's sign-in before trying again.",
    sendError:
      "The conversation was opened, but delivery of the task could not be confirmed. Check the conversation before trying again.",
    unavailable: "No agent is available right now.",
    task: (levelName, conversation) =>
      conversation
        ? `Finish connecting my work account. I tried at the ${levelName} level, but Microsoft asks for an administrator's approval. Once the account is connected, tell the conversation ${conversation}.`
        : `Finish connecting my work account. I tried at the ${levelName} level, but Microsoft asks for an administrator's approval.`,
  },
  {
    messageIntro:
      "Hello,\n\nplease approve Open Habitat's Microsoft 365 application for our organisation. Could you approve it with this link?",
    cancelFailed:
      "The sign-in could not be cancelled, so the matter was not handed to an agent. Try again.",
    allows: {
      full: "Agents can read and edit mail, calendar, contacts and files, read Teams messages, and send mail or Teams messages in the person's name. Every send asks the person for permission first; a calendar change still sends invitations and a file can be shared.",
      nosend:
        "Agents can read and edit mail, calendar, contacts and files and read Teams messages, and can write mail drafts, but cannot send mail or Teams messages. A calendar change still sends invitations and a file can be shared.",
      drafts:
        "Agents can read mail, Teams messages, calendar, contacts and files, organise mail and write mail drafts. Nothing leaves the account: no mail, Teams message, calendar invitation or sharing link.",
      read: "Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.",
    },
  },
);

```
