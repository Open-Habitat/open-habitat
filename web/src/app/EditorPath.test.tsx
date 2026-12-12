import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { EditorPath } from "./EditorPath";
import {
  createEditorFile,
  type EditorListing,
  listEditorFiles,
} from "./editorFiles";

vi.mock("./editorFiles", async (load) => ({
  ...(await load<typeof import("./editorFiles")>()),
  listEditorFiles: vi.fn(),
  createEditorFile: vi.fn(),
}));
const workspace = "ws_example123";
const listing = (path: string, name: string): EditorListing => ({
  workspace_id: workspace,
  path,
  entries: [{ name, kind: "file" }],
  truncated: false,
});

it("does not present a late folder response under a newer breadcrumb", async () => {
  let finish!: (data: EditorListing) => void;
  const delayed = new Promise<EditorListing>((resolve) => {
    finish = resolve;
  });
  vi.mocked(listEditorFiles)
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(listing("src", "selected.ts"));
  const onOpen = vi.fn();
  render(
    <EditorPath
      workspace={workspace}
      csrf="synthetic"
      path="src/selected.ts"
      onOpen={onOpen}
    />,
  );
  fireEvent.click(screen.getByTestId("editor-picker"));
  fireEvent.click(screen.getAllByTestId("editor-path-segment")[0]);
  const entry = await screen.findByTestId("editor-file-entry");
  expect(entry.getAttribute("data-path")).toBe("src/selected.ts");
  await act(async () => finish(listing("", "unrelated.md")));
  expect(screen.getAllByTestId("editor-file-entry")).toEqual([entry]);
  fireEvent.click(entry);
  expect(onOpen).toHaveBeenCalledWith("src/selected.ts");
});

it("does not retry or open a file automatically after an uncertain creation", async () => {
  vi.mocked(listEditorFiles).mockResolvedValueOnce(listing("", "existing.md"));
  vi.mocked(createEditorFile).mockResolvedValueOnce({ kind: "uncertain" });
  const onOpen = vi.fn();
  render(<EditorPath workspace={workspace} csrf="synthetic" onOpen={onOpen} />);
  fireEvent.click(screen.getByTestId("editor-picker"));
  fireEvent.click(await screen.findByTestId("editor-path-new"));
  fireEvent.change(screen.getByTestId("editor-path-name"), {
    target: { value: "new.md" },
  });
  const form = screen.getByTestId("editor-path-create").closest("form");
  if (!form) throw new Error("Missing file creation form");
  fireEvent.submit(form);
  const dialog = screen.getByTestId("editor-file-picker");
  await within(dialog).findByRole("status");
  fireEvent.submit(form);
  expect(createEditorFile).toHaveBeenCalledTimes(1);
  expect(onOpen).not.toHaveBeenCalled();
});
