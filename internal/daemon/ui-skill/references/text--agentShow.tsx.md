# text/agentShow.tsx

Generated from web/src/text/agentShow.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog } from "../i18n";

const fi = {
  show: "Näytä",
  unavailable: "Kohta ei näy tässä näkymässä juuri nyt.",
  guide: "Näytä vaiheet",
  stop: "Lopeta opastus",
  showStep: "Näytä kohta",
  sent: "Viesti lähetettiin liitteineen.",
  stopped: "Opastus päättyi. Voit jatkaa vastauksesta.",
  attachUnavailable: "Tässä keskustelussa ei voi liittää tiedostoa juuri nyt.",
  picking: "Valitse tiedosto laitteeltasi tai palaa peruuttamalla.",
  uploading: "Odotetaan, että tiedosto on liitetty.",
  uploadFailed: "Tiedostoa ei voitu liittää. Katso syy liitteen ilmoituksesta.",
  sending: "Odotetaan vahvistusta viestin lähetyksestä.",
  sendFailed: "Viestiä ei lähetetty.",
  sendUncertain:
    "Viestin lähetys ei ole varmistunut. Älä lähetä uudelleen ennen tarkistusta.",
  showStepHint: "Vaihe ei näy juuri nyt.",
  escape: "Esc lopettaa opastuksen.",
  count: (step: string, total: string) => `Vaihe ${step}/${total}`,
  announcement: (
    count: string,
    name: string,
    instruction: string,
    exitHint: string,
  ) => `${count}. ${name}. ${instruction} ${exitHint}`,
  steps: {
    attach: {
      name: "Liitä tiedosto",
      instruction:
        "Avaa liitevalinta ja valitse tiedosto laitteeltasi. Voit myös pudottaa tiedoston keskusteluun.",
    },
    write: {
      name: "Kirjoita kysymys",
      instruction: "Kirjoita, mitä haluat kysyä tiedostosta.",
    },
    send: {
      name: "Lähetä viesti",
      instruction:
        "Lähetä kysymys ja tiedosto agentille nuolesta tai Enterillä.",
    },
  },
  targets: {
    "send-attachment": "Lähetä kysymys ja liite",
    "server-browser": "Selain",
    "server-browser-button": "Selain-painike",
    "attach-file": "Liitä tiedosto",
    "model-picker": "Mallin valinta",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b> {where}
    </>
  ),
  where: {
    upperLeft: "on ylhäällä vasemmalla.",
    upperCenter: "on ylhäällä keskellä.",
    upperRight: "on ylhäällä oikealla.",
    middleLeft: "on keskirivillä vasemmalla.",
    middleCenter: "on keskirivillä keskellä.",
    middleRight: "on keskirivillä oikealla.",
    lowerLeft: "on alhaalla vasemmalla.",
    lowerCenter: "on alhaalla keskellä.",
    lowerRight: "on alhaalla oikealla.",
    besideField: "on viestikentän vieressä.",
    gone: "ei näy nyt.",
  },
};

export const agentShowText = catalog(fi, {
  show: "Show",
  unavailable: "This item isn’t visible here right now.",
  guide: "Show steps",
  stop: "Stop guidance",
  showStep: "Show this step",
  sent: "Your message was sent with the attachment.",
  stopped: "Guidance ended. You can resume from the reply.",
  attachUnavailable: "You can’t attach a file in this conversation right now.",
  picking: "Choose a file from your device, or cancel to go back.",
  uploading: "Waiting for the file to attach.",
  uploadFailed:
    "The file couldn’t be attached. See the attachment notice for the reason.",
  sending: "Waiting for confirmation that the message was sent.",
  sendFailed: "The message wasn’t sent.",
  sendUncertain:
    "The message hasn’t been confirmed. Check before sending it again.",
  showStepHint: "This step isn’t in view right now.",
  escape: "Press Esc to stop guidance.",
  count: (step, total) => `Step ${step} of ${total}`,
  announcement: (count, name, instruction, exitHint) =>
    `${count}. ${name}. ${instruction} ${exitHint}`,
  steps: {
    attach: {
      name: "Attach a file",
      instruction:
        "Open the file picker and choose a file from your device. You can also drop a file into the conversation.",
    },
    write: {
      name: "Write your question",
      instruction: "Type what you want to ask about the file.",
    },
    send: {
      name: "Send the message",
      instruction:
        "Use the arrow or press Enter to send the question and file to the agent.",
    },
  },
  targets: {
    "send-attachment": "Send a question with a file",
    "server-browser": "Browser",
    "server-browser-button": "Browser button",
    "attach-file": "Attach file",
    "model-picker": "Model picker",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b> {where}
    </>
  ),
  where: {
    upperLeft: "is at the upper left.",
    upperCenter: "is at the upper center.",
    upperRight: "is at the upper right.",
    middleLeft: "is on the middle left.",
    middleCenter: "is in the center.",
    middleRight: "is on the middle right.",
    lowerLeft: "is at the lower left.",
    lowerCenter: "is at the lower center.",
    lowerRight: "is at the lower right.",
    besideField: "is beside the message field.",
    gone: "isn’t visible right now.",
  },
});

```
