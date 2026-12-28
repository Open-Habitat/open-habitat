import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

type Workspace = { workspace_id: string; name: string };

const GOAL_MODEL = "openai-codex/gpt-6-luna";
const OWN_MODEL = "openai-codex/gpt-6-astra";
const GOAL_DRAFT = "Tee suunnitelma.\n\n[kuvaile aihe]";
const GOAL_NAME = "Oma nimi";

async function signIn(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const snap = (await (await page.request.get("/api/v1/snapshot")).json()) as {
    workspaces: Workspace[];
  };
  const id = (name: string) => {
    const ws = snap.workspaces.find((w) => w.name === name);
    if (!ws) throw new Error(`missing workspace ${name}`);
    return ws.workspace_id;
  };
  await page.route("**/workspaces/start_page?*", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.start_page?.goals?.length) {
      body.start_page.goals = [
        {
          title: "Tee suunnitelma",
          guide: "none",
          prompt: "Tee suunnitelma.\n\n[kuvaile aihe]",
          name: GOAL_NAME,
          model: GOAL_MODEL,
          thinking: "low",
        },
      ];
    }
    await route.fulfill({ response, json: body });
  });
  return { id };
}

async function openNew(page: Page, workspace: string) {
  await page.goto(
    `${new URL(labOrigin).origin}/workspaces/${workspace}?conversation=new`,
  );
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${workspace}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toBeEnabled();
}

async function sendFromNew(page: Page) {
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/v1/conversations",
  );
  await page.getByTestId("message-input").press("Enter");
  return (await created).postDataJSON() as Record<string, unknown>;
}

test("@lab emptying a chosen start-page goal gives up its name and model", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await expect(picker).toHaveAttribute("data-thinking", "low");
  await field.fill("");
  await field.fill("Kirjoitan jotain aivan muuta.");
  await expect(picker).not.toHaveAttribute("data-model", GOAL_MODEL);
  const created = await sendFromNew(page);
  expect(created.name).toBeUndefined();
  expect(created.goal_model).toBeUndefined();
});

test("@lab replacing all text of a chosen goal gives up its name and model", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await field.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Jotain muuta.");
  await expect(field).toHaveValue("Jotain muuta.");
  await expect(picker).not.toHaveAttribute("data-model", GOAL_MODEL);
  const created = await sendFromNew(page);
  expect(created.name).toBeUndefined();
  expect(created.goal_model).toBeUndefined();
});

test("@lab a chosen goal survives a workspace switch and an edited request", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await page.getByTestId(`place-${id("muistiinpanot")}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${id("muistiinpanot")}\\?conversation=new$`),
  );
  await page.getByTestId(`place-${id("aurinkokello")}`).click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);

  // Editing the request, including changing its wording and placeholder,
  // keeps the goal.
  await field.fill("Tee hyvä suunnitelma tästä aiheesta.");
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  const created = await sendFromNew(page);
  expect(created).toMatchObject({
    name: GOAL_NAME,
    goal_model: GOAL_MODEL,
    thinking: "low",
  });
});

test("@lab giving up a goal after a workspace switch stays given up", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await page.getByTestId(`place-${id("muistiinpanot")}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${id("muistiinpanot")}\\?conversation=new$`),
  );
  await page.getByTestId(`place-${id("aurinkokello")}`).click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await field.fill("");
  await field.fill("Kirjoitan jotain aivan muuta.");
  await expect(picker).not.toHaveAttribute("data-model", GOAL_MODEL);
  const created = await sendFromNew(page);
  expect(created.name).toBeUndefined();
  expect(created.goal_model).toBeUndefined();
});

test("@lab a goal added to one's own text keeps its name and model", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await field.fill("Oma muistiinpano.");
  await page.getByTestId("new-start-line").click();
  await page.getByTestId("starting-goal").first().click();
  await expect(page.getByTestId("new-start-confirm")).toBeVisible();
  await page.getByTestId("new-start-append").click();
  await expect(field).toHaveValue(
    "Oma muistiinpano.\n\nTee suunnitelma.\n\n[kuvaile aihe]",
  );
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await expect(picker).toHaveAttribute("data-thinking", "low");
  const created = await sendFromNew(page);
  expect(created).toMatchObject({
    name: GOAL_NAME,
    goal_model: GOAL_MODEL,
    thinking: "low",
  });
});

test("@lab a model the person picked themselves wins over the goal's model", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await picker.click();
  await page
    .getByTestId("quick-model-panel")
    .getByTestId(`quick-pick-${OWN_MODEL.replace("/", "-")}`)
    .click();
  await expect(picker).toHaveAttribute("data-model", OWN_MODEL);
  const created = await sendFromNew(page);
  expect(created).toMatchObject({
    provider: "openai-codex",
    model: "gpt-6-astra",
  });
  expect(created.goal_model).toBeUndefined();
  expect(created.name).toBe(GOAL_NAME);
});

test("@lab a reload forgets the goal and its model before the first message", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await signIn(page);
  const field = page.getByTestId("message-input");
  const picker = page.getByTestId("composer-model-picker");

  await openNew(page, id("aurinkokello"));
  await page.getByTestId("starting-goal").first().click();
  await expect(picker).toHaveAttribute("data-model", GOAL_MODEL);
  await page.reload();
  await expect(field).toHaveValue(GOAL_DRAFT);
  await expect(picker).not.toHaveAttribute("data-model", GOAL_MODEL);
  await field.fill("Kirjoitan jotain aivan muuta.");
  const created = await sendFromNew(page);
  expect(created.name).toBeUndefined();
  expect(created.goal_model).toBeUndefined();
});
