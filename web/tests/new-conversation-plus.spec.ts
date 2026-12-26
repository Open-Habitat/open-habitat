import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

type Choices = {
  schema_version: 1;
  list: string[] | null;
  answered: string[];
  quick: string[];
  default: string | null;
  offer: string | null;
  usage: Record<string, { days_used: number; last_used_days?: number }>;
};

async function session(page: Page) {
  return (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
}

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

/** Three visible workspaces from the fixture, the first two in a saved list
 * and the third offered as newly common. */
async function quickChoices(page: Page) {
  const snapshot = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as {
    workspaces: {
      workspace_id: string;
      name: string;
      display_name?: string;
      visibility?: string;
    }[];
  };
  const visible = snapshot.workspaces.filter(
    (w) => w.visibility === "visible" && !w.name.startsWith("."),
  );
  expect(visible.length).toBeGreaterThanOrEqual(3);
  const [one, two, three] = visible;
  let choices: Choices = {
    schema_version: 1,
    list: [one.workspace_id, two.workspace_id],
    answered: [],
    quick: [one.workspace_id, two.workspace_id],
    default: one.workspace_id,
    offer: three.workspace_id,
    usage: {
      [one.workspace_id]: { days_used: 9, last_used_days: 0 },
      [two.workspace_id]: { days_used: 4, last_used_days: 1 },
      [three.workspace_id]: { days_used: 3, last_used_days: 2 },
    },
  };
  const writes: unknown[] = [];
  await page.route(
    "**/api/v1/account/workspace-quick-choices",
    async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ json: choices });
        return;
      }
      const change = route.request().postDataJSON() as {
        list?: string[] | null;
        offer?: { workspace_id: string; answer: "add" | "no" };
      };
      writes.push(change);
      if ("list" in change) {
        const list = change.list ?? null;
        choices = {
          ...choices,
          list,
          answered: list ? choices.answered : [],
          quick: list
            ? list.filter((id) => visible.some((w) => w.workspace_id === id))
            : [one.workspace_id, two.workspace_id],
          default: list ? (list[0] ?? null) : one.workspace_id,
          offer: list ? three.workspace_id : null,
        };
      } else if (change.offer) {
        choices = {
          ...choices,
          answered: [...choices.answered, change.offer.workspace_id],
          offer: null,
          quick:
            change.offer.answer === "add" &&
            choices.list &&
            choices.list.length < 5
              ? [...choices.list, change.offer.workspace_id]
              : choices.quick,
          list:
            change.offer.answer === "add" &&
            choices.list &&
            choices.list.length < 5
              ? [...choices.list, change.offer.workspace_id]
              : choices.list,
        };
      }
      await route.fulfill({ json: choices });
    },
  );
  const csrf = (await session(page)).csrf;
  const response = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": csrf,
    },
    data: { experimental: { "new-shell": true } },
  });
  expect(response.ok()).toBe(true);
  return { visible, one, two, three, writes };
}

test("@new-conversation-plus opens an empty field, carries the text when the place changes and creates only on send", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  let creates = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations")
    )
      creates += 1;
  });
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus");
  await expect(plus).toBeVisible();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("place")).toContainText(
    one.display_name ?? one.name,
  );
  await expect(page.getByTestId("place")).not.toContainText("Oletuksesi");
  await expect(page.getByTestId("place")).toContainText(
    `Oletus ${one.display_name ?? one.name}, kun mikään työtila ei ole auki`,
  );
  await expect(page.getByTestId("message-input")).toHaveAttribute(
    "placeholder",
    `Kirjoita agentille, ${one.display_name ?? one.name}`,
  );
  await expect(page.getByTestId("explain-strip")).toHaveCount(0);
  await expect(page.getByTestId("start-here")).toHaveCount(0);
  // The empty conversation is not a row or a number before the first send.
  await expect(page.getByTestId("rail-yours")).not.toContainText(
    "Uusi keskustelu",
  );
  await expect(page.getByTestId("rail-yours-count")).toHaveCount(0);
  await expect(page.locator(".ah-workspace-list .ah-rail-count")).toHaveCount(
    0,
  );
  await expect(page.getByTestId("message-input")).toBeEnabled();
  expect(creates).toBe(0);
  const text = "Paljonko sähkö maksoi marraskuussa?";
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  expect(creates).toBe(0);
  // Leaving the page keeps the draft; the plus finds it again.
  await page.goto("/workspaces");
  await expect(page.getByTestId("new-conversation-plus")).toHaveAttribute(
    "data-unsent",
    "true",
  );
  await page.getByTestId("new-conversation-plus").click();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  await expect(page.getByTestId("ncp-start-blank")).toBeVisible();
  // A whole name and a space is a place too; the text clears and no
  // creation runs before the person sends.
  await page.getByTestId("ncp-start-blank").click();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await page.getByTestId("message-input").fill(`#${one.name} `);
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue("");
  expect(creates).toBe(0);
  await page.getByTestId("message-input").fill(text);
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await page.getByTestId("message-input").press("Enter");
  await created;
  expect(creates).toBeGreaterThan(0);
});

test("@new-conversation-plus # chooses a workspace only at the start and edits the own list with undo", async ({
  page,
}) => {
  await signIn(page);
  const { one, two, three, writes } = await quickChoices(page);
  await page.reload();
  await expect(page.getByTestId("new-conversation-plus")).toBeVisible();
  await page.keyboard.press("Alt+N");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  // Arrow keys move between the place buttons and Escape closes a dialog.
  await page.getByTestId(`place-${one.workspace_id}`).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId(`place-${two.workspace_id}`)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId(`place-${one.workspace_id}`)).toBeFocused();
  const five = await page.locator(".ncp-five").boundingBox();
  const place = await page.getByTestId("place").boundingBox();
  await page.getByTestId("place-more").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const more = await page.getByRole("dialog").boundingBox();
  expect(more).not.toBeNull();
  expect(five).not.toBeNull();
  expect(place).not.toBeNull();
  // The list opens where the buttons are, not across the window's middle.
  expect(Math.abs((more?.x ?? 0) - (place?.x ?? 0))).toBeLessThanOrEqual(1);
  expect((more?.y ?? 0) + (more?.height ?? 0)).toBeLessThanOrEqual(
    (five?.y ?? 0) + 1,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  // # at the start lists workspaces; Enter chooses one and removes the token.
  await page.getByTestId("message-input").fill("#ord");
  await page.getByTestId("hash-list").waitFor();
  await expect(page.getByTestId("hash-list")).toContainText("ordinary-dir");
  await page.getByTestId("message-input").press("Enter");
  const ordinary = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as { workspaces: { workspace_id: string; name: string }[] };
  const ordinaryId = ordinary.workspaces.find(
    (w) => w.name === "ordinary-dir",
  )?.workspace_id;
  if (!ordinaryId) throw new Error("ordinary-dir missing from fixture");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${ordinaryId}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue("");
  // # elsewhere in the message is text and opens no list.
  await page.getByTestId("message-input").fill("Kirjoita #ord");
  await page.getByTestId("message-input").press("End");
  await expect(page.getByTestId("hash-list")).toHaveCount(0);
  // The offer of a newly common workspace is answered once.
  await page.getByTestId("place-offer-no").click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toEqual({
    offer: { workspace_id: three.workspace_id, answer: "no" },
  });
  await expect(page.getByTestId("place-offer")).toHaveCount(0);
  // The list edits, says what changed and undoes it.
  await page.getByTestId("place-edit").click();
  await expect(page.getByRole("dialog")).toContainText("Omat napit");
  await page.getByTestId(`place-remove-${two.workspace_id}`).click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]).toEqual({ list: [one.workspace_id] });
  await expect(page.getByRole("dialog")).toContainText("otettiin pois");
  await page.getByTestId("ncp-undo-list").click();
  await expect.poll(() => writes.length).toBe(3);
  expect(writes[2]).toEqual({
    list: [one.workspace_id, two.workspace_id],
  });
  await page.getByTestId("ncp-done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("@new-conversation-plus is reachable and usable on a phone's upper corner", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus-phone");
  await expect(plus).toBeVisible();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await expect(page.getByTestId("navigation-badge")).toHaveCount(0);
  const box = await page.getByTestId("place").boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(300);
  await page.getByTestId("place-edit").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(150);
  const edit = await page.getByRole("dialog").boundingBox();
  expect(Math.round(edit?.x ?? 0)).toBe(8);
  expect(Math.round((edit?.x ?? 0) + (edit?.width ?? 0))).toBe(382);
  expect(Math.round((edit?.y ?? 0) + (edit?.height ?? 0))).toBe(836);
});

test("@shell-review changing place keeps the destination's unfinished draft a press away", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  await page.reload();
  // Leave an unfinished draft in the second workspace, then open a new
  // draft explicitly in the first so the plus does not resume the second.
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const field = page.getByTestId("message-input");
  const kept = "Toisen työtilan vanha viesti";
  await field.fill(kept);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const incoming = "Työtilan ensimmäiseen kirjoitettu viesti";
  await field.fill(incoming);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue(incoming);
  const line = page.getByTestId("ncp-kept-draft");
  await expect(line).toContainText("toinen kesken oleva viesti");
  await page.getByTestId("ncp-restore-kept").click();
  await expect(field).toHaveValue(kept);
  // The text that came along is kept too, so one press brings it back.
  await page.getByTestId("ncp-restore-kept").click();
  await expect(field).toHaveValue(incoming);
});

test("@shell-review a second collision keeps every put-aside draft", async ({
  page,
}) => {
  await signIn(page);
  const { one, two, three } = await quickChoices(page);
  await page.reload();
  const field = page.getByTestId("message-input");
  const beta = "Toisen työtilan vanha viesti";
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  await field.fill(beta);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const alpha = "Työtilan ensimmäiseen kirjoitettu viesti";
  await field.fill(alpha);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(alpha);
  await page.goto(`/workspaces/${three.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const gamma = "Kolmannen työtilan viesti";
  await field.fill(gamma);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(gamma);
  const restore = page.getByTestId("ncp-restore-kept");
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) {
    await restore.click();
    seen.push(await field.inputValue());
  }
  expect(seen).toEqual([beta, alpha, gamma]);
});

test("@shell-review reloading an unfinished new conversation keeps its composer", async ({
  page,
}) => {
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  await page.getByTestId("new-conversation-plus").click();
  const field = page.getByTestId("message-input");
  const text = "Keskeneräinen viesti ennen latausta";
  await field.fill(text);
  await page.reload();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
});

test("@shell-review the plus finds a kept draft after the active one was sent", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  await page.reload();
  const field = page.getByTestId("message-input");
  const beta = "Toisen työtilan vanha viesti";
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  await field.fill(beta);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const alpha = "Lähetettävä viesti";
  await field.fill(alpha);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(alpha);
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await field.press("Enter");
  await created;
  await expect(page).toHaveURL(/conversation=pi/);
  await page.goto("/workspaces");
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue(beta);
  await expect(page.getByTestId("ncp-start-blank")).toBeVisible();
});

test("@shell-review the plus starts another empty conversation after this tab made one", async ({
  page,
}) => {
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus");
  await plus.click();
  await expect(page.getByTestId("place")).toBeVisible();
  const field = page.getByTestId("message-input");
  await field.fill("Ensimmäinen viesti");
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await field.press("Enter");
  await created;
  await expect(page).toHaveURL(/conversation=(pi|%3Api)/);
  const made = page.url();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("");
  expect(page.url()).not.toBe(made);
});

test("@new-conversation-plus returns to the conversation it came from", async ({
  page,
}) => {
  await signIn(page);
  await quickChoices(page);
  const snapshot = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as {
    workspaces: { workspace_id: string }[];
    agents: {
      agent_id: string;
      workspace_id: string;
      title: { display: string; source: string };
    }[];
  };
  const agent = snapshot.agents.find((a) =>
    snapshot.workspaces.some((w) => w.workspace_id === a.workspace_id),
  );
  expect(agent).toBeTruthy();
  if (!agent) return;
  await page.reload();
  await page.goto(
    `/workspaces/${agent.workspace_id}?conversation=${agent.agent_id}`,
  );
  await expect(page.getByTestId("conversation-stream")).toBeVisible();
  await page.getByTestId("new-conversation-plus").click();
  const back = page.getByTestId("new-shell-back");
  await expect(back).toBeVisible();
  const title =
    agent.title.source === "new_conversation"
      ? "Uusi keskustelu"
      : agent.title.display;
  await expect(back).toContainText(`Palaa: ${title}`);
  await back.getByRole("button").click();
  await expect(page).toHaveURL(
    new RegExp(
      `(/workspaces/${agent.workspace_id}\\?conversation=${agent.agent_id}|/agents/${agent.agent_id})$`,
    ),
  );
});
