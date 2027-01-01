import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { AgentMessageContext, SentAgentMessageRow } from "./AgentMessage";
import { SharedViewer } from "./Multiplayer";

const message = {
  messageId: "message-id",
  peerId: "pi:example",
  peerTitle: "Example conversation",
  peerWorkspace: "ws_example",
  state: "pending",
  delivery: "send",
  text: "**First line.**\n\nSecond paragraph.",
  quote: { message_id: "quoted-id", excerpt: "Quoted message …" },
} as const;

it("opens the Markdown and quote without taking the destination link", async () => {
  const onJump = vi.fn();
  render(
    <MemoryRouter>
      <AgentMessageContext.Provider value={{ peer: () => undefined, onJump }}>
        <SentAgentMessageRow {...message} />
      </AgentMessageContext.Provider>
    </MemoryRouter>,
  );
  const toggle = screen.getByRole("button", { name: "Lähetti viestin" });
  const link = screen.getByRole("link", { name: "Example conversation" });
  expect(toggle.contains(link)).toBe(false);
  expect(link.getAttribute("href")).toBe(
    "/workspaces/ws_example?conversation=pi:example&message=message-id",
  );
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.getByText("First line.").tagName).toBe("SPAN");
  expect(screen.queryByText("Second paragraph.")).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect((await screen.findByText("First line.")).tagName).toBe("STRONG");
  expect(screen.getByText("Second paragraph.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Lainaus/ }));
  expect(onJump).toHaveBeenCalledWith("quoted-id");
  fireEvent.click(toggle);
  expect(screen.queryByText("Second paragraph.")).toBeNull();
});

it.each([
  ["pending", "send", "sent"],
  ["pending", "steer", "sent"],
  ["pending", "follow-up", "queued"],
  ["held", "follow-up", "held"],
] as const)("shows the receipt for %s / %s", (state, delivery, status) => {
  render(
    <MemoryRouter>
      <SentAgentMessageRow {...message} state={state} delivery={delivery} />
    </MemoryRouter>,
  );
  expect(screen.getByTestId("agent-sent-state").dataset.status).toBe(status);
});

it("marks only the withdrawn recipient and message, without a dead message link", () => {
  render(
    <MemoryRouter>
      <AgentMessageContext.Provider
        value={{
          peer: () => undefined,
          onJump: vi.fn(),
          isWithdrawn: (to, id) =>
            to === message.peerId && id === message.messageId,
        }}
      >
        <SentAgentMessageRow {...message} state="held" />
        <SentAgentMessageRow {...message} peerId="pi:another" state="held" />
      </AgentMessageContext.Provider>
    </MemoryRouter>,
  );
  expect(
    screen.getAllByTestId("agent-sent-state").map((el) => el.dataset.status),
  ).toEqual(["withdrawn", "held"]);
  expect(screen.getByText("Peruttu")).toBeTruthy();
  expect(screen.getAllByRole("link")).toHaveLength(1);
});

it("does not show the destination title or route to a shared viewer", () => {
  render(
    <MemoryRouter>
      <SharedViewer.Provider
        value={{
          subject: "guest",
          owner: "owner",
          share: "share",
          agentId: "pi:example",
          revision: "revision",
        }}
      >
        <SentAgentMessageRow {...message} />
      </SharedViewer.Provider>
    </MemoryRouter>,
  );
  expect(screen.getByTestId("agent-sent-peer").textContent).toBe(
    "Omistajan toinen keskustelu",
  );
  expect(screen.queryByText("Example conversation")).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});
