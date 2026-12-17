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
  replying: "Vastaat kysymykseen",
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
  replying: "Replying to a question",
});
