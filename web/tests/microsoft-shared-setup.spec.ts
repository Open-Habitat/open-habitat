import AxeBuilder from "@axe-core/playwright";
import type { Locator, Request } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { spacing } from "./control-spacing";
import { expect, type Page, test } from "./worker-host";

// Microsoft 365's Levels guide for several organisations (design section 4,
// "same guided flow as now, one step different"): the start page's first
// choice, the shared (multi-tenant) applications created in the same walk,
// and an existing single-tenant application converted with the same ids;
// each save also puts the own organisation on the allowed list. Against the
// synthetic host's real gateway, broker relay and daemon catalog: it proves
// what the browser asks the broker to write, not what Entra does.

const tenantCaptures = process.env.OH_ENTRA_TENANT_CAPTURES;

test.use({
  ...(tenantCaptures ? { deviceScaleFactor: 2 } : {}),
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

// The synthetic host's own tenant and its root-set single-tenant full-level
// application (test/browser-host/integration_apps.go), and the fixture's
// client id of a root-set section by its place among the providers.
const own = "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
const ownFull = "5b7e0d3a-91c2-4f68-a4d1-2c9e8f60b7a3";
const ownRead = "7c2e5b1a-0d94-4f3b-8a61-3e9f2c7d0004";
const label = "Esimerkki Konsultit Oy";

async function signIn(page: Page) {
  await page.goto("/settings");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await expect(page).not.toHaveURL(/fixture\/provider/);
}
const fixture = async (page: Page, query: string) =>
  expect(
    (await page.request.get(`/fixture/integration-apps?${query}`)).status(),
  ).toBe(204);
type Page_ = {
  apps: { provider: string; client_id?: string; tenant_id?: string }[];
  tenants: { tenant_id: string; label: string }[];
};
const listed = async (page: Page) =>
  (await (
    await page.request.get("/api/v1/server/integrations")
  ).json()) as Page_;
const clientOf = (p: Page_, section: string) =>
  p.apps.find((a) => a.provider === section)?.client_id;
/** Every POST the page sends to the broker's write paths, in order. */
function writes(page: Page) {
  const seen: { path: string; body: Record<string, unknown> }[] = [];
  page.on("request", (r: Request) => {
    const path = new URL(r.url()).pathname;
    if (
      r.method() === "POST" &&
      path.startsWith("/api/v1/server/integrations/")
    )
      seen.push({ path, body: r.postDataJSON() });
  });
  return seen;
}
async function axe(page: Page, selector: string) {
  const audit = await new AxeBuilder({ page }).include(selector).analyze();
  expect(audit.violations).toEqual([]);
}
async function tenantIllustration(
  page: Page,
  dialog: Locator,
  path: "register" | "convert",
) {
  const band = dialog.getByTestId("ml-band");
  await expect(band).toHaveAttribute("data-crop", "allowedTenants");
  await expect(band.locator("[data-target]")).toHaveAttribute(
    "data-target",
    "allowedTenants.choices",
  );
  const image = band.getByRole("img");
  await expect(image).toBeVisible();
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(band.locator("figcaption")).toBeVisible();
  if (!tenantCaptures) return;

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Tenant illustration needs a fixed viewport");
  const root = page.locator("html");
  const originalTheme = await root.getAttribute("data-theme");
  expect(await page.evaluate(() => devicePixelRatio)).toBe(2);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark", "contrast"]) {
      await root.evaluate(
        (el, theme) => el.setAttribute("data-theme", theme),
        theme,
      );
      await band.screenshot({
        path: `${tenantCaptures}/${path}-${width}-${theme}.png`,
        animations: "disabled",
      });
    }
  }
  await root.evaluate((el, theme) => {
    if (theme === null) el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", theme);
  }, originalTheme);
  await page.setViewportSize(viewport);
}

/** Walks forward until the application's save, returning the steps passed. */
async function walkToSave(dialog: Locator) {
  const stepname = dialog.getByTestId("ml-stepname");
  const next = dialog.getByRole("button").and(dialog.getByTestId("ml-next"));
  const save = dialog.getByRole("button").and(dialog.getByTestId("ml-save"));
  const steps: string[] = [];
  while (!(await save.count())) {
    const step = (await stepname.getAttribute("data-step")) ?? "";
    if (steps.at(-1) !== step) steps.push(step);
    await next.click();
  }
  const step = (await stepname.getAttribute("data-step")) ?? "";
  if (steps.at(-1) !== step) steps.push(step);
  return steps;
}

test("@m365-shared @a11y an administrator creates the shared applications in the guide; the own organisation goes on the list once", async ({
  page,
}) => {
  await signIn(page);
  await fixture(page, "clear=microsoft");
  await page.goto("/settings/server-integrations");
  const row = page.getByTestId("si-row-microsoft");
  await expect(row).toHaveAttribute("data-status", "needs_app");
  const sent = writes(page);
  await row
    .getByRole("button")
    .and(page.getByTestId("si-setup-microsoft"))
    .click();
  const dialog = page.getByTestId("ml-dialog");
  // Nothing shared is set, so the guide opens on today's single-tenant kind.
  await expect(dialog).toHaveAttribute("data-kind", "own");
  await dialog.getByTestId("ml-kind").getByTestId("segment-shared").click();
  await expect(dialog).toHaveAttribute("data-kind", "shared");
  await dialog.getByTestId("ml-pick-nosend").click();
  await dialog.getByTestId("ml-pick-drafts").click();
  await spacing(dialog, "start page, several organisations");
  await axe(page, "[data-testid=ml-dialog]");
  await dialog.getByTestId("ml-begin").click();

  // The first application asks the organisation's name before its name,
  // and does not go on without one.
  const next = dialog.getByRole("button").and(dialog.getByTestId("ml-next"));
  const panel = dialog.getByTestId("ml-panel");
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "register.full.publisher");
  await next.click();
  await expect(dialog.getByTestId("ml-field-org")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(panel).toHaveAttribute("data-part", "register.full.publisher");
  // The new sub-item's controls and the footer (the rail above them is
  // the existing walk's).
  await spacing(dialog.getByTestId("ml-panel"), "name and publisher");
  await spacing(dialog.locator(".si-foot"), "walk footer");
  await axe(page, "[data-testid=ml-dialog]");
  await dialog.getByTestId("ml-field-org").fill(label);
  await next.click();
  // The application's name carries what was typed.
  await expect(panel).toHaveAttribute("data-part", "register.full.name");
  await expect(panel).toContainText(label);
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "register.full.accounts");
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "register.full.tenants");
  await tenantIllustration(page, dialog, "register");
  await page.setViewportSize({ width: 390, height: 844 });
  await axe(page, "[data-testid=ml-dialog]");
  await page.setViewportSize({ width: 1280, height: 900 });
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "register.full.redirect");
  expect(await walkToSave(dialog)).toEqual([
    "register",
    "public",
    "permissions",
    "consent",
  ]);
  const save = dialog.getByRole("button").and(dialog.getByTestId("ml-save"));
  // Nothing set yet: the tenant is asked; the missing client id opens its
  // sub-item.
  await dialog.getByTestId("ml-field-tenant").fill(own.toUpperCase());
  await save.click();
  await dialog
    .getByTestId("ml-field-client-full")
    .fill("3f2a91c4-7d0e-4b6a-9c15-e8a4b2d7f031");
  await next.click();
  await save.click();
  // Saved, and the read level follows with the tenant and the name known.
  await expect(dialog.getByTestId("ml-stepname")).toHaveAttribute(
    "data-level",
    "read",
  );
  await walkToSave(dialog);
  await expect(dialog.getByTestId("ml-tenant-known")).toHaveText(
    own.toUpperCase(),
  );
  // The first shared application's id again is refused in its field.
  await dialog.getByRole("button").and(dialog.getByTestId("ml-back")).click();
  await dialog
    .getByTestId("ml-field-client-read")
    .fill("3F2A91C4-7D0E-4B6A-9C15-E8A4B2D7F031");
  await next.click();
  await save.click();
  await expect(dialog.getByTestId("ml-field-client-read")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await dialog
    .getByTestId("ml-field-client-read")
    .fill("6d1c0b2e-8f47-4a39-b5e2-7c9a0d3f1e84");
  await dialog.getByRole("button").and(dialog.getByTestId("ml-next")).click();
  await save.click();
  await expect(dialog).toHaveAttribute("data-page", "start");
  await expect(dialog.getByTestId("ml-set-full")).toBeVisible();
  await expect(dialog.getByTestId("ml-set-read")).toBeVisible();

  // Two shared sections, and the own organisation listed once, lowercased.
  expect(sent.map((w) => w.path)).toEqual([
    "/api/v1/server/integrations/set",
    "/api/v1/server/integrations/tenants/set",
    "/api/v1/server/integrations/set",
  ]);
  expect(sent[0].body).toEqual({
    provider: "microsoft_shared",
    fields: {
      client_id: "3f2a91c4-7d0e-4b6a-9c15-e8a4b2d7f031",
      tenant_id: own.toUpperCase(),
    },
  });
  expect(sent[1].body).toEqual({ tenant_id: own, label });
  expect((sent[2].body as { provider: string }).provider).toBe(
    "microsoft_shared_read",
  );
  const after = await listed(page);
  expect(after.tenants).toEqual([
    expect.objectContaining({ tenant_id: own, label }),
  ]);
  expect(clientOf(after, "microsoft")).toBeUndefined();
  // The row offers the levels the shared applications serve, and the
  // organisations; people can connect in the own organisation.
  await expect(row.getByTestId("si-setup-microsoft")).toHaveAttribute(
    "data-count",
    "2/4",
  );
  await expect(row.getByTestId("si-orgs-microsoft")).toHaveAttribute(
    "data-count",
    "1",
  );
  await expect(row).toHaveAttribute("data-status", "ready");
});

test("@m365-shared @a11y converting the own organisation's applications saves the same ids; a refused list keeps the saved application", async ({
  page,
}) => {
  await signIn(page);
  await fixture(page, "set=microsoft_read");
  // A full allowed list: the own organisation cannot be added.
  for (let i = 0; i < 32; i++)
    await fixture(
      page,
      `tenant=0a1b2c3d-0000-4000-8000-${String(i).padStart(12, "0")}:Organisaatio ${i}`,
    );
  await page.goto("/settings/server-integrations");
  const row = page.getByTestId("si-row-microsoft");
  await expect(row).toHaveAttribute("data-status", "ready");
  const sent = writes(page);
  await row
    .getByRole("button")
    .and(page.getByTestId("si-setup-microsoft"))
    .click();
  const dialog = page.getByTestId("ml-dialog");
  await dialog.getByTestId("ml-kind").getByTestId("segment-shared").click();
  // Two levels have an own-organisation application: convert is offered.
  const choice = dialog.getByTestId("ml-convert");
  await expect(choice.getByRole("radio")).toHaveCount(2);
  await expect(choice.getByRole("radio").first()).toBeChecked();
  await dialog.getByTestId("ml-pick-nosend").click();
  await dialog.getByTestId("ml-pick-drafts").click();
  await spacing(dialog, "start page with the conversion choice");
  await axe(page, "[data-testid=ml-dialog]");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  // The new choices; the level table scrolls under the footer on a phone.
  await spacing(dialog.locator(".ml-lead"), "the kind choice on a phone");
  await spacing(choice, "the conversion choice on a phone");
  await page.setViewportSize({ width: 1280, height: 900 });
  await dialog.getByTestId("ml-begin").click();

  // Converting is switched in Entra, two steps; the organisation's name is
  // asked on the way.
  const next = dialog.getByRole("button").and(dialog.getByTestId("ml-next"));
  const panel = dialog.getByTestId("ml-panel");
  await expect(panel).toHaveAttribute("data-part", "convert.full.find");
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "convert.full.accounts");
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "convert.full.tenants");
  await expect(
    dialog.getByTestId("ml-directories").getByRole("listitem"),
  ).toHaveCount(32);
  await expect(
    dialog.getByTestId("ml-directories").getByTestId("ml-copy").first(),
  ).toBeVisible();
  await tenantIllustration(page, dialog, "convert");
  await next.click();
  await expect(panel).toHaveAttribute("data-part", "convert.full.publisher");
  await dialog.getByTestId("ml-field-org").fill(label);
  await spacing(
    dialog.getByTestId("ml-panel"),
    "converting: name and publisher",
  );
  expect(await walkToSave(dialog)).toEqual(["convert", "save"]);
  await expect(dialog.getByTestId("ml-convert-client")).toHaveText(ownFull);
  await expect(dialog.getByTestId("ml-save-facts")).toContainText(
    `${label} lisätään organisaatiolistalle.`,
  );
  await axe(page, "[data-testid=ml-dialog]");
  const save = dialog.getByRole("button").and(dialog.getByTestId("ml-save"));
  await save.click();
  // The application is saved; the list refused, so the walk stays.
  await expect(dialog.getByTestId("ml-refusal")).toBeVisible();
  await expect(dialog.getByTestId("ml-stepname")).toHaveAttribute(
    "data-level",
    "full",
  );
  expect(clientOf(await listed(page), "microsoft_shared")).toBe(ownFull);
  await expect(dialog.getByTestId("ml-save-facts")).toContainText(
    "Tallessa nyt",
  );
  await expect(dialog.getByTestId("ml-save-facts")).toContainText(
    "Oma organisaatio puuttuu organisaatiolistalta.",
  );
  await dialog.getByTestId("ml-close").click();
  await expect(dialog).toHaveCount(0);
  const saved = row.getByTestId("si-microsoft-saved");
  await expect(saved).toContainText(
    "Täysi (oma organisaatio + useita organisaatioita)",
  );
  await expect(saved).toContainText(
    "Oma organisaatio puuttuu organisaatiolistalta.",
  );
  await expect(saved).toContainText(
    "Pääkäyttäjän hyväksyntä tarvitaan 32 organisaatiossa.",
  );
  await expect(saved).not.toContainText("Kesken, ei tallennettu");
  await expect(row.getByTestId("si-setup-microsoft")).toHaveAttribute(
    "data-count",
    "2/4",
  );
  await row.getByTestId("si-setup-microsoft").click();
  await expect(panel).toHaveAttribute("data-part", "save.full.ids");
  await expect(dialog.getByTestId("ml-refusal")).toBeVisible();
  expect(sent).toHaveLength(2);
  // Room on the list: Save adds the own organisation without writing the
  // application again.
  await fixture(page, "untenant=0a1b2c3d-0000-4000-8000-000000000031");
  await save.click();
  await expect(dialog.getByTestId("ml-stepname")).toHaveAttribute(
    "data-level",
    "read",
  );
  // The read level converts too; the name is now the list's.
  await expect(panel).toHaveAttribute("data-part", "convert.read.find");
  await walkToSave(dialog);
  await expect(dialog.getByTestId("ml-convert-client")).toHaveText(ownRead);
  await save.click();
  await expect(dialog).toHaveAttribute("data-page", "start");

  expect(sent.map((w) => w.path)).toEqual([
    "/api/v1/server/integrations/set",
    "/api/v1/server/integrations/tenants/set",
    "/api/v1/server/integrations/tenants/set",
    "/api/v1/server/integrations/set",
  ]);
  expect(sent[0].body).toEqual({
    provider: "microsoft_shared",
    fields: { client_id: ownFull, tenant_id: own },
  });
  expect(sent[2].body).toEqual({ tenant_id: own, label });
  expect(sent[3].body).toEqual({
    provider: "microsoft_shared_read",
    fields: { client_id: ownRead, tenant_id: own },
  });
  // The single-tenant sections stay as they were, so their connections do.
  const after = await listed(page);
  expect(clientOf(after, "microsoft")).toBe(ownFull);
  expect(clientOf(after, "microsoft_read")).toBe(ownRead);
  await dialog.getByTestId("ml-close").click();
  await expect(saved).not.toContainText(
    "Oma organisaatio puuttuu organisaatiolistalta.",
  );
});

test("@m365-shared choosing to create new applications walks the full creation, and the own kind is untouched", async ({
  page,
}) => {
  await signIn(page);
  await fixture(page, `tenant=${own}:${label}`);
  await page.goto("/settings/server-integrations");
  const row = page.getByTestId("si-row-microsoft");
  await row
    .getByRole("button")
    .and(page.getByTestId("si-setup-microsoft"))
    .click();
  const dialog = page.getByTestId("ml-dialog");
  // The own kind still shows the single-tenant level as set.
  await expect(dialog).toHaveAttribute("data-kind", "own");
  await expect(dialog.getByTestId("ml-set-full")).toBeVisible();
  await dialog.getByTestId("ml-kind").getByTestId("segment-shared").click();
  await expect(dialog.getByTestId("ml-set-full")).toHaveCount(0);
  await dialog
    .getByTestId("ml-convert")
    .getByRole("radio")
    .nth(1)
    .check({ force: true });
  for (const l of ["nosend", "drafts", "read"])
    await dialog.getByTestId(`ml-pick-${l}`).click();
  await dialog.getByTestId("ml-begin").click();
  const next = dialog.getByRole("button").and(dialog.getByTestId("ml-next"));
  await next.click();
  // The list names the own organisation, so its name is shown, not asked.
  await expect(dialog.getByTestId("ml-org-known")).toHaveText(label);
  await expect(dialog.getByTestId("ml-field-org")).toHaveCount(0);
  const step = dialog.getByTestId("ml-stepname");
  while ((await step.getAttribute("data-step")) !== "permissions")
    await next.click();
  await next.click();
  const panel = dialog.getByTestId("ml-panel");
  await expect(panel).toHaveAttribute("data-part", "permissions.full.add");
  await dialog.getByTestId("ml-close").click();
  await expect(dialog).toHaveCount(0);
  await row.getByTestId("si-setup-microsoft").click();
  await expect(dialog).toHaveAttribute("data-kind", "shared");
  await expect(panel).toHaveAttribute("data-part", "permissions.full.add");
  expect(await walkToSave(dialog)).toEqual(["permissions", "consent"]);
  // The own organisation's application is another application.
  const save = dialog.getByRole("button").and(dialog.getByTestId("ml-save"));
  await save.click();
  await dialog.getByTestId("ml-field-client-full").fill(ownFull);
  await next.click();
  await save.click();
  await expect(dialog.getByTestId("ml-field-client-full")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

for (const locale of ["fi-FI", "en-US"]) {
  for (const width of [1440, 390]) {
    test.describe(`${locale} at ${width}px`, () => {
      test.use({ locale, viewport: { width, height: 900 } });

      test("Microsoft 365 distinguishes selected, saved, consent and untested", async ({
        page,
      }, info) => {
        const fi = locale === "fi-FI";
        await signIn(page);
        await fixture(page, "clear=microsoft");
        await fixture(page, "set=microsoft_shared_read");
        await fixture(page, `tenant=${own}:${label}`);
        await page.goto("/settings/server-integrations");
        const row = page.getByTestId("si-row-microsoft");
        const saved = row.getByTestId("si-microsoft-saved");
        const levels = row.getByTestId("si-setup-microsoft");
        const untested = fi
          ? "Habitat ei ole kokeillut kirjautumista."
          : "Habitat has not tried a sign-in.";
        const approval = fi
          ? "Pääkäyttäjän hyväksyntä tarvitaan:"
          : "Administrator approval needed:";
        const drafts = fi ? "Luonnokset" : "Drafts";
        const read = fi ? "Vain luku" : "Read only";
        const shared = fi ? "useita organisaatioita" : "several organizations";
        const shot = async (target: Locator, name: string) => {
          expect(
            await target.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          ).toBe(true);
          await target.screenshot({ path: info.outputPath(`${name}.png`) });
        };
        await expect(saved).toContainText(`${read} (${shared})`);
        await expect(saved).toContainText(
          fi ? "1 organisaatio listalla" : "1 organization listed",
        );
        await expect(saved).toContainText(untested);
        await expect(saved).not.toContainText(approval);
        await shot(row, "read-only-untested");

        await fixture(
          page,
          "tenant=0a1b2c3d-0000-4000-8000-000000000001:Example North",
        );
        await fixture(
          page,
          "tenant=0a1b2c3d-0000-4000-8000-000000000002:Example South",
        );
        await page.reload();
        await expect(saved).toContainText(approval);
        await expect(saved).toContainText(
          fi
            ? "Habitat ei näe, onko se annettu."
            : "Habitat cannot see whether it has been given.",
        );
        await expect(saved).toContainText(/Example North.*Example South/);
        await shot(row, "administrator-approval");
        const sent = writes(page);
        await levels.click();
        const dialog = page.getByTestId("ml-dialog");
        await dialog.getByTestId("ml-pick-full").click();
        await dialog.getByTestId("ml-pick-nosend").click();
        const selection = dialog.getByTestId("ml-selection-facts");
        await expect(selection).toContainText(
          fi ? "Valittu, ei tallennettu: 1 taso" : "Chosen, not saved: 1 level",
        );
        await expect(selection).toContainText(
          fi ? "2 hyväksyntää" : "2 approvals",
        );
        await shot(dialog, "chosen-not-saved");
        await dialog.getByTestId("ml-begin").click();
        await expect(dialog).toContainText(
          fi
            ? "Olet oikeassa paikassa, kun Entran otsikko on App registrations."
            : "You are in the right place when Entra's heading is App registrations.",
        );
        const panel = dialog.getByTestId("ml-panel");
        const next = dialog.getByTestId("ml-next");
        await next.click();
        await expect(panel).toContainText(
          fi
            ? "Nimi on jo Habitatin organisaatiolistalla."
            : "The name is already on Habitat's organization list.",
        );
        for (let i = 0; i < 16; i++) {
          if (
            (await panel.getAttribute("data-part")) ===
            "permissions.drafts.menu"
          )
            break;
          await next.click();
        }
        await expect(panel).toHaveAttribute(
          "data-part",
          "permissions.drafts.menu",
        );
        await expect(panel).toContainText(
          fi
            ? "Habitat ei tallenna mitään"
            : "Habitat saves nothing at this point",
        );
        await dialog.getByTestId("ml-close").click();
        await expect(saved).toContainText(
          fi
            ? `Kesken, ei tallennettu: ${drafts}, Käyttöoikeudet`
            : `Under way, not saved: ${drafts}, Permissions`,
        );
        await expect(saved).not.toContainText(`${drafts} (${shared})`);
        expect(sent).toHaveLength(0);
        await shot(row, "interrupted-permissions");
        await levels.click();
        await expect(panel).toHaveAttribute(
          "data-part",
          "permissions.drafts.menu",
        );
        while (
          (await panel.getAttribute("data-part")) !== "consent.drafts.client"
        )
          await next.click();
        await dialog
          .getByTestId("ml-field-client-drafts")
          .fill("3f2a91c4-7d0e-4b6a-9c15-e8a4b2d7f031");
        await next.click();
        const facts = dialog.getByTestId("ml-save-facts");
        await expect(facts).toContainText(
          fi
            ? `Habitatiin tallentuu ${drafts}, ${shared}.`
            : `Habitat saves ${drafts}, ${shared}.`,
        );
        await expect(facts).toContainText(untested);
        await shot(facts, "what-save-writes");
        await dialog.getByTestId("ml-save").click();
        await expect(dialog).toHaveAttribute("data-page", "start");
        await dialog.getByTestId("ml-close").click();
        await expect(saved).toContainText(`${drafts} (${shared})`);
        // The facts use the room beside the controls, not just the name column.
        const rowWidth = (await row.boundingBox())?.width ?? 0;
        expect((await saved.boundingBox())?.width ?? 0).toBeGreaterThan(
          rowWidth / 2,
        );
        await expect(saved).toContainText(untested);
        await expect(saved).not.toContainText(
          fi ? "Kesken, ei tallennettu" : "Under way, not saved",
        );
        expect(sent).toHaveLength(1);
        await shot(row, "saved-two-levels");
      });
    });
  }
}

test("refreshes a lost app reply before resuming, without sending the write again", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/server-integrations");
  const row = page.getByTestId("si-row-microsoft");
  const open = row.getByTestId("si-setup-microsoft");
  const dialog = page.getByTestId("ml-dialog");
  const sent = writes(page);
  const client = "6d1c0b2e-8f47-4a39-b5e2-7c9a0d3f1e84";
  await page.route(
    "**/api/v1/server/integrations/set",
    async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("failed");
    },
    { times: 1 },
  );
  await open.click();
  for (const l of ["nosend", "drafts"])
    await dialog.getByTestId(`ml-pick-${l}`).click();
  await dialog.getByTestId("ml-begin").click();
  await dialog.getByTestId("ml-have-app").click();
  await dialog.getByTestId("ml-field-client-read").fill(client);
  await dialog.getByTestId("ml-next").click();
  await dialog.getByTestId("ml-save").click();
  await expect(dialog).toHaveCount(0);
  await expect(open).toHaveCount(0);
  expect(clientOf(await listed(page), "microsoft_read")).toBe(client);
  await row.getByTestId("si-refresh-microsoft").click();
  await open.click();
  await expect(dialog.getByTestId("ml-panel")).toHaveAttribute(
    "data-part",
    "consent.read.tenant",
  );
  await expect(dialog.getByTestId("ml-rail-read")).toHaveAttribute(
    "data-done",
    "true",
  );
  await dialog.getByTestId("ml-save").click();
  await expect(dialog).toHaveAttribute("data-page", "start");
  expect(sent.map((w) => w.body.provider)).toEqual(["microsoft_read"]);
});
