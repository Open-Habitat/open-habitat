import { catalog } from "../i18n";

const fi = {
  microsoft_write_unknown:
    "Microsoft ei vahvistanut muutosta. Se on voinut toteutua. Tarkista tulos ennen uutta yritystä.",
  microsoft_read_failed: "Microsoftilta ei saatu haettua tietoja.",
  microsoft_start_failed:
    "Microsoft-työkalu ei käynnistynyt. Tarkista tilin yhteys Integraatioista.",
  microsoft_queue_full: "Microsoft-yhteyden kutsujono on täynnä.",
  signal_delivery_unknown:
    "Signal ei vahvistanut lähetystä. Tarkista viesti ennen kuin lähetät uudelleen.",
  whatsapp_delivery_unknown:
    "WhatsApp ei vahvistanut lähetystä. Tarkista viesti ennen kuin lähetät uudelleen.",
};

export type ToolOutcome = keyof typeof fi;

export const toolOutcomeText = catalog(fi, {
  microsoft_write_unknown:
    "Microsoft did not confirm the change. It may have gone through. Check the result before trying again.",
  microsoft_read_failed: "The read from Microsoft returned no result.",
  microsoft_start_failed:
    "The Microsoft tool could not start. Check the account connection in Integrations.",
  microsoft_queue_full: "The Microsoft connection's request queue is full.",
  signal_delivery_unknown:
    "Signal did not confirm the send. Check the message before sending again.",
  whatsapp_delivery_unknown:
    "WhatsApp did not confirm the send. Check the message before sending again.",
});
