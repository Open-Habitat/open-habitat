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
  waiting: "Pi odottaa vastaustasi",
  empty: "Ei avoimia kysymyksiä.",
  asked: "Agentin kysymys",
  replying: "Vastaat kysymykseen",
  details: "Lisätietoa",
  list: "Lista",
  recommended: "Suositus",
  prepared: "Agentti vastasi näihin valmiiksi",
  yourAnswer: "Vastauksesi",
  ownAnswer: "Oma vastaus",
  answerMeaning: "Vastaat. Avoin kysymys sulkeutuu.",
  sendAnswer: "Lähetä vastaus",
  checkQuestion:
    "Oliko tämä kysymys agentille? Vastauksen lähettäminen sulkee avoimen kysymyksen.",
  sendAnyway: "Lähetä vastauksena",
  offline: "Yhteys on poikki. Vastausta ei voi lähettää.",
  waitForTurn:
    "Voit lähettää vastauksen, kun agentti on lopettanut nykyisen työnsä.",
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
  waiting: "Pi is waiting for your answer",
  empty: "No open questions.",
  asked: "Agent question",
  replying: "Replying to a question",
  details: "More details",
  list: "List",
  recommended: "Recommended",
  prepared: "The agent answered these in advance",
  yourAnswer: "Your answer",
  ownAnswer: "Answer in your own words",
  answerMeaning: "You’re answering. This closes the open question.",
  sendAnswer: "Send answer",
  checkQuestion:
    "Did you mean to ask the agent something? Sending this as an answer closes the open question.",
  sendAnyway: "Send as an answer",
  offline: "You’re offline. You can’t send an answer yet.",
  waitForTurn:
    "You can send your answer after the agent finishes its current turn.",
  offerTab: (title) => `Open in a new tab: ${title}`,
  offerStatus: {
    loading: "Checking the output…",
    missing: "The output is missing or has been removed.",
    unavailable: "Could not check the output.",
  },
});
