import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ItemSharing, SharePerson } from "../app/internalShares";
import { sharePersonMatches, ViewSharingMenu } from "./ViewSharingMenu";

// The Enter that picks an IME candidate must not pick a person to share with.
it("does not choose a recipient or leave the search while an input method composes", async () => {
  const sharing: ItemSharing = {
    named: true,
    available: true,
    shown: false,
    follows: false,
    following: false,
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
  await user.click(await screen.findByTestId("view-sharing-named"));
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

describe("sharePersonMatches", () => {
  const person = (display_name: string, login?: string): SharePerson => ({
    subject: "u-1",
    display_name,
    login,
  });

  it.each([
    ["Japanese family name", "山田花子", "山田", true],
    ["Japanese given name", "山田花子", "花子", true],
    ["Japanese inside a name", "山田花子", "田花", true],
    ["Chinese given name", "林晓雨", "晓雨", true],
    ["Latin at a word start", "Ada Lovelace", "love", true],
    ["Latin inside a word", "Ada Lovelace", "ovel", false],
    ["hyphenated word start", "Ada-Lovelace", "love", true],
    ["hyphenated inside a word", "Ada-Lovelace", "ovel", false],
    ["mixed unspaced given name", "Yamada 花子", "花子", true],
    ["mixed Latin word start", "山田 Hanako", "hanako", true],
    ["mixed Latin inside a word", "山田 Hanako", "anako", false],
  ])("%s: %s finds %s, %s", (_, name, query, expected) => {
    expect(sharePersonMatches(person(name), query)).toBe(expected);
  });

  it("matches login words too", () => {
    expect(
      sharePersonMatches(person("山田花子", "hanako-example"), "hanako"),
    ).toBe(true);
    expect(
      sharePersonMatches(person("山田花子", "hanako-example"), "example"),
    ).toBe(true);
  });

  it("needs every query word", () => {
    expect(sharePersonMatches(person("山田 花子"), "山田 花子")).toBe(true);
    expect(sharePersonMatches(person("山田 花子"), "山田 晓雨")).toBe(false);
  });
});
