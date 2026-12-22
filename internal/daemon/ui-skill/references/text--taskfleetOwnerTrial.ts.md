# text/taskfleetOwnerTrial.ts

Generated from web/src/text/taskfleetOwnerTrial.ts; do not edit.

```tsx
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
    invocation_dead: "Pi ei enää käy. Keskustelua ei voi jatkaa tästä.",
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
  resume: "Jatka keskustelua",
  reconnect: "Palauta yhteys Pi:hin",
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
    not_admitted: "Toimintoa ei otettu vastaan.",
    retired: "Toiminto peruttiin ennen lähetystä.",
    uncertain:
      "Ei tiedetä, ehtikö toiminto perille. Älä lähetä sitä uudelleen.",
    operator_required: "Toiminto odottaa järjestelmän ylläpitäjää.",
  },
  settlement: {
    acknowledged: "Toiminto on kuitattu.",
    completed: "Pi sai työn valmiiksi.",
    failed: "Pi ei saanut työtä valmiiksi.",
    interrupted: "Työ keskeytettiin.",
    rejected: "Pi hylkäsi toiminnon.",
    settled: "Toiminto on päättynyt.",
    ended: "Keskustelu on päättynyt.",
    sent_without_ack: "Vastaus lähti. Pi ei kuittaa tällaisia vastauksia.",
    withdrawn_before_dispatch: "Toiminto peruttiin ennen lähetystä.",
    same_invocation_verified: "Yhteys käynnissä olevaan Pi:hin palautui.",
    parking_supervisor_verified:
      "Yhteys palautui. Pi on siirtymässä lepotilaan.",
    bound_session_verified: "Sama keskustelu jatkuu.",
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
    invocation_dead: "Pi is no longer running. You cannot resume here.",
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
  resume: "Resume conversation",
  reconnect: "Reconnect to Pi",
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
    not_admitted: "The action was not accepted.",
    retired: "The action was withdrawn before delivery.",
    uncertain:
      "The action may or may not have reached Pi. Do not send it again.",
    operator_required: "An administrator needs to finish this action.",
  },
  settlement: {
    acknowledged: "The action was acknowledged.",
    completed: "Pi finished the work.",
    failed: "Pi could not finish the work.",
    interrupted: "The work was interrupted.",
    rejected: "Pi rejected the action.",
    settled: "The action has finished.",
    ended: "The conversation has ended.",
    sent_without_ack:
      "The answer was sent. Pi doesn't acknowledge these answers.",
    withdrawn_before_dispatch: "The action was withdrawn before delivery.",
    same_invocation_verified: "Reconnected to the running Pi.",
    parking_supervisor_verified: "Reconnected. Pi is going to sleep.",
    bound_session_verified: "The same conversation has resumed.",
  },
});

```
