import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Load the lazy preview frame and renderer with the test file, not inside a
// heading wait while the machine is loaded.
import "./DocumentPreviewFrame";
import "./MarkdownRenderer";
import { FileViewer } from "./FileViewer";
import { FileLinkContext } from "./fileRefs";

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function viewReply(path: string, content: string) {
  return reply(200, {
    schema_version: 1,
    path,
    content,
    size_bytes: content.length,
  });
}

const headerActions = {
  collapsed: false,
  onToggleCollapsed: () => {},
  onClose: () => {},
};

describe("FileViewer", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:chart");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the linked path itself and marks the linked lines", async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this);
    };
    const fetch = vi.fn(async (_url: string) =>
      viewReply("/srv/shared/notes.txt", "one\ntwo\nthree\nfour\n"),
    );
    vi.stubGlobal("fetch", fetch);
    render(
      <FileViewer
        fileRef={{ path: "/srv/shared/notes.txt", line: 2, end: 3, home: true }}
        headerActions={headerActions}
      />,
    );
    const text = await screen.findByTestId("file-viewer-text");
    expect(String(fetch.mock.calls[0][0])).toBe(
      `/api/v1/files/view?${new URLSearchParams({ path: "/srv/shared/notes.txt" })}`,
    );
    // Plain text has no preview pair.
    expect(screen.queryByTestId("editor-view")).toBeNull();
    const marked = text.querySelectorAll("[data-marked]");
    expect(marked).toHaveLength(2);
    expect(Array.from(marked, (mark) => mark.textContent)).toEqual([
      "two\n",
      "three\n",
    ]);
    expect(marked[0].getAttribute("data-line")).toBe("2");
    expect(marked[1].getAttribute("data-line")).toBe("3");
    expect(scrolled[0]).toBe(marked[0]);
    // The file's text is shown unchanged around the mark.
    const rows = text.querySelectorAll(
      ".ah-file-viewer-line-text, [data-marked]",
    );
    expect(Array.from(rows, (row) => row.textContent).join("")).toBe(
      "one\ntwo\nthree\nfour\n",
    );
    expect(text.querySelectorAll(".ah-file-viewer-line")).toHaveLength(5);
  });

  it("keeps blank lines in the copied source text", async () => {
    const path = "/srv/shared/blank.txt";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => viewReply(path, "a\n\n\nb\n")),
    );
    render(
      <FileViewer
        fileRef={{ path, home: true }}
        headerActions={headerActions}
      />,
    );
    const text = await screen.findByTestId("file-viewer-text");
    const rows = text.querySelectorAll(
      ".ah-file-viewer-line-text, [data-marked]",
    );
    expect(Array.from(rows, (row) => row.textContent).join("")).toBe(
      "a\n\n\nb\n",
    );
  });

  it("keeps a very large source file in the plain two-column view", async () => {
    const path = "/srv/shared/large.txt";
    const content = Array.from({ length: 20_001 }, (_, i) => `${i + 1}`).join(
      "\n",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => viewReply(path, content)),
    );
    render(
      <FileViewer
        fileRef={{ path, home: true }}
        headerActions={headerActions}
      />,
    );
    const text = await screen.findByTestId("file-viewer-text");
    expect(text.classList.contains("ah-file-viewer-text-plain")).toBe(true);
    expect(text.querySelectorAll("pre")).toHaveLength(2);
  });

  it("previews Markdown by default, from source at a line, and switches by key", async () => {
    const path = "/srv/shared/notes.md";
    const content = "# Otsikko\n\nToinen rivi\n";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => viewReply(path, content)),
    );
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <FileViewer
          fileRef={{ path, home: true }}
          headerActions={headerActions}
        />,
      );
    });
    expect(screen.getByRole("heading", { name: "Otsikko" })).toBeTruthy();
    expect(
      screen.getByTestId("file-viewer-preview").getAttribute("data-kind"),
    ).toBe("markdown");
    expect(
      screen.getByTestId("editor-preview-toggle").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.getByTestId("editor-text-toggle").getAttribute("aria-pressed"),
    ).toBe("false");
    fireEvent.click(screen.getByTestId("editor-text-toggle"));
    const source = screen.getByTestId("file-viewer-text");
    expect(screen.queryByTestId("file-viewer-preview")).toBeNull();
    source.focus();
    fireEvent.keyDown(source, {
      key: "p",
      code: "KeyP",
      ctrlKey: true,
      altKey: true,
    });
    const preview = await screen.findByTestId("file-viewer-preview");
    await waitFor(() => expect(document.activeElement).toBe(preview));
    fireEvent.keyDown(preview, { key: "Escape" });
    const back = await screen.findByTestId("file-viewer-text");
    await waitFor(() => expect(document.activeElement).toBe(back));
    view.unmount();

    const lineView = render(
      <FileViewer
        fileRef={{ path, line: 3, home: true }}
        headerActions={headerActions}
      />,
    );
    const markedSource = await screen.findByTestId("file-viewer-text");
    expect(screen.queryByTestId("file-viewer-preview")).toBeNull();
    expect(markedSource.querySelector("[data-marked]")?.textContent).toBe(
      "Toinen rivi\n",
    );
    fireEvent.click(screen.getByTestId("editor-preview-toggle"));
    await screen.findByTestId("file-viewer-preview");
    lineView.rerender(
      <FileViewer
        fileRef={{ path, line: 3, home: true }}
        headerActions={headerActions}
      />,
    );
    const backAtLine = await screen.findByTestId("file-viewer-text");
    expect(screen.queryByTestId("file-viewer-preview")).toBeNull();
    expect(backAtLine.querySelector("[data-marked]")?.textContent).toBe(
      "Toinen rivi\n",
    );
  });

  it("resolves relative links and images against the viewed file and keeps task boxes", async () => {
    const path = "/srv/notes/readme.md";
    const content = [
      "# Notes",
      "",
      "- [x] done",
      "",
      "See [sibling](./sibling.md:3) and [parent](../top.md).",
      "",
      "Inline `npm`, `git status` and `a.md:3`.",
      "",
      "![Chart](chart.png)",
      "",
      "![Missing](missing.png)",
    ].join("\n");
    const fetch = vi.fn(async (url: string) => {
      const target = new URL(url, "http://viewer.invalid");
      if (target.pathname === "/api/v1/files/view")
        return viewReply(path, content);
      if (target.pathname === "/api/v1/files/image") {
        const imagePath = target.searchParams.get("path");
        if (imagePath === "/srv/notes/chart.png")
          return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
            status: 200,
            headers: { "Content-Type": "image/png" },
          });
        return reply(404, {
          schema_version: 1,
          error: { code: "file_missing", message: "missing" },
        });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetch);
    const open = vi.fn();
    render(
      <FileLinkContext.Provider value={{ open }}>
        <FileViewer
          fileRef={{ path, home: true }}
          headerActions={headerActions}
        />
      </FileLinkContext.Provider>,
    );
    await screen.findByRole("heading", { name: "Notes" });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: "sibling" }));
    expect(open).toHaveBeenCalledWith(
      { path: "/srv/notes/sibling.md", line: 3, home: true },
      expect.any(String),
    );
    fireEvent.click(screen.getByRole("link", { name: "parent" }));
    expect(open).toHaveBeenCalledWith(
      { path: "/srv/top.md", home: true },
      expect.any(String),
    );
    expect(screen.queryByRole("link", { name: "npm" })).toBeNull();
    expect(screen.queryByRole("link", { name: "git status" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "a.md:3" }));
    expect(open).toHaveBeenCalledWith(
      { path: "/srv/notes/a.md", line: 3, home: true },
      expect.any(String),
    );
    expect(
      (await screen.findByRole("img", { name: "Chart" })).getAttribute("src"),
    ).toBe("blob:chart");
    await screen.findByTestId("markdown-image-unavailable");
    expect(
      fetch.mock.calls.some(([url]) =>
        String(url).includes(encodeURIComponent("/srv/notes/chart.png")),
      ),
    ).toBe(true);
  });

  it("does not offer a workspace-only start page preview", async () => {
    const path = "~/.agents/start-page.md";
    const fetch = vi.fn(async (_url: string) =>
      viewReply(path, "---\ntitle: Draft\n---\n# Intro\n"),
    );
    vi.stubGlobal("fetch", fetch);
    render(
      <FileViewer
        fileRef={{ path, home: true }}
        headerActions={headerActions}
      />,
    );
    await screen.findByRole("heading", { name: "Intro" });
    expect(screen.queryByTestId("preview-check")).toBeNull();
    expect(screen.queryByTestId("start-page-preview")).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0][0])).toBe(
      `/api/v1/files/view?${new URLSearchParams({ path })}`,
    );
  });

  it("shows HTML in the inert sandboxed page preview", async () => {
    const path = "/srv/shared/page.html";
    const fetch = vi.fn(async () =>
      viewReply(path, "<h1>Hello</h1><script>bad()</script>"),
    );
    vi.stubGlobal("fetch", fetch);
    render(
      <FileViewer
        fileRef={{ path, home: true }}
        headerActions={headerActions}
      />,
    );
    const frame = await screen.findByTestId("editor-preview-page");
    expect(
      screen.getByTestId("file-viewer-preview").getAttribute("data-kind"),
    ).toBe("page");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("tells an unreadable file from a missing one and shows no reply text", async () => {
    for (const [code, status, problem] of [
      ["file_not_readable", 403, "not_readable"],
      ["file_missing", 404, "missing"],
      ["file_unsupported", 415, "unsupported"],
    ] as const) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          reply(status, {
            schema_version: 1,
            error: { code, message: "secret detail" },
          }),
        ),
      );
      const { unmount } = render(
        <FileViewer
          fileRef={{ path: "~/private/a.md", home: true }}
          headerActions={headerActions}
        />,
      );
      const shown = await screen.findByTestId("file-viewer-problem");
      expect(shown.getAttribute("data-problem")).toBe(problem);
      expect(document.body.textContent).not.toContain("secret detail");
      unmount();
    }
  });

  it("refuses a reply that names another path", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        reply(200, {
          schema_version: 1,
          path: "/etc/other.conf",
          content: "x",
          size_bytes: 1,
        }),
      ),
    );
    render(
      <FileViewer
        fileRef={{ path: "/etc/app.conf", home: true }}
        headerActions={headerActions}
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByTestId("file-viewer-problem").getAttribute("data-problem"),
      ).toBe("unavailable"),
    );
  });
});
