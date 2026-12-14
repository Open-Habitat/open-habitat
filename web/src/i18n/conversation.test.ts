import { expect, it } from "vitest";
import { conversationText } from "../text/conversation";

it.each([
  [1, 0, "1 viesti, luettu"],
  [2, 0, "2 viestiä, luettu"],
  [1, 1, "1/1 lukematta"],
  [3, 1, "1/3 lukematta"],
] as const)(
  "words the Finnish return divider for total %i and unread %i",
  (total, left, suffix) => {
    expect(conversationText.fi.sinceAway(total, left)).toBe(
      `Uutta, kun olit poissa · ${suffix}`,
    );
  },
);
