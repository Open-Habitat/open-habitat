import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { setPersonalLanguage } from "../i18n";
import { NewConversationTools } from "./NewConversationTools";
import { useConversationDraft } from "./useConversationDraft";
import type { WorkspaceQuickChoices } from "./workspaceQuickChoices";
import { allPlaceWorkspaces } from "./workspaceQuickChoicesState";

const workspaces = allPlaceWorkspaces([
  {
    workspace_id: "ws_talous",
    name: "talous",
    display_name: "Talous",
    visibility: "visible",
  },
  { workspace_id: "ws_koti", name: "kotisivu", visibility: "visible" },
  { workspace_id: "ws_mokki", name: "kesamokki", visibility: "visible" },
  { workspace_id: "ws_piilo", name: "piilo", visibility: "hidden" },
]);

const choices: WorkspaceQuickChoices = {
  schema_version: 1,
  list: ["ws_talous", "ws_koti"],
  answered: [],
  quick: ["ws_talous", "ws_koti"],
  default: "ws_talous",
  offer: "ws_mokki",
  usage: {
    ws_talous: { days_used: 9, last_used_days: 0 },
    ws_koti: { days_used: 4, last_used_days: 1 },
  },
};

function Harness({
  onChoose,
  saveList,
  answerOffer,
  workspaceId = "ws_talous",
  quickChoices = choices,
  why = "home",
}: {
  onChoose: (id: string, text: string) => void;
  saveList: (list: string[] | null) => Promise<boolean>;
  answerOffer: (id: string, answer: "add" | "no") => Promise<boolean>;
  workspaceId?: string;
  quickChoices?: WorkspaceQuickChoices;
  why?: "here" | "home" | "usual";
}) {
  const draft = useConversationDraft("person", workspaceId);
  return (
    <div className="ah-conversation-frame">
      <NewConversationTools
        identity="person"
        draft={draft}
        workspaceId={workspaceId}
        why={why}
        workspaces={workspaces}
        choices={quickChoices}
        loading={false}
        saving={false}
        resumed={false}
        keyHint="Alt+N"
        onChoose={onChoose}
        onStartBlank={() => {}}
        saveList={saveList}
        answerOffer={answerOffer}
      />
      <textarea
        data-testid="message-input"
        defaultValue={draft.get()}
        disabled
      />
    </div>
  );
}

beforeAll(() => setPersonalLanguage("fi"));
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("the new conversation place", () => {
  it("shows the workspace, why it is suggested and the buttons; changing carries the text and attachments", () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    let source: ReturnType<typeof useConversationDraft> | undefined;
    function Capture() {
      const draft = useConversationDraft("person", "ws_talous");
      source = draft;
      return (
        <NewConversationTools
          identity="person"
          draft={draft}
          workspaceId="ws_talous"
          why="home"
          workspaces={workspaces}
          choices={choices}
          loading={false}
          saving={false}
          resumed={false}
          keyHint="Alt+N"
          onChoose={onChoose}
          onStartBlank={() => {}}
          saveList={saveList}
          answerOffer={answerOffer}
        />
      );
    }
    render(<Capture />);
    expect(screen.getByTestId("place").textContent).toContain("Talous");
    expect(screen.getByTestId("place").textContent).toContain(
      "Oletus Talous, kun mikään työtila ei ole auki",
    );
    expect(screen.getByTestId("place").textContent).not.toContain("Oletuksesi");
    expect(
      screen.getByTestId("place-ws_talous").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByTestId("place-more").textContent).toContain("Muut 1");
    const bill =
      "[sahkolasku.pdf](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
    act(() => {
      source?.change(`Paljonko sähkö maksoi? ${bill}`);
      // The input updated the draft; the place buttons have not rendered it yet.
      fireEvent.click(screen.getByTestId("place-ws_koti"));
    });
    expect(onChoose).toHaveBeenLastCalledWith(
      "ws_koti",
      `Paljonko sähkö maksoi? ${bill}`,
    );
  });

  it("says one reason and shows by-use before the person has a list", () => {
    render(
      <Harness
        onChoose={vi.fn()}
        saveList={vi.fn().mockResolvedValue(true)}
        answerOffer={vi.fn().mockResolvedValue(true)}
        why="here"
        quickChoices={{ ...choices, list: null }}
      />,
    );
    const place = screen.getByTestId("place");
    expect(place.textContent).toContain("Olit juuri täällä");
    expect(place.textContent).toContain("Napit käytön mukaan");
    expect(place.textContent).not.toContain("Oletus Talous");
    expect(place.querySelector(".ncp-why p")?.textContent).toBe(
      "Olit juuri täällä",
    );
  });

  it("shows the default reason when no list is saved and hides the duplicate line when one is", () => {
    const { unmount } = render(
      <Harness
        onChoose={vi.fn()}
        saveList={vi.fn().mockResolvedValue(true)}
        answerOffer={vi.fn().mockResolvedValue(true)}
        quickChoices={{ ...choices, list: null }}
      />,
    );
    expect(screen.getByTestId("place").textContent).toContain("Oletuksesi");
    expect(screen.getByTestId("place").textContent).toContain(
      "Napit käytön mukaan",
    );
    unmount();
    render(
      <Harness
        onChoose={vi.fn()}
        saveList={vi.fn().mockResolvedValue(true)}
        answerOffer={vi.fn().mockResolvedValue(true)}
      />,
    );
    const place = screen.getByTestId("place");
    expect(place.querySelector(".ncp-why p")?.textContent).toBe("");
    expect(place.textContent).toContain(
      "Oletus Talous, kun mikään työtila ei ole auki",
    );
  });

  it("keeps a workspace row focused when the Uusi… search changes", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames.push(cb);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const flush = () =>
      act(() => {
        for (const go of frames.splice(0)) go(0);
      });
    render(
      <Harness
        onChoose={vi.fn()}
        saveList={vi.fn().mockResolvedValue(true)}
        answerOffer={vi.fn().mockResolvedValue(true)}
      />,
    );
    act(() => {
      fireEvent.click(screen.getByTestId("place-more"));
    });
    flush();
    const dialog = screen.getByRole("dialog");
    const search = within(dialog).getByRole("textbox");
    expect(document.activeElement).toBe(search);
    act(() => {
      fireEvent.change(search, { target: { value: "Talous" } });
    });
    const row = within(dialog).getByRole("option", { selected: true });
    row.focus();
    flush();
    expect(document.activeElement).toBe(row);
  });

  it("answers the offer of a newly common workspace", () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    render(
      <Harness
        onChoose={onChoose}
        saveList={saveList}
        answerOffer={answerOffer}
      />,
    );
    expect(screen.getByTestId("place-offer").textContent).toContain(
      "kesamokki",
    );
    fireEvent.click(screen.getByTestId("place-offer-no"));
    expect(answerOffer).toHaveBeenLastCalledWith("ws_mokki", "no");
  });

  it("edits the list, announces the change and undoes it", async () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    render(
      <Harness
        onChoose={onChoose}
        saveList={saveList}
        answerOffer={answerOffer}
      />,
    );
    fireEvent.click(screen.getByTestId("place-edit"));
    expect(screen.getByText("Omat napit")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByTestId("place-remove-ws_koti"));
    });
    expect(saveList).toHaveBeenLastCalledWith(["ws_talous"]);
    expect(screen.getByText("kotisivu otettiin pois.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByTestId("ncp-undo-list"));
    });
    expect(saveList).toHaveBeenLastCalledWith(["ws_talous", "ws_koti"]);
  });

  it("orders the list with arrows and adds a workspace that is not a button", async () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    render(
      <Harness
        onChoose={onChoose}
        saveList={saveList}
        answerOffer={answerOffer}
      />,
    );
    fireEvent.click(screen.getByTestId("place-edit"));
    const handle = screen.getByRole("button", {
      name: /Siirrä Talous, paikka 1\/2/,
    });
    await act(async () => {
      fireEvent.keyDown(handle, { key: "ArrowDown" });
    });
    expect(saveList).toHaveBeenLastCalledWith(["ws_koti", "ws_talous"]);
    expect(screen.getByText("Talous, paikka 2/2.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByTestId("place-add"));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("option", { name: /kesamokki/ }));
    });
    expect(saveList).toHaveBeenLastCalledWith([
      "ws_koti",
      "ws_talous",
      "ws_mokki",
    ]);
  });

  it("completes a workspace from # at the start of the first message only", () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    let draftSource: ReturnType<typeof useConversationDraft> | undefined;
    function Capture() {
      const draft = useConversationDraft("person", "ws_talous");
      draftSource = draft;
      return (
        <div className="ah-conversation-frame">
          <NewConversationTools
            identity="person"
            draft={draft}
            workspaceId="ws_talous"
            why="home"
            workspaces={workspaces}
            choices={choices}
            loading={false}
            saving={false}
            resumed={false}
            keyHint="Alt+N"
            onChoose={onChoose}
            onStartBlank={() => {}}
            saveList={saveList}
            answerOffer={answerOffer}
          />
          <textarea data-testid="message-input" />
        </div>
      );
    }
    render(<Capture />);
    const field = screen.getByTestId("message-input") as HTMLTextAreaElement;
    act(() => draftSource?.change("#ko Paljonko?"));
    field.value = "#ko Paljonko?";
    field.focus();
    field.setSelectionRange(3, 3);
    fireEvent.input(field);
    expect(screen.getByTestId("hash-list").textContent).toContain("kotisivu");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChoose).toHaveBeenLastCalledWith("ws_koti", "Paljonko?");
  });

  it("keeps a dismissed # workspace as text through the space after its whole name", () => {
    const onChoose = vi.fn();
    const saveList = vi.fn().mockResolvedValue(true);
    const answerOffer = vi.fn().mockResolvedValue(true);
    let draftSource: ReturnType<typeof useConversationDraft> | undefined;
    function Capture() {
      const draft = useConversationDraft("person", "ws_talous");
      draftSource = draft;
      return (
        <div className="ah-conversation-frame">
          <NewConversationTools
            identity="person"
            draft={draft}
            workspaceId="ws_talous"
            why="home"
            workspaces={workspaces}
            choices={choices}
            loading={false}
            saving={false}
            resumed={false}
            keyHint="Alt+N"
            onChoose={onChoose}
            onStartBlank={() => {}}
            saveList={saveList}
            answerOffer={answerOffer}
          />
          <textarea data-testid="message-input" />
        </div>
      );
    }
    render(<Capture />);
    const field = screen.getByTestId("message-input") as HTMLTextAreaElement;
    field.focus();
    act(() => {
      draftSource?.change("#ko");
      field.value = "#ko";
      field.setSelectionRange(3, 3);
      fireEvent.input(field);
    });
    expect(screen.getByTestId("hash-list")).toBeTruthy();
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByTestId("hash-list")).toBeNull();
    act(() => {
      draftSource?.change("#kotisivu");
      field.value = "#kotisivu";
      field.setSelectionRange(9, 9);
      fireEvent.input(field);
    });
    // Escape dismissed that prefix, so continuing the name keeps it hidden.
    expect(screen.queryByTestId("hash-list")).toBeNull();
    act(() => {
      draftSource?.change("#kotisivu ");
      field.value = "#kotisivu ";
      field.setSelectionRange(10, 10);
      fireEvent.input(field);
    });
    expect(onChoose).not.toHaveBeenCalled();
    expect(draftSource?.get()).toBe("#kotisivu ");
  });
});
