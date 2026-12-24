import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { ItemSharing } from "../app/internalShares";
import { ViewSharingMenu } from "./ViewSharingMenu";

// The Enter that picks an IME candidate must not pick a person to share with.
it("does not choose a recipient or leave the search while an input method composes", async () => {
  const sharing: ItemSharing = {
    named: true,
    available: true,
    shown: false,
    follows: false,
    recipients: [],
    directory: async () => [
      { subject: "u-1", display_name: "山田 花子", login: "hanako-example" },
    ],
    save: vi.fn(),
  };
  render(
    <ViewSharingMenu
      sharing={sharing}
      isPublic={false}
      publicAvailable={false}
      onPublic={() => {}}
    />,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button"));
  const menu = await screen.findByTestId("view-sharing-menu");
  await user.click(within(menu).getAllByRole("button")[1]);
  const person = await screen.findByRole<HTMLInputElement>("checkbox");
  const search = screen.getByRole("textbox") as HTMLInputElement;
  fireEvent.change(search, { target: { value: "山" } });
  fireEvent.keyDown(search, { key: "ArrowDown" });
  for (const ime of [{ isComposing: true }, { keyCode: 229 }]) {
    fireEvent.keyDown(search, { key: "Enter", ...ime });
    fireEvent.keyDown(search, { key: "Escape", ...ime });
  }
  expect(person.checked).toBe(false);
  expect(search.value).toBe("山");
  fireEvent.keyDown(search, { key: "Enter" });
  await waitFor(() => expect(person.checked).toBe(true));
});
