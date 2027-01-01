# text/permissionQuestion.ts

Generated from web/src/text/permissionQuestion.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The agent asks the person's permission before a call that changes a
// connected account (components/PermissionQuestion.tsx): the question in the
// composer's place, and its line in the conversation.
const fi = {
  asks: "Agentti pyytää lupaa",
  onAccount: (provider: string, address: string) =>
    `${provider}-tilillä ${address}`,
  allow: "Salli",
  deny: "Älä salli",
  stop: "Pysäytä agentti",
  technical: "Tekninen kutsu",
  preview: "Tarkistettava teksti",
  scrollPreview: "Lue loput vierittämällä tekstilaatikossa.",
  warnings: {
    format:
      "Näet viestin lähdetekstin. Muotoilu, linkit ja kuvat voivat näkyä vastaanottajalle eri tavalla.",
    mentions:
      "Viestissä on mainintoja. Tästä esikatselusta ei näe, kenelle niistä lähtee ilmoitus.",
    attachments:
      "Viesti sisältää liitteitä tai upotettua sisältöä, jota ei näytetä tässä.",
    omitted: "Kaikkea sisältöä tai kaikkia tietoja ei näytetä tässä.",
    original:
      "Alkuperäinen sisältö ja sen mahdolliset liitteet eivät näy tässä.",
    draft:
      "Tässä näkyy viimeksi luettu luonnos. Se voi muuttua ennen lähettämistä.",
    shorter:
      "Teksti on liian pitkä näytettäväksi kokonaan. Loppu ei näy tässä.",
    characters:
      "Piilossa olevat tai lukusuuntaan vaikuttavat merkit on merkitty näkyviin.",
    summary: "Otsikkoa, tilitietoa tai toiminnon kuvausta on lyhennetty.",
  },
  waiting: "Agentti odottaa lupaasi",
  // The header while the question is open.
  headerWaiting: "Odottaa lupaasi",
  allowed: "Sallit",
  denied: "Et sallinut",
  unavailable: "Et voi vastata tästä näkymästä.",
};

export type PermissionWarning = keyof typeof fi.warnings;
export const isPermissionWarning = (v: unknown): v is PermissionWarning =>
  typeof v === "string" && Object.hasOwn(fi.warnings, v);

export const permissionQuestionText = catalog(fi, {
  asks: "The agent asks for permission",
  onAccount: (provider, address) => `On the ${provider} account ${address}`,
  allow: "Allow",
  deny: "Don't allow",
  stop: "Stop the agent",
  technical: "Technical call",
  preview: "Text to review",
  scrollPreview: "Scroll in the text box to read the rest.",
  warnings: {
    format:
      "This is the message source. Formatting, links, and images may look different to recipients.",
    mentions:
      "This message contains mentions. The preview does not show who will be notified.",
    attachments: "Attachments or embedded content are not shown here.",
    omitted: "Some content or details are not shown here.",
    original: "The original content and any attachments are not shown here.",
    draft:
      "This is the last version of the draft we could read. It can change before it is sent.",
    shorter:
      "This text is too long to show in full. The end is not shown here.",
    characters:
      "Invisible characters and characters that affect reading order are marked in the preview.",
    summary:
      "The title, account, or description of the action has been shortened.",
  },
  waiting: "The agent is waiting for your permission",
  headerWaiting: "Waiting for your permission",
  allowed: "You allowed",
  denied: "You didn't allow",
  unavailable: "You can't answer from this view.",
});

```
