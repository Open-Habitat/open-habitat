# text/workspaceActions.ts

Generated from web/src/text/workspaceActions.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A workspace page's path copy and settings action labels
// (components/WorkspaceActions.tsx, app/WorkspacePage.tsx).
const fi = {
  copyPath: "Kopioi polku",
  pathCopied: "Polku kopioitu",
  pathNotCopied: "Polkua ei voitu kopioida",
  openGitHub: "Avaa GitHubissa",
  openGitHubRepo: (repo: string) => `Avaa GitHubissa · ${repo}`,
  noOrigin: "Työtilalla ei ole GitHub-originia.",
  restore: "Palauta työtila näkyviin",
  hide: "Piilota työtila",
  restoreHint: "Palauta työtila näkyviin sivupalkkiin",
  hideHint:
    "Piilota: siirtää työtilan sivupalkin Piilotetut-ryhmään. Tiedostot ja keskustelut säilyvät.",
  delete: "Poista työtila…",
  deleteUnavailable:
    "Työtilaa ei voi poistaa juuri nyt: muutokset eivät ole sallittuja.",
  changesUnavailable: "Muutokset eivät ole sallittuja juuri nyt.",
  newWorktree: "Uusi worktree",
  newWorktreeIn: (name: string) => `Uusi worktree-agentti työtilassa ${name}`,
  newWorktreeHint:
    "Uusi worktree-agentti: oma worktree ja haara nykyisestä haarasta",
  newConversation: "Uusi keskustelu",
  // The New conversation button starts with the workspace's model, so it
  // says which in words (its glyph is decorative).
  newConversationWith: (model: string) => `Uusi keskustelu: ${model}`,
};

export const workspaceActionsText = catalog(fi, {
  copyPath: "Copy path",
  pathCopied: "Path copied",
  pathNotCopied: "The path could not be copied",
  openGitHub: "Open in GitHub",
  openGitHubRepo: (repo) => `Open in GitHub · ${repo}`,
  noOrigin: "The workspace has no GitHub origin.",
  restore: "Restore workspace",
  hide: "Hide workspace",
  restoreHint: "Show the workspace in the sidebar again",
  hideHint:
    "Hide: moves the workspace to the sidebar's Hidden group. Files and conversations are kept.",
  delete: "Delete workspace…",
  deleteUnavailable:
    "The workspace cannot be deleted just now: changes are not allowed.",
  changesUnavailable: "Changes are not allowed right now.",
  newWorktree: "New worktree",
  newWorktreeIn: (name) => `New worktree agent in the workspace ${name}`,
  newWorktreeHint:
    "New worktree agent: its own worktree and branch from the current branch",
  newConversation: "New conversation",
  newConversationWith: (model) => `New conversation: ${model}`,
});

```
