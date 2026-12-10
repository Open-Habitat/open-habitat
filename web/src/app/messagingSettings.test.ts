import { afterEach, expect, it, vi } from "vitest";
import { messagingSettings } from "./messagingSettings";

const signal = new AbortController().signal;
const pairing = {
  uri: "sgnl://linkdevice?fixture",
  expires_at: "2026-12-10T12:00:00Z",
};
const view = { schema_version: 1, app: "signal", state: "linking", chats: [] };
const answer = (value: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(value, { headers: { "Cache-Control": "no-store" } }),
    ),
  );

afterEach(() => vi.unstubAllGlobals());

it("does not accept pairing material on ordinary status", async () => {
  answer({ ...view, pairing });
  await expect(
    messagingSettings("signal", "session", { op: "status" }, signal),
  ).rejects.toThrow();
  await expect(
    messagingSettings("signal", "session", { op: "pairing" }, signal),
  ).resolves.toMatchObject({ pairing });
});

it("does not accept replies for a different provider or metadata outside the Settings contract", async () => {
  for (const data of [
    { ...view, app: "whatsapp" },
    {
      ...view,
      chats: [
        {
          id: "0".repeat(32),
          label: "Fixture",
          selected: false,
          text: "not Settings metadata",
        },
      ],
      generation: "1".repeat(32),
    },
  ]) {
    answer(data);
    await expect(
      messagingSettings("signal", "session", { op: "status" }, signal),
    ).rejects.toThrow();
  }
});
