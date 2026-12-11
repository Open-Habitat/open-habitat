import { beforeEach, describe, expect, it } from "vitest";
import { forgetIdentity, lastSeenIdentity, rememberIdentity } from "./lastSeen";
import { enqueue, readOutbox } from "./outbox";

const me = "wid_aaaaaaaa11";
const other = "wid_bbbbbbbb22";

describe("last seen identity", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("is kept for a page opened offline, and forgotten on request", () => {
    expect(lastSeenIdentity()).toBeUndefined();
    rememberIdentity(me);
    expect(lastSeenIdentity()).toBe(me);
    forgetIdentity();
    expect(lastSeenIdentity()).toBeUndefined();
  });

  it("is not believed unless it looks like an identity", () => {
    localStorage.setItem("nah:last-seen-identity", "someone");
    expect(lastSeenIdentity()).toBeUndefined();
  });

  it("takes the previous person's unsent writing with it when somebody else is seen", () => {
    rememberIdentity(me);
    enqueue(me, "pi:1", "minun viestini");
    sessionStorage.setItem(`nah:${me}:draft:pi:1`, "luonnos");
    rememberIdentity(me);
    expect(readOutbox(me, "pi:1")).toHaveLength(1);
    rememberIdentity(other);
    expect(readOutbox(me, "pi:1")).toEqual([]);
    expect(sessionStorage.getItem(`nah:${me}:draft:pi:1`)).toBeNull();
    expect(lastSeenIdentity()).toBe(other);
  });
});
