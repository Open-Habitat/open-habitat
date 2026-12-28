# text/agentShow.tsx

Generated from web/src/text/agentShow.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog, plural } from "../i18n";

const see = (count: number) =>
  plural("fi", count, { one: "näkee", other: "näkevät" });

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
  share: {
    findOutput: "Etsi tuotos keskustelusta tai avaa se tuotosten luettelosta.",
    openOutput: (title: string) => `Avaa tuotoksen ”${title}” jakovalikko.`,
    publicNote: "Kuka tahansa linkin saanut näkee tuotoksen.",
    publicChoice:
      "Jos valitset julkisen jaon, kuka tahansa linkin saanut näkee tuotoksen.",
    effect: (names: string, title: string, count: number) =>
      `${names} ${see(count)} tuotoksen ”${title}”, kun painat Jaa.`,
    saveEffect: (names: string, title: string, count: number) =>
      `${names} ${see(count)} tuotoksen ”${title}”, kun painat Tallenna.`,
    laterVersions: "Myös uudet versiot.",
    done: (names: string, title: string | undefined, count: number) =>
      title
        ? `${names} ${see(count)} nyt tuotoksen ”${title}”.`
        : `${names} ${see(count)} nyt tuotoksen.`,
    already: (names: string, title: string | undefined, count: number) =>
      title
        ? `${names} ${see(count)} jo tuotoksen ”${title}”.`
        : `${names} ${see(count)} jo tuotoksen.`,
    waiting: "Odotetaan vahvistusta jaosta.",
    steps: {
      open: {
        name: "Avaa jakovalikko",
        instruction: "Avaa tuotoksen jakovalikko.",
      },
      named: {
        name: "Valitut henkilöt",
        instruction: "Avaa Valitut henkilöt nähdäksesi nimet.",
      },
      choose: {
        name: "Valitse henkilö",
        instruction: "Etsi ja valitse henkilö, jonka haluat näkevän tuotoksen.",
      },
      save: {
        name: "Vahvista jako",
        instruction: "Tarkista nimet ennen jakamista.",
      },
    },
    reasons: {
      owner: "Vain tuotoksen omistaja voi jakaa sen.",
      rule: "Tällä palvelimella ei voi jakaa tuotoksia valituille henkilöille.",
      nobody:
        "Tällä palvelimella ei ole muita henkilöitä, joille voit jakaa tuotoksen.",
      person:
        "Valitulle henkilölle ei voi enää jakaa. Avaa valikko uudelleen ja tarkista nimet.",
      conflict:
        "Jako muuttui valikon ollessa auki. Avaa valikko uudelleen ja tarkista nimet.",
      output: "Tätä tuotosta tai versiota ei voi jakaa.",
      service: "Jakaminen ei ole juuri nyt käytettävissä.",
      limit: "Jaettujen tuotosten tai vastaanottajien enimmäismäärä on täynnä.",
      followed:
        "Toinen jako seuraa jo tätä tuotosta. Tarkista tuotoksen aiemman version jako.",
      unconfirmed:
        "Jakoa ei vahvistettu. Tarkista, ketkä näkevät tuotoksen, ennen kuin yrität uudelleen.",
    },
  },
  targets: {
    "share-output": "Jaa tuotos valitulle henkilölle",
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
  share: {
    findOutput:
      "Find the output in the conversation or open it from the outputs list.",
    openOutput: (title) => `Open the sharing menu for “${title}”.`,
    publicNote: "Anyone with the link can see this output.",
    publicChoice:
      "If you choose public sharing, anyone with the link can see this output.",
    effect: (names, title) =>
      `${names} will see “${title}” when you press Share.`,
    saveEffect: (names, title) =>
      `${names} will see “${title}” when you press Save.`,
    laterVersions: "New versions too.",
    done: (names, title) =>
      title
        ? `${names} can now see “${title}”.`
        : `${names} can now see this output.`,
    already: (names, title) =>
      title
        ? `${names} can already see “${title}”.`
        : `${names} can already see this output.`,
    waiting: "Waiting for confirmation that the output was shared.",
    steps: {
      open: {
        name: "Open the sharing menu",
        instruction: "Open the output’s sharing menu.",
      },
      named: {
        name: "Selected people",
        instruction: "Open Selected people to see the names.",
      },
      choose: {
        name: "Choose a person",
        instruction: "Find and select the person you want to see the output.",
      },
      save: {
        name: "Confirm sharing",
        instruction: "Check the names before you share.",
      },
    },
    reasons: {
      owner: "Only the owner can share this output.",
      rule: "This server doesn’t allow sharing outputs with selected people.",
      nobody:
        "There’s no one else on this server you can share the output with.",
      person:
        "A selected person is no longer available. Reopen the menu and check the names.",
      conflict:
        "Sharing changed while the menu was open. Reopen it and check the names.",
      output: "This output or version can’t be shared.",
      service: "Sharing isn’t available right now.",
      limit: "The limit for shared outputs or recipients has been reached.",
      followed:
        "Another share already follows this output. Check sharing on its earlier version.",
      unconfirmed:
        "Sharing wasn’t confirmed. Check who can see the output before trying again.",
    },
  },
  targets: {
    "share-output": "Share an output with a chosen person",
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
