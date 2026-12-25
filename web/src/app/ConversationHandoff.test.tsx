import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HandoffCard } from "./ConversationHandoff";

vi.mock("./accountPreferences", async (original) => ({
  ...(await original<typeof import("./accountPreferences")>()),
  useExperimentalFeature: () => true,
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const offer = (key: string) => ({
  idempotency_key: key,
  title: "Next step",
  preview: "Review the draft.",
  prompt: "Synthetic opening",
});

const refused = () =>
  new Response(
    JSON.stringify({
      schema_version: 1,
      error: { code: "handoff_stale", message: "stale" },
    }),
    { status: 409, headers: { "Content-Type": "application/json" } },
  );

it("clears a refused offer's message when a new offer shows working buttons", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(refused());
  const first = offer("11111111-1111-4111-8111-111111111111");
  const second = offer("22222222-2222-4222-8222-222222222222");
  const props = {
    id: "pi:33333333-3333-4333-8333-333333333333",
    csrf: "synthetic-csrf",
    recheck: () => {},
    onStarted: () => {},
  };
  const shown = render(<HandoffCard {...props} offer={first} />);
  fireEvent.click(screen.getByTestId("handoff-start"));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
  expect(
    await screen.findByText(
      /The offer is no longer current|Ehdotus ei ole enää ajantasainen/,
    ),
  ).toBeTruthy();
  shown.rerender(<HandoffCard {...props} offer={undefined} />);
  shown.rerender(<HandoffCard {...props} offer={first} />);
  expect(
    screen.getByText(
      /The offer is no longer current|Ehdotus ei ole enää ajantasainen/,
    ),
  ).toBeTruthy();
  shown.rerender(<HandoffCard {...props} offer={second} />);
  await waitFor(() =>
    expect(
      screen.queryByText(
        /The offer is no longer current|Ehdotus ei ole enää ajantasainen/,
      ),
    ).toBeNull(),
  );
  expect(screen.getByTestId("handoff-card").getAttribute("data-offer-id")).toBe(
    second.idempotency_key,
  );
  expect(screen.getByTestId("handoff-start").hasAttribute("disabled")).toBe(
    false,
  );
});
