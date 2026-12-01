import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type EditorDocument,
  readEditorFile,
  readEditorImage,
  saveEditorFile,
  validEditorText,
} from "./editorFiles";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});
const document: EditorDocument = {
  schema_version: 1,
  workspace_id: "ws_example123",
  path: "text.txt",
  content: "base",
  version: `sha256:v1:${"a".repeat(64)}`,
  bom: false,
  newline: "none",
  encoding: "utf-8",
  size_bytes: 4,
  mode: 384,
};
const reply = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
describe("editor text and HTTP boundary", () => {
  it("refuses active content and bounds image bodies even without Content-Length", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const type of [
      "text/html",
      "image/svg+xml",
      "application/octet-stream",
    ]) {
      fetch.mockResolvedValueOnce(
        new Response("unsafe", { headers: { "Content-Type": type } }),
      );
      await expect(
        readEditorImage(document.workspace_id, "picture.png"),
      ).rejects.toThrow();
    }
    fetch.mockResolvedValueOnce(
      new Response(new Uint8Array(32 * 1024 * 1024 + 1), {
        headers: { "Content-Type": "image/png" },
      }),
    );
    await expect(
      readEditorImage(document.workspace_id, "picture.png"),
    ).rejects.toMatchObject({ code: "too_large" });
    fetch.mockClear();
    await expect(
      readEditorImage(document.workspace_id, "../picture.png"),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("refuses lone surrogates and control encodings before writing, not legitimate replacement characters", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const text of ["\ud800", "\udc00", "\ud800a", "a\r\nb", "a\0b"]) {
      expect(validEditorText(text)).toBe(false);
      expect((await saveEditorFile(document, text, "csrf")).kind).toBe(
        "invalid",
      );
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(validEditorText("😀\ufffd\n")).toBe(true);
  });
  it("rejects wrong identity/resource, unknown fields and unsupported major versions", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const value of [
      { ...document, workspace_id: "ws_other123" },
      { ...document, path: "elsewhere.txt" },
      { ...document, schema_version: 2 },
      { ...document, unexpected: true },
      { ...document, content: "\ud800" },
    ]) {
      fetch.mockResolvedValueOnce(reply(value));
      await expect(
        readEditorFile(document.workspace_id, document.path),
      ).rejects.toThrow();
    }
  });
  it("keeps failed or malformed successful saves uncertain and never retries", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const response of [
      reply({ error: { code: "file_io_failed" } }, 503),
      reply({}),
      reply({ ...document, workspace_id: "ws_other123" }),
    ]) {
      fetch.mockResolvedValueOnce(response);
      expect((await saveEditorFile(document, "changed", "csrf")).kind).toBe(
        "uncertain",
      );
    }
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("caps a streamed reply without trusting content length", async () => {
    let canceled = false;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(8 * 1024 * 1024 + 1));
      },
      cancel() {
        canceled = true;
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          headers: {
            "Content-Type": "application/json",
            "Content-Length": "2",
          },
        }),
      ),
    );
    await expect(
      readEditorFile(document.workspace_id, document.path),
    ).rejects.toThrow();
    expect(canceled).toBe(true);
  });
});
