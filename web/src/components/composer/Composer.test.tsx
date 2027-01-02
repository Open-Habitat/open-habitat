import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { useLayoutEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadAttachment } from "../../app/attachments";
import type { CommandList, FileList, FileTree } from "../../app/composerReads";
import { Composer, type ComposerSources } from "./Composer";
import {
  caretToken,
  fileInsertion,
  fuzzyScore,
  shellCommand,
  shellExcluded,
  withLeadingCommand,
} from "./completion";

vi.mock("../../app/attachments", async (actual) => ({
  ...(await actual<typeof import("../../app/attachments")>()),
  uploadAttachment: vi.fn(),
}));

const noop = () => {};
const base = {
  activity: "idle" as const,
  selectedWorkingMode: "steer" as const,
  onChange: noop,
  onSendNow: noop,
  onSteer: noop,
  onFollowUp: noop,
  onModeChange: noop,
};
const field = (view: ReturnType<typeof render>) =>
  view.getByRole("textbox") as HTMLTextAreaElement;

describe("composer text rules", () => {
  it("opens `/` only at a word start and `@` anywhere, never inside a shell command", () => {
    expect(caretToken("/rev", 4)).toMatchObject({
      kind: "cmd",
      query: "rev",
      atStart: true,
    });
    expect(caretToken("katso /rev", 10)).toMatchObject({
      kind: "cmd",
      atStart: false,
    });
    // A path closes the list: the second slash is not a name character.
    expect(caretToken("/tmp/notes.md", 13)).toBeNull();
    expect(caretToken("lue @scr", 8)).toMatchObject({
      kind: "file",
      query: "scr",
      start: 4,
    });
    expect(caretToken("a/b", 3)).toBeNull();
    expect(caretToken("!git diff @x", 12)).toBeNull();
  });
  it("reads `!` and `!!` as Pi's TUI does", () => {
    expect(shellCommand("!  make serve ")).toBe("make serve");
    expect(shellExcluded("!!ls")).toBe(true);
    expect(shellExcluded("!ls")).toBe(false);
    expect(shellCommand("!!ls")).toBe("ls");
  });
  it("quotes paths for a shell and marks them with @ in a message", () => {
    expect(fileInsertion(["a b.md", "c.md"], true)).toBe("'a b.md' c.md ");
    expect(fileInsertion(["it's.md"], true)).toBe(`'it'\\''s.md' `);
    expect(fileInsertion(["docs/x.md"], false)).toBe("@docs/x.md ");
  });
  it("puts a chosen command at the start, replacing one already there", () => {
    expect(withLeadingCommand("/review korjaa", "skill:git-commit")).toEqual({
      start: 0,
      end: 8,
      insert: "/skill:git-commit ",
    });
    expect(withLeadingCommand("korjaa", "review")).toEqual({
      start: 0,
      end: 0,
      insert: "/review ",
    });
  });
  it("ranks substring and word-start matches above scattered ones", () => {
    expect(fuzzyScore("scripts/status_rows.py", "status")).toBeGreaterThan(
      fuzzyScore("tests/sat_tau_us.py", "status"),
    );
    expect(fuzzyScore("README.md", "zz")).toBe(0);
  });
});

describe("queued attachments", () => {
  it.each(["steering", "followUp"] as const)(
    "renders %s text, image and file without exposing reference syntax",
    (kind) => {
      const image = "/api/v1/attachments/11111111-1111-1111-1111-111111111111";
      const file = "/api/v1/attachments/22222222-2222-2222-2222-222222222222";
      const view = render(
        <Composer
          {...base}
          value=""
          activity="working"
          queue={{
            steering: [],
            followUp: [],
            [kind]: [`Test\n![screen.png](${image})\n[notes.txt](${file})`],
          }}
        />,
      );
      const queue = view.getByTestId("composer-queue");
      expect(queue.textContent).toContain("Test");
      expect(queue.textContent).toContain("notes.txt");
      expect(queue.textContent).not.toContain("/api/v1/attachments/");
      expect(queue.querySelector("img")?.getAttribute("src")).toBe(
        `${image}/thumbnail`,
      );
      expect(
        queue.querySelectorAll('[data-testid="attachment-chip"]'),
      ).toHaveLength(2);
      expect(
        queue.querySelector('[data-testid="attachment-remove"]'),
      ).toBeNull();
      const open = queue.querySelector('[data-testid="attachment-open"]');
      if (!open) throw new Error("missing attachment control");
      fireEvent.click(open);
      expect(view.getByTestId("attachment-preview")).toBeTruthy();
    },
  );
});

describe("composer keys and controls", () => {
  it("sends with Enter, steers while Pi works, and Alt+Enter goes once the other way", () => {
    const now = vi.fn();
    const steer = vi.fn();
    const follow = vi.fn();
    const props = {
      ...base,
      value: "Ohje",
      onSendNow: now,
      onSteer: steer,
      onFollowUp: follow,
    };
    const view = render(<Composer {...props} />);
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(now).toHaveBeenCalledTimes(1);
    view.rerender(<Composer {...props} activity="working" />);
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(steer).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(field(view), { key: "Enter", altKey: true });
    expect(follow).toHaveBeenCalledTimes(1);
    // Shift+Enter is a new line, and IME composition owns Enter.
    fireEvent.keyDown(field(view), { key: "Enter", shiftKey: true });
    fireEvent.keyDown(field(view), { key: "Enter", isComposing: true });
    expect(steer).toHaveBeenCalledTimes(1);
  });
  it("swaps the working mode from its chip", () => {
    const mode = vi.fn();
    const view = render(
      <Composer
        {...base}
        value="x"
        activity="working"
        selectedWorkingMode="follow_up"
        onModeChange={mode}
      />,
    );
    view.getByTestId("composer-mode").click();
    expect(mode).toHaveBeenCalledWith("steer");
    expect(view.getByTestId("send")).toBeTruthy();
  });
  it("stops Pi first with Esc and Stop, then a running command", () => {
    const pi = vi.fn();
    const cmd = vi.fn();
    const shell = {
      workspaceLabel: "~/src/x",
      running: {
        command: "make serve",
        excludeFromContext: false,
        state: "running" as const,
        startedAt: Date.now(),
      },
      onRun: noop,
      onStop: cmd,
    };
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        onInterrupt={pi}
        shell={shell}
      />,
    );
    fireEvent.keyDown(field(view), { key: "Escape" });
    expect(pi).toHaveBeenCalledTimes(1);
    view.getByTestId("composer-stop").click();
    expect(pi).toHaveBeenCalledTimes(2);
    view.rerender(
      <Composer {...base} value="" activity="idle" shell={shell} />,
    );
    fireEvent.keyDown(field(view), { key: "Escape" });
    expect(cmd).toHaveBeenCalledTimes(1);
    expect(view.getByTestId("composer-stop")).toBeTruthy();
    expect(pi).toHaveBeenCalledTimes(2);
  });
  it("keeps Stop through a pending first turn and stops it once on a press", () => {
    const stop = vi.fn();
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        turnPending
        onStopPending={stop}
      />,
    );
    const button = view.getByTestId("composer-stop");
    expect(button.getAttribute("data-stop-target")).toBe("agent");
    expect(button).not.toHaveProperty("disabled", true);
    button.click();
    expect(stop).toHaveBeenCalledTimes(1);
    view.rerender(
      <Composer
        {...base}
        value=""
        activity="working"
        turnPending
        recheckingStop="agent"
        onStopPending={stop}
      />,
    );
    const rechecking = view.getByTestId("composer-stop");
    expect(rechecking.getAttribute("aria-disabled")).toBe("true");
    rechecking.click();
    expect(stop).toHaveBeenCalledTimes(1);
    view.rerender(
      <Composer
        {...base}
        value=""
        activity="idle"
        turnPending
        onStopPending={stop}
      />,
    );
    const waiting = view.getByTestId("composer-stop");
    expect(waiting.getAttribute("data-stop-target")).toBe("unsent");
    waiting.click();
    expect(stop).toHaveBeenCalledTimes(2);
  });
  it("runs `!` and `!!` instead of sending and refuses a second command", () => {
    const run = vi.fn();
    const send = vi.fn();
    const shell = { workspaceLabel: "~/src/x", onRun: run, onStop: noop };
    const view = render(
      <Composer
        {...base}
        value="!!git status"
        onSendNow={send}
        shell={shell}
      />,
    );
    expect(view.getByTestId("send")).toBeTruthy();

    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(run).toHaveBeenCalledWith("git status", true);
    expect(send).not.toHaveBeenCalled();
    view.rerender(
      <Composer
        {...base}
        value="!ls"
        onSendNow={send}
        shell={{
          ...shell,
          running: {
            command: "make serve",
            excludeFromContext: false,
            state: "running",
          },
        }}
      />,
    );
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(run).toHaveBeenCalledTimes(1);
    expect(view.getByRole("status")).toBeTruthy();
  });
  it("keeps the side question literal: no shell, browser command or acting completion", async () => {
    const send = vi.fn();
    const shellRun = vi.fn();
    const actionRun = vi.fn();
    const src = {
      ...sources(),
      browserActions: [
        { name: "compact", description: "Compact", run: actionRun },
      ],
    };
    const shell = {
      workspaceLabel: "~/src/x",
      onRun: shellRun,
      onStop: noop,
    };
    const view = render(
      <Composer
        {...base}
        value="!touch side-probe"
        sideAsking
        shell={shell}
        sources={src}
        onSendNow={send}
      />,
    );
    expect(view.queryByTestId("command-mode")).toBeNull();
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(shellRun).not.toHaveBeenCalled();
    expect(send).toHaveBeenLastCalledWith("!touch side-probe");

    view.rerender(
      <Composer
        {...base}
        value="/compact now"
        sideAsking
        shell={shell}
        sources={src}
        onSendNow={send}
      />,
    );
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(actionRun).not.toHaveBeenCalled();
    expect(send).toHaveBeenLastCalledWith("/compact now");

    view.rerender(
      <Composer
        {...base}
        value="/"
        sideAsking
        shell={shell}
        sources={src}
        onSendNow={send}
      />,
    );
    const input = field(view);
    input.focus();
    fireEvent.change(input, {
      target: { value: "/comp", selectionStart: 5, selectionEnd: 5 },
    });
    await act(async () => {});
    expect(view.queryByRole("listbox")).toBeNull();
    expect(view.queryByTestId("composer-command-compact")).toBeNull();
  });
  it("keeps pending interruption visible, blocks repeat stops and preserves the draft until host confirmation", () => {
    const stop = vi.fn();
    const shell = {
      workspaceLabel: "test",
      running: {
        command: "make serve",
        excludeFromContext: false,
        state: "running" as const,
      },
      onRun: noop,
      onStop: stop,
      stopState: "pending" as const,
    };
    const view = render(<Composer {...base} value="!ls" shell={shell} />);
    expect(view.getByTestId("composer-stop")).toHaveProperty("disabled", true);
    view.getByTestId("composer-stop").click();
    fireEvent.keyDown(field(view), { key: "Escape" });
    expect(stop).not.toHaveBeenCalled();
    expect(field(view).value).toBe("!ls");
    view.rerender(
      <Composer
        {...base}
        value="!ls"
        shell={{ ...shell, stopState: "uncertain" }}
      />,
    );
    expect(view.getByTestId("composer-stop")).toHaveProperty("disabled", true);
    view.rerender(
      <Composer
        {...base}
        value="!ls"
        shell={{ ...shell, running: undefined, stopState: undefined }}
      />,
    );
    expect(view.queryByRole("status")).toBeNull();
  });
  it("lets a refused agent stop be tried again, by Stop and by Esc, but not a pending one", () => {
    const interrupt = vi.fn();
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        onInterrupt={interrupt}
        stopState="pending"
      />,
    );
    view.getByTestId("composer-stop").click();
    fireEvent.keyDown(field(view), { key: "Escape" });
    expect(interrupt).not.toHaveBeenCalled();
    view.rerender(
      <Composer
        {...base}
        value=""
        activity="working"
        onInterrupt={interrupt}
        stopState="rejected"
      />,
    );
    view.getByTestId("composer-stop").click();
    fireEvent.keyDown(field(view), { key: "Escape" });
    expect(interrupt).toHaveBeenCalledTimes(2);
  });
  it("names the open question above a queued answer, unless the text repeats", () => {
    const questions = new Map([
      ["Keep the backups", "May I delete the old backups?"],
    ]);
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        queue={{ steering: [], followUp: ["Keep the backups"] }}
        queueQuestions={questions}
      />,
    );
    const card = view.getByTestId("composer-queue");
    expect(card.textContent).toContain("May I delete the old backups?");
    expect(card.textContent).toContain("Keep the backups");
    view.rerender(
      <Composer
        {...base}
        value=""
        activity="working"
        queue={{
          steering: [],
          followUp: ["Keep the backups", "Keep the backups"],
        }}
        queueQuestions={questions}
      />,
    );
    expect(card.textContent).not.toContain("May I delete the old backups?");
  });
  it("shows Pi's queue as a card and restores it from one button; an unknown queue is never zero", () => {
    const restore = vi.fn();
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        queue={{ steering: ["Älä muuta testejä"], followUp: ["Aja testit"] }}
        onRestoreQueue={restore}
      />,
    );
    const card = view.getByTestId("composer-queue");
    expect(card.textContent).toContain("Älä muuta testejä");
    expect(card.textContent).toContain("Aja testit");

    view.getByTestId("composer-restore-queue").click();
    expect(restore).toHaveBeenCalledTimes(1);
    view.rerender(
      <Composer {...base} value="" activity="working" queueKnown={false} />,
    );
    expect(
      view.getByTestId("composer-queue").querySelector(".ah-cq-n"),
    ).toBeNull();
    expect(view.queryByTestId("composer-restore-queue")).toBeNull();
  });
  it("marks only Pi's own steering as undelivered after settlement", () => {
    const queue = {
      steering: ["Jonoon jäänyt", "Kuittausta odottava"],
      followUp: ["Työn jälkeen"],
    };
    const props = { ...base, value: "", queue, stuckSteeringCount: 1 };
    const view = render(<Composer {...props} activity="idle" />);
    const [stuck, optimistic, followUp] = view.getAllByRole("listitem");
    expect(stuck.textContent).toContain("Ei vielä agentilla");
    expect(stuck.textContent).toContain("Palauta viesti kenttään");
    expect(stuck.textContent).not.toContain("seuraavassa välivaiheessa");
    expect(optimistic.textContent).not.toContain("Ei vielä agentilla");
    expect(followUp.textContent).not.toContain("Ei vielä agentilla");
    view.rerender(<Composer {...props} activity="working" />);
    expect(stuck.textContent).toContain("seuraavassa välivaiheessa");
  });
  it("keeps an empty or unavailable send from sending, says why, and keeps a rejected draft visible", () => {
    const send = vi.fn();
    const view = render(<Composer {...base} value="" onSendNow={send} />);
    view.getByTestId("send").click();
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(view.queryByTestId("composer-notice")).toBeNull();
    view.rerender(
      <Composer
        {...base}
        value="Säilyy"
        sendState="rejected"
        availability={{ state: "disabled", reason: "Yhteys katkesi." }}
        onSendNow={send}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    expect(send).not.toHaveBeenCalled();
    expect(field(view).value).toBe("Säilyy");
    // A refused send is not silent.
    view.getByTestId("composer-notice");
    // A view that keeps what it cannot send yet takes the send itself.
    view.rerender(
      <Composer
        {...base}
        value="Säilyy"
        sendState="pending"
        sendWhenReady
        availability={{ state: "unknown", reason: "Ladataan." }}
        onSendNow={send}
      />,
    );
    fireEvent.keyDown(field(view), { key: "Enter" });
    expect(send).toHaveBeenCalledWith("Säilyy");
  });
});

describe("composer refusal notice", () => {
  it("ends once the view can take messages again", () => {
    const send = vi.fn();
    const view = render(
      <Composer
        {...base}
        value="Säilyy"
        availability={{ state: "disabled", reason: "Yhteys katkesi." }}
        onSendNow={send}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    view.getByTestId("composer-notice");
    // The connection is back: a warning about the earlier refusal would only
    // be read as a fault of the enabled composer.
    view.rerender(
      <Composer
        {...base}
        value="Säilyy"
        availability={{ state: "enabled" }}
        onSendNow={send}
      />,
    );
    expect(view.queryByTestId("composer-notice")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});

const commands: CommandList = {
  answered_by: "helper",
  commands: [
    {
      name: "review",
      description: "Review the diff",
      source: "prompt",
      scope: "user",
      terminal_only: false,
    },
    {
      name: "mcp",
      description: "Manage MCP servers",
      source: "extension",
      scope: "builtin",
      terminal_only: false,
    },
    {
      name: "llama",
      description: "Manage llama.cpp router models",
      source: "extension",
      scope: "builtin",
      terminal_only: true,
    },
  ],
};
const files: FileList = {
  files: [
    { path: "scripts/status_rows.py", git: "modified" },
    { path: "README.md" },
  ],
  matched: 2,
  truncated: false,
};
function sources(): ComposerSources {
  return {
    commands: vi.fn(async () => commands),
    files: vi.fn(async (q: string) => ({
      ...files,
      files: files.files.filter((f) => fuzzyScore(f.path, q) > 0),
    })),
    workspaceName: "aurinkokello",
  };
}

function Controlled({
  initial,
  src,
}: {
  initial: string;
  src: ComposerSources;
}) {
  const [value, setValue] = useState(initial);
  return <Composer {...base} value={value} onChange={setValue} sources={src} />;
}

describe("prompt recall", () => {
  const prompts = [
    { key: "old", text: "Older prompt" },
    { key: "new", text: "Newer prompt\nSecond line" },
  ];
  const readPrompt = (from: string | undefined, direction: -1 | 1) =>
    prompts[
      (from ? prompts.findIndex((p) => p.key === from) : prompts.length) +
        direction
    ];
  const up = (el: HTMLTextAreaElement) =>
    fireEvent.keyDown(el, { key: "ArrowUp" });
  const down = (el: HTMLTextAreaElement) =>
    fireEvent.keyDown(el, { key: "ArrowDown" });

  it("walks backward and forward at the start without writing the draft", () => {
    const change = vi.fn();
    const attachment =
      "[draft.txt](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
    const view = render(
      <Composer
        {...base}
        value={attachment}
        onChange={change}
        readPrompt={readPrompt}
      />,
    );
    const el = field(view);
    expect(up(el)).toBe(false);
    expect(el.value).toBe(prompts[1].text);
    expect(el.selectionStart).toBe(0);
    el.setSelectionRange(1, 1);
    expect(up(el)).toBe(true);
    expect(down(el)).toBe(true);
    expect(el.value).toBe(prompts[1].text);
    el.setSelectionRange(0, 4);
    expect(up(el)).toBe(true);
    el.setSelectionRange(0, 0);
    expect(fireEvent.keyDown(el, { key: "ArrowUp", shiftKey: true })).toBe(
      true,
    );
    expect(fireEvent.keyDown(el, { key: "ArrowUp", isComposing: true })).toBe(
      true,
    );
    up(el);
    up(el);
    expect(el.value).toBe(prompts[0].text);
    down(el);
    expect(el.value).toBe(prompts[1].text);
    down(el);
    expect(el.value).toBe("");
    expect(down(el)).toBe(true);
    expect(view.getByText("draft.txt")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
  });

  it("makes an edit the new draft, and leaves arrows alone in that draft", () => {
    function Draft() {
      const [value, setValue] = useState("");
      return (
        <Composer
          {...base}
          value={value}
          onChange={setValue}
          readPrompt={readPrompt}
        />
      );
    }
    const el = field(render(<Draft />));
    up(el);
    fireEvent.change(el, { target: { value: "Edited\nDraft" } });
    el.setSelectionRange(0, 0);
    expect(up(el)).toBe(true);
    expect(down(el)).toBe(true);
    expect(el.value).toBe("Edited\nDraft");
    fireEvent.change(el, { target: { value: "" } });
    up(el);
    expect(el.value).toBe(prompts[1].text);
  });

  it("gives an open slash list the arrows, even at the recall edge", async () => {
    const read = vi.fn(() => ({ key: "slash", text: "/" }));
    const src = sources();
    const view = render(
      <Composer {...base} value="" readPrompt={read} sources={src} />,
    );
    const el = field(view);
    up(el);
    el.setSelectionRange(1, 1);
    fireEvent.click(el);
    await waitFor(() =>
      expect(el.getAttribute("aria-activedescendant")).toBeTruthy(),
    );
    const before = el.getAttribute("aria-activedescendant");
    el.setSelectionRange(0, 0);
    up(el);
    expect(el.getAttribute("aria-activedescendant")).not.toBe(before);
    expect(el.value).toBe("/");
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("sends the recalled prompt rather than the underlying draft", () => {
    const send = vi.fn();
    const el = field(
      render(
        <Composer
          {...base}
          value=""
          onSendNow={send}
          readPrompt={readPrompt}
        />,
      ),
    );
    up(el);
    fireEvent.keyDown(el, { key: "Enter" });
    expect(send).toHaveBeenCalledExactlyOnceWith(prompts[1].text);
  });

  it("takes a waiting queue back with the card's action instead of recalling history", async () => {
    const restore = vi.fn();
    const read = vi.fn(readPrompt);
    const props = {
      ...base,
      value: "",
      activity: "working" as const,
      queue: { steering: ["Ohje"], followUp: ["Jatko"] },
      onRestoreQueue: restore,
      readPrompt: read,
    };
    const view = render(<Composer {...props} />);
    const el = field(view);
    expect(up(el)).toBe(false);
    expect(restore).toHaveBeenCalledTimes(1);
    expect(read).not.toHaveBeenCalled();
    expect(el.value).toBe("");
    // Arrow down is not the restore gesture.
    expect(down(el)).toBe(true);
    expect(restore).toHaveBeenCalledTimes(1);
    // With a draft, an open list, a modifier or composition, nothing changes.
    view.rerender(<Composer {...props} value="Oma luonnos" />);
    up(field(view));
    expect(restore).toHaveBeenCalledTimes(1);
    view.rerender(<Composer {...props} value="" />);
    const fieldEl = field(view);
    expect(fireEvent.keyDown(fieldEl, { key: "ArrowUp", shiftKey: true })).toBe(
      true,
    );
    expect(
      fireEvent.keyDown(fieldEl, { key: "ArrowUp", isComposing: true }),
    ).toBe(true);
    expect(restore).toHaveBeenCalledTimes(1);
    const src = sources();
    view.rerender(<Composer {...props} value="" sources={src} />);
    fireEvent.click(view.getByTestId("command-palette"));
    await waitFor(() => expect(view.getByRole("listbox")).toBeTruthy());
    up(field(view));
    expect(restore).toHaveBeenCalledTimes(1);
    // The card and the key share the one action.
    view.rerender(<Composer {...props} value="" />);
    view.getByTestId("composer-restore-queue").click();
    expect(restore).toHaveBeenCalledTimes(2);
  });

  it("takes the disabled or in-flight restore once and never falls back to history", async () => {
    let finish!: () => void;
    const restore = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const read = vi.fn(readPrompt);
    const props = {
      ...base,
      value: "",
      activity: "working" as const,
      queue: { steering: [], followUp: ["Jatko"] },
      onRestoreQueue: restore,
      readPrompt: read,
    };
    const view = render(
      <Composer
        {...props}
        restoreAvailability={{ state: "disabled", reason: "Odota." }}
      />,
    );
    up(field(view));
    expect(restore).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    view.rerender(<Composer {...props} />);
    const el = field(view);
    up(el);
    up(el);
    expect(restore).toHaveBeenCalledTimes(1);
    expect(read).not.toHaveBeenCalled();
    // Even if the queue is still drawn while the write is answered, a press
    // neither repeats it nor recalls a copy.
    view.rerender(<Composer {...props} />);
    up(field(view));
    expect(restore).toHaveBeenCalledTimes(1);
    expect(read).not.toHaveBeenCalled();
    await act(async () => finish());
    up(field(view));
    expect(restore).toHaveBeenCalledTimes(2);
    expect(read).not.toHaveBeenCalled();
  });

  it("does not recall history in place of a disabled queue restore", () => {
    const read = vi.fn(readPrompt);
    const view = render(
      <Composer
        {...base}
        value=""
        activity="working"
        queue={{ steering: ["Ohje"], followUp: [] }}
        onRestoreQueue={undefined}
        readPrompt={read}
      />,
    );
    expect(up(field(view))).toBe(false);
    expect(read).not.toHaveBeenCalled();
    view.rerender(<Composer {...base} value="" readPrompt={read} />);
    expect(up(field(view))).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe("composer built-ins and unmatched commands", () => {
  it("lists browser actions alongside native commands and runs a selected action", async () => {
    const run = vi.fn();
    const src = {
      ...sources(),
      browserActions: [{ name: "compact", description: "Compact", run }],
    };
    const view = render(<Controlled initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, { target: { value: "/", selectionStart: 1 } });
    await waitFor(() =>
      expect(view.getByTestId("composer-command-review")).toBeTruthy(),
    );
    expect(view.getByTestId("composer-command-compact")).toBeTruthy();
    fireEvent.change(el, { target: { value: "/compact", selectionStart: 8 } });
    fireEvent.keyDown(el, { key: "Enter" });
    expect(run).toHaveBeenCalledWith("");
    expect(field(view).value).toBe("");
  });

  it.each(["/zzz", "/settings", "/compact"])(
    "leaves unmatched %s editable and sends it as text",
    async (value) => {
      const send = vi.fn();
      const src = sources();
      const view = render(
        <Composer {...base} value={value} sources={src} onSendNow={send} />,
      );
      const el = field(view);
      el.setSelectionRange(value.length, value.length);
      fireEvent.click(el);
      await waitFor(() => expect(src.commands).toHaveBeenCalled());
      await act(async () => {});
      expect(el.getAttribute("aria-activedescendant")).toBeNull();
      expect(fireEvent.keyDown(el, { key: "ArrowDown" })).toBe(true);
      expect(fireEvent.keyDown(el, { key: "Tab" })).toBe(true);
      await act(async () => {
        fireEvent.keyDown(el, { key: "Enter" });
      });
      expect(send).toHaveBeenCalledWith(value);
    },
  );

  it("Send routes an exact built-in without a second catalog read or a prompt", async () => {
    const run = vi.fn();
    const send = vi.fn();
    const change = vi.fn();
    const src = {
      ...sources(),
      browserActions: [
        {
          name: "compact",
          description: "Compact",
          acceptsArguments: true,
          run,
        },
      ],
    };
    const view = render(
      <Composer
        {...base}
        value="/compact keep tests"
        sources={src}
        onSendNow={send}
        onChange={change}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    expect(run).toHaveBeenCalledWith("keep tests");
    expect(change).toHaveBeenCalledWith("");
    expect(send).not.toHaveBeenCalled();
    expect(src.commands).toHaveBeenCalledTimes(1); // only the warm-up read
    await act(async () => {});
  });

  it("keeps invalid action arguments in the draft without sending or running", () => {
    const run = vi.fn();
    const send = vi.fn();
    const change = vi.fn();
    const src = {
      ...sources(),
      browserActions: [
        {
          name: "compact",
          description: "Compact",
          acceptsArguments: true,
          validateArguments: () => "Shorten the instructions",
          run,
        },
      ],
    };
    const view = render(
      <Composer
        {...base}
        value="/compact long instructions"
        sources={src}
        onSendNow={send}
        onChange={change}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    expect(run).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
    expect(view.getByText("Shorten the instructions")).toBeTruthy();
  });

  it("keeps a refused built-in in the field and explains why", async () => {
    const run = vi.fn();
    const src = {
      ...sources(),
      browserActions: [
        {
          name: "compact",
          description: "Compact",
          run,
          availability: {
            state: "disabled" as const,
            reason: "Wait for the turn",
          },
        },
      ],
    };
    const view = render(<Controlled initial="/compact" src={src} />);
    const el = field(view);
    el.setSelectionRange(8, 8);
    fireEvent.click(el);
    await waitFor(() =>
      expect(view.getByTestId("composer-command-compact")).toBeTruthy(),
    );
    fireEvent.keyDown(el, { key: "Enter" });
    expect(run).not.toHaveBeenCalled();
    expect(el.value).toBe("/compact");
    expect(view.getByText("Wait for the turn")).toBeTruthy();
  });
});

describe("composer lists", () => {
  it("completes `/` at the caret without offering terminal-only commands", async () => {
    const src = sources();
    const view = render(<Controlled initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, {
      target: { value: "/", selectionStart: 1, selectionEnd: 1 },
    });
    await waitFor(() =>
      expect(view.getByTestId("composer-command-review")).toBeTruthy(),
    );
    expect(
      view.getByTestId("composer-command-mcp").getAttribute("aria-disabled"),
    ).toBeNull();
    expect(view.queryByTestId("composer-command-llama")).toBeNull();
    fireEvent.change(el, {
      target: { value: "/llama", selectionStart: 6, selectionEnd: 6 },
    });
    expect(view.queryByTestId("composer-command-llama")).toBeNull();
    // Filtering an unavailable command must not let Enter pick a hidden row.
    expect(el.getAttribute("aria-activedescendant")).toBeNull();
    fireEvent.change(el, {
      target: { value: "/rev", selectionStart: 4, selectionEnd: 4 },
    });
    await waitFor(() =>
      expect(view.getByTestId("composer-command-review")).toBeTruthy(),
    );
    expect(src.commands).toHaveBeenCalledTimes(1);
    expect(el.getAttribute("aria-activedescendant")).toBeTruthy();
    await act(async () => {
      fireEvent.keyDown(el, { key: "Enter" });
    });
    await waitFor(() => expect(field(view).value).toBe("/review "));
  });
  it("leaves a mid-line `/` unselected so Enter still sends the text", async () => {
    const send = vi.fn();
    const src = sources();
    const view = render(
      <Composer {...base} value="katso /re" onSendNow={send} sources={src} />,
    );
    const el = field(view);
    el.setSelectionRange(9, 9);
    fireEvent.click(el);
    await waitFor(() => expect(view.getByRole("listbox")).toBeTruthy());
    expect(el.getAttribute("aria-activedescendant")).toBeNull();
    fireEvent.keyDown(el, { key: "Enter" });
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("asks the workspace for files as `@` is typed and closes with Esc keeping the text", async () => {
    const src = sources();
    const view = render(<Controlled initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, {
      target: { value: "@status", selectionStart: 7, selectionEnd: 7 },
    });
    await waitFor(() =>
      expect(view.getByRole("option").getAttribute("data-path")).toBe(
        "scripts/status_rows.py",
      ),
    );
    expect(src.files).toHaveBeenLastCalledWith(
      "status",
      expect.anything(),
      "name",
    );
    fireEvent.keyDown(el, { key: "Escape" });
    expect(view.queryByRole("listbox")).toBeNull();
    expect(field(view).value).toBe("@status");
  });
});

it("sends a leading screenshot as a message, never as a shell command", () => {
  const send = vi.fn();
  const run = vi.fn();
  const view = render(
    <Composer
      {...base}
      value="![shot](/api/v1/attachments/11111111-1111-4111-8111-111111111111)"
      onSendNow={send}
      shell={{ workspaceLabel: "synthetic", onRun: run, onStop: noop }}
    />,
  );
  expect(field(view).value).toBe("");
  fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
  expect(send).toHaveBeenCalledWith(
    "![shot](/api/v1/attachments/11111111-1111-4111-8111-111111111111)",
  );
  expect(run).not.toHaveBeenCalled();
});

it("keeps attachments out of the field and sends their references unchanged", () => {
  const shot =
    "![shot.png](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
  const notes =
    "[notes.txt](/api/v1/attachments/22222222-2222-4222-8222-222222222222)";
  const send = vi.fn();
  const drafts: string[] = [];
  function Draft() {
    const [value, setValue] = useState(`Katso tätä\n${shot}\n${notes}`);
    return (
      <Composer
        {...base}
        value={value}
        onChange={(next) => {
          drafts.push(next);
          setValue(next);
        }}
        onSendNow={send}
      />
    );
  }
  const view = render(<Draft />);
  expect(field(view).value).toBe("Katso tätä");
  expect(view.getAllByTestId("attachment-chip")).toHaveLength(2);

  fireEvent.change(field(view), { target: { value: "Katso tätä!\n" } });
  expect(field(view).value).toBe("Katso tätä!\n");
  expect(drafts.at(-1)).toBe(`Katso tätä!\n\n${shot}\n${notes}`);

  fireEvent.click(view.getAllByTestId("attachment-remove")[0]);
  expect(view.getAllByTestId("attachment-chip")).toHaveLength(1);
  expect(field(view).value).toBe("Katso tätä!\n");

  fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
  expect(send).toHaveBeenCalledWith(`Katso tätä!\n\n${notes}`);
});

it.each([
  ["/skill:test [input]", "/skill:test"],
  ["/skill:test Instruction.\n\n[input]", "/skill:test Instruction."],
  ["/skill:test My question", "/skill:test My question"],
  ["/skill:test [input] afterwards", "/skill:test [input] afterwards"],
  ["/skill:test [input] ", "/skill:test [input] "],
  ["/skill:test [input]\n", "/skill:test [input]\n"],
  ["/skill:test [other]", "/skill:test [other]"],
  ["Unrelated [input]", "Unrelated [input]"],
])("cuts only the known untouched suffix at Send: %s", (draft, expected) => {
  const send = vi.fn();
  const view = render(
    <Composer
      {...base}
      value={draft}
      goals={[
        {
          skill: "test",
          title: "Test",
          request: "Instruction.",
          placeholder: "[input]",
        },
      ]}
      onSendNow={send}
    />,
  );
  fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
  expect(send).toHaveBeenCalledWith(expected);
  view.unmount();
});

it("cuts a plain prepared goal while keeping attachments and typed brackets", () => {
  const attachment =
    "![shot.png](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
  const send = vi.fn();
  const view = render(
    <Composer
      {...base}
      value={`Instruction. [literal]\n\n[input]\n${attachment}`}
      preparedPlaceholder="[input]"
      onSendNow={send}
    />,
  );
  fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
  expect(send).toHaveBeenCalledWith(`Instruction. [literal]\n${attachment}`);
});

it("shows a start-page goal's skill call as a chip and sends Pi's invocation unchanged", async () => {
  const shot =
    "![shot.png](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
  const goals = [
    { skill: "korjaa", title: "Korjaa ongelma", request: "Selvitä syy." },
  ];
  const send = vi.fn();
  const drafts: string[] = [];
  function Draft({ initial }: { initial: string }) {
    const [value, setValue] = useState(initial);
    return (
      <Composer
        {...base}
        goals={goals}
        value={value}
        onChange={(next) => {
          drafts.push(next);
          setValue(next);
        }}
        onSendNow={send}
      />
    );
  }
  const view = render(<Draft initial={`/skill:korjaa [havainto]\n${shot}`} />);
  expect(field(view).value).toBe("[havainto]");
  expect(view.getByTestId("goal-chip")).toBeTruthy();
  fireEvent.change(field(view), { target: { value: "Virhe X" } });
  expect(drafts.at(-1)).toBe(`/skill:korjaa Virhe X\n${shot}`);
  // Emptied, the field still sends the skill call itself.
  fireEvent.change(field(view), { target: { value: "" } });
  expect(drafts.at(-1)).toBe(`/skill:korjaa \n${shot}`);
  fireEvent.change(field(view), { target: { value: "Virhe X" } });
  fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
  expect(send).toHaveBeenCalledWith(`/skill:korjaa Virhe X\n${shot}`);

  fireEvent.click(view.getByTestId("goal-chip-open"));
  fireEvent.click(await view.findByTestId("goal-chip-unwrap"));
  expect(drafts.at(-1)).toBe(`Selvitä syy.\n\nVirhe X\n${shot}`);
  expect(view.queryByTestId("goal-chip")).toBeNull();
  view.unmount();

  // Another skill, or a goal's name still being typed, stays text.
  for (const initial of ["/skill:muu teksti", "/skill:korjaa"]) {
    const other = render(<Draft initial={initial} />);
    expect(field(other).value).toBe(initial);
    expect(other.queryByTestId("goal-chip")).toBeNull();
    other.unmount();
  }

  // The goal's text is part of the skill call, never a shell command.
  const run = vi.fn();
  const shellSend = vi.fn();
  const shelled = render(
    <Composer
      {...base}
      goals={goals}
      value="/skill:korjaa !npm test"
      onSendNow={shellSend}
      shell={{ workspaceLabel: "w", onRun: run, onStop: noop }}
    />,
  );
  fireEvent.keyDown(field(shelled), { key: "Enter", code: "Enter" });
  expect(run).not.toHaveBeenCalled();
  expect(shellSend).toHaveBeenCalledWith("/skill:korjaa !npm test");
  shelled.unmount();

  const removed = render(<Draft initial="/skill:korjaa Oma teksti" />);
  fireEvent.click(removed.getByTestId("goal-chip-remove"));
  expect(drafts.at(-1)).toBe("Oma teksti");
  expect(field(removed).value).toBe("Oma teksti");
});

describe("installed skill aliases at send", () => {
  const skill: CommandList = {
    answered_by: "helper",
    commands: [
      {
        name: "skill:demo",
        source: "skill",
        scope: "project",
        description: "Synthetic skill",
        terminal_only: false,
      },
    ],
  };
  const sources = (commands: ComposerSources["commands"]): ComposerSources => ({
    commands,
    files: async () => ({ files: [], matched: 0, truncated: false }),
    preview: vi.fn(),
    workspaceName: "Synthetic",
  });
  it.each(["idle", "working"] as const)(
    "resolves a short skill before a %s send",
    async (activity) => {
      const now = vi.fn(),
        steer = vi.fn();
      const view = render(
        <Composer
          {...base}
          value={"/demo Explain this\n\n"}
          activity={activity}
          sources={sources(async () => skill)}
          onSendNow={now}
          onSteer={steer}
        />,
      );
      fireEvent.click(view.getByTestId("send"));
      await waitFor(() =>
        expect(activity === "idle" ? now : steer).toHaveBeenCalledWith(
          "/skill:demo Explain this\n\n",
        ),
      );
    },
  );
  it("does not send a stale edited draft or duplicate an in-flight lookup", async () => {
    let finish!: (v: CommandList) => void;
    const commands = vi.fn(
      () =>
        new Promise<CommandList>((resolve) => {
          finish = resolve;
        }),
    );
    const send = vi.fn();
    const source = sources(commands);
    const view = render(
      <Composer
        {...base}
        value="/demo Original"
        sources={source}
        onSendNow={send}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    fireEvent.click(view.getByTestId("send"));
    view.rerender(
      <Composer {...base} value="Edited" sources={source} onSendNow={send} />,
    );
    await act(async () => finish(skill));
    expect(commands).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
    expect(field(view).value).toBe("Edited");
  });
  it("keeps the draft and sends nothing when native lookup fails", async () => {
    const send = vi.fn();
    const view = render(
      <Composer
        {...base}
        value="/demo Original"
        sources={sources(async () => {
          throw new Error("offline");
        })}
        onSendNow={send}
      />,
    );
    fireEvent.click(view.getByTestId("send"));
    await waitFor(() =>
      expect(view.getByTestId("send").getAttribute("aria-busy")).toBeNull(),
    );
    expect(send).not.toHaveBeenCalled();
    expect(field(view).value).toBe("/demo Original");
  });
});

describe("composer speech input", () => {
  type Socket = {
    protocols: string[];
    sent: unknown[];
    onopen: (() => void) | null;
    onmessage: ((e: { data: string }) => void) | null;
    onclose: (() => void) | null;
  };
  function fakeSpeech() {
    const sockets: Socket[] = [];
    const deps = {
      mint: async () => ({
        schema_version: 1 as const,
        api_key: "snx_temp_1",
        expires_at: "2026-10-28T09:01:00Z",
        websocket_url: "wss://stt-rt.eu.soniox.com/transcribe-websocket",
        max_session_seconds: 600 as const,
      }),
      microphone: async () =>
        ({ getTracks: () => [] }) as unknown as MediaStream,
      capture: async () => ({ sampleRate: 16_000, close: noop }),
      socket: (_url: string, protocols: string[]) => {
        const s: Socket = {
          protocols,
          sent: [],
          onopen: null,
          onmessage: null,
          onclose: null,
        };
        Object.assign(s, {
          readyState: 1,
          send: (d: unknown) => s.sent.push(d),
          close: () => s.onclose?.(),
        });
        sockets.push(s);
        return s as unknown as WebSocket;
      },
      now: () => Date.now(),
      setInterval: () => 0,
      clearInterval: noop,
    };
    return { deps, sockets };
  }
  function Stateful(props: {
    deps: ReturnType<typeof fakeSpeech>["deps"];
    onSendNow: (text?: string) => void;
    initial?: string;
  }) {
    const [value, setValue] = useState(props.initial ?? "Alku");
    return (
      <Composer
        {...base}
        csrf="csrf"
        value={value}
        onChange={setValue}
        onSendNow={props.onSendNow}
        speech={{ onOpenSettings: noop, deps: props.deps }}
      />
    );
  }
  async function dictate(view: ReturnType<typeof render>, sockets: Socket[]) {
    fireEvent.click(view.getByTestId("dictation-mic"));
    await waitFor(() => expect(sockets).toHaveLength(1));
    await act(async () => sockets[0]?.onopen?.());
    await act(async () =>
      sockets[0]?.onmessage?.({
        data: JSON.stringify({ tokens: [{ text: " sanelu", is_final: true }] }),
      }),
    );
  }

  it("dictates after what was written and Send ends the dictation and sends it", async () => {
    const { deps, sockets } = fakeSpeech();
    const sent = vi.fn();
    const view = render(<Stateful deps={deps} onSendNow={sent} />);
    const mic = view.getByTestId("dictation-mic");
    fireEvent.pointerDown(mic, { button: 0 });
    fireEvent.pointerUp(window);
    fireEvent.click(mic);
    await waitFor(() => expect(sockets).toHaveLength(1));
    await act(async () => sockets[0]?.onopen?.());
    expect(view.getByTestId("dictation-live")).toBeTruthy();
    await act(async () =>
      sockets[0]?.onmessage?.({
        data: JSON.stringify({
          tokens: [
            { text: " sanelu", is_final: true },
            { text: " jatkuu", is_final: false },
          ],
        }),
      }),
    );
    expect(view.getByTestId("dictation-final").textContent).toBe("sanelu");
    expect(view.getByTestId("dictation-interim").textContent).toBe(" jatkuu");
    fireEvent.click(view.getByTestId("send"));
    // The end of the stream is an empty text frame; Soniox then finishes.
    await waitFor(() => expect(sockets[0]?.sent.at(-1)).toBe(""));
    await act(async () =>
      sockets[0]?.onmessage?.({
        data: JSON.stringify({
          tokens: [{ text: " jatkuu.", is_final: true }],
          finished: true,
        }),
      }),
    );
    await waitFor(() =>
      expect(sent).toHaveBeenCalledWith("Alku sanelu jatkuu."),
    );
    expect(field(view).value).toBe("Alku sanelu jatkuu.");
  });

  it("dictates at the caret or over the selection, shows the guess there and leaves the caret after it", async () => {
    // "Alku POIS loppu" with a caret, a selection, a caret before a space
    // and one at the start; a word follows what was said with a space.
    for (const [at, live, done, caret] of [
      [[5, 5], "Alku sanelu jatkuu| POIS loppu", "Alku sanelu POIS loppu", 11],
      [[5, 9], "Alku sanelu jatkuu| loppu", "Alku sanelu loppu", 11],
      [[4, 4], "Alku sanelu jatkuu| POIS loppu", "Alku sanelu POIS loppu", 11],
      [[0, 0], "sanelu jatkuu| Alku POIS loppu", "sanelu Alku POIS loppu", 6],
    ] as const) {
      const { deps, sockets } = fakeSpeech();
      const view = render(
        <Stateful deps={deps} onSendNow={noop} initial="Alku POIS loppu" />,
      );
      const input = field(view);
      input.focus();
      input.setSelectionRange(at[0], at[1]);
      const mic = view.getByTestId("dictation-mic");
      fireEvent.pointerDown(mic, { button: 0 });
      fireEvent.pointerUp(window);
      fireEvent.click(mic);
      await waitFor(() => expect(sockets).toHaveLength(1));
      await act(async () => sockets[0]?.onopen?.());
      await act(async () =>
        sockets[0]?.onmessage?.({
          data: JSON.stringify({
            tokens: [
              { text: " sanelu", is_final: true },
              { text: " jatkuu", is_final: false },
            ],
          }),
        }),
      );
      const shown = view.getByTestId("dictation-live");
      const caretMark = shown.querySelector(".ah-dictation-caret");
      expect(
        Array.from(shown.childNodes)
          .map((n) => (n === caretMark ? "|" : n.textContent))
          .join(""),
      ).toBe(live);
      fireEvent.click(view.getByTestId("dictation-stop"));
      await waitFor(() => expect(sockets[0]?.sent.at(-1)).toBe(""));
      await act(async () =>
        sockets[0]?.onmessage?.({
          data: JSON.stringify({ tokens: [], finished: true }),
        }),
      );
      await waitFor(() => expect(field(view).value).toBe(done));
      await waitFor(() => expect(document.activeElement).toBe(field(view)));
      expect(field(view).selectionStart).toBe(caret);
      expect(field(view).selectionEnd).toBe(caret);
      view.unmount();
    }
  });

  it("× and Esc discard dictation silently and leave the original field unchanged", async () => {
    for (const end of ["cancel", "Escape"] as const) {
      const { deps, sockets } = fakeSpeech();
      const view = render(<Stateful deps={deps} onSendNow={noop} />);
      await dictate(view, sockets);
      expect(view.getByTestId("dictation-bar")).toBeTruthy();
      // Valmis takes Sanele's place in the same slot.
      expect(
        view.getByTestId("dictation-stop").closest(".ah-crow-mslot"),
      ).toBeTruthy();
      if (end === "cancel")
        fireEvent.click(view.getByTestId("dictation-cancel"));
      else fireEvent.keyDown(document.body, { key: "Escape" });
      await waitFor(() =>
        expect(view.queryByTestId("dictation-bar")).toBeNull(),
      );
      expect(field(view).value).toBe("Alku");
      // Soniox is not asked for its last words.
      expect(sockets[0]?.sent).not.toContain("");
      expect(view.queryByTestId("dictation-notice")).toBeNull();
      view.unmount();
    }
  });

  it("finishes from a stale button but leaves other focused controls their Enter", async () => {
    const { deps, sockets } = fakeSpeech();
    const sent = vi.fn();
    const otherClick = vi.fn();
    const view = render(
      <>
        <button type="button" onClick={otherClick}>
          Earlier action
        </button>
        <button type="button">Another action</button>
        <a href="#example">Example</a>
        <span role="menuitem" tabIndex={0}>
          Choice
        </span>
        <textarea aria-label="Other draft" />
        <dialog open>
          <div data-testid="dialog-scroll" tabIndex={-1} />
        </dialog>
        <Stateful deps={deps} onSendNow={sent} />
      </>,
    );
    const stale = view.getByRole("button", { name: "Earlier action" });
    stale.focus();
    await dictate(view, sockets);
    expect(document.activeElement).toBe(stale);

    for (const ownEnter of [
      view.getByRole("button", { name: "Another action" }),
      view.getByRole("link", { name: "Example" }),
      view.getByRole("menuitem", { name: "Choice" }),
      view.getByRole("textbox", { name: "Other draft" }),
      view.getByTestId("dialog-scroll"),
    ]) {
      // A focused control takes Enter, even after focus returns to the
      // button that happened to be focused when this dictation began.
      ownEnter.focus();
      expect(fireEvent.keyDown(ownEnter, { key: "Enter" })).toBe(true);
    }
    stale.focus();
    expect(fireEvent.keyDown(stale, { key: "Enter" })).toBe(true);
    expect(sockets[0]?.sent).not.toContain("");
    fireEvent.keyDown(document.body, { key: "Escape" });

    await waitFor(() => expect(view.queryByTestId("dictation-bar")).toBeNull());
    const message = view.getByTestId("message-input") as HTMLTextAreaElement;
    message.setSelectionRange(message.value.length, message.value.length);
    stale.focus();
    fireEvent.click(view.getByTestId("dictation-mic"));
    await waitFor(() => expect(sockets).toHaveLength(2));
    await act(async () => sockets[1]?.onopen?.());
    expect(fireEvent.keyDown(stale, { key: "Enter" })).toBe(false);
    await waitFor(() => expect(sockets[1]?.sent.at(-1)).toBe(""));
    await act(async () =>
      sockets[1]?.onmessage?.({
        data: JSON.stringify({
          tokens: [{ text: " sanelu", is_final: true }],
          finished: true,
        }),
      }),
    );
    expect(message.value).toBe("Alku sanelu");
    expect(document.activeElement).toBe(message);
    expect(fireEvent.keyDown(message, { key: "Enter", repeat: true })).toBe(
      false,
    );
    fireEvent.keyUp(message, { key: "Enter" });
    expect(otherClick).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
  });

  it("an exhausted Soniox balance says so and links the Soniox console", async () => {
    const { deps, sockets } = fakeSpeech();
    const view = render(<Stateful deps={deps} onSendNow={noop} />);
    fireEvent.click(view.getByTestId("dictation-mic"));
    await waitFor(() => expect(sockets).toHaveLength(1));
    await act(async () => sockets[0]?.onopen?.());
    await act(async () =>
      sockets[0]?.onmessage?.({
        data: JSON.stringify({
          error_code: 402,
          error_type: "organization_balance_exhausted",
          error_message: "synthetic detail",
        }),
      }),
    );
    const notice = await view.findByTestId("dictation-notice");
    expect(notice.getAttribute("data-notice")).toBe("speech_out_of_credit");
    expect(notice.textContent).not.toContain("synthetic detail");
    const link = view.getByTestId("dictation-console");
    expect(link.getAttribute("href")).toBe("https://console.soniox.com");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(view.getByTestId("dictation-retry")).toBeTruthy();
  });

  it("a cancel that heard nothing leaves no notice", async () => {
    const { deps, sockets } = fakeSpeech();
    const view = render(<Stateful deps={deps} onSendNow={noop} />);
    fireEvent.click(view.getByTestId("dictation-mic"));
    await waitFor(() => expect(sockets).toHaveLength(1));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(view.queryByTestId("dictation-bar")).toBeNull());
    expect(field(view).value).toBe("Alku");
    expect(view.queryByTestId("dictation-notice")).toBeNull();
  });

  it("starts dictation in the composer that owns the focused button", async () => {
    const conversation = fakeSpeech();
    const question = fakeSpeech();
    const view = render(
      <>
        <Composer
          {...base}
          csrf="csrf"
          value="Conversation draft"
          onChange={noop}
          speech={{ onOpenSettings: noop, deps: conversation.deps }}
        />
        <Composer
          {...base}
          csrf="csrf"
          value="Question draft"
          onChange={noop}
          speech={{ onOpenSettings: noop, deps: question.deps }}
        />
      </>,
    );
    const answerMic = view.getAllByTestId("dictation-mic")[1];
    answerMic.focus();
    fireEvent.keyDown(answerMic, {
      key: "`",
      code: "Backquote",
      ctrlKey: true,
    });
    await waitFor(() => expect(question.sockets).toHaveLength(1));
    expect(conversation.sockets).toHaveLength(0);
  });

  it("a local dictation shortcut accepts the open disclosure but not a page-wide key", async () => {
    const { deps, sockets } = fakeSpeech();
    const view = render(
      <>
        <button type="button" aria-controls="answer-box" aria-expanded="true">
          Own answer
        </button>
        <div id="answer-box">
          <Composer
            {...base}
            csrf="csrf"
            value="Question draft"
            onChange={noop}
            speech={{ onOpenSettings: noop, deps }}
            localDictationShortcut
          />
        </div>
      </>,
    );
    fireEvent.keyDown(document.body, {
      key: "`",
      code: "Backquote",
      ctrlKey: true,
    });
    await act(async () => {});
    expect(sockets).toHaveLength(0);
    const opener = view.getByRole("button", { name: "Own answer" });
    opener.focus();
    fireEvent.keyDown(opener, { key: "`", code: "Backquote", ctrlKey: true });
    await waitFor(() => expect(sockets).toHaveLength(1));
  });

  it("an auxiliary field keeps its mic but ignores the page's dictation shortcut", async () => {
    const { deps, sockets } = fakeSpeech();
    const view = render(
      <Composer
        {...base}
        csrf="csrf"
        value="kettu"
        onChange={noop}
        speech={{ onOpenSettings: noop, deps }}
        auxiliary
      />,
    );
    fireEvent.keyDown(document, {
      key: "§",
      code: "Backquote",
      ctrlKey: true,
    });
    await act(async () => {});
    expect(view.queryByTestId("dictation-bar")).toBeNull();
    expect(sockets).toHaveLength(0);
    await dictate(view, sockets);
    expect(view.getByTestId("dictation-bar")).toBeTruthy();
  });

  it("Valmis keeps what was said in the field, even past an Esc while Soniox finishes", async () => {
    const { deps, sockets } = fakeSpeech();
    const view = render(<Stateful deps={deps} onSendNow={noop} />);
    await dictate(view, sockets);
    fireEvent.click(view.getByTestId("dictation-stop"));
    await waitFor(() => expect(sockets[0]?.sent.at(-1)).toBe(""));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(view.getByTestId("dictation-bar")).toBeTruthy();
    await act(async () =>
      sockets[0]?.onmessage?.({
        data: JSON.stringify({ tokens: [], finished: true }),
      }),
    );
    await waitFor(() => expect(field(view).value).toBe("Alku sanelu"));
  });
});

describe("attachment refusal lifetime", () => {
  it("retry keeps unrelated refusals and does not expose transport error text", async () => {
    function Draft() {
      const [value, setValue] = useState("Draft");
      return (
        <Composer {...base} csrf="csrf" value={value} onChange={setValue} />
      );
    }
    const large = new File(["x"], "large.mov");
    Object.defineProperty(large, "size", { value: 34 * 1024 * 1024 });
    const small = new File(["x"], "small.txt");
    vi.mocked(uploadAttachment).mockRejectedValueOnce(
      new Error("Failed to fetch"),
    );
    const view = render(<Draft />);
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      { target: { files: [large, small] } },
    );
    await waitFor(() =>
      expect(view.getByTestId("attachment-refusal-retry")).toBeTruthy(),
    );
    expect(view.getByTestId("attachment-refusal").textContent).not.toContain(
      "Failed to fetch",
    );
    vi.mocked(uploadAttachment).mockResolvedValueOnce({
      reference:
        "[small.txt](/api/v1/attachments/33333333-3333-4333-8333-333333333333)",
    } as Awaited<ReturnType<typeof uploadAttachment>>);
    fireEvent.click(view.getByTestId("attachment-refusal-retry"));
    await waitFor(() =>
      expect(view.getAllByTestId("attachment-chip")).toHaveLength(1),
    );
    expect(view.getByTestId("attachment-refusal").textContent).toContain(
      "large.mov",
    );
    expect(view.getByTestId("attachment-refusal").textContent).not.toContain(
      "small.txt",
    );
    view.getByTestId("attachment-refusal-dismiss").focus();
    fireEvent.click(view.getByTestId("attachment-refusal-dismiss"));
    expect(document.activeElement).toBe(field(view));
  });
  const reference =
    "[notes.txt](/api/v1/attachments/33333333-3333-4333-8333-333333333333)";
  const file = new File(["synthetic"], "notes.txt");
  const pick = (view: ReturnType<typeof render>, files = [file]) =>
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      {
        target: { files },
      },
    );

  it.each(["remove", "replace", "send", "cancel", "retry", "switch"])(
    "keeps a refusal until another attempt or dismissal: %s",
    async (action) => {
      const sent = vi.fn();
      function Draft({ conversation }: { conversation: string }) {
        const [value, setValue] = useState(`Draft\n${reference}`);
        return (
          <Composer
            key={conversation}
            {...base}
            csrf="csrf"
            value={value}
            onChange={setValue}
            onSendNow={sent}
          />
        );
      }
      vi.mocked(uploadAttachment).mockRejectedValue(
        new Error("Synthetic refusal"),
      );
      const view = render(<Draft conversation="one" />);
      pick(view);
      await waitFor(() => expect(view.getByRole("alert")).toBeTruthy());
      fireEvent.change(field(view), { target: { value: "Still writing" } });
      expect(view.getByRole("alert")).toBeTruthy();
      if (action === "remove")
        fireEvent.click(view.getByTestId("attachment-remove"));
      if (action === "replace")
        fireEvent.change(field(view), {
          target: {
            value: `Changed\n${reference.replace("notes.txt", "renamed.txt")}`,
          },
        });
      if (action === "send") fireEvent.click(view.getByTestId("send"));
      if (action === "cancel")
        fireEvent.click(view.getByTestId("attachment-cancel"));
      if (action === "switch") view.rerender(<Draft conversation="two" />);
      if (action === "retry") {
        vi.mocked(uploadAttachment).mockResolvedValue({ reference } as Awaited<
          ReturnType<typeof uploadAttachment>
        >);
        fireEvent.click(view.getByTestId("attachment-refusal-retry"));
      }
      if (action === "remove" || action === "replace" || action === "send") {
        expect(view.getByTestId("attachment-refusal")).toBeTruthy();
      } else await waitFor(() => expect(view.queryByRole("alert")).toBeNull());
      if (action === "send") expect(sent).not.toHaveBeenCalled();
    },
  );

  it("pauses the batch on failure and resumes only after retry", async () => {
    function Draft() {
      const [value, setValue] = useState("Draft");
      return (
        <Composer {...base} csrf="csrf" value={value} onChange={setValue} />
      );
    }
    vi.mocked(uploadAttachment)
      .mockResolvedValueOnce({ reference } as Awaited<
        ReturnType<typeof uploadAttachment>
      >)
      .mockRejectedValueOnce(new Error("Synthetic refusal"))
      .mockResolvedValue({
        reference: reference.replaceAll("33333333", "44444444"),
      } as Awaited<ReturnType<typeof uploadAttachment>>);
    const view = render(<Draft />);
    pick(view, [file, file, file]);
    await waitFor(() =>
      expect(view.getByTestId("attachment-refusal")).toBeTruthy(),
    );
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(3);
    expect(view.getAllByTestId("attachment-progress")).toHaveLength(2);
    expect(view.getByTestId("send").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(view.getByTestId("attachment-refusal-retry"));
    await waitFor(() =>
      expect(view.queryByTestId("attachment-progress")).toBeNull(),
    );
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(3);
  });
});

describe("an upload's saved moment", () => {
  const reference =
    "[notes.txt](/api/v1/attachments/55555555-5555-4555-8555-555555555555)";
  const file = new File(["synthetic"], "notes.txt", { type: "text/plain" });
  function Draft() {
    const [value, setValue] = useState("Katso");
    return <Composer {...base} csrf="csrf" value={value} onChange={setValue} />;
  }
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the waiting file as waiting, then Tallessa for a moment before the file", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let answer = () => {};
    vi.mocked(uploadAttachment).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () =>
            resolve({ reference } as Awaited<
              ReturnType<typeof uploadAttachment>
            >);
        }),
    );
    vi.mocked(uploadAttachment).mockImplementationOnce(
      () => new Promise(() => {}),
    );
    const view = render(<Draft />);
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      { target: { files: [file, file] } },
    );
    const bars = view.getAllByTestId("attachment-progress");
    expect(bars[0].textContent).toBe("0 %");
    expect(bars[1].textContent).toBe("Odottaa tallennusta");
    await act(async () => answer());
    expect(view.getByTestId("attachment-saved").textContent).toBe("Tallessa");
    expect(
      view
        .getAllByTestId("attachment-progress-ring")[0]
        .getAttribute("data-state"),
    ).toBe("done");
    // The saved file does not hold the next one back.
    expect(view.getAllByTestId("attachment-progress")).toHaveLength(1);
    await act(async () => vi.advanceTimersByTime(1100));
    expect(view.getByTestId("attachment-saved")).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(200));
    expect(view.queryByTestId("attachment-saved")).toBeNull();
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(2);
    expect(view.getAllByTestId("attachment-remove")).toHaveLength(1);
  });
});

describe("focus after an attachment", () => {
  const reference =
    "[notes.txt](/api/v1/attachments/33333333-3333-4333-8333-333333333333)";
  // The upload answers only when the test says so, so the focus cannot come
  // from the drop or the picker itself.
  function pendingUpload() {
    let answer = () => {};
    vi.mocked(uploadAttachment).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = () =>
            resolve({ reference } as Awaited<
              ReturnType<typeof uploadAttachment>
            >);
        }),
    );
    return () => act(async () => answer());
  }
  function Draft() {
    const [value, setValue] = useState("Katso tätä");
    return (
      <>
        <button type="button" data-testid="elsewhere" />
        <Composer {...base} csrf="csrf" value={value} onChange={setValue} />
      </>
    );
  }
  const file = new File(["synthetic"], "notes.txt", { type: "text/plain" });
  const pick = (view: ReturnType<typeof render>) =>
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      { target: { files: [file] } },
    );
  const touch = (coarse: boolean) =>
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: coarse && query === "(pointer: coarse)",
        }) as MediaQueryList,
    );
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a drop puts the focus in the field with the caret after the draft once the chip shows", async () => {
    const answer = pendingUpload();
    const view = render(<Draft />);
    view.getByTestId("elsewhere").focus();
    fireEvent.drop(document, {
      dataTransfer: { files: [file], types: ["Files"] },
    });
    expect(document.activeElement).not.toBe(field(view));
    await answer();
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(1);
    expect(document.activeElement).toBe(field(view));
    expect(field(view).selectionStart).toBe("Katso tätä".length);
    expect(field(view).selectionEnd).toBe("Katso tätä".length);
  });

  it("the picker returns the focus to the field after the file dialog", async () => {
    const answer = pendingUpload();
    const view = render(<Draft />);
    field(view).focus();
    field(view).setSelectionRange(0, 0);
    const input = view.container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const openPicker = vi.spyOn(input, "click");
    const clip = view.getByTestId("attach-file");
    fireEvent.pointerDown(clip);
    clip.focus();
    fireEvent.click(clip);
    expect(openPicker).toHaveBeenCalledTimes(1);
    expect(view.queryByTestId("attachment-panel")).toBeNull();
    pick(view);
    await answer();
    expect(document.activeElement).toBe(field(view));
    expect(field(view).selectionStart).toBe("Katso tätä".length);
  });

  it("on a touch screen the picker opens no keyboard unless the field had the focus", async () => {
    touch(true);
    let answer = pendingUpload();
    const view = render(<Draft />);
    const clip = view.getByTestId("attach-file");
    fireEvent.pointerDown(clip);
    clip.focus();
    pick(view);
    await answer();
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(1);
    expect(document.activeElement).not.toBe(field(view));

    answer = pendingUpload();
    field(view).focus();
    fireEvent.pointerDown(clip);
    clip.focus();
    pick(view);
    await answer();
    expect(document.activeElement).toBe(field(view));
  });

  it("a field the person moved to during the upload keeps the focus", async () => {
    const answer = pendingUpload();
    const view = render(
      <>
        <input data-testid="other-field" />
        <Draft />
      </>,
    );
    fireEvent.drop(document, {
      dataTransfer: { files: [file], types: ["Files"] },
    });
    const other = view.getByTestId("other-field");
    other.focus();
    await answer();
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(1);
    expect(document.activeElement).toBe(other);
  });
});

describe("composer lists inside the field", () => {
  const tree: Record<string, FileTree> = {
    "": {
      folders: [
        {
          path: "",
          entries: [
            { kind: "folder", path: "docs/" },
            { kind: "folder", path: "src/", changed: 1 },
            { kind: "file", path: "AGENTS.md" },
          ],
          truncated: false,
        },
        {
          path: "src/",
          entries: [{ kind: "file", path: "src/shadow.py", git: "modified" }],
          truncated: false,
        },
      ],
      changed: 1,
      truncated: false,
    },
    "docs/": {
      folders: [
        {
          path: "docs/",
          entries: [{ kind: "file", path: "docs/AGENTS.md" }],
          truncated: false,
        },
      ],
      changed: 1,
      truncated: false,
    },
  };
  function inField(): ComposerSources {
    return {
      commands: vi.fn(async () => commands),
      files: vi.fn(async (q: string) => ({
        files: [
          { path: "src/AGENTS.md", git: "modified" as const },
          { path: "AGENTS.md" },
          { path: "docs/AGENTS.md" },
        ].filter((f) => fuzzyScore(f.path, q) > 0),
        matched: 3,
        truncated: false,
      })),
      tree: vi.fn(async (folder: string | null) => tree[folder ?? ""]),
      preview: vi.fn(async (path: string) => ({
        path,
        kind: "text" as const,
        text: "alku\n",
        truncated: false,
      })),
      workspaceName: "aurinkokello",
    };
  }
  function Field({ initial, src }: { initial: string; src: ComposerSources }) {
    const [value, setValue] = useState(initial);
    return (
      <Composer {...base} value={value} onChange={setValue} sources={src} />
    );
  }
  const options = (view: ReturnType<typeof render>) =>
    view.getAllByRole("option").map((o) => o.getAttribute("data-path"));
  const search = (view: ReturnType<typeof render>) => field(view);

  it("browses a tree with the changed folder open, opens a folder in place and adds two marked paths", async () => {
    const src = inField();
    const view = render(<Field initial="Katso " src={src} />);
    field(view).setSelectionRange(6, 6);
    fireEvent.click(view.getByTestId("file-picker"));
    // Inside the field, not a dialog over the conversation.
    expect(view.queryByTestId("composer-palette")).toBeNull();
    await waitFor(() =>
      expect(options(view)).toEqual([
        "docs/",
        "src/",
        "src/shadow.py",
        "AGENTS.md",
      ]),
    );
    expect(src.tree).toHaveBeenCalledWith(null, expect.anything());
    // The selection starts on the changed file and its preview reads it.
    expect(
      view.getByRole("option", { selected: true }).getAttribute("data-path"),
    ).toBe("src/shadow.py");
    await waitFor(() =>
      expect(src.preview).toHaveBeenCalledWith(
        "src/shadow.py",
        expect.anything(),
      ),
    );
    expect(view.getByTestId("composer-list-note").textContent).toBeTruthy();
    // A closed folder opens where it is and is read then.
    fireEvent.click(view.getAllByRole("option")[0]);
    await waitFor(() => expect(options(view)).toContain("docs/AGENTS.md"));
    expect(src.tree).toHaveBeenCalledWith("docs/", expect.anything());
    // Tab marks the selected row (the folder just opened) and moves on; a
    // box marks with a press.
    const input = search(view);
    fireEvent.keyDown(input, { key: "Tab" });
    const agents = view
      .getAllByRole("option")
      .find((o) => o.getAttribute("data-path") === "AGENTS.md");
    if (!agents) throw new Error("AGENTS.md row");
    fireEvent.click(
      agents.querySelector('[data-testid="composer-mark"]') as Element,
    );
    expect(view.getByTestId("composer-marked")).toBeTruthy();
    // Marks must not turn folder navigation into another mark toggle.
    const docs = view.getAllByRole("option")[0];
    fireEvent.click(docs.querySelector(".ah-choice-twist") as Element);
    expect(options(view)).not.toContain("docs/AGENTS.md");
    expect(docs.getAttribute("data-marked")).toBe("true");
    fireEvent.click(docs.querySelector(".ah-choice-path") as Element);
    await waitFor(() => expect(options(view)).toContain("docs/AGENTS.md"));
    expect(docs.getAttribute("data-marked")).toBe("true");
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() =>
      expect(field(view).value).toBe("Katso @docs/ @AGENTS.md "),
    );
    expect(view.queryByRole("listbox")).toBeNull();
  });

  it("searches by name, shows the folder after it and → opens the tree at the file", async () => {
    const src = inField();
    const view = render(<Field initial="" src={src} />);
    fireEvent.click(view.getByTestId("file-picker"));
    await waitFor(() => expect(options(view)).toContain("src/shadow.py"));
    fireEvent.change(search(view), { target: { value: "@AGENTS" } });
    await waitFor(() =>
      expect(options(view)).toEqual([
        "src/AGENTS.md",
        "AGENTS.md",
        "docs/AGENTS.md",
      ]),
    );
    expect(src.files).toHaveBeenLastCalledWith(
      "AGENTS",
      expect.anything(),
      "name",
    );
    // The name first and its folder after it; the top folder is named
    // after the workspace.
    const named = view
      .getAllByRole("option")
      .map((o) => [
        o.querySelector(".ah-choice-name-first")?.textContent,
        o.querySelector(".ah-choice-where")?.textContent,
      ]);
    expect(named).toEqual([
      ["AGENTS.md", "src/"],
      ["AGENTS.md", "/"],
      ["AGENTS.md", "docs/"],
    ]);
    fireEvent.keyDown(search(view), { key: "ArrowDown" });
    fireEvent.keyDown(search(view), { key: "ArrowDown" });
    const input = search(view);
    input.setSelectionRange(7, 7);
    fireEvent.keyDown(input, { key: "ArrowRight" });
    await waitFor(() =>
      expect(
        view.getByRole("option", { selected: true }).getAttribute("data-path"),
      ).toBe("docs/AGENTS.md"),
    );
    expect(search(view).value).toBe("@");
    expect(options(view)).toContain("docs/");
  });

  it("Ctrl/⌘+P writes @ and closes an existing search without removing its text", async () => {
    const src = inField();
    const view = render(<Field initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, {
      target: { value: "lue @AGE", selectionStart: 8, selectionEnd: 8 },
    });
    await waitFor(() => expect(options(view)[0]).toBe("src/AGENTS.md"));
    fireEvent.keyDown(el, { key: "p", code: "KeyP", ctrlKey: true });
    expect(view.queryByTestId("composer-palette")).toBeNull();
    expect(view.queryByRole("listbox")).toBeNull();
    expect(el.value).toBe("lue @AGE");
    fireEvent.change(el, { target: { value: "lue " } });
    el.setSelectionRange(4, 4);
    fireEvent.keyDown(el, { key: "p", code: "KeyP", ctrlKey: true });
    await waitFor(() => expect(options(view)).toContain("src/shadow.py"));
    expect(el.value).toBe("lue @");
    fireEvent.keyDown(el, { key: "Enter" });
    await waitFor(() => expect(el.value).toBe("lue @src/shadow.py "));
  });

  it("keeps the selected row when a folder read adds rows above it, and ends a read that lacks its folder", async () => {
    const src = inField();
    let release: (t: FileTree) => void = () => {};
    src.tree = vi.fn((folder: string | null) =>
      folder === "docs/"
        ? new Promise<FileTree>((resolve) => {
            release = resolve;
          })
        : Promise.resolve(tree[""]),
    );
    const view = render(<Field initial="" src={src} />);
    fireEvent.click(view.getByTestId("file-picker"));
    await waitFor(() => expect(options(view)).toContain("src/shadow.py"));
    fireEvent.click(view.getAllByRole("option")[0]);
    // docs/ is loading; the person moves on to src/.
    fireEvent.keyDown(search(view), { key: "ArrowDown" });
    expect(
      view.getByRole("option", { selected: true }).getAttribute("data-path"),
    ).toBe("src/");
    await act(async () =>
      release({
        ...tree["docs/"],
        folders: [
          {
            path: "docs/",
            entries: [
              { kind: "file", path: "docs/a.md" },
              { kind: "file", path: "docs/b.md" },
            ],
            truncated: false,
          },
        ],
      }),
    );
    await waitFor(() => expect(options(view)).toContain("docs/b.md"));
    expect(
      view.getByRole("option", { selected: true }).getAttribute("data-path"),
    ).toBe("src/");

    // A reply that leaves the folder out says so instead of loading on.
    src.tree = vi.fn(async () => tree[""]);
    fireEvent.keyDown(search(view), { key: "Escape" });
    fireEvent.click(view.getByTestId("file-picker"));
    await waitFor(() => expect(options(view)).toContain("docs/"));
    fireEvent.click(view.getAllByRole("option")[0]);
    await waitFor(() =>
      expect(
        view.container.ownerDocument.querySelector(".ah-choice-loading"),
      ).toBeNull(),
    );
  });

  it("keeps marks made in a typed @ list while the token is typed on", async () => {
    const src = inField();
    const view = render(<Field initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, {
      target: { value: "@AG", selectionStart: 3, selectionEnd: 3 },
    });
    await waitFor(() => expect(options(view)[0]).toBe("src/AGENTS.md"));
    fireEvent.click(
      view
        .getAllByRole("option")[0]
        .querySelector('[data-testid="composer-mark"]') as Element,
    );
    expect(view.getByTestId("composer-marked")).toBeTruthy();
    fireEvent.change(el, {
      target: { value: "@AGE", selectionStart: 4, selectionEnd: 4 },
    });
    expect(view.getByTestId("composer-marked")).toBeTruthy();
    fireEvent.keyDown(el, { key: "Enter" });
    await waitFor(() => expect(field(view).value).toBe("@src/AGENTS.md "));
  });

  it("marks the top match with Tab at the caret and keeps the query with Esc", async () => {
    const src = inField();
    const view = render(<Field initial="" src={src} />);
    const el = field(view);
    el.focus();
    fireEvent.change(el, {
      target: { value: "@AGENTS", selectionStart: 7, selectionEnd: 7 },
    });
    await waitFor(() => expect(options(view)[0]).toBe("src/AGENTS.md"));
    fireEvent.keyDown(el, { key: "Tab" });
    expect(field(view).value).toBe("@AGENTS");
    expect(view.getAllByRole("option")[0].getAttribute("data-marked")).toBe(
      "true",
    );
    fireEvent.keyDown(el, { key: "Escape" });
    expect(view.queryByRole("listbox")).toBeNull();
    expect(field(view).value).toBe("@AGENTS");
    expect(document.activeElement).toBe(field(view));
  });
});

describe("attachments that do not fit one message", () => {
  it("keeps Send focusable but refuses both click and Enter while files wait", async () => {
    vi.mocked(uploadAttachment).mockReset();
    vi.mocked(uploadAttachment).mockImplementation(() => new Promise(() => {}));
    const send = vi.fn();
    const view = render(
      <Composer {...base} csrf="csrf" value="Draft" onSendNow={send} />,
    );
    const button = view.getByTestId("send");
    button.focus();
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      {
        target: { files: [new File(["x"], "pending.txt")] },
      },
    );
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledOnce());
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
    expect(send).not.toHaveBeenCalled();
  });
  it("invalidates the old upload before the changed binding's layout callbacks", async () => {
    vi.mocked(uploadAttachment).mockReset();
    let finish: (value: Awaited<ReturnType<typeof uploadAttachment>>) => void =
      () => {};
    vi.mocked(uploadAttachment).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    let abortedAtCommit = false;
    const change = vi.fn();
    function Bound({ csrf }: { csrf: string }) {
      useLayoutEffect(() => {
        if (csrf !== "new") return;
        abortedAtCommit = vi.mocked(uploadAttachment).mock.calls[0][2].aborted;
        finish({ reference: "old attachment" } as Awaited<
          ReturnType<typeof uploadAttachment>
        >);
      }, [csrf]);
      return <Composer {...base} csrf={csrf} value="Draft" onChange={change} />;
    }
    const view = render(<Bound csrf="old" />);
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      {
        target: { files: [new File(["x"], "old.txt")] },
      },
    );
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledOnce());
    view.rerender(<Bound csrf="new" />);
    expect(abortedAtCommit).toBe(true);
    await act(async () => {});
    expect(change).not.toHaveBeenCalled();
    expect(view.queryByTestId("attachment-chip")).toBeNull();
  });
  it("does not carry queued files across a changed session binding", async () => {
    vi.mocked(uploadAttachment).mockReset();
    let finish: (value: Awaited<ReturnType<typeof uploadAttachment>>) => void =
      () => {};
    vi.mocked(uploadAttachment).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const change = vi.fn();
    const view = render(
      <Composer {...base} csrf="old" value="Draft" onChange={change} />,
    );
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      {
        target: {
          files: [new File(["x"], "first.txt"), new File(["y"], "second.txt")],
        },
      },
    );
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledTimes(1));
    const signal = vi.mocked(uploadAttachment).mock.calls[0][2];
    view.rerender(
      <Composer {...base} csrf="new" value="Draft" onChange={change} />,
    );
    expect(signal.aborted).toBe(true);
    await act(async () =>
      finish({ reference: "ignored" } as Awaited<
        ReturnType<typeof uploadAttachment>
      >),
    );
    expect(uploadAttachment).toHaveBeenCalledTimes(1);
    expect(change).not.toHaveBeenCalled();
    expect(view.queryByTestId("attachment-chip")).toBeNull();
  });
  it("refuses the crossing file by name and lets the accepted files send", async () => {
    const send = vi.fn();
    const { rememberAttachmentSize } = await import("../../app/largeContent");
    let number = 100;
    vi.mocked(uploadAttachment).mockReset();
    vi.mocked(uploadAttachment).mockImplementation(async (file) => {
      const url = `/api/v1/attachments/${String(number++).padStart(8, "0")}-5555-4555-8555-555555555555`;
      rememberAttachmentSize(url, file.size);
      return { reference: `[${file.name}](${url})` } as Awaited<
        ReturnType<typeof uploadAttachment>
      >;
    });
    function Selection() {
      const [value, setValue] = useState("Keep this text");
      return (
        <Composer
          {...base}
          csrf="csrf"
          value={value}
          onChange={setValue}
          onSendNow={send}
        />
      );
    }
    const view = render(<Selection />);
    const files = Array.from({ length: 6 }, (_, i) => {
      const file = new File(["x"], `${i}.bin`);
      Object.defineProperty(file, "size", { value: 20 * 1024 * 1024 });
      return file;
    });
    fireEvent.change(
      view.container.querySelector('input[type="file"]') as HTMLInputElement,
      {
        target: { files },
      },
    );
    expect(view.getByTestId("attachment-refusal").textContent).toContain(
      "5.bin",
    );
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledTimes(5));
    await waitFor(() =>
      expect(
        view.container.querySelectorAll("[data-attachment-url]"),
      ).toHaveLength(5),
    );
    expect(
      view.container.querySelectorAll('[data-blocked="true"]'),
    ).toHaveLength(0);
    expect(uploadAttachment).toHaveBeenCalledTimes(5);
    expect(field(view).value).toBe("Keep this text");
    fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
    expect(send).toHaveBeenCalledTimes(1);
  });
  const ref = (i: number) =>
    `[f${i}.png](/api/v1/attachments/${String(i).padStart(8, "0")}-4444-4444-8444-444444444444)`;
  function Draft({ count, send }: { count: number; send: () => void }) {
    const [value, setValue] = useState(
      [
        "Toisesta ajosta.",
        ...Array.from({ length: count }, (_, i) => ref(i)),
      ].join("\n"),
    );
    return (
      <Composer {...base} value={value} onChange={setValue} onSendNow={send} />
    );
  }
  it("warns immediately for an oversized restored draft and clears once it fits", () => {
    const send = vi.fn();
    const view = render(<Draft count={32} send={send} />);
    expect(
      view.getByTestId("attachment-overflow").getAttribute("data-reason"),
    ).toBe("count");
    fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
    expect(send).not.toHaveBeenCalled();
    expect(view.getByTestId("attachment-overflow")).toBeTruthy();
    expect(field(view).value).toBe("Toisesta ajosta.");
    fireEvent.click(view.getAllByTestId("attachment-remove")[0]);
    expect(view.getByTestId("attachment-overflow")).toBeTruthy();
    fireEvent.click(view.getAllByTestId("attachment-remove")[0]);
    expect(view.queryByTestId("attachment-overflow")).toBeNull();
    fireEvent.keyDown(field(view), { key: "Enter", code: "Enter" });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
