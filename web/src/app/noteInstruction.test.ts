import { expect, it } from "vitest";
import {
  type NoteInstructionText,
  noteInstruction,
  noteWorkspace,
} from "./noteInstruction";

const t: NoteInstructionText = {
  frame: (path) => `FRAME ${path}`,
  habitat: "## Q",
  language: (name) => `LANG ${name}`,
  style: "STYLE",
  ask: "ASK",
  own: "OWN",
  site: "## SITE",
  siteLead: "LEAD",
};

it("asks Habitat's questions the site does not hide, in order, and the site's text under its own heading", () => {
  const text = noteInstruction(
    t,
    { text: "\r\n  Ask the team.\r\nReviews first.  \n", hidden: ["style"] },
    "suomi",
  );
  expect(text).toBe(
    "FRAME ~/.pi/agent/AGENTS.md\n\n## Q\n\n- LANG suomi\n- ASK\n- OWN\n\n## SITE\n\nLEAD\n\nAsk the team.\nReviews first.",
  );
});

it("leaves out an empty site part and an empty question list", () => {
  expect(
    noteInstruction(
      t,
      { text: "  \n", hidden: ["language", "style", "ask", "own"] },
      "x",
    ),
  ).toBe("FRAME ~/.pi/agent/AGENTS.md");
  expect(noteInstruction(t, undefined, "x")).not.toContain("## SITE");
});

it("opens the note conversation in a present workspace, preferring a shown one", () => {
  const w = (id: string, presence: string, visibility: string) => ({
    workspace_id: id,
    presence,
    visibility,
  });
  expect(
    noteWorkspace([
      w("gone", "missing", "visible"),
      w("hidden", "present", "hidden"),
      w("shown", "present", "visible"),
    ])?.workspace_id,
  ).toBe("shown");
  expect(noteWorkspace([w("hidden", "present", "hidden")])?.workspace_id).toBe(
    "hidden",
  );
  expect(noteWorkspace([w("gone", "missing", "visible")])).toBeUndefined();
});
