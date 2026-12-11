# text/workspaceModel.ts

Generated from web/src/text/workspaceModel.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const workspaceModelText = catalog(
  {
    model: "Malli",
    personal: " · oma oletus",
    tile: (summary: string, personal: boolean) =>
      `Malli: ${summary}${personal ? ", oma oletus" : ""}`,
    title: "Työtilan oletusmalli",
    source: "Työtilan oletus",
    goalSource: "Aloitussivun tavoite",
    goalUnavailable:
      "Tavoitteen mallivalinta ei ole käytettävissä. Keskustelu aloitettiin oletusmallilla.",
    clear: "Poista työtilan valinta",
    saveFailed: "Työtilan oletusta ei voitu tallentaa.",
  },
  {
    model: "Model",
    personal: " · personal default",
    tile: (summary: string, personal: boolean) =>
      `Model: ${summary}${personal ? ", personal default" : ""}`,
    title: "Workspace default model",
    source: "Workspace default",
    goalSource: "Start page goal",
    goalUnavailable:
      "The goal’s model choice is unavailable. This conversation started with a default model instead.",
    clear: "Clear workspace choice",
    saveFailed: "Could not save the workspace default.",
  },
);

```
