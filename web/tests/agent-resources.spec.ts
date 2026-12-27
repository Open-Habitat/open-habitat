import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// Agentin käytössä (agent-resources-view) against the
// synthetic host: the real gateway and daemon handlers, the stand-in
// Microsoft entry with its OneDrive seeded through /fixture/agent-files, and
// the daemon's folder read of the synced folder as the person. Same-UID
// synthetic evidence: it proves routing, the browser/host contract and the
// folder read's containment of links, not Linux user isolation.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
});

const evidence = "../issues/agent-resources-view/evidence";
const capture = !!process.env.OH_VISUAL_CAPTURE;

async function signIn(page: Page, on: boolean) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  const csrf = async () =>
    (
      (await (await page.request.get("/auth/session")).json()) as {
        csrf?: string;
      }
    ).csrf;
  await expect.poll(csrf).toBeTruthy();
  expect((await page.request.get("/fixture/agent-files")).status()).toBe(204);
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "agent-resources-view": on } },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
}

const onedrive = "files:~/cloud/onedrive/person@work.example.test";
const source = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(`resource-source-${id}`));

async function shoot(page: Page, name: string) {
  if (!capture) return;
  await page.screenshot({ path: `${evidence}/${name}.png` });
  const fs = await import("node:fs/promises");
  await fs.writeFile(`${evidence}/${name}.html`, await page.content());
}

test("@agent-resources lists the agent's sources by kind and browses the synced folder as the person", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, true);
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  const rail = page.getByRole("link").and(page.getByTestId("place-resources"));
  await rail.click();
  await expect(page).toHaveURL(/\/resources$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Agentin käytössä" }),
  ).toBeVisible();
  await expect(page.getByTestId("resource-summary")).toContainText(
    "kaikki tehdään sinun tunnuksillasi",
  );

  // Round 1's B: kinds, each with every account's sources and what is still
  // to connect.
  const files = page.getByTestId("resource-kind-files");
  await expect(files.getByRole("heading", { name: "Tiedostot" })).toBeVisible();
  await expect(source(page, onedrive)).toContainText("OneDrive");
  await expect(source(page, onedrive)).toContainText("Täysi");
  await expect(
    page
      .getByTestId("resource-kind-mail")
      .getByTestId(/^resource-source-mail:microsoft:/),
  ).toContainText("Outlook-posti");
  await expect(
    page
      .getByTestId("resource-kind-files")
      .getByTestId("resource-offer-google"),
  ).toContainText("Yhdistä");
  await expect(
    page
      .getByTestId("resource-kind-machines")
      .getByTestId("resource-offer-machine"),
  ).toContainText("Lisää");

  // The first source opens on a computer; round 3's C plus the folder.
  const detail = page.getByTestId("resource-detail");
  await expect(detail).toHaveAttribute("data-source", onedrive);
  await expect(source(page, onedrive)).toHaveAttribute("aria-current", "true");
  await expect(detail.getByTestId("resource-in")).toContainText(
    "Koko OneDrive",
  );
  const entries = detail.getByTestId("resource-entry");
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toHaveAttribute("data-kind", "folder");
  await expect(entries.nth(0)).toContainText("Raportit");
  await expect(entries.nth(1)).toContainText("Projektisuunnitelma.docx");
  await expect(entries.nth(1)).toContainText("84 KiB");
  // The link out of the folder is neither listed nor followed.
  await expect(detail.getByTestId("resource-files")).not.toContainText(
    "avaimet",
  );
  await expect(detail.getByTestId("resource-files")).toContainText(
    "1 kohde ei näy tässä",
  );
  const verbs = detail.getByTestId("resource-verbs");
  await expect(
    verbs.locator("li", { hasText: "Jakaa linkillä" }),
  ).toContainText("Ei voi estää");
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="agent-resources"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
  await shoot(page, "desktop-files");

  // A transient folder read failure leaves the route and retry in place.
  await page.route(
    (url) =>
      url.pathname === "/api/v1/integrations/files" &&
      url.searchParams.get("folder") === "Raportit",
    (route) => route.abort(),
    { times: 1 },
  );
  await entries.nth(0).click();
  await expect(page).toHaveURL(/folder=Raportit/);
  const failure = detail.getByTestId("resource-files-read-failed");
  await expect(failure).toHaveAttribute("data-service-status", "waiting");
  await failure.getByTestId("resource-files-retry").click();
  await expect(failure).toHaveCount(0);
  await expect(page.locator(".ah-place-layer")).toBeVisible();
  await expect(detail.getByTestId("resource-crumbs")).toContainText(
    "OneDrive›Raportit",
  );
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(1)).toContainText("viikko-46.md");
  await page.reload();
  await expect(entries.nth(1)).toContainText("viikko-46.md");
  await detail
    .getByTestId("resource-crumbs")
    .getByRole("button", { name: "OneDrive" })
    .click();
  await expect(entries.nth(0)).toContainText("Raportit");

  // Mail is not opened here: its limits, and where the messages are.
  await page
    .getByTestId("resource-kind-mail")
    .getByRole("button")
    .filter({ hasText: "Outlook-posti" })
    .click();
  await expect(detail).toHaveAttribute("data-source", /^mail:microsoft:/);
  await expect(page.locator(".ah-place-layer")).toBeVisible();
  await expect(detail.getByTestId("resource-files")).toHaveCount(0);
  await expect(detail.getByTestId("resource-in")).toContainText(
    "Koko postilaatikko, kaikki kansiot",
  );
  await expect(
    detail.getByTestId("resource-verbs").locator('li[data-yes="true"]'),
  ).toHaveCount(4);
  await expect(detail.getByTestId("resource-elsewhere")).toContainText(
    "Viestit näet Outlookissa",
  );
  await shoot(page, "desktop-mail");

  // The source leads to its own account's settings row.
  await detail
    .getByRole("link")
    .and(detail.getByTestId("resource-settings"))
    .click();
  await expect(page).toHaveURL(/\/settings\/agent-data#microsoft$/);
  // Below the Settings breakpoint the rail makes room for Settings; at
  // 1400px the Places strip can close the underlying place again.
  await page.setViewportSize({ width: 1399, height: 1000 });
  await expect(rail).toBeHidden();
  await page.setViewportSize({ width: 1400, height: 1000 });
  await expect(rail).toBeVisible();
  await rail.click();
  await expect(page).toHaveURL(/\/workspaces$/);
});

test("@agent-resources on a phone the list comes first and a source opens on its own", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, true);
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  await page.getByTestId("navigation-open").click();
  await page.getByTestId("place-resources").click();
  await expect(page.getByTestId("resource-list")).toBeVisible();
  await expect(page.getByTestId("resource-detail")).toHaveCount(0);
  await shoot(page, "phone-list");
  await source(page, onedrive).click();
  const detail = page.getByTestId("resource-detail");
  await expect(detail.getByTestId("resource-entry").first()).toContainText(
    "Raportit",
  );
  await expect(page.getByTestId("resource-list")).toHaveCount(0);
  await shoot(page, "phone-files");
  await detail
    .getByRole("button")
    .and(detail.getByTestId("resource-back"))
    .click();
  await expect(page.getByTestId("resource-list")).toBeVisible();
  await source(page, onedrive).click();
  await page.getByTestId("place-close").click();
  await expect(page).toHaveURL(/\/workspaces$/);
});

test("@agent-resources is available without an experimental choice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, false);
  await expect(page.getByTestId("place-resources")).toBeVisible();
  await page.goto("/resources");
  await expect(page.getByTestId("agent-resources")).toBeVisible();
});
