import type { APIResponse, Page, Request } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";
import {
  noticeSnapshotChange,
  openWorkspacePage,
  startEmptyConversation,
} from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

const statusPath = "**/api/v1/conversations/*/status";
const wait = (page: Page) =>
  page.locator(".ah-agent-header").getByTestId("process-waiting");
const mark = (page: Page) =>
  page.getByTestId("header-activity").locator("svg.oh-mark");
function gate() {
  let release!: () => void;
  const until = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, until };
}

type BeforeSend = "process" | "wake" | "idle" | "question";
const question = {
  request_id: "q_example",
  question_kind: "input",
  prompt: "Which tiles?",
  choices: [],
};
const beforeMark = {
  process: "process",
  wake: "background",
  idle: "done",
  question: "waiting",
};

async function openWaitingConversation(
  page: Page,
  before: BeforeSend = "process",
) {
  await page.request.get("/fixture/reset-clock");
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await openedConversation(page);
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("missing conversation");
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    const agent = snapshot.agents.find(
      (item: { agent_id: string }) => item.agent_id === id,
    );
    if (agent && before === "wake") {
      const at = new Date(Date.now() + 3600000).toISOString();
      agent.wakes = [
        {
          id: "wk_1234567890abcdef",
          at,
          set_at: new Date().toISOString(),
          set_by: "agent",
          note: "Check the tiles",
        },
      ];
    }
    if (agent && before === "process") {
      agent.waiting_on = [
        {
          process_id: "proc_sample",
          name: "Sort the tiles",
          command_preview: "sleep 99",
          started_at: 1700000000000,
          kind: "process",
          run_ids: [],
        },
      ];
    }
    await route.fulfill({ response, json: snapshot });
  });
  if (before === "question") {
    await page.route(statusPath, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({
        response,
        json: { ...body, pending_question: question },
      });
    });
  }
  await noticeSnapshotChange(page);
  if (before === "process") await expect(wait(page)).toBeEnabled();
  else
    await expect(mark(page)).toHaveAttribute("data-state", beforeMark[before]);
  // Keep the real Pi turn active while the browser sees controlled statuses.
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Take a look at the tiles");
  return `/api/v1/conversations/${id.slice(3)}/status`;
}

async function recordFrames(page: Page) {
  await page.evaluate(() => {
    const observations: {
      state: string;
      top: number;
      height: number;
      transcriptTop: number;
    }[] = [];
    function sample() {
      const header = document.querySelector(".ah-agent-header");
      const chip = header?.querySelector('[data-testid="process-waiting"]');
      const mark = header?.querySelector(
        '[data-testid="header-activity"] svg.oh-mark',
      );
      const rect = header?.getBoundingClientRect();
      observations.push({
        state: chip
          ? "process"
          : (mark?.getAttribute("data-state") ?? "missing"),
        top: rect?.top ?? -1,
        height: rect?.height ?? -1,
        transcriptTop:
          document
            .querySelector('[data-testid="conversation-stream"]')
            ?.getBoundingClientRect().top ?? -1,
      });
    }
    let next = 0;
    function frame() {
      sample();
      next = requestAnimationFrame(frame);
    }
    frame();
    Object.assign(window, {
      stopStatusFrames: () => {
        cancelAnimationFrame(next);
        return observations;
      },
    });
  });
  return async (
    expected: string[],
    layout: "fixed" | "per-state" = "fixed",
  ) => {
    const results = await page.evaluate(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      return (
        window as unknown as {
          stopStatusFrames: () => {
            state: string;
            top: number;
            height: number;
            transcriptTop: number;
          }[];
        }
      ).stopStatusFrames();
    });
    expect(results.length).toBeGreaterThan(2);
    const states = results.map((item) =>
      item.state === "thinking" ? "working" : item.state,
    );
    expect(
      states.filter((state, index) => state !== states[index - 1]),
    ).toEqual(expected);
    expect(
      new Set(
        results.map(
          ({ top, height, transcriptTop }, index) =>
            `${layout === "per-state" ? states[index] : ""}/${top}/${height}/${transcriptTop}`,
        ),
      ).size,
    ).toBe(layout === "per-state" ? expected.length : 1);
  };
}

for (const before of ["process", "wake", "idle", "question"] as const) {
  test(`@header-send-status a held send reread paints one transition from ${before} to working`, async ({
    page,
  }) => {
    const path = await openWaitingConversation(page, before);
    const activity = page.getByTestId("header-activity");
    const knownLabel =
      before === "process" ? null : await activity.getAttribute("aria-label");
    let phase: "pending" | "idle" | "active" = "pending";
    const firstReads = gate();
    const reached = gate();
    await page.route(statusPath, async (route) => {
      reached.release();
      await firstReads.until;
      const state = phase;
      const response = await route.fetch();
      const body = await response.json();
      body.state = state === "active" ? "accepted" : state;
      body.run_active = state === "active";
      body.pending_question =
        before === "question" && state !== "active" ? question : null;
      await route.fulfill({ response, json: body });
    });
    const finish = await recordFrames(page);
    const nextStatus = (state: string) =>
      page.waitForResponse(
        async (response) =>
          new URL(response.url()).pathname === path &&
          response.ok() &&
          (await response.json()).state === state,
      );
    const stillWaiting = async () => {
      if (before === "process") await expect(wait(page)).toBeEnabled();
      else if (knownLabel)
        await expect(activity).toHaveAttribute("aria-label", knownLabel);
    };
    try {
      await page.getByTestId("send").click();
      await reached.until;
      if (before === "process") await expect(wait(page)).toBeDisabled();
      const pending = nextStatus("pending");
      firstReads.release();
      await pending;
      await stillWaiting();
      phase = "idle";
      const idle = nextStatus("idle");
      await noticeSnapshotChange(page);
      await idle;
      await stillWaiting();
      phase = "active";
      const active = nextStatus("accepted");
      await noticeSnapshotChange(page);
      await active;
      await expect(mark(page)).toHaveAttribute(
        "data-state",
        /^(working|thinking)$/,
      );
      await finish([beforeMark[before], "working"]);
    } finally {
      firstReads.release();
      await page.unrouteAll({ behavior: "wait" });
    }
  });
}

for (const [width, height] of [
  [1280, 900],
  [390, 844],
]) {
  test(`@header-send-status a pre-send read that arrives after working cannot bring back the wait (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const path = await openWaitingConversation(page);
    const sendPath = path.replace(/\/status$/, "/send");
    const captured = gate();
    const releaseOld = gate();
    const releaseOthers = gate();
    const resumed = gate();
    // Snapshot reconciliation can retire an in-flight status read entirely.
    // Keep it out of the interval so the test exercises reply ordering.
    await page.route("**/api/v1/snapshot", async (route) => {
      await releaseOthers.until;
      await route.continue();
    });
    let send: Request | undefined;
    let oldRead: Request | undefined;
    const afterSend = new WeakSet<Request>();
    const activeReplies: Promise<void>[] = [];
    let oldCursor: string;
    let freezeActive = false;
    let oldDelivered = false;
    page.on("request", (request) => {
      const pathname = new URL(request.url()).pathname;
      if (request.method() === "POST" && pathname === sendPath)
        send ??= request;
      if (request.method() !== "GET" || pathname !== path) return;
      if (!send) oldRead ??= request;
      else {
        afterSend.add(request);
        // The next refresh after the old reply shows that the view handled it.
        if (oldDelivered) resumed.release();
      }
    });
    page.on("response", (response) => {
      if (response.request() === oldRead) oldDelivered = true;
    });
    await page.route(
      (url) => url.pathname === path,
      async (route) => {
        const request = route.request();
        if (request === oldRead) {
          const response = await route.fetch();
          expect(response.ok()).toBe(true);
          const body = await response.json();
          expect(body.state).toBe("idle");
          expect(body.run_active).not.toBe(true);
          expect(body.journal_cursor).toMatch(/^ev1:[\da-f-]+:\d+$/i);
          oldCursor = body.journal_cursor;
          captured.release();
          await releaseOld.until;
          await route.fulfill({ response });
          return;
        }
        if (!freezeActive && afterSend.has(request)) {
          // The view queues behind the held read. Only answer the separate
          // notification lookup once Pi has actually accepted the send.
          expect((await send?.response())?.ok()).toBe(true);
          let active: APIResponse | undefined;
          await expect
            .poll(async () => {
              if (freezeActive) return true;
              const response = await route.fetch();
              expect(response.ok()).toBe(true);
              const body = await response.json();
              if (body.state !== "accepted" || !body.run_active) return false;
              const [, instance, sequence] = oldCursor.split(":");
              const [, activeInstance, activeSequence] =
                body.journal_cursor.split(":");
              expect(activeInstance).toBe(instance);
              expect(BigInt(activeSequence)).toBeGreaterThan(BigInt(sequence));
              active = response;
              return true;
            })
            .toBe(true);
          if (active && !freezeActive) {
            const reply = route.fulfill({ response: active });
            activeReplies.push(reply);
            await reply;
            return;
          }
        }
        // Don't let a later read hide a regression before a frame paints.
        await releaseOthers.until;
        await route.continue();
      },
    );
    try {
      await noticeSnapshotChange(page);
      await captured.until;
      const finish = await recordFrames(page);
      await page.getByTestId("send").click();
      await expect(mark(page)).toHaveAttribute(
        "data-state",
        /^(working|thinking)$/,
      );
      freezeActive = true;
      await Promise.all(activeReplies);
      releaseOld.release();
      await resumed.until;
      // On a phone the process chip takes its own row. That row can go
      // away at working, but the late reply must not move anything again.
      await finish(
        ["process", "working"],
        width === 390 ? "per-state" : "fixed",
      );
    } finally {
      freezeActive = true;
      releaseOld.release();
      releaseOthers.release();
      await page.unrouteAll({ behavior: "wait" });
    }
  });
}

test("@header-send-status a failed reread stops drawing an old wait", async ({
  page,
}) => {
  await openWaitingConversation(page);
  const failed = gate();
  await page.route(statusPath, async (route) => {
    await failed.until;
    await route.fulfill({ status: 503 });
  });
  const finish = await recordFrames(page);
  try {
    await page.getByTestId("send").click();
    await expect(wait(page)).toBeDisabled();
    failed.release();
    await expect(mark(page)).toHaveAttribute("data-state", "unknown");
    await finish(["process", "unknown"]);
  } finally {
    failed.release();
    await page.unrouteAll({ behavior: "wait" });
  }
});
