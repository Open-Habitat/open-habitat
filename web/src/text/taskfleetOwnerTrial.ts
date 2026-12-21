import { catalog } from "../i18n";

const fi = {
  available: "saatavilla",
  unavailable: "ei vielä saatavilla",
  signIn: "Kirjaudu ChatGPT:hen tekoälyasetuksissa",
  start: "Aloita oma Pi-kokeilu",
  reopen: "Yritä avata sama keskustelu uudelleen",
  status: {
    unavailable: "Kokeilukeskustelu ei ole saatavilla.",
    ready: "Pi odottaa viestiäsi.",
    busy: "Pi työskentelee.",
    stopping: "Pi pysähtyy.",
    ending: "Keskustelua päätetään.",
    ended: "Keskustelu on päättynyt.",
    invocation_uncertain: "Pi:n tilaa ei voitu varmistaa.",
    supervisor_replacement_required:
      "Keskustelun valvonta on käynnistettävä uudelleen.",
    parked_resume_available:
      "Pi on lepotilassa. Keskusteluhistoria on yhä luettavissa.",
  },
  message: "Viesti Pi:lle",
  send: "Lähetä",
  stop: "Pysäytä",
  end: "Päätä keskustelu",
  allowOnce: "Salli kerran",
  check: "Tarkista toiminnon tila",
  partial: "Tässä näkyy vain osa keskusteluhistoriasta.",
  outcome: {
    unknown: "Toiminnon tulosta ei voitu varmistaa. Älä lähetä sitä uudelleen.",
    pending: "Pi ei ole vielä kuitannut toimintoa.",
    acknowledged:
      "Toiminto on kuitattu. Työ ei välttämättä ole vielä päättynyt.",
    written_unconfirmed: "Vastaus lähti. Pi ei kuittaa tällaisia vastauksia.",
    refused: "Toiminto hylättiin. Tarkista keskustelun tila.",
    settled: "Toiminto on päättynyt.",
  },
};

export const taskfleetOwnerTrialText = catalog(fi, {
  available: "available",
  unavailable: "not yet available",
  signIn: "Sign in to ChatGPT in AI settings",
  start: "Start a private Pi trial",
  reopen: "Try opening the same conversation again",
  status: {
    unavailable: "The trial conversation is unavailable.",
    ready: "Pi is waiting for your message.",
    busy: "Pi is working.",
    stopping: "Pi is stopping.",
    ending: "The conversation is ending.",
    ended: "The conversation has ended.",
    invocation_uncertain: "Pi's state could not be verified.",
    supervisor_replacement_required:
      "Conversation supervision must be restarted.",
    parked_resume_available:
      "Pi is resting. You can still read the conversation history.",
  },
  message: "Message to Pi",
  send: "Send",
  stop: "Stop",
  end: "End conversation",
  allowOnce: "Allow once",
  check: "Check action status",
  partial: "Only part of the conversation history is shown.",
  outcome: {
    unknown:
      "The action's outcome could not be verified. Do not send it again.",
    pending: "Pi has not acknowledged the action yet.",
    acknowledged:
      "The action was acknowledged. Work may not have finished yet.",
    written_unconfirmed:
      "The answer was sent. Pi doesn't acknowledge these answers.",
    refused: "The action was refused. Check the conversation's state.",
    settled: "The action has finished.",
  },
});
