import { expect, it } from "vitest";
import { newShellText } from "../text/newShell";

it("keeps the workspace wait count and its word on one line with a space between", () => {
  expect(newShellText.fi.page.workspaceWaiting(1)).toBe("1 odottaa");
  expect(newShellText.en.page.workspaceWaiting(1)).toBe("1 waiting");
});
