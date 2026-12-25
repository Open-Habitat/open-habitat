import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearOutboxes,
  enqueue,
  enqueueFirst,
  readOutbox,
  remove,
} from "./outbox";

const me = "wid_aaaaaaaa11";
const other = "wid_bbbbbbbb22";

describe("outbox", () => {
  beforeEach(() => localStorage.clear());

  it("keeps messages in the order written, each under its own ID", () => {
    const a = enqueue(me, "pi:1", "ensin");
    const b = enqueue(me, "pi:1", "sitten", { entry_key: "e1" });
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual([
      "ensin",
      "sitten",
    ]);
    expect(a?.command_id).not.toBe(b?.command_id);
    expect(readOutbox(me, "pi:1")[1].reply_to).toEqual({ entry_key: "e1" });
    // Another conversation or person has its own line.
    expect(readOutbox(me, "pi:2")).toEqual([]);
    expect(readOutbox(other, "pi:1")).toEqual([]);
  });

  it("does not keep an empty message", () => {
    expect(enqueue(me, "pi:1", "  \n")).toBeUndefined();
    expect(readOutbox(me, "pi:1")).toEqual([]);
  });

  it("takes one message out of the line and says whether it was there", () => {
    const a = enqueue(me, "pi:1", "a");
    const b = enqueue(me, "pi:1", "b");
    expect(remove(me, "pi:1", a?.command_id ?? "")?.text).toBe("a");
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual(["b"]);
    // Gone already, from another tab for example: nothing to send twice.
    expect(remove(me, "pi:1", a?.command_id ?? "")).toBeUndefined();
    expect(remove(me, "pi:1", b?.command_id ?? "")?.text).toBe("b");
    expect(localStorage.length).toBe(0);
  });

  it("puts earlier-written messages ahead of the line", () => {
    enqueue(me, "pi:1", "myöhemmin");
    enqueueFirst(me, "pi:1", [
      { command_id: crypto.randomUUID(), text: "aiemmin" },
    ]);
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual([
      "aiemmin",
      "myöhemmin",
    ]);
  });

  it("drops damaged records instead of sending them", () => {
    const good = crypto.randomUUID();
    const line = `nah:${me}:outbox:pi:1|`;
    localStorage.setItem(
      `${line}0000000000000001|not-an-id`,
      JSON.stringify({ command_id: "not-an-id", text: "x", created: 1 }),
    );
    localStorage.setItem(
      `${line}0000000000000002|${good}`,
      JSON.stringify({ command_id: good, text: "ok", created: 2 }),
    );
    // A record under a key that does not name it is not trusted either.
    localStorage.setItem(
      `${line}0000000000000009|${crypto.randomUUID()}`,
      JSON.stringify({ command_id: good, text: "wrong key", created: 9 }),
    );
    localStorage.setItem(
      `${line}0000000000000003|${crypto.randomUUID()}`,
      "{broken",
    );
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual(["ok"]);
  });

  it("does not lose a message when two tabs change the line at once", () => {
    // Each tab's change is one key: another tab's add or remove, made from
    // a view that predates it, cannot overwrite it.
    const a = enqueue(me, "pi:1", "a");
    const viewOfTabTwo = readOutbox(me, "pi:1");
    remove(me, "pi:1", a?.command_id ?? "");
    enqueue(me, "pi:1", "b");
    expect(viewOfTabTwo.map((i) => i.text)).toEqual(["a"]);
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual(["b"]);
  });

  it("does not mix up conversations whose IDs share a beginning", () => {
    enqueue(me, "pi:1", "yksi");
    enqueue(me, "pi:10", "kymmenen");
    expect(readOutbox(me, "pi:1").map((i) => i.text)).toEqual(["yksi"]);
  });

  it("tells the caller when the browser refuses to store the message", () => {
    const set = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
    expect(enqueue(me, "pi:1", "ei mahdu")).toBeUndefined();
    set.mockRestore();
    expect(readOutbox(me, "pi:1")).toEqual([]);
  });

  it("keeps the returned-text replacement with the queued message", () => {
    const id = "aaaaaaaa-0000-4000-8000-00000000000a";
    enqueue(me, "pi:1", "palautettu", undefined, [id], true);
    const [item] = readOutbox(me, "pi:1");
    expect(item.replaces).toEqual([id]);
    expect(item.replaces_only).toBe(true);
  });

  it("is wiped with its person, and only theirs", () => {
    enqueue(me, "pi:1", "minun");
    enqueue(me, "pi:2", "minun toinen");
    enqueue(other, "pi:1", "toisen");
    clearOutboxes(me);
    expect(readOutbox(me, "pi:1")).toEqual([]);
    expect(readOutbox(me, "pi:2")).toEqual([]);
    expect(readOutbox(other, "pi:1").map((i) => i.text)).toEqual(["toisen"]);
    // A reload at the login boundary does not know the person: all go.
    clearOutboxes();
    expect(readOutbox(other, "pi:1")).toEqual([]);
  });
});
