# text/newConversationStart.ts

Generated from web/src/text/newConversationStart.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The chosen workspace's start page in a new conversation, above the workspace
// name and buttons (app/NewConversationStartPage.tsx).
const fi = {
  unreadable: "Aloitussivua ei saatu luettua.",
  retry: "Yritä uudelleen",
  folded: "Aloitussivu",
  close: "Sulje",
  starts: (n: number) => (n === 1 ? "1 tapa aloittaa" : `${n} tapaa aloittaa`),
  goalHint: "Tavoite tuo pyynnön viestikenttään muokattavaksi ennen lähetystä.",
  addGroup: "Lisää luonnokseen",
  addTitle: "Lisätäänkö viestin loppuun?",
  add: "Lisää loppuun",
  cancel: "Peru",
};

export const newConversationStartText = catalog(fi, {
  unreadable: "The start page could not be read.",
  retry: "Try again",
  folded: "Start page",
  close: "Close",
  starts: (n) => (n === 1 ? "1 way to start" : `${n} ways to start`),
  goalHint:
    "A goal brings its request to the message field to edit before sending.",
  addGroup: "Add to draft",
  addTitle: "Add to the end of the message?",
  add: "Add to the end",
  cancel: "Cancel",
});

```
