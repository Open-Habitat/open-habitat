import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { GuestArrival } from "./GuestArrival";
import { AccountWithSharingProvider } from "./internalShares";

afterEach(() => {
  vi.restoreAllMocks();
});

function Where() {
  const location = useLocation();
  return (
    <output data-testid="where">
      {location.pathname}
      {location.search}
    </output>
  );
}

function view(
  received: {
    id: string;
    owner: string;
    title: string;
    kind: "files" | "view";
  }[],
) {
  return {
    schema_version: 1,
    named: false,
    owned: [],
    received,
    ended: [],
  };
}

it("takes a guest with one received output straight to it", async () => {
  const received = [
    {
      id: `a${"a".repeat(26)}`,
      owner: "Alice",
      title: "One",
      kind: "view" as const,
    },
  ];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/api/v1/view-shares"))
      return Response.json(view(received));
    if (url.includes("/api/v1/shared"))
      return Response.json({ schema_version: 1, shares: [] });
    return new Response("", { status: 404 });
  });
  const screen = render(
    <MemoryRouter initialEntries={["/"]}>
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <GuestArrival />
        <Where />
      </AccountWithSharingProvider>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByTestId("where").textContent).toBe(
      `/shares?received=${received[0].id}`,
    ),
  );
});

it("leads several shared conversations to the outputs page", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/api/v1/view-shares")) return Response.json(view([]));
    if (url.includes("/api/v1/shared"))
      return Response.json({
        schema_version: 1,
        shares: [
          {
            share_id: `s${"a".repeat(26)}`,
            owner: { display_name: "A", avatar_url: "" },
            state: "invited",
            invited_at: "2026-12-26T00:00:00Z",
          },
          {
            share_id: `s${"b".repeat(26)}`,
            owner: { display_name: "B", avatar_url: "" },
            state: "invited",
            invited_at: "2026-12-26T00:00:00Z",
          },
        ],
      });
    return new Response("", { status: 404 });
  });
  const screen = render(
    <MemoryRouter initialEntries={["/workspaces"]}>
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <GuestArrival />
        <Where />
      </AccountWithSharingProvider>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByTestId("where").textContent).toBe("/shares"),
  );
});
