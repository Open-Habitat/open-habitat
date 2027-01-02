import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Load the lazy preview frame and Markdown renderer with the test file, not
// inside a findBy wait while the machine is loaded.
import "./DocumentPreviewFrame";
import "./MarkdownRenderer";
import { BrowserEditor } from "./BrowserEditor";
import { FileLinkContext } from "./fileRefs";

const document = {
  path: "docs/notes/readme.md",
  content: "See [parent](../top.md).\n\n![Chart](../img/chart.png)",
  revision: 1,
};

describe("the workspace editor's Markdown preview", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:editor-chart");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens relative links in the editor and shows relative images from the workspace", async () => {
    const fetch = vi.fn(async (url: string) => {
      expect(url).toBe(
        `/api/v1/workspaces/editor/image?${new URLSearchParams({ workspace_id: "ws_example123", path: "docs/img/chart.png" })}`,
      );
      return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
        status: 200,
        headers: { "Content-Type": "image/png" },
      });
    });
    vi.stubGlobal("fetch", fetch);
    const open = vi.fn();
    render(
      <FileLinkContext.Provider value={{ open }}>
        <BrowserEditor
          workspace="ws_example123"
          csrf="synthetic-csrf"
          engine="codemirror6"
          document={document}
          dirty={false}
          saving={false}
          loading={false}
          onChange={() => {}}
          onSave={() => {}}
          onImportNow={() => {}}
          onUndoImport={() => {}}
          onReimport={() => {}}
        />
      </FileLinkContext.Provider>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "parent" }));
    expect(open).toHaveBeenCalledWith(
      { path: "docs/top.md" },
      expect.any(String),
    );
    const chart = await screen.findByRole("img", { name: "Chart" });
    expect(chart.getAttribute("src")).toBe("blob:editor-chart");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
