import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { TrashNotice } from "./TrashNotice";
import * as workspaceTrash from "./workspaceTrash";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const trashed = (restore?: "unavailable") => ({
  name: "synthetic",
  result: {
    schema_version: 1 as const,
    state: "trashed" as const,
    workspace_id: "ws_synthetic",
    entry: "synthetic",
    ...(restore ? { restore } : {}),
  },
});

// A move at a full quota has no Trash record (host workspace_delete_linux.go),
// so offering an undo would promise a restore the host refuses; the notice
// stays until closed and still leads to the Trash, where it can be deleted.
it("offers no undo for a move the Trash could not record", () => {
  const { unmount } = render(
    <MemoryRouter>
      <TrashNotice
        outcome={trashed()}
        csrf="csrf"
        refresh={() => {}}
        onClose={() => {}}
      />
    </MemoryRouter>,
  );
  expect(screen.getByTestId("restore-notice")).toBeTruthy();
  unmount();
  render(
    <MemoryRouter>
      <TrashNotice
        outcome={trashed("unavailable")}
        csrf="csrf"
        refresh={() => {}}
        onClose={() => {}}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByTestId("restore-notice")).toBeNull();
  expect(screen.getByTestId("notice-link")).toBeTruthy();
});

it("reports a failed remote check and keeps the Trash actions mounted if undo also fails", async () => {
  const outcome = trashed();
  vi.spyOn(workspaceTrash, "restoreTrashEntry").mockRejectedValue(new Error());
  render(
    <MemoryRouter>
      <TrashNotice
        outcome={{
          ...outcome,
          result: { ...outcome.result, kept_reason: "fetch_failed" },
        }}
        csrf="csrf"
        refresh={() => {}}
        onClose={() => {}}
      />
    </MemoryRouter>,
  );
  expect(
    screen
      .getByRole("alert")
      .closest("[data-service-status]")
      ?.getAttribute("data-service-status"),
  ).toBe("info");
  expect(screen.getByRole("alert").textContent).toContain(
    "Työtila jäi roskakoriin",
  );
  const link = screen.getByTestId("notice-link");
  const close = screen.getByTestId("notice-close");
  fireEvent.click(screen.getByTestId("restore-notice"));
  close.focus();
  await screen.findByTestId("archive-error");
  expect(screen.getByTestId("notice-link")).toBe(link);
  expect(document.activeElement).toBe(close);
});
