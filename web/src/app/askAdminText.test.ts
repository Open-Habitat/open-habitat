import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { askAdminText } from "../text/askAdmin";

// The agent's approval command carries the level abilities and the
// Unverified explanation as constants; the dialog's English message must
// say the same words, so the two cannot drift apart.
it("the dialog and the agent command word the levels and Unverified the same in English", () => {
  const go = readFileSync("../internal/integrationapps/consent.go", "utf8");
  const block =
    /var MicrosoftLevelAbilities = map\[string\]string\{([\s\S]*?)\n\}/.exec(
      go,
    )?.[1];
  expect(block).toBeTruthy();
  const abilities: Record<string, string> = {};
  for (const m of block?.matchAll(/"([a-z]+)":\s*"([^"]*)"/g) ?? [])
    abilities[m[1]] = m[2];
  const unverified = /const MicrosoftUnverified = "([^"]*)"/.exec(go)?.[1];
  expect(unverified).toBeTruthy();
  expect(Object.keys(abilities).sort()).toEqual([
    "drafts",
    "full",
    "nosend",
    "read",
  ]);
  for (const language of ["en-US", "en-GB"] as const) {
    expect(askAdminText[language].allows, language).toEqual(abilities);
    expect(askAdminText[language].unverified, language).toBe(unverified);
  }
});
