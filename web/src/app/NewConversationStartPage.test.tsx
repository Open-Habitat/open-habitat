import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type CommandList,
  readCommands,
  readStartPage,
  type StartPage,
} from "./composerReads";
import { creationGuideOwner, setGuide } from "./goalGuide";
import { NewConversationStartPage } from "./NewConversationStartPage";

vi.mock("./composerReads", () => ({
  readStartPage: vi.fn(),
  readCommands: vi.fn(),
}));

const page: StartPage = {
  title: "Aurinkopolku",
  body: "A short introduction.",
  goals: [
    {
      title: "Plan the work",
      what: "A plan",
      steps: ["Read", "Write"],
      when: "When starting",
      prompt: "Plan the work.\n\n[describe the goal]",
    },
    {
      title: "Fix the fault",
      when: "When something fails",
      prompt: "Fix the fault.",
      skill: "fix",
      start: "immediate",
    },
  ],
};

function props(
  overrides: Partial<Parameters<typeof NewConversationStartPage>[0]> = {},
) {
  return {
    workspaceId: "ws-one",
    identity: "person",
    draft: "",
    onChange: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(readStartPage).mockReset();
  vi.mocked(readCommands).mockReset();
  setGuide(creationGuideOwner("person", "ws-one"), undefined);
  setGuide(creationGuideOwner("person", "ws-two"), undefined);
});

describe("the start page in a new conversation", () => {
  it("shows the authored page and clears it immediately when the workspace changes", async () => {
    let finishOne!: (value: StartPage | null) => void;
    let finishTwo!: (value: StartPage | null) => void;
    vi.mocked(readStartPage).mockImplementation(
      (workspaceId) =>
        new Promise((resolve) => {
          if (workspaceId === "ws-one") finishOne = resolve;
          else finishTwo = resolve;
        }),
    );
    const view = render(<NewConversationStartPage {...props()} />);
    expect(screen.queryByTestId("landing")).toBeNull();
    finishOne(page);
    await waitFor(() =>
      expect(screen.getByTestId("landing-title").textContent).toBe(
        "Aurinkopolku",
      ),
    );
    view.rerender(
      <NewConversationStartPage {...props({ workspaceId: "ws-two" })} />,
    );
    expect(screen.queryByTestId("landing")).toBeNull();
    finishTwo(null);
    await waitFor(() => expect(readStartPage).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId("landing")).toBeNull();
    expect(screen.queryByTestId("start-page-create")).toBeNull();
    // A late reply for the departed workspace changes nothing.
    finishOne(page);
    await Promise.resolve();
    expect(screen.queryByTestId("landing")).toBeNull();
  });

  it("offers retry without blocking when the read fails", async () => {
    vi.mocked(readStartPage).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(readStartPage).mockResolvedValueOnce(page);
    render(<NewConversationStartPage {...props()} />);
    await waitFor(() =>
      expect(screen.getByTestId("new-start-error")).not.toBeNull(),
    );
    fireEvent.click(screen.getByTestId("new-start-retry"));
    await waitFor(() =>
      expect(screen.getByTestId("landing-title").textContent).toBe(
        "Aurinkopolku",
      ),
    );
    expect(readStartPage).toHaveBeenCalledTimes(2);
  });

  it("puts an empty goal into the field for editing and never sends it", async () => {
    vi.mocked(readStartPage).mockResolvedValue(page);
    vi.mocked(readCommands).mockResolvedValue({
      answered_by: "helper",
      commands: [
        {
          name: "skill:fix",
          description: "A general fix skill",
          source: "skill",
          scope: "project",
          terminal_only: false,
        },
      ],
    } satisfies CommandList);
    const onChange = vi.fn();
    render(<NewConversationStartPage {...props({ onChange })} />);
    await waitFor(() =>
      expect(screen.getAllByTestId("starting-goal")).toHaveLength(2),
    );
    fireEvent.click(screen.getAllByTestId("starting-goal")[0]);
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        "Plan the work.\n\n[describe the goal]",
      ),
    );
    // An immediate goal in the page is still only edited here.
    fireEvent.click(screen.getAllByTestId("starting-goal")[1]);
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(
        "/skill:fix Fix the fault.\n\n",
      ),
    );
    expect(readCommands).toHaveBeenCalledTimes(1);
  });

  it("asks before adding to existing text, keeps attachments and cancels on typing", async () => {
    vi.mocked(readStartPage).mockResolvedValue(page);
    const attachment =
      "![kuva](/api/v1/attachments/123e4567-e89b-12d3-a456-426614174000)";
    const draft = `Oma muistiinpano.\n${attachment}`;
    const onChange = vi.fn();
    const view = render(
      <NewConversationStartPage {...props({ draft, onChange })} />,
    );
    await waitFor(() =>
      expect(screen.getByTestId("new-start-line")).not.toBeNull(),
    );
    fireEvent.click(screen.getByTestId("new-start-line"));
    fireEvent.click(screen.getAllByTestId("starting-goal")[0]);
    await waitFor(() =>
      expect(screen.getByTestId("new-start-confirm")).not.toBeNull(),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("new-start-confirm-text").textContent).toBe(
      "Plan the work.\n\n[describe the goal]",
    );
    fireEvent.click(screen.getByTestId("new-start-cancel"));
    expect(screen.queryByTestId("new-start-confirm")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByTestId("starting-goal")[0]);
    await waitFor(() =>
      expect(screen.getByTestId("new-start-append")).not.toBeNull(),
    );
    fireEvent.click(screen.getByTestId("new-start-append"));
    expect(onChange).toHaveBeenCalledWith(
      `Oma muistiinpano.\n\nPlan the work.\n\n[describe the goal]\n${attachment}`,
    );

    view.rerender(<NewConversationStartPage {...props({ draft, onChange })} />);
    fireEvent.click(screen.getAllByTestId("starting-goal")[0]);
    await waitFor(() =>
      expect(screen.getByTestId("new-start-confirm")).not.toBeNull(),
    );
    view.rerender(
      <NewConversationStartPage
        {...props({ draft: `${draft} Lisää `, onChange })}
      />,
    );
    await waitFor(() =>
      expect(screen.queryByTestId("new-start-confirm")).toBeNull(),
    );
  });

  it("folds behind a line while writing and returns when the field is emptied", async () => {
    vi.mocked(readStartPage).mockResolvedValue(page);
    const view = render(<NewConversationStartPage {...props()} />);
    await waitFor(() => expect(screen.getByTestId("landing")).not.toBeNull());
    expect(screen.queryByTestId("new-start-line")).toBeNull();
    view.rerender(
      <NewConversationStartPage {...props({ draft: "Kirjoitan" })} />,
    );
    expect(screen.queryByTestId("landing")).toBeNull();
    expect(
      screen.getByTestId("new-start-line").getAttribute("aria-expanded"),
    ).toBe("false");
    fireEvent.click(screen.getByTestId("new-start-line"));
    expect(screen.getByTestId("landing")).not.toBeNull();
    expect(
      screen.getByTestId("new-start-line").getAttribute("aria-expanded"),
    ).toBe("true");
    // Writing again folds it again.
    view.rerender(
      <NewConversationStartPage {...props({ draft: "Kirjoitan lisää" })} />,
    );
    expect(screen.queryByTestId("landing")).toBeNull();
    view.rerender(<NewConversationStartPage {...props({ draft: "" })} />);
    expect(screen.getByTestId("landing")).not.toBeNull();
    expect(screen.queryByTestId("new-start-line")).toBeNull();
  });

  it("shows a skill-check failure without changing the field", async () => {
    vi.mocked(readStartPage).mockResolvedValue(page);
    vi.mocked(readCommands).mockRejectedValue(new Error("offline"));
    const onChange = vi.fn();
    render(<NewConversationStartPage {...props({ onChange })} />);
    await waitFor(() =>
      expect(screen.getAllByTestId("starting-goal")).toHaveLength(2),
    );
    fireEvent.click(screen.getAllByTestId("starting-goal")[1]);
    await waitFor(() =>
      expect(screen.getByTestId("new-start-skill-error")).not.toBeNull(),
    );
    expect(onChange).not.toHaveBeenCalled();
  });
});
