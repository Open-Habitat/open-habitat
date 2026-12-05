// Habitat's questions and the administrator's guidance remain one ordinary
// user message. Starting explicitly sends it; the agent must separately ask
// approval before writing the proposed note with its own tools.

export const notePath = "~/.pi/agent/AGENTS.md";

/** Habitat's own note questions, in the order the agent asks them. */
export const noteQuestionIds = ["language", "style", "ask", "own"] as const;
export type NoteQuestionId = (typeof noteQuestionIds)[number];

/** The site's part, as the onboarding configuration carries it. */
export type NoteSiteInstructions = { text: string; hidden: NoteQuestionId[] };

/** The longest site instruction the gateway stores, in characters. */
export const maxSiteInstruction = 4000;

export type NoteInstructionText = {
  frame: (path: string) => string;
  habitat: string;
  language: (name: string) => string;
  style: string;
  ask: string;
  own: string;
  site: string;
  siteLead: string;
};

/** Normalises the site's text the way the agent receives it: line breaks as
 * \n and no blank edges. */
export const siteText = (text: string) => text.replace(/\r\n?/g, "\n").trim();

export function noteInstruction(
  t: NoteInstructionText,
  site: NoteSiteInstructions | undefined,
  /** The suggested answer language's name, in the instruction's language. */
  languageName: string,
): string {
  const hidden = new Set(site?.hidden ?? []);
  const questions = noteQuestionIds
    .filter((id) => !hidden.has(id))
    .map((id) => (id === "language" ? t.language(languageName) : t[id]));
  const parts = [t.frame(notePath)];
  if (questions.length)
    parts.push(`${t.habitat}\n\n${questions.map((q) => `- ${q}`).join("\n")}`);
  const own = siteText(site?.text ?? "");
  if (own) parts.push(`${t.site}\n\n${t.siteLead}\n\n${own}`);
  return parts.join("\n\n");
}

/** The workspace the note conversation opens in: the first one present on
 * disk, preferring one the person has not hidden. Any workspace will do,
 * since the note is the person's own file outside every workspace. */
export function noteWorkspace<
  W extends { workspace_id: string; presence: string; visibility: string },
>(workspaces: readonly W[]): W | undefined {
  const present = workspaces.filter((w) => w.presence === "present");
  return present.find((w) => w.visibility !== "hidden") ?? present[0];
}
