import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HandoffCard, useConversationHandoff } from "./ConversationHandoff";

vi.mock("./accountPreferences", async (original) => ({
  ...(await original<typeof import("./accountPreferences")>()),
  useExperimentalFeature: () => true,
}));

afterEach(() => {
  vi.useRealTimers();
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

it("reads an idle handoff on invalidation and polls only until the transition settles", async () => {
  vi.useFakeTimers();
  const previous = "pi:11111111-1111-4111-8111-111111111111";
  const reply = (value: object) =>
    new Response(JSON.stringify({ schema_version: 1, ...value }), {
      headers: { "Content-Type": "application/json" },
    });
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(reply({}))
    .mockResolvedValueOnce(reply({ previous, previous_state: "opening" }))
    .mockResolvedValueOnce(reply({ previous, previous_state: "archived" }));
  let invalidate = () => {};
  const { result } = renderHook(() =>
    useConversationHandoff(
      "pi:22222222-2222-4222-8222-222222222222",
      "synthetic-csrf",
      undefined,
      (recheck) => {
        invalidate = recheck;
        return () => {};
      },
    ),
  );
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => invalidate());
  expect(result.current.previousState).toBe("opening");
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(result.current.previousState).toBe("archived");
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("reads the resolved open successor of an archived source", async () => {
  const successor = "pi:33333333-3333-4333-8333-333333333333";
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      JSON.stringify({
        schema_version: 1,
        ancestors: [],
        transition_state: "archived",
        successor: { agent_id: successor, title: "Third phase" },
      }),
      { headers: { "Content-Type": "application/json" } },
    ),
  );
  const { result } = renderHook(() =>
    useConversationHandoff(
      "pi:11111111-1111-4111-8111-111111111111",
      "synthetic-csrf",
    ),
  );
  await waitFor(() =>
    expect(result.current.successor).toEqual({
      agent_id: successor,
      title: "Third phase",
    }),
  );
});

it("shows the offer title at heading level 2 under the conversation title", () => {
  render(
    <HandoffCard
      id="pi:33333333-3333-4333-8333-333333333333"
      csrf="synthetic-csrf"
      offer={offer("11111111-1111-4111-8111-111111111111")}
      recheck={() => {}}
      onStarted={() => {}}
    />,
  );
  expect(
    screen.getByRole("heading", { level: 2, name: "Next step" }),
  ).toBeTruthy();
  expect(
    screen.getByTestId("handoff-card").querySelectorAll("h3"),
  ).toHaveLength(0);
});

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

it("keeps a pending start's response when a poll hides the same offer", async () => {
  const dest = "44444444-4444-4444-8444-444444444444";
  const first = offer("11111111-1111-4111-8111-111111111111");
  let reply!: (response: Response) => void;
  vi.spyOn(globalThis, "fetch").mockImplementation(
    () =>
      new Promise((resolve) => {
        reply = resolve;
      }),
  );
  const onStarted = vi.fn();
  const props = {
    id: "pi:33333333-3333-4333-8333-333333333333",
    csrf: "synthetic-csrf",
    recheck: () => {},
    onStarted,
  };
  const shown = render(<HandoffCard {...props} offer={first} />);
  fireEvent.click(screen.getByTestId("handoff-start"));
  shown.rerender(<HandoffCard {...props} offer={undefined} />);
  reply(
    new Response(
      JSON.stringify({
        schema_version: 1,
        state: "opening",
        transition: {
          from: props.id.slice(3),
          to: dest,
          key: first.idempotency_key,
          archived: false,
        },
        opening: { title: first.title, prompt: first.prompt },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  await waitFor(() =>
    expect(onStarted).toHaveBeenCalledWith(`pi:${dest}`, first.title),
  );
});
