import type { Page } from "@playwright/test";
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
  return async (expected: string[]) => {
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
          ({ top, height, transcriptTop }) =>
            `${top}/${height}/${transcriptTop}`,
        ),
      ).size,
    ).toBe(1);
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

test("@header-send-status a pre-send read that arrives after working cannot bring back the wait", async ({
  page,
}) => {
  await openWaitingConversation(page);
  const older = gate();
  const captured = gate();
  const returned = gate();
  await page.route(
    statusPath,
    async (route) => {
      const response = await route.fetch();
      captured.release();
      await older.until;
      await route.fulfill({ response });
      returned.release();
    },
    { times: 1 },
  );
  await noticeSnapshotChange(page);
  await captured.until;
  const finish = await recordFrames(page);
  try {
    await page.getByTestId("send").click();
    await expect(mark(page)).toHaveAttribute(
      "data-state",
      /^(working|thinking)$/,
    );
    older.release();
    await returned.until;
    await finish(["process", "working"]);
  } finally {
    older.release();
    await page.unrouteAll({ behavior: "wait" });
  }
});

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
