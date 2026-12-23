import { expect, it } from "vitest";
import type { MicrosoftSwitch } from "../app/microsoftProtected";
import { chosen } from "./MicrosoftProtected";

const all: MicrosoftSwitch[] = [
  "files_read",
  "files_content",
  "mail_read",
  "mail_drafts",
];

it("brings what a choice needs and takes what needed it", () => {
  const of = (
    allowed: MicrosoftSwitch[],
    ids: MicrosoftSwitch[],
    on: boolean,
    granted = all,
  ) => chosen({ allowed, granted }, ids, on);
  expect(of([], ["mail_drafts"], true)).toEqual(["mail_read", "mail_drafts"]);
  expect(of(all, ["mail_read"], false)).toEqual([
    "files_read",
    "files_content",
  ]);
  expect(of(["files_read", "files_content"], ["files_content"], false)).toEqual(
    ["files_read"],
  );
  // Nothing the organisation did not grant is ever asked for.
  expect(of([], all, true, ["mail_read"])).toEqual(["mail_read"]);
});
