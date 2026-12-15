import { describe, expect, it } from "vitest";
import type { MessagingChat } from "./messagingSettings";
import {
  bulkPick,
  canPick,
  hasUnsavablePicks,
  refreshSignalChats,
  signalMatches,
  togglePick,
  twinDiscriminator,
  twinNames,
  undoBulk,
} from "./signalPicker";

const day = 86_400_000;
const now = 100 * day;
const chat = (
  id: string,
  label: string,
  fields?: Partial<MessagingChat>,
): MessagingChat => ({
  id,
  label,
  selected: false,
  ...fields,
});
const zoe = chat("zoe", "Zoë Example", {
  number: "+15550122",
  profile_name: "Zed",
  last_activity: now - 7 * day,
});
const number = chat("unknown", "+15550144");
const earlier = chat("earlier", "Other", {
  selected: true,
  last_activity: now - 29 * day,
});
const group = chat("group", "Example group", { group: true });
const chats = [zoe, number, earlier, group];

describe("Signal picker", () => {
  it("matches normalized names, Signal profiles and formatted phone queries of at least three digits", () => {
    const search = (q: string) => signalMatches(chats, q, "all", now);
    expect(search(" ZOE\u0308 ")).toEqual([zoe]);
    expect(search("zed")).toEqual([zoe]);
    expect(search("(012) 2")).toEqual([zoe]);
    expect(search("144")).toEqual([number]);
    expect(search("14")).toEqual([]);
    expect(search("+1")).toEqual([]);
  });

  it("keeps unknown times distinct from old messages and excludes groups from time filters", () => {
    expect(signalMatches(chats, "", "7", now)).toEqual([zoe]);
    expect(signalMatches(chats, "", "30", now)).toEqual([zoe, earlier]);
    expect(signalMatches(chats, "", "unknown", now)).toEqual([number]);
    expect(signalMatches(chats, "other", "7", now)).toEqual([]);
  });

  it("adds only selectable current matches and undoes only what the bulk action added", () => {
    const ids = signalMatches(chats, "example", "all", now)
      .filter((c) => canPick(c, "available"))
      .map((c) => c.id);
    const draft = bulkPick({ picks: [earlier.id] }, ids);
    const newMatch = chat("new", "New Example");
    expect(
      signalMatches([...chats, newMatch], "example", "all", now),
    ).toContain(newMatch);
    expect(draft.picks).toEqual([earlier.id, zoe.id]);
    expect(undoBulk(draft).picks).toEqual([earlier.id]);
    expect(canPick(zoe, "unavailable")).toBe(false);
    expect(canPick(earlier, "unavailable")).toBe(true);
  });

  it("keeps hidden and earlier selections, exceptions and later deliberate edits across undo", () => {
    const start = { picks: [earlier.id, zoe.id] };
    const draft = bulkPick(start, [zoe.id, number.id, "exception", "another"]);
    const except = togglePick(draft, "exception", false);
    const changed = togglePick(
      togglePick(except, number.id, false),
      number.id,
      true,
    );
    expect(undoBulk(changed).picks).toEqual([earlier.id, zoe.id, number.id]);
  });

  it("lengthens matching number tails so two choices don't look alike", () => {
    const one = chat("one", "Alex Example", { number: "+15550100122" });
    const two = chat("two", "alex example", { number: "+15550200122" });
    expect(twinDiscriminator(one, [one, two])).toEqual({
      kind: "tail",
      value: "100122",
    });
    expect(twinDiscriminator(two, [one, two])).toEqual({
      kind: "tail",
      value: "200122",
    });
  });

  it("uses distinct shared groups when numberless twins share a profile name", () => {
    const one = chat("one", "Alex", {
      profile_name: "Alexander",
      shared_group: "Work",
    });
    const two = chat("two", "Alex", {
      profile_name: "alexander",
      shared_group: "Friends",
    });
    expect(twinDiscriminator(one, [one, two])).toEqual({
      kind: "group",
      value: "Work",
    });
    expect(twinDiscriminator(two, [one, two])).toEqual({
      kind: "group",
      value: "Friends",
    });
  });

  it("blocks known-invalid saves without removing pending choices", () => {
    const draft = { picks: [earlier.id, zoe.id] };
    const active = { app: "signal", state: "available", chats } as const;
    expect(hasUnsavablePicks(active, draft.picks)).toBe(false);
    expect(
      hasUnsavablePicks({ ...active, chats: [earlier] }, draft.picks),
    ).toBe(true);
    expect(
      hasUnsavablePicks({ ...active, state: "unavailable" }, draft.picks),
    ).toBe(true);
    expect(
      hasUnsavablePicks({ ...active, state: "unavailable" }, [earlier.id]),
    ).toBe(false);
    expect(draft.picks).toEqual([earlier.id, zoe.id]);
  });

  it("renames the same id in place and identifies twins without mutating selections", () => {
    const draft = bulkPick({ picks: [] }, [number.id]);
    const renamed = {
      ...number,
      label: "Zoe\u0308 example",
      number: number.label,
    };
    const refreshed = refreshSignalChats(
      chats,
      [renamed, zoe, earlier, group],
      new Map(),
    );
    expect(refreshed.chats).toEqual([zoe, renamed, earlier, group]);
    expect(refreshed.renamed.get(number.id)).toBe(number.label);
    expect(twinNames(refreshed.chats)).toEqual(new Set(["zoë example"]));
    expect(draft.picks).toEqual([number.id]);
    expect(
      refreshSignalChats(refreshed.chats, refreshed.chats, refreshed.renamed)
        .renamed,
    ).toEqual(refreshed.renamed);
  });
});
