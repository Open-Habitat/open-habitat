# text/agentShow.tsx

Generated from web/src/text/agentShow.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog } from "../i18n";

const fi = {
  show: "Näytä",
  unavailable: "Kohta ei näy tässä näkymässä juuri nyt.",
  targets: {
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
  targets: {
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
