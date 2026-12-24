# text/agentNote.ts

Generated from web/src/text/agentNote.ts; do not edit.

```tsx
import type { AnswerLanguage } from "../app/answerLanguage";
import { catalog } from "../i18n";

// The note conversation (components/NoteConversationStep.tsx and
// app/noteInstruction.ts): onboarding's last step and Settings' "Kirjoita
// agentin kanssa". The person sends the instruction to their own agent, so
// the instruction speaks in their voice. Accepted direction: issue
// admin-onboarding-note-questions, round 2, direction 3 (Jari 29.11.2026).
const fi = {
  eyebrow: "Viimeinen vaihe",
  title: "Muistilappu agentille",
  titleSettings: "Kirjoita muistilappu agentin kanssa",
  lead: "Agentti ei muista aiempia keskusteluja. Se kysyy sinulta muutaman asian ja kirjoittaa muistilapun, jonka se lukee aina ensin. Voit vastata omin sanoin tai ohittaa minkä tahansa.",
  how: "Aloita keskustelu lähettää agentille pyynnön keskustella toiveistasi. Tarvittaessa luodaan oma paikallinen työtila. Agentti näyttää lapun kokonaan ja kirjoittaa sen vasta, kun hyväksyt.",
  siteConsent:
    "Pyyntö sisältää myös palvelimen ylläpitäjän ohjeen keskustelua varten.",
  starting: "Avataan keskustelua…",
  workspaceError:
    "Työtilaa ei voitu avata. Yritä uudelleen tai luo paikallinen työtila Työtilat-näkymässä.",
  conversationError:
    "Keskustelua ei voitu vahvistaa. Tarkista työtilan keskustelut ja agentin kirjautuminen ennen uutta yritystä.",
  sendError:
    "Keskustelu avattiin, mutta pyynnön perillemenoa ei voitu vahvistaa. Tarkista keskustelu ennen uuden viestin lähettämistä.",
  sees: "Mitä agentti on ohjeistettu kysymään",
  seesSite: "Habitatin ja ylläpitäjän ohje",
  seesHabitat: "Habitatin ohje",
  start: "Aloita keskustelu",
  later: "Tee myöhemmin",
  back: "Takaisin ohjeisiin",
  noWorkspace:
    "Keskustelu tarvitsee työtilan. Luo tai tuo työtila, niin voit aloittaa.",
  siteUnread:
    "Ylläpitäjän ohjetta ei voitu lukea juuri nyt, joten ohjeessa on vain Habitatin kysymykset.",
  // What the agent is given: Habitat's frame, its questions and the site's
  // part under its own heading.
  instruction: {
    frame: (path: string) =>
      `Tee minulle muistilappu, jonka luet aina ennen kuin vastaat. Kysy alla olevat asiat keskustellen, yksi kerrallaan ja omin sanoin. Älä kysy sitä, minkä olen jo kertonut. Saan ohittaa minkä tahansa kysymyksen. Jos tiedosto ${path} on jo olemassa, lue se ensin. Korjaa siinä se, mihin vastaukseni nyt muuttavat jotain, ja lisää uusi. Jätä muu teksti ennalleen. Lopuksi näytä lappu kokonaan ja kirjoita se tiedostoon ${path} vasta, kun hyväksyn sen.`,
    habitat: "## Kysyttävät asiat",
    language: (name: string) =>
      `Millä kielellä vastaat minulle. Ehdota kieltä ${name}.`,
    style:
      "Millaisia vastauksia haluan: lyhyitä ja suoria vai selityksiä siitä, mitä teet.",
    ask: "Mitä et saa tehdä kysymättä, esimerkiksi julkaista tai poistaa.",
    own: "Viimeisenä: mitä sinun pitäisi tietää minusta. Kirjaa se minun sanoillani.",
    site: "## Palvelimen ylläpitäjän ohje",
    siteLead:
      "Tämän palvelimen ylläpitäjä on lisännyt seuraavan ohjeen. Noudata sitä tässä keskustelussa.",
  },
  langName: {
    fi: "suomi",
    en: "englanti",
    sv: "ruotsi",
    zh: "kiina",
    ja: "japani",
  } satisfies Record<AnswerLanguage, string>,
};

export const agentNoteText = catalog(fi, {
  eyebrow: "Last step",
  title: "A note for your agent",
  titleSettings: "Write the note with the agent",
  lead: "The agent doesn't remember earlier conversations. It asks you a few things and writes a note it always reads first. Answer in your own words or skip anything.",
  how: "Start the conversation sends the agent a request to discuss your preferences. A personal local workspace is created if needed. The agent shows you the whole note and writes it only once you approve it.",
  siteConsent:
    "The request also includes the server administrator's guidance for the conversation.",
  starting: "Opening the conversation…",
  workspaceError:
    "The workspace could not be opened. Try again or create a local workspace in Workspaces.",
  conversationError:
    "The conversation could not be confirmed. Check the workspace's conversations and agent sign-in before trying again.",
  sendError:
    "The conversation opened, but delivery of the request could not be confirmed. Check the conversation before sending another message.",
  sees: "What the agent is asked to find out",
  seesSite: "Habitat's and the administrator's instruction",
  seesHabitat: "Habitat's instruction",
  start: "Start the conversation",
  later: "Do this later",
  back: "Back to the instructions",
  noWorkspace:
    "The conversation needs a workspace. Create or import one, then start.",
  siteUnread:
    "The administrator's instruction could not be read right now, so only Habitat's questions are included.",
  instruction: {
    frame: (path: string) =>
      `Make me a note that you always read before you answer. Ask me the things below in conversation, one at a time and in your own words. Don't ask what I have already told you. I may skip any question. If the file ${path} already exists, read it first. Change what my answers now change, add what is new, and leave the rest of its text as it is. Finally show me the whole note and write it to ${path} only once I accept it.`,
    habitat: "## Things to ask",
    language: (name: string) =>
      `Which language you answer me in. Suggest ${name}.`,
    style:
      "What kind of answers I want: short and direct, or explanations of what you do.",
    ask: "What you must not do without asking, for example publishing or deleting.",
    own: "Last: what you should know about me. Write it down in my words.",
    site: "## The server administrator's instruction",
    siteLead:
      "The administrator of this server has added the following instruction. Follow it in this conversation.",
  },
  langName: {
    fi: "Finnish",
    en: "English",
    sv: "Swedish",
    zh: "Chinese",
    ja: "Japanese",
  },
});

```
