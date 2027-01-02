# text/conversationHandoff.ts

Generated from web/src/text/conversationHandoff.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

export const conversationHandoffText = catalog(
  {
    label: "Ehdotus seuraavaksi",
    worker: "Työntekijä",
    workerQuestion: (worker: string) => `${worker} tarvitsee vastauksen`,
    workerQuestions: (worker: string, others: number) =>
      `${worker} ja ${plural("fi", others, { one: "yksi muu", other: `${formatNumber(others)} muuta` })} tarvitsevat vastauksen`,
    workerFinished: (worker: string) => `${worker} valmistui`,
    workerStopped: (worker: string) => `${worker} pysähtyi`,
    questionShort: (worker: string) => `Tarvitsee vastauksen: ${worker}`,
    questionsShort: (worker: string, total: string) =>
      `${total} tarvitsee vastauksen: ${worker}`,
    finishedShort: (worker: string) => `Valmistui: ${worker}`,
    stoppedShort: (worker: string) => `Pysähtyi: ${worker}`,
    workerContinue: "Aloita seuraava keskustelu, jotta työ voi jatkua.",
    workerDeadline: (time: string) => `Vastausaikaa jäljellä ${time}`,
    continuesOn: (name: string) => `Jatkuu mallilla ${name}`,
    inspect: "Näytä aloitusviesti",
    start: "Jatka uudessa keskustelussa",
    stay: "Jatka tässä",
    starting: "Avataan jatkoa…",
    arrived: (title: string) => `Jatkuu uudessa keskustelussa: ${title}`,
    previous: "Edellinen keskustelu",
    openingAuthor: "Edellisen keskustelun agentin aloitusviesti",
    next: "Avaa jatkokeskustelu",
    continued: (title: string) => `Työ jatkuu keskustelussa: ${title}`,
    stopped: (names: string) => `Pysäytettiin: ${names}.`,
    opening:
      "Tarkistetaan, että aloitusviesti tallentui ennen edellisen keskustelun arkistointia.",
    sourceKept:
      "Edellinen keskustelu on avoinna. Voit jatkaa siellä tai katsoa, käynnistyikö uusi keskustelu. Aloitusviestiä ei lähetetä uudelleen.",
    sourceKeptHere:
      "Tämä keskustelu on avoinna. Aloitusviestiä ei lähetetä uudelleen.",
    handoff_start_failed:
      "Jatko ei käynnistynyt. Luonnos on ennallaan. Voit yrittää uudelleen.",
    handoff_capacity:
      "Uudelle keskustelulle ei ole nyt tilaa. Pysäytä toinen keskustelu tai jatka tässä.",
    handoff_history_unavailable:
      "Tämän keskustelun historiaa ei voitu varmistaa. Jatkoa ei aloitettu.",
    handoff_busy:
      "Keskustelu ei ole vielä vapaa. Odota vuoron päättymistä ja yritä uudelleen.",
    handoff_process_active:
      "Odota taustaprosessin valmistumista ja yritä uudelleen. Prosessia ei pysäytetty.",
    handoff_workers_full:
      "Työntekijöitä ei voitu siirtää, koska vastuunottoja on liikaa. Jatka tässä.",
    handoff_wake_pending:
      "Tässä keskustelussa on herätys, jonka toimitus on jo alkanut. Anna sen valmistua tai peru se ennen vaihtoa.",
    handoff_work_unknown:
      "Käynnissä olevaa työtä ei voitu tarkistaa. Jatka tässä tai yritä myöhemmin uudelleen.",
    handoff_model_unavailable:
      "Jatkon malli tai päättelytaso ei ole käytettävissä. Voit jatkaa tässä keskustelussa.",
    handoff_model_catalog_unavailable:
      "Käytettävissä olevia malleja ei voitu tarkistaa. Jatkoa ei aloitettu. Yritä myöhemmin uudelleen.",
    ruled: (why: string) => `${why} Jatkoa ei aloitettu.`,
    handoff_stale: "Ehdotus ei ole enää ajantasainen. Jatka tässä.",
    handoff_unavailable: "Jatkumo ei ole käytössä tässä keskustelussa.",
    handoff_in_progress:
      "Toinen välilehti avaa jo jatkoa. Odota hetki; älä lähetä aloitusviestiä uudelleen.",
    unknown:
      "Vaihtoa ei voitu vahvistaa. Tarkista keskustelun tila ennen kuin jatkat.",
  },
  {
    label: "Suggested next step",
    worker: "Worker",
    workerQuestion: (worker: string) => `${worker} needs an answer`,
    workerQuestions: (worker: string, others: number) =>
      `${worker} and ${plural("en", others, { one: "one other", other: `${formatNumber(others)} others` })} need an answer`,
    workerFinished: (worker: string) => `${worker} finished`,
    workerStopped: (worker: string) => `${worker} stopped`,
    questionShort: (worker: string) => `Needs an answer: ${worker}`,
    questionsShort: (worker: string, total: string) =>
      `${total} need an answer: ${worker}`,
    finishedShort: (worker: string) => `Finished: ${worker}`,
    stoppedShort: (worker: string) => `Stopped: ${worker}`,
    workerContinue: "Start the next conversation to continue the work.",
    workerDeadline: (time: string) => `${time} left to answer`,
    continuesOn: (name: string) => `Continues on ${name}`,
    inspect: "Show opening prompt",
    start: "Continue in a new conversation",
    stay: "Continue here",
    starting: "Opening the continuation…",
    arrived: (title: string) => `Continuing in a new conversation: ${title}`,
    previous: "Previous conversation",
    openingAuthor: "Opening message from the previous conversation’s agent",
    next: "Open the continuation",
    continued: (title: string) => `Work continues in: ${title}`,
    stopped: (names: string) => `Stopped: ${names}.`,
    opening:
      "Checking that the opening prompt was saved before archiving the previous conversation.",
    sourceKept:
      "The previous conversation is still open. You can continue there or check whether the new conversation started. The opening prompt won't be sent again.",
    sourceKeptHere:
      "This conversation is still open. The opening prompt won't be sent again.",
    handoff_start_failed:
      "The continuation didn't start. Your draft is unchanged. You can try again.",
    handoff_capacity:
      "There is no room for another conversation right now. Stop a different conversation or continue here.",
    handoff_history_unavailable:
      "This conversation's history couldn't be verified. No continuation was started.",
    handoff_busy:
      "This conversation is still busy. Wait for the turn to finish, then try again.",
    handoff_process_active:
      "Wait for the background process to finish, then try again. It was not stopped.",
    handoff_workers_full:
      "There are too many worker takeovers to move these workers. Continue here.",
    handoff_wake_pending:
      "This conversation has a wake whose delivery has already begun. Let it finish or cancel it before switching.",
    handoff_work_unknown:
      "Active work couldn't be checked. Continue here or try again later.",
    handoff_model_unavailable:
      "The continuation’s model or thinking level is unavailable. You can continue here.",
    handoff_model_catalog_unavailable:
      "Available models couldn't be checked. No continuation was started. Try again later.",
    ruled: (why: string) => `${why} No continuation was started.`,
    handoff_stale: "The offer is no longer current. Continue here.",
    handoff_unavailable: "Conversation handoff is not available here.",
    handoff_in_progress:
      "Another tab is already opening the continuation. Wait; don't resend the opening prompt.",
    unknown:
      "The switch couldn't be confirmed. Check the conversation before continuing.",
  },
);

```
