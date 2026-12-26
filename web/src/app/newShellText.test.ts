import { expect, it } from "vitest";
import { newShellText } from "../text/newShell";

it("keeps the workspace wait count and its word on one visible line", () => {
  expect(newShellText.fi.page.workspaceWaiting(1)).toBe("1\u00a0odottaa");
  expect(newShellText.en.page.workspaceWaiting(1)).toBe("1\u00a0waiting");
});
