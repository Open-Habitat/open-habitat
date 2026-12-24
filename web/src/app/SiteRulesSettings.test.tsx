import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SiteRulesSettings } from "./SiteRulesSettings";

afterEach(() => vi.restoreAllMocks());

const refuse = (status: number, code: string) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ schema_version: 1, error: { code, message: "x" } }),
          { status, headers: { "Content-Type": "application/json" } },
        ),
    );

it("names host apply while an upgraded server's rules wait for it", async () => {
  refuse(409, "site_rules_apply_required");
  render(<SiteRulesSettings csrf="csrf" />);
  const notice = await screen.findByTestId("rules-apply-required");
  expect(notice.textContent).toContain(
    "host apply --site /etc/open-habitat/site.json --dry-run",
  );
  expect(screen.getByTestId("rules-reload")).toBeTruthy();
});

it("suggests no command for rules that cannot be read", async () => {
  refuse(503, "site_rules_unavailable");
  render(<SiteRulesSettings csrf="csrf" />);
  expect(await screen.findByTestId("rules-reload")).toBeTruthy();
  expect(screen.queryByTestId("rules-apply-required")).toBeNull();
});
