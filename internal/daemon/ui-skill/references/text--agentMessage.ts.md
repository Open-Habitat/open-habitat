# text/agentMessage.ts

Generated from web/src/text/agentMessage.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A received message is a letter; a sent message is a work row that opens
// to show its text. Its status is what the send did, in the past tense: the
// row does not follow the other conversation, so "waiting" would stay on it
// after the message was read and answered.
const fi = {
  from: (name: string) => `Viesti keskustelusta ${name}`,
  to: (name: string) => `Viesti keskusteluun ${name}`,
  sentAction: "Lähetti viestin",
  status: {
    sent: "Lähetetty",
    queued: "Meni jonoon",
    held: "Jäi odottamaan toimitusta",
    withdrawn: "Peruttu",
  },
  quote: (who?: string, time?: string) =>
    who && time
      ? `Lainaus: ${who} klo ${time}. Siirry viestiin.`
      : who
        ? `Lainaus: ${who}. Siirry viestiin.`
        : "Lainaus. Siirry viestiin.",
  thisAgent: "tämä agentti",
  // A participant of the owner's shared conversation: the owner's other
  // titles are private, and the participant could not open the link.
  ownersOther: "Omistajan toinen keskustelu",
  // Sent with the CLI outside any of the person's conversations.
  outside: "Agentti keskustelujesi ulkopuolelta",
};

export const agentMessageText = catalog(fi, {
  from: (name) => `Message from ${name}`,
  to: (name) => `Message to ${name}`,
  sentAction: "Sent a message",
  status: {
    sent: "Sent",
    queued: "Queued",
    held: "Held for delivery",
    withdrawn: "Withdrawn",
  },
  quote: (who, time) =>
    who && time
      ? `Quote: ${who} at ${time}. Go to the message.`
      : who
        ? `Quote: ${who}. Go to the message.`
        : "Quote. Go to the message.",
  thisAgent: "this agent",
  ownersOther: "The owner's other conversation",
  outside: "An agent outside your conversations",
});

```
