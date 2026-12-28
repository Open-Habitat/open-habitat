import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Entry } from "./HistoryView";
import { AccountWithSharingProvider } from "./internalShares";
import {
  closeBrowserView,
  openBrowserView,
  useServerBrowser,
} from "./serverBrowser";
import { useAssetsControl, useEditorSlot, ViewHost } from "./ViewHost";
import { resetViewLinks } from "./viewLinks";

const view = {
  view_id: "vabcdefghijklmnopqrstuvwxyz",
  title: "Raportti <b>x</b>",
  entry: "index.html",
  files: 2,
  bytes: 2048,
  created_at: "2026-10-25T12:00:00Z",
  conversation_id: "pi:11111111-1111-4111-8111-111111111111",
};
const handoff = `https://oh-view-${"a".repeat(52)}.example.invalid/_open-habitat/handoff?token=${"T".repeat(43)}`;
const notice = {
  notice_id: "22222222-2222-4222-8222-222222222222",
  origin: "agent" as const,
  timestamp: "2026-10-25T12:00:00Z",
  text: view.title,
  persistence: "persisted" as const,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function entry(withView: boolean) {
  return (
    <Entry
      entry={{
        entry_key: withView ? "offer" : "plain",
        kind: "unknown",
        content: {
          media_type: "text/plain",
          text: notice.text,
          complete: true,
        },
        notice: withView
          ? { ...notice, view }
          : { ...notice, notice_id: "33333333-3333-4333-8333-333333333333" },
      }}
    />
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("agent HTML view offers", () => {
  it("shows no offer where the installation has no view origin", async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetch);
      const page = render(
        <ViewHost csrf="csrf">
          {entry(true)}
          {entry(false)}
        </ViewHost>,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(page.queryByTestId("view-offer")).toBeNull();
      // An ordinary notice is unaffected.
      expect(page.getByTestId("agent-notice")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("recovers a failed first view read without a reload", async () => {
    vi.useFakeTimers();
    try {
      let listed = 0;
      const fetch = vi.fn(async (url: string) => {
        if (url === "/api/v1/views") {
          listed++;
          return listed === 1
            ? new Response(null, { status: 503 })
            : json({ schema_version: 1, views: [view] });
        }
        return new Response(null, { status: 204 });
      });
      vi.stubGlobal("fetch", fetch);
      const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
      await act(async () => {});
      expect(listed).toBe(1);
      expect(page.queryByTestId("view-offer")).toBeNull();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(listed).toBe(2);
      expect(page.getByTestId("view-offer")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps retrying a failed view read but stops when the page goes", async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi
        .fn()
        .mockResolvedValue(new Response(null, { status: 503 }));
      vi.stubGlobal("fetch", fetch);
      const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(fetch).toHaveBeenCalledTimes(2);
      page.unmount();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the panel in a sandboxed frame and a tab only through the app's own page", async () => {
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/views")
        return json({ schema_version: 1, views: [view] });
      if (url === "/auth/view") {
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({
          view_id: view.view_id,
        });
        return json({ schema_version: 1, url: handoff });
      }
      throw new Error(`unexpected ${url}`);
    });
    vi.stubGlobal("fetch", fetch);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
    const card = await page.findByTestId("view-offer");
    // Agent text is data: the card's only link is its own download.
    expect(card.querySelectorAll("b,script")).toHaveLength(0);
    expect(
      [...card.querySelectorAll("a")].map((a) => a.dataset.testid),
    ).toEqual(["offer-download"]);

    fireEvent.click(page.getByTestId("offer-open-tab"));
    expect(open).toHaveBeenCalledWith(
      `/view?id=${view.view_id}`,
      "_blank",
      expect.stringContaining("noopener"),
    );

    // The whole card opens the view beside the conversation.
    const button = page.getByTestId("offer-open");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    button.focus();
    fireEvent.click(button);
    const frame = (await page.findByTestId("view-frame")) as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.src).toBe(`${handoff}#ah-theme=light`);
    expect(frame.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(card.dataset.open).toBe("true");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    // Its zip downloads from the app's own route.
    expect(page.getAllByTestId("offer-download")[0].getAttribute("href")).toBe(
      `/api/v1/views/${view.view_id}/zip`,
    );

    fireEvent.click(page.getByTestId("close-view"));
    expect(page.queryByTestId("view-panel")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button));

    // Pressing the open card again closes the panel.
    fireEvent.click(button);
    await page.findByTestId("view-frame");
    fireEvent.click(button);
    await waitFor(() => expect(page.queryByTestId("view-panel")).toBeNull());
    expect(card.dataset.open).toBeUndefined();
  });
});

it("a handoff that answers after displacement cannot take the slot back", async () => {
  let finish: (reply: Response) => void = () => {};
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const secondHandoff = handoff.replace("T".repeat(43), "S".repeat(43));
  const mint = vi
    .fn()
    .mockReturnValueOnce(pending)
    .mockImplementation(() =>
      Promise.resolve(json({ schema_version: 1, url: secondHandoff })),
    );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/views")
        return json({ schema_version: 1, views: [view] });
      if (url === "/auth/view") return mint();
      return new Response(null, { status: 204 });
    }),
  );
  function EditorControl() {
    const slot = useEditorSlot();
    return (
      <button
        type="button"
        data-testid="test-editor"
        aria-pressed={slot?.active}
        onClick={() => {
          slot?.setPresent(true);
          void slot?.show();
        }}
      >
        Open editor
      </button>
    );
  }
  const page = render(
    <ViewHost csrf="csrf">
      <EditorControl />
      {entry(true)}
    </ViewHost>,
  );
  fireEvent.click(await page.findByTestId("offer-open"));
  await waitFor(() => expect(mint).toHaveBeenCalledTimes(1));
  const editor = page.getByTestId("test-editor");
  fireEvent.click(editor);
  await act(async () => finish(json({ schema_version: 1, url: handoff })));
  expect(editor.getAttribute("aria-pressed")).toBe("true");
  expect(page.queryByTestId("view-frame")).toBeNull();
  fireEvent.click(page.getByTestId("slot-back"));
  const frame = await page.findByTestId("view-frame");
  expect(mint).toHaveBeenCalledTimes(2);
  expect(frame.getAttribute("src")).toBe(`${secondHandoff}#ah-theme=light`);
});

describe("phone Back", () => {
  it("closes the panel shown now after a view gives way to the browser", async () => {
    const identity = "phone-panel-switch";
    const before = { ...(window.history.state ?? {}) };
    delete before.ahPhonePanel;
    window.history.replaceState(before, "");
    vi.stubGlobal("innerWidth", 390);
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("max-width: 800px"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/views")
          return json({ schema_version: 1, views: [view] });
        if (url === "/auth/view")
          return json({ schema_version: 1, url: handoff });
        if (url === "/api/v1/browser")
          return json({
            schema_version: 1,
            state: "stopped",
            survives_restart: true,
            agent_connected: false,
            windows: [],
          });
        return new Response(null, { status: 204 });
      }),
    );
    function BrowserState() {
      useServerBrowser(identity, "csrf");
      return null;
    }
    const page = render(
      <>
        <BrowserState />
        <ViewHost identity={identity} csrf="csrf">
          {entry(true)}
        </ViewHost>
      </>,
    );
    try {
      fireEvent.click(await page.findByTestId("offer-open"));
      await page.findByTestId("view-frame");
      await waitFor(() =>
        expect(window.history.state?.ahPhonePanel).toMatch(/^slot-/),
      );
      act(() => openBrowserView("view"));
      await page.findByTestId("browser-view");
      expect(window.history.state?.ahPhonePanel).toMatch(/^slot-/);
      act(() => {
        window.history.replaceState(before, "");
        window.dispatchEvent(new PopStateEvent("popstate", { state: before }));
      });
      await waitFor(() =>
        expect(page.queryByTestId("browser-view")).toBeNull(),
      );
      await waitFor(() => expect(page.queryByTestId("view-panel")).toBeNull());
    } finally {
      page.unmount();
      closeBrowserView();
      window.history.replaceState(before, "");
    }
  });
});

describe("shared view addresses", () => {
  const reserved = {
    address_id: "aabcdefghijklmnopqrstuvwxyz",
    view_id: view.view_id,
    title: view.title,
    url: `https://${window.location.host}/n/${"E".repeat(43)}`,
    content_url: `https://oh-view-${"b".repeat(52)}.example.invalid/${"K".repeat(43)}/`,
    share_url: `https://${window.location.host}/n/${"E".repeat(43)}`,
    state: "private",
    created_at: "2026-10-29T12:00:00Z",
  };
  const shared = {
    ...reserved,
    state: "public",
    public_until: "2999-11-28T12:00:00Z",
  };
  afterEach(() => resetViewLinks());

  it("offers no public switch where the site has no addresses or shares nothing", async () => {
    for (const reply of [
      () => new Response(null, { status: 204 }),
      () => json({ schema_version: 1, max_days: 0, addresses: [shared] }),
    ]) {
      resetViewLinks();
      const fetch = vi.fn(async (url: string) =>
        url === "/api/v1/views"
          ? json({ schema_version: 1, views: [view] })
          : reply(),
      );
      vi.stubGlobal("fetch", fetch);
      const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
      await page.findByTestId("view-offer");
      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          "/api/v1/view-addresses",
          expect.anything(),
        ),
      );
      await act(async () => {});
      expect(page.queryByTestId("view-public")).toBeNull();
      expect(page.queryByTestId("view-copy-link")).toBeNull();
      page.unmount();
    }
  });

  function host(
    write: (url: string, body: Record<string, unknown>) => Response,
    list: () => Response = () =>
      json({ schema_version: 1, max_days: 90, addresses: [] }),
  ) {
    const writes: [string, unknown][] = [];
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/views")
        return json({ schema_version: 1, views: [view] });
      if (url === "/api/v1/view-addresses" && !init?.method) return list();
      const body = JSON.parse(String(init?.body));
      writes.push([url, body]);
      expect(
        (init?.headers as Record<string, string> | undefined)?.[
          "X-Agent-Host-CSRF"
        ],
      ).toBe("csrf");
      return write(url, body);
    });
    vi.stubGlobal("fetch", fetch);
    return { writes, fetch };
  }

  it("explains site-limit expiry on the offer without showing the public link", async () => {
    host(
      () => {
        throw new Error("unexpected write");
      },
      () =>
        json({
          schema_version: 1,
          max_days: 1,
          addresses: [
            {
              ...shared,
              state: "expired_by_rule",
              public_until: "2026-10-30T12:00:00Z",
            },
          ],
        }),
    );
    const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
    expect(
      (await page.findByTestId("link-expired-by-rule")).textContent,
    ).toMatch(/server’s time limit|palvelimen aikarajan/);
    expect(page.getByTestId("view-public").getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(page.queryByTestId("view-copy-link")).toBeNull();
  });

  it("makes the view public in one press, copies and opens one address, and back", async () => {
    const { writes } = host((url) => {
      if (url === "/api/v1/view-addresses")
        return json({ schema_version: 1, address: reserved });
      if (url === "/api/v1/view-addresses/publish")
        return json({ schema_version: 1, address: shared });
      if (url === "/api/v1/view-addresses/duration")
        return json({
          schema_version: 1,
          address: { ...shared, public_until: "2999-12-05T12:00:00Z" },
        });
      if (url === "/api/v1/view-addresses/private")
        return json({ schema_version: 1, address: reserved });
      throw new Error(`unexpected ${url}`);
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    // The same view offered twice: both cards show one state.
    const page = render(
      <ViewHost csrf="csrf">
        {entry(true)}
        {entry(true)}
      </ViewHost>,
    );
    const switches = await page.findAllByTestId("view-public");
    expect(switches).toHaveLength(2);
    expect(page.queryByTestId("view-copy-link")).toBeNull();
    fireEvent.click(switches[0]);
    await waitFor(() =>
      expect(page.getAllByTestId("view-copy-link")).toHaveLength(2),
    );
    // Public from now for the default length: no dialog, no choice.
    expect(writes).toEqual([
      ["/api/v1/view-addresses", { view_id: view.view_id }],
      [
        "/api/v1/view-addresses/publish",
        { address_id: shared.address_id, days: 30 },
      ],
    ]);
    for (const s of page.getAllByTestId("view-public"))
      expect(s.getAttribute("aria-pressed")).toBe("true");

    // The host resolves the current address; the rendered one may have
    // been deleted in another tab while a refresh is still in flight.
    fireEvent.click(page.getAllByTestId("offer-open-tab")[1]);
    expect(open).toHaveBeenLastCalledWith(
      `/view?id=${view.view_id}`,
      "_blank",
      expect.stringContaining("noopener"),
    );
    const copy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: copy },
      configurable: true,
    });
    fireEvent.click(page.getAllByTestId("view-copy-link")[0]);
    await waitFor(() => expect(copy).toHaveBeenCalledWith(shared.url));

    // The date opens the lengths; a choice changes only the duration.
    fireEvent.click(page.getAllByTestId("view-public-until")[0]);
    fireEvent.click(await page.findByTestId("view-duration-7"));
    await waitFor(() => expect(writes).toHaveLength(3));
    expect(writes[2]).toEqual([
      "/api/v1/view-addresses/duration",
      { address_id: shared.address_id, days: 7 },
    ]);

    fireEvent.click(page.getAllByTestId("view-public")[1]);
    await waitFor(() =>
      expect(page.queryAllByTestId("view-copy-link")).toHaveLength(0),
    );
    expect(writes[3]).toEqual([
      "/api/v1/view-addresses/private",
      { address_id: shared.address_id },
    ]);
  });

  it("withholds the sharing menu when sharing is off and no share is live, but keeps a live one", async () => {
    const share = (recipients: unknown[], ended?: string) => ({
      schema_version: 1,
      named: false,
      owned: [
        {
          address_id: "aabcdefghijklmnopqrstuvwxyz",
          item_id: view.view_id,
          revision: "",
          recipients,
          ...(ended ? { ended_at: ended } : {}),
        },
      ],
      received: [],
      ended: [],
    });
    for (const live of [false, true]) {
      resetViewLinks();
      const fetch = vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/views")
          return json({ schema_version: 1, views: [view] });
        if (url === "/api/v1/view-addresses" && !init?.method)
          return json({ schema_version: 1, max_days: 0, addresses: [] });
        if (url === "/api/v1/view-shares" && !init?.method)
          return json(
            live
              ? share([
                  {
                    subject: "github:101",
                    display_name: "Example Reader",
                    removed: false,
                  },
                ])
              : share([], "2026-12-27T10:00:00Z"),
          );
        return new Response(null, { status: 204 });
      });
      vi.stubGlobal("fetch", fetch);
      const page = render(
        <AccountWithSharingProvider identity="alice" csrf={"c".repeat(43)}>
          <ViewHost csrf="csrf">{entry(true)}</ViewHost>
        </AccountWithSharingProvider>,
      );
      await page.findByTestId("view-offer");
      if (live) {
        await page.findByTestId("view-sharing-level");
        expect(page.queryByTestId("view-public")).toBeNull();
      } else {
        await waitFor(() =>
          expect(
            fetch.mock.calls.some(([url]) => url === "/api/v1/view-shares"),
          ).toBe(true),
        );
        await act(async () => {});
        expect(page.queryByTestId("view-sharing-level")).toBeNull();
      }
      page.unmount();
    }
  });

  it("settles a lost reply by reading again, never by sending the write again", async () => {
    let listed: unknown[] = [];
    const { writes, fetch } = host(
      (url) => {
        if (url === "/api/v1/view-addresses/publish") {
          // The write went through, but its reply was lost.
          listed = [shared];
          return new Response("", { status: 502 });
        }
        throw new Error(`unexpected ${url}`);
      },
      () => json({ schema_version: 1, max_days: 90, addresses: listed }),
    );
    listed = [reserved];
    const page = render(<ViewHost csrf="csrf">{entry(true)}</ViewHost>);
    fireEvent.click(await page.findByTestId("view-public"));
    await waitFor(() =>
      expect(page.getByTestId("view-public").getAttribute("aria-pressed")).toBe(
        "true",
      ),
    );
    expect(writes.map(([url]) => url)).toEqual([
      "/api/v1/view-addresses/publish",
    ]);
    const reads = fetch.mock.calls.filter(
      ([url, init]) => url === "/api/v1/view-addresses" && !init?.method,
    );
    expect(reads.length).toBeGreaterThanOrEqual(2);
    expect(page.getByRole("status")).toBeTruthy();
    expect(page.getByTestId("view-copy-link")).toBeTruthy();
  });
});

describe("shared file offer addresses", () => {
  const offer = {
    offer_id: "fabcdefghijklmnopqrstuvwxyz",
    title: "Taulukko",
    files: 1,
    bytes: 40,
    created_at: "2026-11-08T10:30:00Z",
    conversation_id: view.conversation_id,
  };
  const manifest = {
    schema_version: 1,
    offer,
    items: [{ path: "taulu.csv", bytes: 40, kind: "csv", lines: 3 }],
  };
  const reserved = {
    address_id: "acbcdefghijklmnopqrstuvwxyz",
    offer_id: offer.offer_id,
    title: offer.title,
    url: `https://${window.location.host}/n/${"G".repeat(43)}`,
    content_url: `https://oh-view-${"c".repeat(52)}.example.invalid/${"C".repeat(43)}/`,
    share_url: `https://${window.location.host}/n/${"G".repeat(43)}`,
    state: "private",
    created_at: "2026-11-08T12:00:00Z",
  };
  const shared = {
    ...reserved,
    state: "public",
    public_until: "2999-12-08T12:00:00Z",
  };
  afterEach(() => resetViewLinks());

  function offerEntry() {
    return (
      <Entry
        entry={{
          entry_key: "file-offer",
          kind: "unknown",
          content: {
            media_type: "text/plain",
            text: offer.title,
            complete: true,
          },
          notice: {
            ...notice,
            notice_id: "44444444-4444-4444-8444-444444444444",
            text: offer.title,
            file_offer: offer,
          },
        }}
      />
    );
  }

  function host(maxDays: number, views: boolean) {
    const writes: [string, unknown][] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/views")
          return views
            ? json({ schema_version: 1, views: [] })
            : new Response(null, { status: 204 });
        if (url === `/api/v1/file-offers/${offer.offer_id}`)
          return json(manifest);
        if (url === "/api/v1/view-addresses" && !init?.method)
          return json({ schema_version: 1, max_days: maxDays, addresses: [] });
        const body = JSON.parse(String(init?.body));
        writes.push([url, body]);
        if (url === "/api/v1/view-addresses")
          return json({ schema_version: 1, address: reserved });
        if (url === "/api/v1/view-addresses/publish")
          return json({ schema_version: 1, address: shared });
        if (url === "/api/v1/view-addresses/private")
          return json({ schema_version: 1, address: reserved });
        throw new Error(`unexpected ${url}`);
      }),
    );
    return writes;
  }

  it("publishes the offer in one press at its own address, and back", async () => {
    const writes = host(90, true);
    const page = render(<ViewHost csrf="csrf">{offerEntry()}</ViewHost>);
    const card = await page.findByTestId("file-offer");
    await waitFor(() => expect(card.getAttribute("data-public")).toBe("false"));
    expect(page.queryByTestId("view-copy-link")).toBeNull();
    fireEvent.click(page.getByTestId("view-public"));
    await waitFor(() =>
      expect(page.getByTestId("view-copy-link")).toBeTruthy(),
    );
    expect(card.getAttribute("data-public")).toBe("true");
    expect(writes).toEqual([
      ["/api/v1/view-addresses", { offer_id: offer.offer_id }],
      [
        "/api/v1/view-addresses/publish",
        { address_id: shared.address_id, days: 30 },
      ],
    ]);
    fireEvent.click(page.getByTestId("view-public"));
    await waitFor(() =>
      expect(page.queryByTestId("view-copy-link")).toBeNull(),
    );
    expect(writes[2]).toEqual([
      "/api/v1/view-addresses/private",
      { address_id: shared.address_id },
    ]);
  });

  it("offers no globe where the site shares nothing or has no views", async () => {
    for (const [maxDays, views] of [
      [0, true],
      [90, false],
    ] as const) {
      resetViewLinks();
      host(maxDays, views);
      const page = render(<ViewHost csrf="csrf">{offerEntry()}</ViewHost>);
      const card = await page.findByTestId("file-offer");
      await waitFor(() =>
        expect(card.getAttribute("data-state")).toBe("ready"),
      );
      await act(async () => {});
      expect(page.queryByTestId("view-public")).toBeNull();
      page.unmount();
    }
  });
});

describe("the conversation's assets chip", () => {
  function Chip({ id }: { id: string }) {
    return <>{useAssetsControl(id)}</>;
  }
  const at = (n: number) => `2026-11-0${n}T12:00:00Z`;
  const viewOf = (n: number, source: string) => ({
    ...view,
    view_id: `v${String.fromCharCode(97 + n).repeat(26)}`,
    title: `Raportti ${n}`,
    created_at: at(n),
    source,
  });

  it("reads its own conversation's views page by page, beyond the person's first page", async () => {
    const convo = view.conversation_id;
    const query = `conversation_id=${encodeURIComponent(convo)}`;
    const cursor = `${at(3)}_${viewOf(3, "").view_id}`;
    const fetch = vi.fn(async (url: string) => {
      // The person's newest views belong to other conversations.
      if (url === "/api/v1/views")
        return json({ schema_version: 1, views: [], next_cursor: cursor });
      if (url === `/api/v1/views?${query}`)
        return json({
          schema_version: 1,
          views: [viewOf(5, "/h/a"), viewOf(4, "/h/b")],
          next_cursor: cursor,
        });
      if (url === `/api/v1/views?${query}&cursor=${encodeURIComponent(cursor)}`)
        return json({ schema_version: 1, views: [viewOf(3, "/h/a")] });
      if (url.startsWith("/api/v1/file-offers?"))
        return json({ schema_version: 1, offers: [] });
      if (url === "/api/v1/view-addresses")
        return new Response(null, { status: 204 });
      throw new Error(`unexpected ${url}`);
    });
    vi.stubGlobal("fetch", fetch);
    const page = render(
      <ViewHost csrf="csrf">
        <Chip id={convo} />
      </ViewHost>,
    );
    // Two reports: the source offered twice is one row with two versions.
    const chip = await page.findByTestId("assets-chip");
    await waitFor(() => expect(chip.dataset.views).toBe("2"));
    fireEvent.click(chip);
    const rows = page.getAllByTestId("asset-open");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Raportti 5"),
      expect.stringContaining("Raportti 4"),
    ]);
  });
  it("drops a view its card showed once a later read no longer lists it", async () => {
    const convo = view.conversation_id;
    let listed = [view];
    const fetch = vi.fn(async (url: string) => {
      if (url === "/api/v1/views")
        return json({ schema_version: 1, views: [] });
      if (url.startsWith("/api/v1/views?"))
        return json({ schema_version: 1, views: listed });
      if (url.startsWith("/api/v1/file-offers?"))
        return json({ schema_version: 1, offers: [] });
      if (url === "/api/v1/view-addresses")
        return new Response(null, { status: 204 });
      throw new Error(`unexpected ${url}`);
    });
    vi.stubGlobal("fetch", fetch);
    const page = render(
      <ViewHost csrf="csrf">
        {entry(true)}
        <Chip id={convo} />
      </ViewHost>,
    );
    const chip = await page.findByTestId("assets-chip");
    expect(chip.dataset.views).toBe("1");
    // The agent removed it; opening the list reads the conversation again.
    listed = [];
    fireEvent.click(chip);
    await waitFor(() => expect(page.queryByTestId("assets-chip")).toBeNull());
  });
});
