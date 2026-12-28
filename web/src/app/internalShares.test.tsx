import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AccountWithSharingProvider,
  type ItemSharing,
  shareFollow,
  useItemSharing,
} from "./internalShares";
import { resetViewLinks } from "./viewLinks";

const item = `v${"a".repeat(26)}`;
const older = `v${"b".repeat(26)}`;
const address = `a${"c".repeat(26)}`;
const recipient = {
  subject: "github:101",
  display_name: "Example Reader",
  removed: false,
};

type Owned = {
  address_id: string;
  item_id: string;
  revision: string;
  recipients: (typeof recipient)[];
  ended_at?: string;
  follow?: {
    state: "following" | "paused" | "delayed";
    changed_at: string;
    stepped_back: boolean;
    versions: {
      item_id: string;
      title: string;
      created_at: string;
      state: "current" | "earlier";
    }[];
  };
};

function list(named: boolean, owned: Owned[]) {
  return {
    schema_version: 1,
    named,
    owned,
    received: [],
    ended: [],
  };
}

function probeFor(
  id: string,
  onSharing: (sharing?: ItemSharing) => void,
  followable = true,
) {
  return function Probe() {
    onSharing(useItemSharing(id, followable));
    return null;
  };
}

function serve(reply: ReturnType<typeof list>, writes: unknown[] = []) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/v1/view-shares" && !init?.method)
      return Response.json(reply);
    if (url === "/api/v1/view-shares") {
      writes.push(JSON.parse(String(init?.body)));
      return Response.json({ schema_version: 1, share: reply.owned[0] });
    }
    if (url === "/api/v1/view-addresses")
      return new Response(null, { status: 204 });
    return new Response(null, { status: 404 });
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  resetViewLinks();
});

describe("the sharing menu's entry", () => {
  it("is hidden when sharing is off and the output's share has ended", async () => {
    serve(
      list(false, [
        {
          address_id: address,
          item_id: item,
          revision: "",
          recipients: [],
          ended_at: "2026-12-27T10:00:00Z",
        },
      ]),
    );
    let seen: ItemSharing | undefined;
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        {(() => {
          const Probe = probeFor(item, (sharing) => {
            seen = sharing;
          });
          return <Probe />;
        })()}
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen).toBeUndefined());
  });

  it("stays offered while a named share is live so it can be ended", async () => {
    const writes: unknown[] = [];
    serve(
      list(false, [
        {
          address_id: address,
          item_id: item,
          revision: "",
          recipients: [recipient],
        },
      ]),
      writes,
    );
    let seen: ItemSharing | undefined;
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        {(() => {
          const Probe = probeFor(item, (sharing) => {
            seen = sharing;
          });
          return <Probe />;
        })()}
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen).toBeDefined());
    expect(seen?.available).toBe(false);
    expect(seen?.recipients).toHaveLength(1);
    await seen?.save([], true);
    expect(writes).toEqual([
      { id: address, revision: "", recipients: [], private: true },
    ]);
  });

  it("keeps the menu on the newest version of a live following share only", async () => {
    const reply = list(false, [
      {
        address_id: address,
        item_id: older,
        revision: "",
        recipients: [recipient],
        follow: {
          state: "following",
          changed_at: "2026-12-27T10:00:00Z",
          stepped_back: false,
          versions: [
            {
              item_id: item,
              title: "Newest",
              created_at: "2026-12-27T10:00:00Z",
              state: "current",
            },
            {
              item_id: older,
              title: "Older",
              created_at: "2026-12-26T10:00:00Z",
              state: "earlier",
            },
          ],
        },
      },
    ]);
    serve(reply);
    const seen = new Map<string, ItemSharing | undefined>();
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        {(() => {
          const Newest = probeFor(item, (sharing) => {
            seen.set(item, sharing);
          });
          const Older = probeFor(older, (sharing) => {
            seen.set(older, sharing);
          });
          return (
            <>
              <Newest />
              <Older />
            </>
          );
        })()}
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen.get(item)).toBeDefined());
    expect(seen.get(older)).toBeUndefined();
  });

  it("knows whether a press leaves recipients following new versions", () => {
    const following = {
      state: "following" as const,
      changed_at: "2026-12-27T10:00:00Z",
      stepped_back: false,
      versions: [],
    };
    expect(shareFollow(undefined, true, true)).toBe(true);
    expect(shareFollow(undefined, true, false)).toBe(false);
    expect(shareFollow({}, false, true)).toBe(false);
    expect(shareFollow({ follow: following }, false, true)).toBe(true);
    expect(
      shareFollow({ follow: { ...following, state: "delayed" } }, false, true),
    ).toBe(true);
    expect(
      shareFollow({ follow: { ...following, state: "paused" } }, false, true),
    ).toBe(false);
  });

  it("knows that later versions are followed when the response does", async () => {
    serve(
      list(true, [
        {
          address_id: address,
          item_id: item,
          revision: "",
          recipients: [recipient],
          follow: {
            state: "following",
            changed_at: "2026-12-27T10:00:00Z",
            stepped_back: false,
            versions: [
              {
                item_id: item,
                title: "Sample output",
                created_at: "2026-12-27T10:00:00Z",
                state: "current",
              },
            ],
          },
        },
      ]),
    );
    let seen: ItemSharing | undefined;
    const Probe = probeFor(item, (value) => {
      seen = value;
    });
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <Probe />
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen?.following).toBe(true));
  });

  it("is offered when named sharing is available without any share yet", async () => {
    serve(list(true, []));
    let seen: ItemSharing | undefined;
    const Probe = probeFor(item, (sharing) => {
      seen = sharing;
    });
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <Probe />
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen?.named).toBe(true));
    expect(seen?.available).toBe(true);
    expect(seen?.following).toBe(true);
  });

  it("does not promise following for a first share whose output is unknown", async () => {
    serve(list(true, []));
    let seen: ItemSharing | undefined;
    const Probe = probeFor(
      item,
      (sharing) => {
        seen = sharing;
      },
      false,
    );
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <Probe />
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen?.named).toBe(true));
    expect(seen?.following).toBe(false);
  });

  it("does not promise following for a frozen or paused share", async () => {
    serve(
      list(true, [
        {
          address_id: address,
          item_id: item,
          revision: "",
          recipients: [recipient],
        },
      ]),
    );
    let seen: ItemSharing | undefined;
    const Frozen = probeFor(item, (value) => {
      seen = value;
    });
    const frozen = render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <Frozen />
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen?.named).toBe(true));
    expect(seen?.following).toBe(false);
    frozen.unmount();
    serve(
      list(true, [
        {
          address_id: address,
          item_id: item,
          revision: "",
          recipients: [recipient],
          follow: {
            state: "paused",
            changed_at: "2026-12-27T10:00:00Z",
            stepped_back: false,
            versions: [
              {
                item_id: item,
                title: "Sample output",
                created_at: "2026-12-27T10:00:00Z",
                state: "current",
              },
            ],
          },
        },
      ]),
    );
    seen = undefined;
    const Paused = probeFor(item, (value) => {
      seen = value;
    });
    render(
      <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
        <Paused />
      </AccountWithSharingProvider>,
    );
    await waitFor(() => expect(seen?.following).toBe(false));
  });
});
