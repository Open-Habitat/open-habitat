import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  approvalsPath,
  isMicrosoftTool,
  type MicrosoftApproval,
  useMicrosoftApproval,
} from "./microsoftApproval";

const agent = "pi:11111111-1111-4111-8111-111111111111";
// A nested duplicate key: the person must see the bytes as they would be
// sent, which a parsed object could not show.
const params = '{"body":{"Message":{"subject":"a","subject":"b"}}}';
const held = (id: string, conversation = agent): MicrosoftApproval => ({
  id,
  conversation,
  account: "person@example.org",
  area: "mail",
  tool: "send-mail",
  params,
  digest: `d-${id}`,
  generation: "g1",
  expires: "2026-01-01T00:05:00Z",
});

let listed: MicrosoftApproval[] = [];
let outcome: Response | (() => Response) = new Response();
const host = async (url: string, _init: RequestInit) => {
  if (url === approvalsPath)
    return Response.json({ schema_version: 1, approvals: listed });
  return typeof outcome === "function" ? outcome() : outcome;
};
const fetchMock = vi.fn(host);

beforeEach(() => {
  listed = [];
  outcome = Response.json({ schema_version: 1, outcome: "decided" });
  fetchMock.mockReset();
  fetchMock.mockImplementation(host);
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const props = (active: boolean) => ({
  agentId: agent,
  csrf: "csrf",
  active,
  onLogin: vi.fn(),
});

it("reads nothing unless a Microsoft call runs", async () => {
  expect(isMicrosoftTool("mcp__ms_mail__send_mail")).toBe(true);
  expect(isMicrosoftTool("mcp__ms2_files__share_drive_item")).toBe(true);
  expect(isMicrosoftTool("bash")).toBe(false);
  expect(isMicrosoftTool("mcp__github__create_issue")).toBe(false);
  renderHook((p) => useMicrosoftApproval(p), { initialProps: props(false) });
  await act(async () => {});
  expect(fetchMock).not.toHaveBeenCalled();
});

it("shows this conversation's held call and answers it once with what it showed", async () => {
  listed = [
    held("other", "pi:22222222-2222-4222-8222-222222222222"),
    held("c1"),
  ];
  const { result } = renderHook((p) => useMicrosoftApproval(p), {
    initialProps: props(true),
  });
  await waitFor(() => expect(result.current.open?.id).toBe("c1"), {
    timeout: 5000,
  });
  expect(result.current.open?.params).toBe(params);
  await act(() => result.current.answer("allow"));
  const decide = fetchMock.mock.calls.find(([url]) => url !== approvalsPath);
  expect(decide?.[0]).toBe(`${approvalsPath}/decide`);
  expect(JSON.parse(String(decide?.[1].body))).toEqual({
    id: "c1",
    digest: "d-c1",
    generation: "g1",
    conversation: agent,
    decision: "allow",
  });
  // The listing may still show it before the companion's reply lands: it is
  // answered from this page once, never twice.
  expect(result.current.open).toBeUndefined();
  await act(() => result.current.answer("deny"));
  expect(
    fetchMock.mock.calls.filter(([url]) => url !== approvalsPath),
  ).toHaveLength(1);
  expect(result.current.notice).toBeUndefined();
});

it("says when a decision did not make the call", async () => {
  for (const [reply, notice] of [
    [Response.json({ schema_version: 1, outcome: "expired" }), "expired"],
    [Response.json({ schema_version: 1, outcome: "refused" }), "refused"],
    [
      () =>
        Response.json(
          { schema_version: 1, error: { code: "companion_unavailable" } },
          { status: 503 },
        ),
      "uncertain",
    ],
  ] as const) {
    listed = [held(`n-${notice}`)];
    outcome = reply;
    const { result, unmount } = renderHook((p) => useMicrosoftApproval(p), {
      initialProps: props(true),
    });
    await waitFor(() => expect(result.current.open).toBeDefined(), {
      timeout: 5000,
    });
    await act(() => result.current.answer("allow"));
    expect(result.current.notice).toBe(notice);
    unmount();
  }
}, 20000);

it("keeps looking through a busy gateway, but not past a companion that keeps refusing", async () => {
  vi.useFakeTimers();
  try {
    let refusals = 1;
    fetchMock.mockImplementation(async () =>
      refusals-- > 0
        ? Response.json({ schema_version: 1 }, { status: 503 })
        : Response.json({ schema_version: 1, approvals: [held("late")] }),
    );
    const { result, unmount } = renderHook((p) => useMicrosoftApproval(p), {
      initialProps: props(true),
    });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(fetchMock).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(4100));
    expect(result.current.open?.id).toBe("late");
    unmount();

    fetchMock.mockClear();
    fetchMock.mockImplementation(async () =>
      Response.json({ schema_version: 1 }, { status: 503 }),
    );
    renderHook((p) => useMicrosoftApproval(p), { initialProps: props(true) });
    await act(() => vi.advanceTimersByTimeAsync(60000));
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(5);
  } finally {
    vi.useRealTimers();
  }
});

it("reopens a call whose answer may not have arrived once a fresh listing still holds it", async () => {
  listed = [held("u1")];
  outcome = () =>
    Response.json({ schema_version: 1, error: {} }, { status: 503 });
  const { result } = renderHook((p) => useMicrosoftApproval(p), {
    initialProps: props(true),
  });
  await waitFor(() => expect(result.current.open?.id).toBe("u1"), {
    timeout: 5000,
  });
  await act(() => result.current.answer("allow"));
  expect(result.current.notice).toBe("uncertain");
  // Reopened by the fresh listing, not resent: one decision so far.
  await waitFor(() => expect(result.current.open?.id).toBe("u1"), {
    timeout: 5000,
  });
  expect(
    fetchMock.mock.calls.filter(([url]) => url !== approvalsPath),
  ).toHaveLength(1);
}, 20000);

it("ignores a listing that does not match the contract", async () => {
  listed = [{ ...held("bad"), params: undefined as unknown as string }];
  const { result } = renderHook((p) => useMicrosoftApproval(p), {
    initialProps: props(true),
  });
  await waitFor(() => expect(fetchMock).toHaveBeenCalled(), {
    timeout: 5000,
  });
  await act(async () => {});
  expect(result.current.open).toBeUndefined();
});
