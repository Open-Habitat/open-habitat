import { afterEach, describe, expect, it } from "vitest";
import { resetLanguageForTests, textNow } from "../i18n";
import { archiveNoticeText } from "../text/archiveNotice";
import { helpersArchiveDetail } from "./helpersArchive";
import type { Spinoff } from "./spinoffs";

const run = (edit: Partial<Spinoff>): Spinoff => ({
  run_id: "01m53wnktnxb4w2xgdd79a66de",
  title: "README",
  created_at: "2026-10-16T10:00:00Z",
  state: "waiting_parent",
  preserved: false,
  branch: "",
  worktree: "",
  source_branch: "main",
  summary: "",
  ...edit,
});

afterEach(() => resetLanguageForTests());

describe.each(["fi", "en-US", "en-GB"] as const)(
  "the archive notice's helpers (%s)",
  (language) => {
    it("names live helpers whatever their round state, and not finished ones", () => {
      resetLanguageForTests(language);
      const t = textNow(archiveNoticeText);
      expect(
        helpersArchiveDetail([
          run({
            resident: {
              name: "landed",
              round_state: "waiting",
              rounds: 2,
              landed_round: 2,
            },
          }),
          run({
            resident: { name: "asleep", round_state: "dormant", rounds: 2 },
          }),
          run({
            state: "merged",
            resident: { name: "finished", round_state: "working", rounds: 2 },
          }),
        ]),
      ).toBe(t.helpersWent("landed, asleep"));
      expect(helpersArchiveDetail([])).toBeUndefined();
    });
    it("says when the read could not name every helper", () => {
      resetLanguageForTests(language);
      const t = textNow(archiveNoticeText);
      expect(helpersArchiveDetail([], true)).toBe(t.helpersUnread);
      expect(
        helpersArchiveDetail(
          [run({ resident: { name: "a", round_state: "waiting", rounds: 1 } })],
          true,
        ),
      ).toContain(t.helpersPartial);
    });
    it("adds the busy-round message for live busy helpers only", () => {
      resetLanguageForTests(language);
      expect(
        helpersArchiveDetail([
          run({
            resident: { name: "idle", round_state: "waiting", rounds: 2 },
          }),
          run({
            state: "working",
            resident: {
              name: "fix-a",
              round_state: "working",
              rounds: 2,
              unlanded: true,
            },
          }),
          run({
            state: "working",
            resident: { name: "fix-b", round_state: "working", rounds: 1 },
          }),
        ]),
      ).toContain(textNow(archiveNoticeText).helpersWorking("fix-a, fix-b"));
    });
  },
);
