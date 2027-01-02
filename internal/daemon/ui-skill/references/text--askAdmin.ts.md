# text/askAdmin.ts

Generated from web/src/text/askAdmin.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The Microsoft administrator-approval help in the sign-in dialog
// (components/Integrations.tsx) and the task handed to the agent from it
// (app/App.tsx). The approval message's link, app ID and facts come from the
// daemon's approval view, the same source as the agent's approval command;
// only the words around those facts are interface text here.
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
  },
);

```
