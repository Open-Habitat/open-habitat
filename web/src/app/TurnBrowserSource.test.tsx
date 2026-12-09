import { act, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { HistoryEntry } from "./history";
import { TurnBrowserSource } from "./TurnBrowserSource";

const read = vi.hoisted(() => ({
  block: (_revision: string): Promise<string> => Promise.resolve(""),
}));
vi.mock("./history", async (original) => ({
  ...(await original<typeof import("./history")>()),
  fullTextBlock: (_id: string, revision: string) => read.block(revision),
}));

it.each([false, true])(
  "recovers the browser request when history advances (old read pending: %s)",
  async (pending) => {
    const id = `request-${pending}`;
    const windowId = "0A1B2C3D4E5F60718293A4B5C6D7E8F9";
    const entries = [
      {
        entry_key: `call-${id}`,
        kind: "assistant",
        content: { text: "" },
        blocks: [
          {
            type: "toolCall",
            tool_call_id: id,
            tool_name: "bash",
            readable: true,
          },
        ],
      } as HistoryEntry,
    ];
    const text = JSON.stringify({
      schema_version: 1,
      data: {
        cli_version: "test",
        result: {
          state: "running",
          skill_command: "open-habitat skill print browser",
          request: { window: windowId, text: "Confirm sign-in", age_ms: 0 },
          windows: [],
        },
      },
    });
    const results = new Map([
      [id, { entry_key: `result-${id}`, content: { text } } as HistoryEntry],
    ]);
    let rejectOld!: (reason: Error) => void;
    const old = new Promise<string>((_resolve, reject) => {
      rejectOld = reject;
    });
    const revisions: string[] = [];
    read.block = (revision) => {
      revisions.push(revision);
      return revision === "before-reply"
        ? old
        : Promise.resolve(
            JSON.stringify({
              command: `open-habitat agent browser request --window ${windowId} --json`,
            }),
          );
    };
    const source = (revision: string) => (
      <TurnBrowserSource
        entries={entries}
        results={results}
        revision={revision}
        agentId="pi:11111111-1111-4111-8111-111111111111"
      />
    );
    const { rerender } = render(source("before-reply"));
    await waitFor(() => expect(revisions).toEqual(["before-reply"]));
    const refuse = () =>
      act(() => rejectOld(new Error("content_revision_gone")));
    if (!pending) await refuse();
    rerender(source("after-reply"));
    if (pending) await refuse();
    const card = await screen.findByTestId("browser-card");
    expect(card.getAttribute("data-state")).toBe("done");
    expect(revisions).toEqual(["before-reply", "after-reply"]);
  },
);
