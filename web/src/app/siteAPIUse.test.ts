import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useSiteAPILimits } from "./SiteAPILimits";
import { useSiteAPIOwnUse } from "./siteAPIUse";

afterEach(() => vi.restoreAllMocks());

const own = {
  schema_version: 1,
  today: "2026-01-02",
  renews: "2026-01-03T00:00:00Z",
  counts: "available",
  services: [],
  hidden: 0,
};
const table = {
  schema_version: 1,
  today: "2026-01-02",
  renews: "2026-01-03T00:00:00Z",
  counts: "available",
  services: [],
  people: [],
};

type Read = () => { value?: unknown; failed: boolean };
const cases: { name: string; read: Read; reply: object }[] = [
  { name: "own use", read: () => useSiteAPIOwnUse(true), reply: own },
  { name: "limits", read: () => useSiteAPILimits(true), reply: table },
];

it.each(cases)(
  "checks the dates of $name without a console warning",
  async ({ read, reply }) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetched = vi.spyOn(globalThis, "fetch");
    const answer = (body: object) =>
      fetched.mockImplementation(
        async () =>
          new Response(JSON.stringify(body), {
            headers: { "Content-Type": "application/json" },
          }),
      );
    answer(reply);
    const good = renderHook(read);
    await waitFor(() => expect(good.result.current.value).toBeTruthy());
    good.unmount();
    answer({ ...reply, today: "2026-13-45" });
    const bad = renderHook(read);
    await waitFor(() => expect(bad.result.current.failed).toBe(true));
    expect(warn).not.toHaveBeenCalled();
  },
);
