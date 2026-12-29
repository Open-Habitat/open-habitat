# text/openQuestions.ts

Generated from web/src/text/openQuestions.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

const fi = {
  title: "Avoimet kysymykset",
  count: (n: number) =>
    plural("fi", n, {
      one: "1 avoin kysymys",
      other: `${formatNumber(n)} avointa kysymystä`,
    }),
  blocked: (question: string) => `Pi odottaa: ${question}`,
  show: "Näytä",
  close: "Sulje",
  answer: "Vastaa",
  jump: "Siirry kysymykseen",
  worker: "Työntekijä kysyy",
  waiting: "Pi odottaa vastaustasi",
  empty: "Ei avoimia kysymyksiä.",
  asked: "Agentin kysymys",
  moved: "Kysymys siirtyi uuteen keskusteluun",
  replying: "Vastaat kysymykseen",
  details: "Lisätietoa",
  list: "Lista",
  recommended: "Suositus",
  prepared: "Agentti vastasi näihin valmiiksi",
  clarifications: "Selvennykset",
  askClarification: "Kysy selvennystä",
  clarificationMeaning: "Kysyt agentilta. Avoin kysymys jää auki.",
  clarificationTooLong: "Kysymys on liian pitkä.",
  clarificationSlash: "Kirjoita kysymys, ei komentoa.",
  ask: "Kysy",
  clarificationQueued: "Jonossa. Agentti tekee vielä muuta.",
  clarificationWorking: "Agentti sai kysymyksesi.",
  clarificationUnanswered:
    "Agentti lopetti työnsä vastaamatta. Voit kysyä uudelleen.",
  clarificationReplied: "Selvennys saapui",
  recommendationChanged: "Suositus muuttui.",
  recommendationWas: (prior: string) =>
    `Suositus muuttui. Aiempi suositus: ${prior}`,
  withdrawn: "Agentti perui kysymyksen.",
  yourAnswer: "Vastauksesi",
  ownerAnswers: "Vain keskustelun omistaja voi vastata",
  ownAnswer: "Oma vastaus",
  continueOwn: "Jatka omaa vastausta",
  answerMeaning: "Vastaat. Avoin kysymys sulkeutuu.",
  sendAnswer: "Lähetä vastaus",
  checkQuestion:
    "Oliko tämä kysymys agentille? Vastauksen lähettäminen sulkee avoimen kysymyksen.",
  sendAnyway: "Lähetä vastauksena",
  offline: "Yhteys on poikki. Vastausta ei voi lähettää.",
  answerPending: "Vastattu. Jos muutat mielesi, lähetä viesti.",
  offerTab: (title: string) => `Avaa uudessa välilehdessä: ${title}`,
  offerStatus: {
    loading: "Tarkistetaan tuotosta…",
    missing: "Tuotos puuttuu tai se on poistettu.",
    unavailable: "Tuotosta ei voitu tarkistaa.",
  },
};

export const openQuestionsText = catalog(fi, {
  title: "Open questions",
  count: (n) =>
    plural("en", n, {
      one: "1 open question",
      other: `${formatNumber(n)} open questions`,
    }),
  blocked: (question) => `Pi is waiting: ${question}`,
  show: "Show",
  close: "Close",
  answer: "Reply",
  jump: "Go to question",
  worker: "Worker asks",
  waiting: "Pi is waiting for your answer",
  empty: "No open questions.",
  asked: "Agent question",
  moved: "Question moved to the new conversation",
  replying: "Replying to a question",
  details: "More details",
  list: "List",
  recommended: "Recommended",
  prepared: "The agent answered these in advance",
  clarifications: "Clarifications",
  askClarification: "Ask for clarification",
  clarificationMeaning: "You’re asking the agent. The question stays open.",
  clarificationTooLong: "The question is too long.",
  clarificationSlash: "Write a question, not a command.",
  ask: "Ask",
  clarificationQueued: "Queued. The agent is still working on something else.",
  clarificationWorking: "The agent received your question.",
  clarificationUnanswered:
    "The agent finished without replying. You can ask again.",
  clarificationReplied: "Clarification received",
  recommendationChanged: "The recommendation changed.",
  recommendationWas: (prior) =>
    `The recommendation changed. Previous recommendation: ${prior}`,
  withdrawn: "The agent withdrew the question.",
  yourAnswer: "Your answer",
  ownerAnswers: "Only the conversation owner can answer",
  ownAnswer: "Answer in your own words",
  continueOwn: "Continue your own answer",
  answerMeaning: "You’re answering. This closes the open question.",
  sendAnswer: "Send answer",
  checkQuestion:
    "Did you mean to ask the agent something? Sending this as an answer closes the open question.",
  sendAnyway: "Send as an answer",
  offline: "You’re offline. You can’t send an answer yet.",
  answerPending: "Answered. If you change your mind, send a message.",
  offerTab: (title) => `Open in a new tab: ${title}`,
  offerStatus: {
    loading: "Checking the output…",
    missing: "The output is missing or has been removed.",
    unavailable: "Could not check the output.",
  },
});

```
