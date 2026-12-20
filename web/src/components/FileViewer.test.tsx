import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileViewer } from "./FileViewer";

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const headerActions = {
  collapsed: false,
  onToggleCollapsed: () => {},
  onClose: () => {},
};

describe("FileViewer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the linked path itself and marks the linked lines", async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this);
    };
    const fetch = vi.fn(async (_url: string) =>
      reply(200, {
        schema_version: 1,
        path: "/srv/shared/notes.txt",
        content: "one\ntwo\nthree\nfour\n",
        size_bytes: 19,
      }),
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
    const marked = text.querySelectorAll("[data-marked]");
    expect(marked).toHaveLength(1);
    expect(marked[0].textContent).toBe("two\nthree");
    expect(marked[0].getAttribute("data-line")).toBe("2");
    expect(scrolled[0]).toBe(marked[0]);
    // The file's text is shown unchanged around the mark.
    expect(text.querySelector("pre:last-child")?.textContent).toBe(
      "one\ntwo\nthree\nfour\n",
    );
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
