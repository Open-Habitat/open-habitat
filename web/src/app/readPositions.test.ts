import { afterEach, describe, expect, it, vi } from "vitest";
import { loadReadPositions } from "./readPositions";

afterEach(() => vi.unstubAllGlobals());

describe("shared read-position list", () => {
  it("loads a valid list larger than 160 KiB but within the daemon bounds", async () => {
    const positions = Array.from({ length: 900 }, (_, index) => ({
      conversation_id: `${String(index + 1).padStart(8, "0")}-1111-4111-8111-111111111111`,
      read_position: {
        rev: 1,
        put_back: 0,
        checkpoint: "c".repeat(128),
      },
    }));
    const body = JSON.stringify({ schema_version: 1, positions });
    expect(new TextEncoder().encode(body).byteLength).toBeGreaterThan(
      160 * 1024,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(body, {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    const list = await loadReadPositions();
    expect(list.positions).toHaveLength(900);
    expect(list.positions[0].read_position.checkpoint).toBe("c".repeat(128));
  });
});
