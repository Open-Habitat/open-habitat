import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import {
  headerAction,
  openedConversation,
  prepareHeaderAction,
} from "./conversation-view";
import { experimentLanded } from "./experiment-catalog";
import { expect, test } from "./lab-host";

// One journey through the available experiments together on the
// synthetic lab: the new shell arrives where the person was, the page shows
// what waits, the plus starts a conversation in a workspace chosen with # and
// a model chosen in the quick picker, a side answer is offered during the first
// turn only when shipped, archiving lands on the next waiting conversation, and the archived
// conversation is found on the workspace page and restored. An ordinary
// explanation opens on the way.

const sideAnswerLanded = experimentLanded("side-answer");
const SWITCHES = sideAnswerLanded ? ["side-answer"] : [];

const ASTRA = "openai-codex/gpt-6-astra";
const SIDE_ANSWER = "Sivuvastaus: 58 vastaajaa 412:sta.";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

type Agent = {
  agent_id: string;
  workspace_id: string;
  archive?: string;
  process?: string;
  run_active?: boolean;
  open_questions?: unknown[];
};

type Snapshot = {
  agents: Agent[];
  workspaces: {
    workspace_id: string;
    name: string;
    display_name?: string;
    presence?: string;
    visibility?: string;
  }[];
};

async function headers(page: Page) {
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

async function snapshot(page: Page) {
  const response = await page.request.get("/api/v1/snapshot");
  expect(response.ok()).toBe(true);
  return (await response.json()) as Snapshot;
}

function conversationId(page: Page) {
  const url = new URL(page.url());
  const query = url.searchParams.get("conversation");
  if (query) return decodeURIComponent(query);
  return url.pathname.startsWith("/agents/")
    ? decodeURIComponent(url.pathname.slice("/agents/".length))
    : "";
}

function plusButton(page: Page, width: number) {
  return width === 390
    ? page.getByTestId("new-conversation-plus-phone")
    : page.getByTestId("new-conversation-plus");
}

async function signInWithAllSwitches(page: Page) {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  for (const feature of SWITCHES) {
    const saved = await page.request.put("/api/v1/account/preferences", {
      headers: await headers(page),
      data: { experimental: { [feature]: true } },
    });
    expect(saved.ok(), `enable ${feature}`).toBe(true);
  }
  await page.reload();
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
}

async function waitForOpenQuestion(page: Page, id: string) {
  await expect
    .poll(
      async () => {
        const state = await snapshot(page);
        const agent = state.agents.find((a) => a.agent_id === id);
        return (
          !!agent &&
          !agent.run_active &&
          (agent.open_questions?.length ?? 0) > 0
        );
      },
      { timeout: 30000 },
    )
    .toBe(true);
}

async function createWaiting(
  page: Page,
  width: number,
  workspace?: { id: string; name: string },
) {
  const plus = plusButton(page, width);
  await expect(plus).toBeVisible();
  await plus.click();
  await expect(page).toHaveURL(/conversation=new$/);
  if (workspace) {
    await expect(page.getByTestId("place")).toBeVisible();
    const direct = page.getByTestId(`place-${workspace.id}`);
    if (await direct.count()) await direct.click();
    else {
      await page.getByTestId("place-more").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog
        .locator(".ncp-row")
        .filter({ hasText: workspace.name })
        .click();
    }
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}\\?conversation=new$`),
    );
  }
  await send(page, "Fixture: open two questions");
  await openedConversation(page);
  const id = conversationId(page);
  expect(id).toMatch(/^pi:/);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await waitForOpenQuestion(page, id);
  return id;
}

async function archiveOpenConversation(page: Page, targetId: string) {
  const targetView = page.url();
  for (let attempt = 0; attempt < 3; attempt++) {
    // A refused attempt can already have opened a waiting conversation.
    // Return to the test's target, not whichever conversation is open now.
    if (attempt) {
      if (page.url() === targetView) await page.reload();
      else await page.goto(targetView);
      await openedConversation(page);
    }
    expect(conversationId(page)).toBe(targetId);
    await prepareHeaderAction(page);
    const action = headerAction(page, "archive");
    await expect(action).toBeEnabled();
    const archived = (r: import("@playwright/test").Response) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/v1/workspaces" &&
      r.request().postDataJSON()?.action === "conversation_archive";
    const reply = page.waitForResponse(archived);
    await action.click();
    let response = await reply;
    expect(response.request().postDataJSON()).toMatchObject({
      agent_id: targetId,
      archived: true,
    });
    const confirm = page.getByTestId("archive-confirmation");
    if (
      response.status() === 409 &&
      (await confirm
        .waitFor({ state: "visible", timeout: 1000 })
        .then(() => true)
        .catch(() => false))
    ) {
      const confirmed = page.waitForResponse(archived);
      await confirm.getByTestId("archive-process-confirm").click();
      response = await confirmed;
      expect(response.request().postDataJSON()).toMatchObject({
        agent_id: targetId,
        archived: true,
      });
    }
    if (response.status() === 200) return;
    if (attempt === 2)
      throw new Error(
        `conversation_archive refused ${response.status()}: ${await response.text()}`,
      );
    expect(response.status()).toBe(409);
  }
}

for (const width of [1440, 390]) {
  test(`@new-shell @quick-model-choice @explain-in-ordinary-use @side-answer all switches journey at ${width}px`, async ({
    page,
  }, info) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await signInWithAllSwitches(page);

    const state = await snapshot(page);
    const workspace = (name: string) => {
      const found = state.workspaces.find(
        (w) =>
          w.name === name &&
          w.presence === "present" &&
          w.visibility !== "hidden",
      );
      if (!found) throw new Error(`lab workspace ${name} missing`);
      return found;
    };
    const notes = workspace("muistiinpanot");
    const site = workspace("kotisivu");
    const sundial = workspace("aurinkokello");

    // Seed two distinct waits outside the workspace used for the archive.
    // One opens afterwards, and the other must still be waiting.
    const waitingA = await createWaiting(page, width, {
      id: sundial.workspace_id,
      name: sundial.name,
    });
    const waitingB = await createWaiting(page, width, {
      id: notes.workspace_id,
      name: notes.name,
    });
    const waiting = new Set([waitingA, waitingB]);

    // Arrive: `/` opens the conversation the person was last in.
    await page.goto("/");
    await expect.poll(() => conversationId(page)).toBe(waitingB);
    await openedConversation(page);
    // Desktop names the open questions; a phone's single waiting row says
    // that another conversation waits, since its rail is behind the menu.
    if (width === 390)
      await expect(page.getByTestId("phone-waiting")).toBeVisible();
    else await expect(page.getByTestId("open-questions-notice")).toBeVisible();

    // Read what waits: the workspaces page lists both waiting rows.
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    for (const id of [waitingA, waitingB]) {
      await expect(page.getByTestId(`workspace-waiting-${id}`)).toBeVisible();
      await expect(page.getByTestId(`workspace-waiting-${id}`)).toContainText(
        "Which day should we meet?",
      );
    }

    // An ordinary explanation opens on the way to the plus.
    const plus = plusButton(page, width);
    await expect(plus).toBeVisible();
    await plus.hover();
    const box = page.getByTestId("ordinary-box");
    await expect(box).toHaveAttribute("data-told", "true", { timeout: 5000 });
    await page.mouse.move(2, 2);
    await expect(box).toHaveCount(0, { timeout: 5000 });

    // The plus opens an empty field; no conversation exists before writing.
    let creates = 0;
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/v1/conversations"
      )
        creates += 1;
    });
    await plus.click();
    await expect(page).toHaveURL(/conversation=new$/);
    const input = page.getByTestId("message-input");
    await expect(input).toBeEnabled();
    await expect(page.getByTestId("place")).toBeVisible();
    expect(creates).toBe(0);

    // # at the start chooses the workspace, carrying no text into creation.
    await input.fill("#kot");
    await expect(page.getByTestId("hash-list")).toBeVisible();
    await expect(page.getByTestId("hash-list")).toContainText("kotisivu");
    await input.press("Enter");
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${site.workspace_id}\\?conversation=new$`),
    );
    await expect(input).toHaveValue("");
    expect(creates).toBe(0);

    // Choose a model and thinking level in the quick picker.
    const picker = page.getByTestId("composer-model-picker");
    await expect(picker).toBeVisible();
    await picker.click();
    let panel = page.getByTestId("quick-model-panel");
    await expect(panel).toBeVisible();
    await panel.getByTestId("quick-pick-openai-codex-gpt-6-astra").click();
    await expect(panel).toHaveCount(0);
    await picker.click();
    panel = page.getByTestId("quick-model-panel");
    await panel
      .getByTestId("quick-level-openai-codex-gpt-6-astra")
      .getByTestId("segment-high")
      .click();
    await expect(picker).toHaveAttribute("data-model", ASTRA);
    await expect(picker).toHaveAttribute("data-thinking", "high");
    // A thinking-level choice keeps the picker open; close it as a person does.
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(picker).toBeFocused();

    // Send; while the turn works ask one side question and get its answer.
    await send(page, "synthetic long working all switches journey");
    await openedConversation(page);
    const archivedId = conversationId(page);
    expect(archivedId).toMatch(/^pi:/);
    expect(archivedId).not.toBe(waitingA);
    expect(archivedId).not.toBe(waitingB);
    await expect(page.getByTestId("composer-stop")).toBeVisible({
      timeout: 20000,
    });
    if (sideAnswerLanded) {
      await page.getByTestId("side-ask").click();
      await expect(page.getByTestId("aside-hint")).toBeVisible();
      await input.fill("synthetic side slow question");
      // While the main turn works, Send offers the queue/steer modes; its
      // side-mode press is the same send control.
      await page.getByTestId("send").click();
      const side = page.getByTestId("side-card");
      await expect(side).toBeVisible();
      await expect(side).toContainText(SIDE_ANSWER, { timeout: 20000 });
      if (process.env.OH_SHOTS_DIR) {
        const dir = process.env.OH_SHOTS_DIR;
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: join(dir, `journey-fi-${width}-side-answer.png`),
        });
      }
      await page.getByTestId("side-close").click();
      await expect(side).toHaveCount(0);
    } else {
      await expect(page.getByTestId("side-ask")).toHaveCount(0);
      for (const command of ["sivu", "aside"]) {
        await input.fill(`/${command}`);
        await expect(
          page.getByTestId(`composer-command-${command}`),
        ).toHaveCount(0);
      }
      await input.clear();
    }

    // End the long synthetic turn, then archive from the header.
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    await page.getByTestId("composer-stop").click();
    await expect
      .poll(
        async () => {
          const current = (await snapshot(page)).agents.find(
            (a) => a.agent_id === archivedId,
          );
          return !!current && !current.run_active;
        },
        { timeout: 20000 },
      )
      .toBe(true);
    const beforeArchive = page.url();
    await archiveOpenConversation(page, archivedId);
    await expect.poll(() => waiting.has(conversationId(page))).toBe(true);
    expect(conversationId(page)).not.toBe(archivedId);
    expect(page.url()).not.toBe(beforeArchive);
    const afterArchive = await snapshot(page);
    expect(
      afterArchive.agents.find((a) => a.agent_id === archivedId)?.archive,
    ).toBe("archived");
    for (const id of waiting) {
      const stillWaiting = afterArchive.agents.find((a) => a.agent_id === id);
      expect(stillWaiting?.archive).toBe("active");
      expect(stillWaiting?.open_questions?.length).toBeGreaterThan(0);
    }
    await openedConversation(page);
    if (width === 390)
      await expect(page.getByTestId("phone-waiting")).toBeVisible();
    else await expect(page.getByTestId("open-questions-notice")).toBeVisible();

    // Go to the page of workspaces and find the archived conversation.
    if (width === 390) await page.getByTestId("navigation-open").click();
    await page
      .getByTestId("place-spaces")
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await page.getByTestId("workspaces-archive-jump").click();
    const filter = page.getByTestId("workspaces-archive-workspace");
    await filter.selectOption(site.workspace_id);
    const archivedRow = page.locator(`[data-matter="${archivedId}"]`);
    await expect(archivedRow).toBeVisible();
    await archivedRow.locator(".ws-line-open").click();
    await expect.poll(() => conversationId(page)).toBe(archivedId);
    const restore = page.getByTestId("archived-foot-restore");
    await expect(restore).toBeEnabled();
    await restore.click();
    await expect
      .poll(
        async () => {
          const current = (await snapshot(page)).agents.find(
            (a) => a.agent_id === archivedId,
          );
          return current?.archive;
        },
        { timeout: 20000 },
      )
      .toBe("active");
    await expect(page.getByTestId("message-input")).toBeEnabled();
    await expect(page.getByTestId("archived-foot-restore")).toHaveCount(0);
    if (process.env.OH_SHOTS_DIR) {
      const dir = process.env.OH_SHOTS_DIR;
      mkdirSync(dir, { recursive: true });
      await page.screenshot({
        path: join(dir, `journey-fi-${width}-restored.png`),
      });
    }
    await info.attach("journey", {
      body: `width=${width} waiting=${waitingA},${waitingB} archived=${archivedId}`,
      contentType: "text/plain",
    });
  });
}
