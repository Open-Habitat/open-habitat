import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import {
  expectHeaderRow,
  openedConversation,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// Sending before Pi runs (Jari 16.10.2026, proto-queued-send): the field is
// always usable, a message waits as a dashed bubble that the daemon holds,
// several are joined into one prompt, Stop gives them back, and a stopped
// conversation resumes only when the person sends. These cases run the real
// gateway, daemon controller and its restart against the synthetic fake Pi.

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

const editor = (page: Page) => page.getByTestId("message-input");
const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]'));
const waiting = (page: Page) => page.getByTestId("waiting-message");

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ready) => {
    resolve = ready;
  });
  return { promise, resolve };
}

async function scenario(page: Page, value: string) {
  expect(
    (await page.request.get(`/fixture/scenario?value=${value}`)).status(),
  ).toBe(204);
}

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
}

async function openWorkspace(page: Page) {
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  await expect(
    page.getByTestId(/^(new-conversation|conversation-start)$/),
  ).toBeEnabled();
}

function conversationId(page: Page) {
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id?.startsWith("pi:")) throw new Error("missing conversation");
  return id;
}

async function status(page: Page, id: string) {
  const reply = await page.request.get(
    `/api/v1/conversations/${id.slice(3)}/status`,
  );
  return reply.ok() ? await reply.json() : { state: `http_${reply.status()}` };
}

/** The person's messages as Pi saved them in native history. */
async function nativeUserTexts(page: Page, id: string) {
  const reply = await page.request.get(
    `/api/v1/agents/${id}/history?limit=100&after=`,
  );
  expect(reply.ok()).toBe(true);
  const body = await reply.json();
  return (body.entries as { kind: string; content?: { text?: string } }[])
    .filter((e) => e.kind === "user")
    .map((e) => e.content?.text ?? "");
}

function countSends(page: Page) {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/send"))
      posts.push(request.postDataJSON().command_id);
  });
  return posts;
}

/** A browser conversation with one answered turn. */
async function answeredConversation(page: Page, text: string) {
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await editor(page).fill(text);
  await send(page).click();
  await expectNativeContent(page, `Selvä. Kysyit: "${text}".`, {
    timeout: 20000,
  });
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  return id;
}

test("@first-message-review early Stop stays with the first direct send even if its reply crosses a later turn", async ({
  page,
}) => {
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  const control = `/api/v1/conversations/${id.slice(3)}`;
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  const allowSend = deferred<void>();
  const allowReply = deferred<void>();
  const posted = deferred<string>();
  await page.route(
    `**${control}/send`,
    async (route) => {
      await allowSend.promise;
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      posted.resolve(route.request().postDataJSON().command_id);
      await allowReply.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const stopped = deferred<{ body: Record<string, unknown>; status: number }>();
  await page.route(`**${control}/clear_queue`, async (route) => {
    const response = await route.fetch();
    stopped.resolve({
      body: route.request().postDataJSON(),
      status: response.status(),
    });
    await route.fulfill({ response });
  });
  await editor(page).fill("First turn with a delayed send reply");
  await send(page).click();
  const stop = page.getByTestId("composer-stop");
  await expect(stop).toHaveAttribute("data-stop-target", "unsent");
  await stop.click();
  allowSend.resolve();
  const firstCommand = await posted.promise;
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  await scenario(page, "pi-visual-hold");
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const laterCommand = crypto.randomUUID();
  const later = await page.request.post(`${control}/send`, {
    headers: { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": csrf },
    data: {
      command_id: laterCommand,
      message: "Later turn from another client",
    },
  });
  expect(later.ok()).toBe(true);
  await expect.poll(async () => (await status(page, id)).run_active).toBe(true);
  allowReply.resolve();
  const outcome = await stopped.promise;
  expect(outcome.body).toMatchObject({
    stop_target: { messages: [firstCommand] },
  });
  expect(outcome.status).toBe(409);
  expect(await status(page, id)).toMatchObject({
    command_id: laterCommand,
    run_active: true,
  });
  await scenario(page, "ready");
});

async function withholdNativeHistory(page: Page) {
  // Hold back both ways native history can replace the opening bubble, but
  // keep live status and settlement events.
  await page.addInitScript(() => {
    const listen = EventSource.prototype.addEventListener;
    EventSource.prototype.addEventListener = function (
      this: EventSource,
      kind: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (kind !== "history.entry") listen.call(this, kind, listener, options);
    } as typeof EventSource.prototype.addEventListener;
  });
  await page.route("**/api/v1/agents/pi:*/history?*", (route) =>
    route.fulfill({ status: 503, body: "{}" }),
  );
}

test("@first-message-review an admitted opening keeps Stop while its status is still crossing", async ({
  page,
}) => {
  await withholdNativeHistory(page);
  await openWorkspace(page);
  await scenario(page, "pi-visual-hold");
  const admit = deferred<void>();
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    await admit.promise;
    await route.continue();
  });
  const initialIdle = page.waitForResponse(
    async (response) =>
      response.url().endsWith("/status") &&
      response.ok() &&
      (await response.json()).state === "idle",
  );
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const text = "Opening prompt while status is still crossing";
  await editor(page).fill(text);
  await send(page).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await initialIdle;
  const stop = page.getByTestId("composer-stop");
  await expect(stop).toBeVisible();
  const publishStatus = deferred<void>();
  await page.route(
    `**/api/v1/conversations/${id.slice(3)}/status`,
    async (route) => {
      await publishStatus.promise;
      await route.continue();
    },
  );
  try {
    admit.resolve();
    // Admission has replaced the durable opening record with a timeline
    // copy, but the browser still cannot read status for this turn.
    await expect
      .poll(() =>
        page.evaluate(
          (message) =>
            Object.entries(sessionStorage).some(
              ([key, value]) =>
                key.includes(":held:pi:") &&
                JSON.parse(value).some(
                  (entry: { text?: string; delivered?: number }) =>
                    entry.text === message && entry.delivered,
                ),
            ),
          text,
        ),
      )
      .toBe(true);
    await expect(stop).toBeVisible();
    await expect
      .poll(async () => (await status(page, id)).run_active)
      .toBe(true);
    const stopped = page.waitForResponse((response) =>
      response.url().endsWith(`/${id.slice(3)}/clear_queue`),
    );
    await stop.click();
    publishStatus.resolve();
    expect((await stopped).ok()).toBe(true);
    await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  } finally {
    publishStatus.resolve();
    await scenario(page, "ready");
  }
});

test("@first-message-review an admitted opening bubble is not stoppable after settlement without history", async ({
  page,
}) => {
  await withholdNativeHistory(page);
  await openWorkspace(page);
  await scenario(page, "pi-visual-hold");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const text = "Opening words retained in the timeline without history";
  await editor(page).fill(text);
  await send(page).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await expect.poll(async () => (await status(page, id)).run_active).toBe(true);
  await expect(page.getByTestId("composer-stop")).toHaveAttribute(
    "data-stop-target",
    "agent",
  );
  await expect(waiting(page)).toContainText(text);
  const idleRead = page.waitForResponse(
    async (response) =>
      response.url().endsWith(`/conversations/${id.slice(3)}/status`) &&
      response.ok() &&
      (await response.json()).state === "idle",
  );
  await scenario(page, "ready");
  await idleRead;
  await expect(waiting(page)).toContainText(text);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
});

test("@lazy-resume after a daemon restart the conversation stays writable, opening starts nothing, and the first send is delivered once", async ({
  page,
}) => {
  test.setTimeout(90000);
  const id = await answeredConversation(page, "ennen uudelleenkäynnistystä");
  // A release restarts the daemon: its Pi child and every handle are gone.
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  const header = page.locator(".ah-agent-header");
  await expect(header).not.toHaveAttribute("data-control", "read-only");
  await expect(
    page.locator(".ah-conversation-frame").getByTestId("read-only-indicator"),
  ).toHaveCount(0);
  // The conversation's header still names its workspace page.
  const workspaceLink = page.locator(
    ".ah-conversation-frame .ah-header-workspace",
  );
  await expect(workspaceLink).toBeVisible();
  await expect(workspaceLink).toHaveAttribute("href", /^\/workspaces\/ws_/);
  await expect(page.getByTestId("continue-conversation")).toHaveCount(0);
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    "ennen uudelleenkäynnistystä",
    { exact: true },
  );
  // Opening, reading, scrolling and reconnecting never start Pi.
  await page.locator(".ah-conversation-stream").evaluate((el) => {
    el.scrollTop = 0;
    el.scrollTop = el.scrollHeight;
  });
  await page.reload();
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  await page.waitForTimeout(500);
  expect((await status(page, id)).state).toBe("stopped");
  const handles = await (
    await page.request.get("/api/v1/conversations")
  ).json();
  expect(
    handles.sessions.map((s: { agent_id: string }) => s.agent_id),
  ).not.toContain(id);

  const posts = countSends(page);
  await editor(page).fill("jälkeen uudelleenkäynnistyksen");
  await send(page).click();
  await expectNativeContent(
    page,
    'Selvä. Kysyit: "jälkeen uudelleenkäynnistyksen".',
    { timeout: 30000 },
  );
  await expect(waiting(page)).toHaveCount(0);
  // A reconnect neither redraws the delivered message as waiting nor resends it.
  await page.reload();
  await expectNativeContent(
    page,
    'Selvä. Kysyit: "jälkeen uudelleenkäynnistyksen".',
    { timeout: 20000 },
  );
  await page.waitForTimeout(1000);
  await expect(waiting(page)).toHaveCount(0);
  expect(posts).toHaveLength(1);
  expect(
    (await nativeUserTexts(page, id)).filter(
      (t) => t === "jälkeen uudelleenkäynnistyksen",
    ),
  ).toHaveLength(1);
});

test("@lazy-resume @stop-recheck Stop before Pi runs returns the waiting message to the field and Pi never receives it", async ({
  page,
}) => {
  test.setTimeout(90000);
  const id = await answeredConversation(page, "ensimmäinen kierros");
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  // Hold the real startup boundary until Stop returns the text; reply
  // jitter and browser CPU load must not consume a fixed startup window.
  expect((await page.request.get("/fixture/pi-start-hold?on=1")).ok()).toBe(
    true,
  );
  // Make the send win at the daemon, even though typing initiates a wake.
  const sendAdmitted = page.waitForResponse((response) =>
    response.url().endsWith(`/conversations/${id.slice(3)}/send`),
  );
  await page.route("**/continue", async (route) => {
    await sendAdmitted;
    await route.continue();
  });
  const wake = page.waitForResponse((response) =>
    response.url().endsWith(`/conversations/${id.slice(3)}/continue`),
  );
  await editor(page).fill("tämä ei saa lähteä");
  await send(page).click();
  expect((await wake).status()).toBe(200);
  const bubble = waiting(page).first();
  await expect(bubble).toHaveAttribute("data-waiting", "waiting");
  // The agreed waiting look (Kupla odottaa): a dashed bubble, not a sent one.
  await expect(bubble).toHaveCSS("border-top-style", "dashed");
  await expect(editor(page)).toHaveValue("");
  await expect(editor(page)).toBeEnabled();
  // No top-bar state while it waits and no account of Pi starting.
  const header = page.locator(".ah-agent-header");
  await expect(header.locator(".ah-agent-topline .ah-status")).toHaveCount(0);
  await expect(page.getByTestId("creation-progress")).toHaveCount(0);
  // Pi starting on send is the normal path (ADR 0020): its process bridge
  // is not up yet, and that is not a connection problem. Let the usual
  // process polls pass while the fixture keeps Pi starting.
  await page.waitForTimeout(4500);
  expect((await status(page, id)).state).toBe("starting");
  await expect(bubble).toHaveAttribute("data-waiting", "waiting");
  const frame = page.locator(".ah-conversation-frame");
  await expect(frame.getByTestId("background-work")).toHaveCount(0);
  // Unknown thinking level ("fake-pi · Ei tiedossa") is not an unknown
  // process/connection state. Keep this assertion about startup errors.
  await expect(frame.getByTestId("working-uncertain")).toHaveCount(0);
  await expect(frame.getByTestId("conversation-problem")).toHaveCount(0);
  await expect(frame.getByRole("alert")).toHaveCount(0);
  await page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="unsent"]'))
    .click();
  await expect(editor(page)).toHaveValue("tämä ei saa lähteä");
  await expect(waiting(page)).toHaveCount(0);
  await expect(page.getByTestId("held-message-notice")).toBeVisible();
  // Typing woke Pi (wake-stopped-agent), so it stays up for the text that
  // went back to the field; nothing was delivered to it.
  expect((await page.request.get("/fixture/pi-start-hold?on=0")).ok()).toBe(
    true,
  );
  await expect
    .poll(async () => (await status(page, id)).state, { timeout: 30000 })
    .toBe("idle");
  await page.waitForTimeout(500);
  expect(await nativeUserTexts(page, id)).not.toContain("tämä ei saa lähteä");
});

test("@queued-send messages written while a conversation is created reach Pi as one prompt", async ({
  page,
}) => {
  test.setTimeout(90000);
  await scenario(page, "pi-slow-start");
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const posts = countSends(page);
  try {
    await page.getByTestId("conversation-start").click();
    await expect(page).toHaveURL(/conversation=new$/);
    // The field is usable while the conversation is still being created.
    await expect(editor(page)).toBeFocused();
    await expect(page.getByTestId("creation-progress")).toHaveCount(0);
    await editor(page).fill("Kerro, mitä täällä on.");
    await editor(page).press("Enter");
    await editor(page).fill("Ehdota sitten rakenne.");
    await send(page).click();
    await expect(waiting(page)).toHaveCount(2);
    await expect(waiting(page).first()).toHaveAttribute(
      "data-waiting",
      "waiting",
    );
  } finally {
    release();
  }
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  // Still waiting for Pi after the conversation exists: the same two bubbles.
  await expect(waiting(page)).toHaveCount(2);
  await expect(editor(page)).toBeEnabled();
  await expectNativeContent(page, 'Selvä. Kysyit: "Kerro, mitä täällä on.', {
    timeout: 30000,
  });
  await expect(waiting(page)).toHaveCount(0);
  expect(await nativeUserTexts(page, id)).toEqual([
    "Kerro, mitä täällä on.\n\nEhdota sitten rakenne.",
  ]);
  expect(posts).toHaveLength(2); // one post per message, one native prompt
});

test("@queued-send a failed start keeps the message and a retry delivers it once", async ({
  page,
}) => {
  test.setTimeout(90000);
  await scenario(page, "pi-start-fail");
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await expect(editor(page)).toBeEnabled();
  await editor(page).fill("säilyvä viesti");
  await send(page).click();
  await expect(page.getByTestId("agent-start-failed")).toBeVisible({
    timeout: 20000,
  });
  // The reason is said in words, never as the host's code (Jari 29.10.).
  await expect(page.getByTestId("agent-start-failed")).toContainText(
    "Pi pysähtyi käynnistyessään.",
  );
  await expect(waiting(page)).toHaveCount(1);
  const bubble = waiting(page).first();
  await expect(bubble).toHaveAttribute("data-waiting", "failed");
  await scenario(page, "ready");
  await page.getByTestId("retry").click();
  await expectNativeContent(page, 'Selvä. Kysyit: "säilyvä viesti".', {
    timeout: 30000,
  });
  await expect(waiting(page)).toHaveCount(0);
  expect(await nativeUserTexts(page, id)).toEqual(["säilyvä viesti"]);
});

test("@queued-send a never-started conversation holding another agent's message says so, then closes", async ({
  page,
}) => {
  test.setTimeout(90000);
  await scenario(page, "pi-start-fail");
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await expect
    .poll(async () => (await status(page, id)).state)
    .toBe("start_failed");
  // Empty, it can be closed as it is.
  await expectHeaderRow(page, "close", "enabled");
  // As open-habitat agent message create --delivery follow-up from outside.
  const sent = await page.request.get(
    `/fixture/agent-message?${new URLSearchParams({ target: id, kind: "follow_up", text: "Synthetic brief from another agent." })}`,
  );
  expect(sent.status()).toBe(200);
  expect((await sent.json()).state).toBe("held");
  // Its start fails too: the message is kept, and the page says so although
  // the message is not the person's own.
  await expect(page.getByTestId("agent-start-failed")).toBeVisible({
    timeout: 20000,
  });
  const observed = await status(page, id);
  expect(observed.held).toEqual([]);
  expect(observed.held_others).toHaveLength(1);
  const closes: number[] = [];
  page.on("response", (response) => {
    if (
      response.request().method() === "POST" &&
      response.url().endsWith(`/conversations/${id.slice(3)}/close`)
    )
      closes.push(response.status());
  });
  // Closing would lose the message: the page does not offer it (the
  // daemon refuses it the same way, never-started Go tests).
  await expectHeaderRow(page, "close", "disabled");
  // Taken back, nothing is left to lose and it closes for good.
  await page.getByTestId("take-back").click();
  await expect
    .poll(async () => (await status(page, id)).held_others?.length)
    .toBe(0);
  await expectHeaderRow(page, "close", "enabled");
  await pressHeaderRow(page, "close");
  await expect.poll(() => closes).toEqual([200]);
  await expect(page).toHaveURL(/\/workspaces\/ws_[^?]*$/);
  await page.reload();
  await expect(
    page.getByRole("navigation").locator(`a[href*="conversation=${id}"]`),
  ).toHaveCount(0);
});

test("@queued-send a reload while a message waits draws it once and never posts it again", async ({
  page,
}) => {
  test.setTimeout(120000);
  const id = await answeredConversation(page, "alku");
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  // A message sent while the view still opens is kept by this tab, and a
  // reload gives it back to the field; this case is the daemon's held one.
  await openedConversation(page);
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  await scenario(page, "pi-slow-start");
  const posts = countSends(page);
  await editor(page).fill("kesken lähetetty");
  await send(page).click();
  await expect(waiting(page)).toHaveCount(1);
  await page.reload();
  // The daemon's held list redraws the same message; this tab does not post it.
  await expect(waiting(page)).toHaveCount(1, { timeout: 20000 });
  for (let attempt = 0; attempt < 3; attempt++) {
    let observed: Awaited<ReturnType<typeof status>>;
    await expect
      .poll(
        async () => {
          observed = await status(page, id);
          return ["idle", "start_failed"].includes(observed.state);
        },
        { timeout: 30000 },
      )
      .toBe(true);
    if (observed.state === "idle") break;
    // A census can become unproven after the UI's earlier observation. The
    // daemon retains the same message; only an explicit Retry may start Pi.
    expect(observed.start_problem).toBe("unproven");
    expect(attempt).toBeLessThan(2);
    expect(
      observed.held.map((message: { text: string }) => message.text),
    ).toEqual(["kesken lähetetty"]);
    await expect(waiting(page)).toHaveCount(1);
    const restarted = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname ===
          `/api/v1/conversations/${id.slice(3)}/continue`,
    );
    await page.getByTestId("retry").click();
    const reply = await restarted;
    if (reply.status() === 409)
      expect((await reply.json()).error.code).toBe("control_uncertain");
    else expect(reply.status()).toBe(200);
  }
  await expectNativeContent(page, 'Selvä. Kysyit: "kesken lähetetty".', {
    timeout: 30000,
  });
  await expect(waiting(page)).toHaveCount(0);
  expect(posts).toHaveLength(1);
  expect(
    (await nativeUserTexts(page, id)).filter((t) => t === "kesken lähetetty"),
  ).toHaveLength(1);
});

test("@queued-send a fresh conversation shows no missed-event or spinoff notices", async ({
  page,
}) => {
  test.setTimeout(60000);
  // Another conversation's events move the journal past the snapshot first.
  await answeredConversation(page, "toinen keskustelu");
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(/conversation=new$/);
  await editor(page).fill("tuore keskustelu");
  await send(page).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(editor(page)).toBeEnabled();
  await page.waitForTimeout(3500); // one spinoff refresh interval
  await expect(page.getByTestId("event-gap")).toHaveCount(0);
  await expect(page.getByTestId("spinoff-error")).toHaveCount(0);
});

test("@queued-send Luo työtila gives the new workspace one conversation with focus in its field", async ({
  page,
}) => {
  await signIn(page);
  await page.locator("main").getByTestId("workspace-create").click();
  await page.getByTestId("segment-directory").click();
  await page.getByTestId("directory-name").fill("tuore-tyotila");
  await page.getByTestId("create-directory").click();
  await expect(page).toHaveURL(/\/workspaces\/[^?]+\?conversation=/, {
    timeout: 20000,
  });
  await expect(editor(page)).toBeFocused();
  await expect(page).toHaveURL(/conversation=pi:/, { timeout: 20000 });
  await expect(editor(page)).toBeFocused();
  const wsId = new URL(page.url()).pathname.split("/").pop();
  await page.goto("/workspaces");
  await page.getByTestId("fold-spaces").click();
  await expect(
    page.locator("main").getByTestId(`workspace-row-${wsId}`),
  ).toBeVisible();
  // Exactly one conversation was created for it.
  const sessions = (
    await (await page.request.get("/api/v1/conversations")).json()
  ).sessions as { workspace_id: string }[];
  expect(sessions.filter((s) => s.workspace_id === wsId)).toHaveLength(1);
});

/** A waiting message the daemon keeps apart from the next one, as it does
 * with one behind a participant's message. This tab alone sees it: the stub
 * holds it and gives it back; everything else reaches the real daemon. The
 * daemon's own half is TestHeldStopEndsBothPartsOfASplitBatch. */
async function keepApart(
  page: Page,
  id: string,
  text: string,
  untilCancel: Promise<void> = Promise.resolve(),
) {
  const path = `**/api/v1/conversations/${id.slice(3)}`;
  let command = "";
  let state = "held";
  await page.route(`${path}/send`, async (route) => {
    const body = route.request().postDataJSON();
    if (body.message !== text) return route.fallback();
    command = body.command_id;
    return route.fulfill({
      json: { schema_version: 1, command_id: command, state: "held" },
    });
  });
  await page.route(`${path}/receipt*`, (route) =>
    command && route.request().url().includes(command)
      ? route.fulfill({
          json: { schema_version: 1, command_id: command, state },
        })
      : route.fallback(),
  );
  await page.route(`${path}/status*`, async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const json = await response.json();
    if (command && state === "held")
      json.held = [...(json.held ?? []), { command_id: command, text }];
    return route.fulfill({ response, json });
  });
  await page.route(`${path}/cancel_held`, async (route) => {
    await untilCancel;
    state = "cancelled";
    return route.fulfill({
      json: {
        schema_version: 1,
        command_id: route.request().postDataJSON().command_id,
        state: "accepted",
        returned: [{ command_id: command, text }],
      },
    });
  });
}

/** Press Stop while the status invalidated by the send is still in flight. */
async function stopWhileReading(
  page: Page,
  text: string,
  {
    pressTwice = false,
    apart,
    untilCancel,
  }: {
    pressTwice?: boolean;
    apart?: string;
    untilCancel?: Promise<void>;
  } = {},
) {
  const id = await answeredConversation(page, "ennen pysäytystä");
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  await scenario(page, "pi-slow-start");
  const statusPath = `**/api/v1/conversations/${id.slice(3)}/status*`;
  const starting = page.waitForResponse(async (response) => {
    if (!new URL(response.url()).pathname.endsWith(`/${id.slice(3)}/status`))
      return false;
    return response.ok() && (await response.json()).state === "starting";
  });
  // Wake Pi by typing, then hold the status read invalidated by the send.
  if (apart) await keepApart(page, id, apart, untilCancel);
  await editor(page).fill(apart ?? text);
  await starting;
  if (apart) {
    await send(page).click();
    await expect(waiting(page)).toHaveCount(1);
    await editor(page).fill(text);
  }
  let releaseStatus!: () => void;
  const reading = new Promise<void>((resolve) => {
    releaseStatus = resolve;
  });
  await page.route(statusPath, async (route) => {
    await reading;
    await route.fallback();
  });
  try {
    await send(page).click();
    await expect(waiting(page)).toHaveCount(apart ? 2 : 1);
    await expect(page.getByTestId("conversation-stale")).toBeVisible();
    const stop = page
      .getByTestId("composer-stop")
      .and(page.locator('[data-stop-target="unsent"]'));
    await stop.click({ timeout: 5000 });
    if (pressTwice) await stop.click({ timeout: 5000 });
  } catch (error) {
    releaseStatus();
    throw error;
  }
  return { id, releaseStatus };
}

test("@lazy-resume @stop-recheck a lost Stop reply still returns the text, exactly once", async ({
  page,
}) => {
  test.setTimeout(90000);
  let cancels = 0;
  // The daemon takes the message back, but its reply never reaches the tab.
  await page.route("**/cancel_held", async (route) => {
    cancels++;
    await route.fetch();
    await route.abort("failed");
  });
  const { id, releaseStatus } = await stopWhileReading(
    page,
    "palautuva viesti",
    { pressTwice: true },
  );
  try {
    expect(cancels).toBe(0);
  } finally {
    releaseStatus();
  }
  // The cancelled receipt alone restores it.
  await expect(editor(page)).toHaveValue("palautuva viesti", {
    timeout: 20000,
  });
  await expect(waiting(page)).toHaveCount(0);
  await page.waitForTimeout(1500);
  await expect(editor(page)).toHaveValue("palautuva viesti");
  expect(cancels).toBe(1);
  expect(await nativeUserTexts(page, id)).not.toContain("palautuva viesti");
});

test("@queued-send Stop becomes an ordinary Stop if Pi took the waiting message during the read", async ({
  page,
}) => {
  test.setTimeout(90000);
  const text = "hidas valmistelu";
  const writes: string[] = [];
  page.on("request", (request) => {
    const action = request
      .url()
      .match(/\/(cancel_held|clear_queue|abort)$/)?.[1];
    if (request.method() === "POST" && action) writes.push(action);
  });
  const { id, releaseStatus } = await stopWhileReading(page, text);
  try {
    await expect
      .poll(async () => (await status(page, id)).state, {
        timeout: 15000,
        intervals: [50, 100, 200],
      })
      .toBe("accepted");
    expect(writes).toEqual([]);
  } finally {
    releaseStatus();
  }
  await expect.poll(() => writes).toEqual(["clear_queue"]);
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  expect(await nativeUserTexts(page, id)).toEqual(["ennen pysäytystä", text]);
});

test("@queued-send Stop of a waiting message reports when its turn has already ended", async ({
  page,
}) => {
  test.setTimeout(90000);
  const text = "lyhyt kysymys";
  const { id, releaseStatus } = await stopWhileReading(page, text);
  try {
    await expect
      .poll(async () => (await status(page, id)).state, { timeout: 15000 })
      .toBe("idle");
  } finally {
    releaseStatus();
  }
  await expect(page.getByTestId("held-message-notice")).toContainText(
    "Odottavan viestin pysäytys ei onnistunut.",
  );
  expect(await nativeUserTexts(page, id)).toEqual(["ennen pysäytystä", text]);
});

test("@queued-send leaving the conversation drops the pending Stop and says so", async ({
  page,
}) => {
  test.setTimeout(90000);
  const text = "tämä viesti jää keskusteluun";
  const { id, releaseStatus } = await stopWhileReading(page, text);
  try {
    await page.getByTestId("place-spaces").filter({ visible: true }).click();
    await expect(page).not.toHaveURL(/conversation=/);
    await expect(page.getByTestId("toast")).toHaveText(
      "Pysäytyspyyntö ei lähtenyt ennen kuin poistuit keskustelusta.",
    );
  } finally {
    releaseStatus();
  }
  await expect
    .poll(() => nativeUserTexts(page, id), { timeout: 15000 })
    .toEqual(["ennen pysäytystä", text]);
});

test("@queued-send a deferred Stop takes back the remaining message and interrupts the one Pi received", async ({
  page,
}) => {
  test.setTimeout(90000);
  const second = "toinen odottava viesti";
  const writes: string[] = [];
  page.on("request", (request) => {
    const action = request
      .url()
      .match(/\/(cancel_held|clear_queue|abort)$/)?.[1];
    if (request.method() === "POST" && action) writes.push(action);
  });
  const { id, releaseStatus } = await stopWhileReading(
    page,
    "hidas valmistelu",
    { apart: second },
  );
  try {
    await expect
      .poll(async () => (await status(page, id)).state, {
        timeout: 15000,
        intervals: [50, 100, 200],
      })
      .toBe("accepted");
  } finally {
    releaseStatus();
  }
  await expect(editor(page)).toHaveValue(second);
  await expect.poll(() => writes).toEqual(["cancel_held", "clear_queue"]);
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
});

/** Release the status while Pi still starts, but let the cancellation it
 * sends reach the daemon only after Pi has taken the message. */
async function stopOvertakenByPi(page: Page, apart?: string) {
  const writes: string[] = [];
  page.on("request", (request) => {
    const action = request
      .url()
      .match(/\/(cancel_held|clear_queue|abort)$/)?.[1];
    if (request.method() === "POST" && action) writes.push(action);
  });
  let releaseCancel!: () => void;
  const taken = new Promise<void>((resolve) => {
    releaseCancel = resolve;
  });
  await page.route("**/cancel_held", async (route) => {
    await taken;
    await route.continue();
  });
  const { id, releaseStatus } = await stopWhileReading(
    page,
    "hidas valmistelu",
    { apart, untilCancel: taken },
  );
  releaseStatus();
  try {
    await expect.poll(() => writes).toEqual(["cancel_held"]);
    await expect
      .poll(async () => (await status(page, id)).state, {
        timeout: 15000,
        intervals: [50, 100, 200],
      })
      .toBe("accepted");
  } catch (error) {
    releaseCancel();
    throw error;
  }
  return { id, writes, releaseCancel };
}

test("@queued-send Stop interrupts the turn if Pi took the message before the cancellation arrived", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { id, writes, releaseCancel } = await stopOvertakenByPi(page);
  releaseCancel();
  await expect.poll(() => writes).toEqual(["cancel_held", "clear_queue"]);
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  await expect(page.getByTestId("held-message-notice")).toHaveCount(0);
});

test("@queued-send Stop finishes both parts if Pi took one of them before the cancellation arrived", async ({
  page,
}) => {
  test.setTimeout(90000);
  const second = "toinen odottava viesti";
  const { id, writes, releaseCancel } = await stopOvertakenByPi(page, second);
  releaseCancel();
  await expect(editor(page)).toHaveValue(second);
  await expect.poll(() => writes).toEqual(["cancel_held", "clear_queue"]);
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
});

test("@queued-send leaving while half of a Stop is under way says that the rest was not sent", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { writes, releaseCancel } = await stopOvertakenByPi(
    page,
    "toinen odottava viesti",
  );
  await page.getByTestId("place-spaces").filter({ visible: true }).click();
  await expect(page).not.toHaveURL(/conversation=/);
  await expect(editor(page)).toHaveCount(0);
  releaseCancel();
  await expect(page.getByTestId("toast")).toHaveText(
    "Pysäytyspyyntö ei lähtenyt ennen kuin poistuit keskustelusta.",
  );
  expect(writes).toEqual(["cancel_held"]);
});

type HandoverSample = { waiting: number; native: boolean; processes: boolean };

/** Samples every 25 ms whether the message is drawn as waiting, as native
 * history, and whether a process pill is shown. */
async function sampleHandover(page: Page, text: string) {
  await page.evaluate((needle) => {
    const samples: HandoverSample[] = [];
    const timer = setInterval(() => {
      const feed = document.querySelector(".ah-feed");
      samples.push({
        waiting: document.querySelectorAll('[data-testid="waiting-message"]')
          .length,
        native: [
          ...(feed?.querySelectorAll('li[data-kind="user"]') ?? []),
        ].some(
          (li) =>
            !li.querySelector('[data-testid="waiting-message"]') &&
            (li.textContent ?? "").includes(needle),
        ),
        processes: !!document.querySelector('.ah-bg-badge[data-kind="proc"]'),
      });
    }, 25);
    Object.assign(window, {
      handover: samples,
      stopHandover: () => clearInterval(timer),
    });
  }, text);
}
async function handoverSamples(page: Page) {
  return page.evaluate(() => {
    const w = window as typeof window & {
      handover: HandoverSample[];
      stopHandover: () => void;
    };
    w.stopHandover();
    return w.handover;
  });
}
/** Live snapshots and history reads take over a second on the test server. */
async function liveLatency(page: Page) {
  for (const [pattern, ms] of [
    ["**/api/v1/agents/*/history*", 1200],
    ["**/api/v1/snapshot*", 1700],
  ] as const)
    await page.route(pattern, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      await route.continue();
    });
}

test("@queued-send a waiting message stays until native history replaces it", async ({
  page,
}) => {
  test.setTimeout(90000);
  await scenario(page, "pi-slow-start");
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(editor(page)).toBeEnabled();
  await liveLatency(page);
  await sampleHandover(page, "Ehdota rakenne.");
  await editor(page).fill("Kerro, mitä täällä on.");
  await editor(page).press("Enter");
  await editor(page).fill("Ehdota rakenne.");
  await send(page).click();
  await expect(waiting(page)).toHaveCount(2);
  await expectNativeContent(page, 'Selvä. Kysyit: "Kerro, mitä täällä on.', {
    timeout: 30000,
  });
  await expect(waiting(page)).toHaveCount(0);
  const samples = await handoverSamples(page);
  const first = samples.findIndex((s) => s.waiting > 0);
  const missing = samples.slice(first).filter((s) => !s.waiting && !s.native);
  expect(first).toBeGreaterThanOrEqual(0);
  expect(missing.length * 25).toBeLessThanOrEqual(50);
  // Neither bubble is drawn twice for longer than a frame.
  const both = samples.filter((s) => s.waiting && s.native);
  expect(both.length * 25).toBeLessThanOrEqual(50);
  expect(samples.filter((s) => s.processes)).toEqual([]);
});

test("@lazy-resume a stopped conversation resumes on send without a process pill", async ({
  page,
}) => {
  test.setTimeout(90000);
  await answeredConversation(page, "ennen pysähtymistä");
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(editor(page)).toBeEnabled({ timeout: 20000 });
  await scenario(page, "pi-slow-start");
  await liveLatency(page);
  await sampleHandover(page, "herätä agentti");
  await editor(page).fill("herätä agentti");
  await send(page).click();
  await expectNativeContent(page, 'Selvä. Kysyit: "herätä agentti".', {
    timeout: 30000,
  });
  // One more process poll after the answer.
  await page.waitForTimeout(2500);
  const samples = await handoverSamples(page);
  expect(samples.filter((s) => s.processes)).toEqual([]);
  const first = samples.findIndex((s) => s.waiting > 0);
  expect(
    samples.slice(first).filter((s) => !s.waiting && !s.native).length * 25,
  ).toBeLessThanOrEqual(50);
});

// Stop while messages are queued (Jari 25.10.2026): what the agent has not
// acted on goes back to the field, once, and nothing is sent until the person
// sends it. The fake Pi delivers a queued message only at a turn boundary, and
// a "hidas" message waits two seconds before any model output, as a real
// model request can; Pi's own events decide what was delivered.
async function workingTurn(page: Page) {
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await editor(page).fill("hidas päätyö");
  await send(page).click();
  await expect(stopAgent(page)).toBeVisible();
  return id;
}
const stopAgent = (page: Page) =>
  page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="agent"]'));
/// A turn held by pi-visual-hold without the slow-model sleeps.
async function heldTurn(page: Page) {
  await openWorkspace(page);
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = conversationId(page);
  await editor(page).fill("työ");
  await send(page).click();
  await expect(stopAgent(page)).toBeVisible();
  return id;
}
async function steer(page: Page, text: string) {
  await editor(page).fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="steer"]'))
    .click();
  await expect(editor(page)).toHaveValue("");
}
/** Native history entries after the person's message: has the model acted? */
async function answeredAfter(page: Page, id: string, text: string) {
  const reply = await page.request.get(
    `/api/v1/agents/${id}/history?limit=100&after=`,
  );
  const entries = (await reply.json()).entries as {
    kind: string;
    content?: { text?: string };
  }[];
  const at = entries.findIndex(
    (e) => e.kind === "user" && e.content?.text === text,
  );
  return at >= 0 && entries.slice(at + 1).some((e) => e.kind === "assistant");
}
async function stoppedQuietly(page: Page, id: string, text: string) {
  await expect(stopAgent(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  // Nothing comes back later from Pi's queue either.
  await page.waitForTimeout(1500);
  return (await nativeUserTexts(page, id)).filter((t) => t === text).length;
}

test("@queued-send arrow up takes steering and follow-up back to edit and sends once", async ({
  page,
}) => {
  test.setTimeout(120000);
  await scenario(page, "pi-visual-hold");
  const id = await heldTurn(page);
  const steerText = "ohjaus takaisin";
  const followText = "jatko takaisin";
  await steer(page, steerText);
  await editor(page).fill(followText);
  await editor(page).press("Alt+Enter");
  await expect(editor(page)).toHaveValue("");
  const queue = page.getByTestId("composer-queue");
  await expect(queue.getByRole("listitem")).toHaveCount(2);
  await expect(queue.getByTestId("composer-restore-queue")).toBeEnabled({
    timeout: 15000,
  });
  await editor(page).focus();
  await editor(page).press("ArrowUp");
  await expect(editor(page)).toHaveValue(`${steerText}\n\n${followText}`);
  await expect(queue).toHaveCount(0);
  // The queue's action is the button's: edit the returned text and send once.
  const edited = "muokattu ohjaus";
  await editor(page).fill(edited);
  await editor(page).press("Enter");
  await expect(editor(page)).toHaveValue("");
  await scenario(page, "ready");
  await expect(
    page.getByText(`Selvä. Kysyit: "${edited}".`, { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  const native = await nativeUserTexts(page, id);
  expect(native.filter((t) => t === edited)).toHaveLength(1);
  expect(native).not.toContain(steerText);
  expect(native).not.toContain(followText);
  // With the queue empty, arrow up recalls earlier messages as before.
  await editor(page).fill("");
  await editor(page).press("ArrowUp");
  await expect(editor(page)).toHaveValue(edited);
});

test("@queued-send arrow up does not recall a copy when the agent takes the message just before the press", async ({
  page,
}) => {
  test.setTimeout(120000);
  await scenario(page, "pi-visual-hold");
  const id = await heldTurn(page);
  const text = "juuri perille ehtinyt";
  await steer(page, text);
  const queue = page.getByTestId("composer-queue");
  await expect(queue.getByRole("listitem")).toHaveCount(1);
  await expect(queue.getByTestId("composer-restore-queue")).toBeEnabled({
    timeout: 15000,
  });
  let clears = 0;
  await page.route(
    `**/api/v1/conversations/${id.slice(3)}/clear_queue`,
    async (route) => {
      clears++;
      // The agent receives the queued message before the restore reaches
      // the daemon, while the card is still on screen at the press.
      expect(
        (await page.request.get("/fixture/scenario?value=ready")).ok(),
      ).toBe(true);
      await expect
        .poll(
          async () =>
            (await nativeUserTexts(page, id)).filter((t) => t === text).length,
          { timeout: 30000 },
        )
        .toBe(1);
      await route.continue();
    },
  );
  await editor(page).focus();
  await editor(page).press("ArrowUp");
  await expect.poll(() => clears).toBe(1);
  await expect(editor(page)).toHaveValue("");
  await expect(queue).toHaveCount(0);
  await expect.poll(async () => (await status(page, id)).state).toBe("idle");
  expect(
    (await nativeUserTexts(page, id)).filter((t) => t === text),
  ).toHaveLength(1);
});

test("@queued-send a queued follow-up never duplicates the preceding reply at turn end", async ({
  page,
}) => {
  test.setTimeout(120000);
  // Streamed replies: Pi saves the finished reply and takes the follow-up
  // while the run goes on, and a re-read of native history shows both
  // before the run settles, with the reply's streamed text still live.
  await scenario(page, "pi-deltas");
  const id = await workingTurn(page);
  await page.evaluate(() => {
    const samples: string[][] = [];
    Object.assign(window, { replySamples: samples });
    const timeline = document.querySelector(
      '[data-testid="conversation-timeline"]',
    );
    if (!timeline) throw new Error("missing timeline");
    const sample = () => {
      samples.push(
        [...timeline.querySelectorAll("p")]
          .map((node) => node.textContent ?? "")
          .filter(
            (text) => text.includes("Kysyit:") && text.includes("hidas päätyö"),
          ),
      );
    };
    new MutationObserver(sample).observe(timeline, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    sample();
  });
  await editor(page).fill("hidas seuraava kysymys");
  await editor(page).press("Alt+Enter");
  await expect(editor(page)).toHaveValue("");
  await expect(
    page.getByTestId("composer-queue").getByRole("listitem"),
  ).toHaveCount(1);
  await expect
    .poll(async () => (await status(page, id)).state, { timeout: 80000 })
    .toBe("idle");
  await expect(stopAgent(page)).toHaveCount(0);
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    'Kysyit: "hidas seuraava kysymys"',
    { count: 1 },
  );
  const samples = await page.evaluate(
    () => (window as unknown as { replySamples: string[][] }).replySamples,
  );
  expect(samples.some((sample) => sample.length === 1)).toBe(true);
  expect(samples.filter((sample) => sample.length > 1)).toEqual([]);
});

test("@queued-send Stop returns a still-queued message to the field and sends nothing", async ({
  page,
}) => {
  test.setTimeout(60000);
  const id = await workingTurn(page);
  const posts = countSends(page);
  await steer(page, "jonossa oleva ohjaus");
  await expect(
    page.getByTestId("composer-queue").getByRole("listitem"),
  ).toHaveCount(1);
  await stopAgent(page).click();
  await expect(editor(page)).toHaveValue("jonossa oleva ohjaus");
  await expect(page.getByTestId("composer-queue")).toHaveCount(0);
  expect(await stoppedQuietly(page, id, "jonossa oleva ohjaus")).toBe(0);
  await expect(editor(page)).toHaveValue("jonossa oleva ohjaus");
  expect(posts).toHaveLength(0);
});

test("@queued-send Stop just after Pi delivered a queued message, before any answer, returns it once", async ({
  page,
}) => {
  test.setTimeout(60000);
  const id = await workingTurn(page);
  const posts = countSends(page);
  const text = "hidas ohjaus ehti perille";
  await steer(page, text);
  const queue = page.getByTestId("composer-queue");
  await expect(queue.getByRole("listitem")).toHaveCount(1);
  // Pi takes it at the turn boundary: it leaves the queue and is in history.
  await expect(queue).toHaveCount(0, { timeout: 20000 });
  await stopAgent(page).click();
  await expect(editor(page)).toHaveValue(text);
  // Pi's history keeps its one copy; the turn ended without an answer to it.
  expect(await stoppedQuietly(page, id, text)).toBe(1);
  await expect(editor(page)).toHaveValue(text);
  expect(posts).toHaveLength(0);
  await page.reload();
  await expectNativeContent(page.getByTestId("conversation-timeline"), text, {
    exact: true,
    count: 1,
    timeout: 20000,
  });
});

test("@queued-send Stop after the agent began acting on a queued message keeps it where it is", async ({
  page,
}) => {
  test.setTimeout(60000);
  const id = await workingTurn(page);
  const posts = countSends(page);
  const text = "hidas ohjaus jota agentti jo käsittelee";
  await steer(page, text);
  await expect
    .poll(() => answeredAfter(page, id, text), { timeout: 20000 })
    .toBe(true);
  await stopAgent(page).click();
  expect(await stoppedQuietly(page, id, text)).toBe(1);
  await expect(editor(page)).toHaveValue("");
  expect(posts).toHaveLength(0);
  await expectNativeContent(page.getByTestId("conversation-timeline"), text, {
    exact: true,
    count: 1,
  });
});

test("@queued-send Stop returned text survives a closed tab and is sent once", async ({
  context,
}) => {
  test.setTimeout(120000);
  const tab = await context.newPage();
  const id = await workingTurn(tab);
  const text = "jonossa suljetun välilehden yli";
  await steer(tab, text);
  await expect(
    tab.getByTestId("composer-queue").getByRole("listitem"),
  ).toHaveCount(1);
  await stopAgent(tab).click();
  await expect(editor(tab)).toHaveValue(text);
  await expect
    .poll(async () => (await status(tab, id)).undelivered?.length)
    .toBe(1);
  // The same tab keeps the field across a reload without showing a second copy.
  await tab.reload();
  await expect(editor(tab)).toHaveValue(text, { timeout: 20000 });
  await expect(tab.getByTestId("undelivered-message")).toHaveCount(0);
  const url = tab.url();
  await tab.close();
  const next = await context.newPage();
  await next.goto(url);
  const card = next.getByTestId("undelivered-message");
  await expect(card).toHaveCount(1, { timeout: 20000 });
  await expect(card).toContainText(text);
  await expect(editor(next)).toHaveValue("");
  // A second tab sees the same one copy; sending in one removes it from both.
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.getByTestId("undelivered-message")).toHaveCount(1, {
    timeout: 20000,
  });
  await other
    .getByTestId("undelivered-message")
    .getByTestId("undelivered-send")
    .click();
  await expect(other.getByTestId("undelivered-message")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(next.getByTestId("undelivered-message")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect
    .poll(async () => (await status(other, id)).state, { timeout: 30000 })
    .toBe("idle");
  expect(
    (await nativeUserTexts(other, id)).filter((t) => t === text),
  ).toHaveLength(1);
  await next.reload();
  await expect(next.getByTestId("undelivered-message")).toHaveCount(0);
  await expect(editor(next)).toHaveValue("");
});

test("@queued-send sending Stop returned text from the field replaces the daemon copy once", async ({
  context,
}) => {
  test.setTimeout(120000);
  const tab = await context.newPage();
  const id = await workingTurn(tab);
  const text = "kentästä uudelleen lähetetty";
  await steer(tab, text);
  await expect(
    tab.getByTestId("composer-queue").getByRole("listitem"),
  ).toHaveCount(1);
  await stopAgent(tab).click();
  await expect(editor(tab)).toHaveValue(text);
  await expect
    .poll(async () => (await status(tab, id)).undelivered?.length)
    .toBe(1);
  const other = await context.newPage();
  await other.goto(tab.url());
  await expect(other.getByTestId("undelivered-message")).toHaveCount(1, {
    timeout: 20000,
  });
  await tab.getByTestId("send").and(tab.locator('[data-mode="send"]')).click();
  await expect(editor(tab)).toHaveValue("");
  await expect(tab.getByTestId("undelivered-message")).toHaveCount(0);
  await expect(other.getByTestId("undelivered-message")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect
    .poll(async () => (await status(tab, id)).undelivered?.length ?? 0)
    .toBe(0);
  await expect
    .poll(
      async () =>
        (await nativeUserTexts(tab, id)).filter((t) => t === text).length,
    )
    .toBe(1);
});

test("@queued-send removing a Stop returned message keeps it gone", async ({
  context,
}) => {
  test.setTimeout(120000);
  const tab = await context.newPage();
  const id = await workingTurn(tab);
  const text = "poistettava palautettu viesti";
  await steer(tab, text);
  await expect(
    tab.getByTestId("composer-queue").getByRole("listitem"),
  ).toHaveCount(1);
  await stopAgent(tab).click();
  await expect(editor(tab)).toHaveValue(text);
  await expect
    .poll(async () => (await status(tab, id)).undelivered?.length)
    .toBe(1);
  const url = tab.url();
  await tab.close();
  const next = await context.newPage();
  await next.goto(url);
  const card = next.getByTestId("undelivered-message");
  await expect(card).toHaveCount(1, { timeout: 20000 });
  await card.getByTestId("undelivered-remove").click();
  await expect(card).toHaveCount(0, { timeout: 20000 });
  await next.reload();
  await expect(card).toHaveCount(0);
  await expect(editor(next)).toHaveValue("");
  expect(
    (await nativeUserTexts(next, id)).filter((t) => t === text),
  ).toHaveLength(0);
});

test("@queued-send closing the tab at the Stop press stops the turn and keeps the text", async ({
  context,
}) => {
  test.setTimeout(120000);
  const tab = await context.newPage();
  // Hold the turn open until Stop aborts it, so the press cannot race its
  // natural end under load.
  expect(
    (await tab.request.get("/fixture/scenario?value=pi-visual-hold")).status(),
  ).toBe(204);
  const id = await workingTurn(tab);
  const text = "pysäytys sulki välilehden heti";
  await steer(tab, text);
  await expect
    .poll(async () => (await status(tab, id)).queue?.steering)
    .toEqual([text]);
  const url = tab.url();
  await stopAgent(tab).click();
  await tab.close();
  const next = await context.newPage();
  await expect
    .poll(async () => (await status(next, id)).state, { timeout: 30000 })
    .toBe("idle");
  const left = (await status(next, id)).undelivered ?? [];
  expect(left.map((m: { text: string }) => m.text)).toEqual([text]);
  await next.goto(url);
  const card = next.getByTestId("undelivered-message");
  await expect(card).toHaveCount(1, { timeout: 20000 });
  await expect(card).toContainText(text);
  expect(
    (await nativeUserTexts(next, id)).filter((t) => t === text),
  ).toHaveLength(0);
});

test("@queued-send Stop pressed while a queued send is on its way holds after the tab closes", async ({
  context,
}) => {
  test.setTimeout(120000);
  const tab = await context.newPage();
  await tab.request.get("/fixture/scenario?value=pi-visual-hold");
  const id = await workingTurn(tab);
  const steerHold = "/fixture/steer-hold";
  expect((await tab.request.get(`${steerHold}?action=arm`)).status()).toBe(204);
  const text = "pysäytys keskellä lähetystä";
  await editor(tab).fill(text);
  await tab.getByTestId("send").and(tab.locator('[data-mode="steer"]')).click();
  await expect
    .poll(async () => (await (await tab.request.get(steerHold)).json()).state)
    .toBe("held");
  await expect
    .poll(async () => (await status(tab, id)).queue?.steering)
    .toContain(text);
  const url = tab.url();
  await stopAgent(tab).click();
  await tab.close();
  expect(
    (await context.request.get(`${steerHold}?action=release`)).status(),
  ).toBe(204);
  const next = await context.newPage();
  await expect
    .poll(async () => (await status(next, id)).state, { timeout: 30000 })
    .toBe("idle");
  const left = (await status(next, id)).undelivered ?? [];
  expect(left.map((m: { text: string }) => m.text)).toEqual([text]);
  expect(
    (await nativeUserTexts(next, id)).filter((t) => t === text),
  ).toHaveLength(0);
  await next.goto(url);
  const card = next.getByTestId("undelivered-message");
  await expect(card).toHaveCount(1, { timeout: 20000 });
  await expect(card).toContainText(text);
  await scenario(next, "ready");
  await card.getByTestId("undelivered-send").click();
  await expect(card).toHaveCount(0, { timeout: 20000 });
  await expect
    .poll(
      async () =>
        (await nativeUserTexts(next, id)).filter((t) => t === text).length,
      { timeout: 30000 },
    )
    .toBe(1);
  await expect
    .poll(async () => (await status(next, id)).state, { timeout: 30000 })
    .toBe("idle");
  expect(
    (await nativeUserTexts(next, id)).filter((t) => t === text),
  ).toHaveLength(1);
});

// Native content is asserted independently of translated controls. This helper
// only reads rendered content; it never finds an element for an interaction.
async function expectNativeContent(
  scope: import("@playwright/test").Page | import("@playwright/test").Locator,
  expected: string | RegExp,
  options: {
    count?: number;
    visible?: boolean;
    exact?: boolean;
    timeout?: number;
  } = {},
) {
  const { count, visible = true, exact = false, timeout } = options;
  const read = () =>
    scope.locator("*").evaluateAll(
      (nodes, args) => {
        const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
        const matches = (node: Element) => {
          if (["SCRIPT", "STYLE", "HEAD"].includes(node.tagName)) return false;
          const text = normalize(node.textContent ?? "");
          return args.regex
            ? new RegExp(args.regex, args.flags).test(text)
            : args.exact
              ? text === normalize(args.text)
              : text.includes(normalize(args.text));
        };
        return nodes.filter(
          (node) =>
            matches(node) &&
            ![...node.children].some(matches) &&
            (!args.visible ||
              (node.getClientRects().length > 0 &&
                getComputedStyle(node).visibility !== "hidden")),
        ).length;
      },
      {
        text: typeof expected === "string" ? expected : "",
        regex: expected instanceof RegExp ? expected.source : "",
        flags: expected instanceof RegExp ? expected.flags : "",
        exact,
        visible,
      },
    );
  if (count === undefined)
    await expect.poll(read, { timeout }).toBeGreaterThan(0);
  else await expect.poll(read, { timeout }).toBe(count);
}
