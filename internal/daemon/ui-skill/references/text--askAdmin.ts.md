# text/askAdmin.ts

Generated from web/src/text/askAdmin.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The Microsoft administrator-approval help in the sign-in dialog
// (components/Integrations.tsx) and the task handed to the agent from it
// (app/App.tsx). The approval message's link, app ID and level come from the
// daemon's approval view, the same source as the agent's approval command;
// the level abilities and Unverified explanation match that command's English
// wording (checked in app/askAdminText.test.ts) and are translated here.
const fi = {
  line: (failed: boolean): string =>
    failed
      ? "Pyysikö Microsoft pääkäyttäjän hyväksyntää?"
      : "Pyytääkö Microsoft pääkäyttäjän hyväksyntää?",
  take: "Anna agentin hoitaa",
  consentRequired: "Organisaatiosi pääkäyttäjän on hyväksyttävä tämä yhteys.",
  showMessage: "Näytä viesti",
  messageTitle: "Viesti pääkäyttäjälle",
  messageIntro:
    "Hei,\n\npyydän hyväksyntää Open Habitatin Microsoft 365 -sovellukselle organisaatiossamme. Voisitko antaa sen tästä linkistä?",
  messageLevel: (levelName: string) => `Taso on ${levelName}.`,
  messageAppId: (clientId: string) => `Sovelluksen tunnus on ${clientId}.`,
  messageThanks: "Kiitos.",
  allows: {
    full: "Agentti voi lukea ja muokata postia, kalenteria, yhteystietoja ja tiedostoja, lukea Teams-viestejä sekä lähettää postia tai Teams-viestejä käyttäjän nimissä. Jokainen lähetys kysyy ensin käyttäjältä luvan; kalenterimuutos lähettää silti kutsuja ja tiedoston voi jakaa.",
    nosend:
      "Agentti voi lukea ja muokata postia, kalenteria, yhteystietoja ja tiedostoja sekä lukea Teams-viestejä ja kirjoittaa postiluonnoksia, mutta ei lähetä postia tai Teams-viestejä. Kalenterimuutos lähettää silti kutsuja ja tiedoston voi jakaa.",
    drafts:
      "Agentti voi lukea postia, Teams-viestejä, kalenteria, yhteystietoja ja tiedostoja, järjestellä postia ja kirjoittaa postiluonnoksia. Tililtä ei lähde mitään: ei postia, Teams-viestiä, kalenterikutsua eikä jakolinkkiä.",
    read: "Agentti voi lukea postia, Teams-viestejä, kalenteria, yhteystietoja ja tiedostoja, mutta ei muuttaa tai lähettää mitään.",
  },
  unverified:
    "Microsoftin sivu voi näyttää merkinnän ”Unverified”, koska julkaisijaa ei ole varmistettu. Vertaa alla olevaa sovelluksen tunnusta sivulla näkyvään tunnukseen. Hyväksynnän jälkeen sivu voi sanoa ”This is not the right page”; se on odotettua ja sivun voi sulkea.",
  cannotApprove: {
    site_rule:
      "Tällä palvelimella ei voi hyväksyä tätä tasoa sivuston Microsoft 365 -rajan takia.",
    application_missing:
      "Palvelimella ei ole tämän tason Microsoft 365 -sovellusta, jota pääkäyttäjä voisi hyväksyä.",
    tool_unavailable:
      "Microsoft 365 -kirjautuminen ei ole käytettävissä tällä palvelimella, koska tarvittava työkalu puuttuu.",
    personal_account:
      "Henkilökohtaisella Microsoft-tilillä ei ole organisaation pääkäyttäjää hyväksymään sitä.",
  },
  openConversation: "Avaa keskustelu",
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
    consentRequired:
      "Your organization's administrator must approve this connection.",
    showMessage: "Show the message",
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
        "Agents can read mail, Teams messages, calendar, contacts and files, sort mail and write mail drafts. Nothing leaves the account: no mail, Teams message, calendar invitation or sharing link.",
      read: "Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.",
    },
    unverified:
      "Microsoft's page may say “Unverified” because the publisher is not verified. Compare the application ID below with the one on the page. After approval the page may say “This is not the right page”; that is expected and it can be closed.",
    cannotApprove: {
      site_rule:
        "This level cannot be approved on this site because of the site's Microsoft 365 rule.",
      application_missing:
        "This server has no Microsoft 365 application for this level that an administrator could approve.",
      tool_unavailable:
        "Microsoft 365 sign-in is unavailable on this server because a required tool is missing.",
      personal_account:
        "A personal Microsoft account has no organization administrator to approve it.",
    },
    openConversation: "Open the conversation",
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
    consentRequired:
      "Your organisation's administrator must approve this connection.",
    cancelFailed:
      "The sign-in could not be cancelled, so the matter was not handed to an agent. Try again.",
    cannotApprove: {
      personal_account:
        "A personal Microsoft account has no organisation administrator to approve it.",
    },
  },
);

```
