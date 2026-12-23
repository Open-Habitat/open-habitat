import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

// The report, the person's own use, the notice in the conversation and the
// bell, against a narrow transport fixture with synthetic keys and people.
// Counting, enforcement and the gateway's decision of who sees what and of
// when a key has stopped working are tested where they live.
const words = {
  fi: {
    week: "7 pv: 107 pyyntöä · 3 hylätty rajalla",
    notWorking: "Imagen ei ole toiminut",
    stopped: "Imagen lakkasi toimimasta",
    hit: "3 pyyntöä hylätty rajalla yhtenä päivänä · raja 50 / vrk",
    denied: "Speech: palvelu hylkäsi avaimen",
    only: "Vain Imagen",
    former: "Poistuneet käyttäjät",
    bell: "Imagen: avain ei toimi",
    today: "Tänään 50 / 50",
    noLimit: "4 pyyntöä tänään · ei rajaa",
    decides: "Rajasta päättää palvelimen ylläpitäjä.",
    full: "Päivän raja täynnä",
    broken: "Avain ei toimi",
    hidden: "Yksi palvelu ei ole käytössäsi.",
    cap: "Imagen: päivän raja täynnä (50 pyyntöä)",
    usageLine: "Tänään 50 · 7 pv 95 · rajalla hylätty 3",
  },
  "en-US": {
    week: "7 days: 107 requests · 3 refused at the limit",
    notWorking: "Imagen has not worked since",
    stopped: "Imagen stopped working",
    hit: "3 requests refused at the limit on one day · limit 50 / day",
    denied: "Speech: the service refused the key",
    only: "Only Imagen",
    former: "Former users",
    bell: "Imagen: the key is not working",
    today: "Today 50 / 50",
    noLimit: "4 requests today · no limit",
    decides: "The site administrator decides the limit.",
    full: "Daily limit reached",
    broken: "The key is not working",
    hidden: "One service is not available to you.",
    cap: "Imagen: daily limit reached (50 requests)",
    usageLine: "Today 50 · 7 days 95 · refused at the limit 3",
  },
} as const;

const bell = (page: Page) =>
  page.locator('[data-testid="status-bell"]:visible');

for (const [width, language] of [
  [1440, "fi"],
  [390, "fi"],
  [1440, "en-US"],
  [390, "en-US"],
] as const) {
  test(`@site-api-report report, own use, cap notice and bell at ${width}px (${language})`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const w = words[language];
    // The workspace is opened from the desktop rail; the case then runs at
    // its own width.
    await page.setViewportSize({ width: 1440, height: 900 });
    const path = "/api/v1/server/site-api-keys";
    const first = "a".repeat(24);
    const second = "c".repeat(24);
    const service = (id: string, name: string) => ({
      id,
      revision: "b".repeat(24),
      name,
      purpose: "Generate examples",
      header: "X-Api-Key",
      prefix: "",
      hosts: [`${name.toLowerCase()}.example.test`],
      test_path: "/check",
    });
    const people = [
      { id: "42", name: "alice" },
      { id: "43", name: "bob" },
      { id: "44", name: "carol" },
    ];
    // What the fixture host holds: alice's limit and whether Imagen's key
    // has stopped working.
    const host = { aliceLimit: 50, stopped: true };
    const failing = { since: "2026-12-21T08:40:00+02:00", failed: 14 };
    const writes: unknown[] = [];
    await page.route(
      new RegExp(`(?:${path}(?:/[^?]+)?|/api/v1/account/site-api-usage)$`),
      async (route) => {
        const request = route.request();
        const endpoint = new URL(request.url()).pathname;
        const get = request.method() === "GET";
        if (get && endpoint === path) {
          await route.fulfill({
            json: {
              schema_version: 1,
              services: [service(first, "Imagen"), service(second, "Speech")],
            },
          });
        } else if (get && endpoint === `${path}/limits`) {
          await route.fulfill({
            json: {
              schema_version: 1,
              today: "2026-12-23",
              renews: "2026-12-24T00:00:00+02:00",
              counts: "available",
              services: [
                { id: first, name: "Imagen", limit: 50 },
                { id: second, name: "Speech", limit: null },
              ],
              people: people.map((p) => ({
                ...p,
                cells: [
                  {
                    service: first,
                    used: p.id === "42" ? 50 : 0,
                    refused: p.id === "42" ? 3 : 0,
                    limit: p.id === "42" ? host.aliceLimit : 50,
                    own: p.id === "42" && host.aliceLimit !== 50,
                  },
                  {
                    service: second,
                    used: 0,
                    refused: 0,
                    limit: null,
                    own: false,
                  },
                ],
              })),
            },
          });
        } else if (get && endpoint === `${path}/report`) {
          await route.fulfill({
            json: {
              schema_version: 1,
              today: "2026-12-23",
              days: 30,
              counts: "available",
              services: [
                {
                  id: first,
                  name: "Imagen",
                  limit: 50,
                  failing: host.stopped ? failing : null,
                },
                { id: second, name: "Speech", limit: null, failing: null },
              ],
              people,
              rows: [
                {
                  day: "2026-12-10",
                  person: "44",
                  service: second,
                  used: 100,
                  refused: 0,
                },
                {
                  day: "2026-12-20",
                  person: "43",
                  service: second,
                  used: 12,
                  refused: 0,
                },
                {
                  day: "2026-12-22",
                  person: "",
                  service: first,
                  used: 5,
                  refused: 0,
                },
                {
                  day: "2026-12-22",
                  person: "42",
                  service: first,
                  used: 40,
                  refused: 0,
                },
                {
                  day: "2026-12-23",
                  person: "42",
                  service: first,
                  used: 50,
                  refused: 3,
                },
              ],
              denied: [
                { day: "2026-12-19", service: second, denied: 2 },
                { day: "2026-12-21", service: first, denied: 9 },
                { day: "2026-12-22", service: first, denied: 5 },
              ],
            },
          });
        } else if (get && endpoint === `${path}/health`) {
          await route.fulfill({
            json: {
              schema_version: 1,
              counts: "available",
              failing: host.stopped
                ? [{ id: first, name: "Imagen", ...failing }]
                : [],
            },
          });
        } else if (get && endpoint === "/api/v1/account/site-api-usage") {
          await route.fulfill({
            json: {
              schema_version: 1,
              today: "2026-12-23",
              renews: "2026-12-24T00:00:00+02:00",
              counts: "available",
              services: [
                {
                  name: "Imagen",
                  purpose: "Generate examples",
                  hosts: ["imagen.example.test"],
                  limit: host.aliceLimit,
                  used: 50,
                  refused: 3,
                  week: 90,
                  month: 90,
                  working: true,
                },
                {
                  name: "Speech",
                  purpose: "Read text aloud",
                  hosts: ["speech.example.test"],
                  limit: null,
                  used: 4,
                  refused: 0,
                  week: 4,
                  month: 30,
                  working: false,
                },
              ],
              hidden: 1,
            },
          });
        } else if (endpoint === `${path}/limits/set`) {
          const body = request.postDataJSON();
          writes.push(body);
          // The fixture's story: the raised limit comes with a replaced key.
          host.aliceLimit = body.limit;
          host.stopped = false;
          await route.fulfill({ json: { schema_version: 1 } });
        } else await route.fulfill({ status: 404 });
      },
    );
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
    const session = await (await page.request.get("/auth/session")).json();
    const answer = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { language },
    });
    expect(answer.status()).toBe(200);
    await page.goto("/settings/experimental");
    const on = page
      .getByTestId("experimental-site-api-keys-choice")
      .getByTestId("segment-on");
    await on.click();
    await expect(on).toHaveAttribute("aria-pressed", "true");
    const evidence = async (name: string) => {
      if (process.env.OH_SITE_API_KEY_EVIDENCE)
        await page.screenshot({
          path: `${process.env.OH_SITE_API_KEY_EVIDENCE}/${name}-${language}-${width}.png`,
          fullPage: true,
        });
    };

    // The conversation where the limit is met: one notice above the
    // composer, with the way to Usage and nothing to request.
    await page
      .getByRole("navigation")
      .getByTestId("workspace-ordinary-dir")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await page.getByTestId("message-input").fill("Make three cover images");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
    const conversation = page.url();
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    const notice = page.getByTestId("site-api-cap-notice");
    await expect(notice).toHaveCount(1);
    await expect(notice).toContainText(w.cap);
    await expect(notice).toContainText(w.decides);
    await expect(notice.getByRole("button")).toHaveCount(0);
    await expect(notice).toBeInViewport();
    await expect(page.getByTestId("message-input")).toBeInViewport();
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="site-api-cap-notices"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await evidence("cap-notice");

    // The stopped key rings the administrator's bell; the limit does not.
    await bell(page).click();
    const item = page.locator(
      `[data-testid="status-item"][data-key="site-api-key-${first}"]`,
    );
    await expect(item).toContainText(w.bell);
    await expect(page.getByTestId("status-item")).toHaveCount(1);
    await page.keyboard.press("Escape");

    // The notice leads to the person's own use.
    await notice.getByTestId("site-api-cap-usage").click();
    await expect(page).toHaveURL(/\/settings\/usage#site-api-own-use$/);
    const own = page.getByTestId("site-api-own-use");
    await expect(own).toContainText(w.decides);
    const cards = own.getByTestId("site-api-own-service");
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toHaveAttribute("data-full", "true");
    await expect(cards.nth(0)).toContainText(w.today);
    await expect(cards.nth(0).getByTestId("site-api-own-full")).toContainText(
      w.full,
    );
    await expect(cards.nth(1)).toContainText(w.noLimit);
    await expect(cards.nth(1).getByTestId("site-api-own-broken")).toContainText(
      w.broken,
    );
    await expect(own.getByTestId("site-api-own-hidden")).toHaveText(w.hidden);
    // Nothing to press: the limit is the administrator's to change.
    await expect(own.getByRole("button")).toHaveCount(0);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="site-api-own-use"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await evidence("own-use");

    // The bell opens the key, which says what is wrong with it. At phone
    // width Settings fills the screen, so the bell is in the conversation.
    if (width < 600) await page.goto(conversation);
    await bell(page).click();
    await item.getByTestId("status-site-api-key").click();
    await expect(page).toHaveURL(/\/settings\/server#server-site-api-keys$/);
    const scope = page.getByTestId("site-api-keys");
    const form = scope.getByTestId("site-api-key-form");
    await expect(form.getByTestId("site-api-key-name")).toHaveValue("Imagen");
    await expect(form.getByTestId("site-api-key-failing")).toBeVisible();
    await expect(form.getByTestId("site-api-key-usage")).toContainText(
      w.usageLine,
    );

    // From the key, the report of that key alone.
    await form.getByTestId("site-api-key-report").click();
    const report = scope.getByTestId("site-api-report");
    const figure = (name: string) =>
      report.locator(`[data-figure="${name}"] .sr-big`);
    await expect(report.getByTestId("site-api-report-focus")).toContainText(
      w.only,
    );
    await expect(figure("requests")).toHaveText("95");
    await expect(report.getByTestId("site-api-report-key")).toHaveCount(1);
    await report.getByTestId("site-api-report-all").click();
    await expect(report.getByTestId("site-api-report-focus")).toHaveCount(0);

    // All keys: the week, then the month.
    await expect(figure("requests")).toHaveText("107");
    await expect(figure("refused")).toHaveText("3");
    await expect(figure("users")).toHaveText("2");
    await expect(figure("failing")).toHaveText("1");
    await expect(report.getByTestId("site-api-report-stopped")).toContainText(
      w.stopped,
    );
    const hit = report.getByTestId("site-api-report-hit");
    await expect(hit).toHaveCount(1);
    await expect(hit).toContainText("alice · Imagen");
    await expect(hit).toContainText(w.hit);
    await expect(report.getByTestId("site-api-report-denied")).toContainText(
      w.denied,
    );
    await expect(report.getByTestId("site-api-report-key")).toHaveCount(2);
    await expect(
      report.locator('[data-testid="site-api-report-person"][data-person=""]'),
    ).toContainText(w.former);
    await expect(report.locator(".sr-bar[data-refused]")).toHaveCount(1);
    await expect(report.locator(".sr-bar[data-denied]")).toHaveCount(3);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="site-api-keys"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await evidence("report-week");
    await report
      .getByTestId("site-api-report-span")
      .getByTestId("segment-month")
      .click();
    await expect(figure("requests")).toHaveText("207");
    await expect(figure("users")).toHaveText("3");
    await expect(report.getByTestId("site-api-report-person")).toHaveCount(4);
    await evidence("report-month");

    // The list says the same before the report is opened.
    await scope.getByTestId("site-api-report-back").click();
    const summary = scope.getByTestId("site-api-report-summary");
    await expect(summary).toContainText(w.week);
    await expect(summary).toContainText(w.notWorking);

    // Changing the limit from the report opens that person's cell.
    await scope.getByTestId("site-api-report-open").click();
    await report.getByTestId("site-api-report-change-limit").click();
    const limits = scope.getByTestId("site-api-limits");
    const editor = limits.getByTestId("site-api-limit-editor");
    await expect(editor).toBeVisible();
    await expect(
      limits.locator(
        `[data-testid="site-api-limit-cell"][data-person="42"][data-service="${first}"]`,
      ),
    ).toHaveAttribute("aria-pressed", "true");
    const value = editor.getByTestId("site-api-limit-value-input");
    await expect(value).toHaveValue("50");
    await value.fill("60");
    await value.press("Enter");
    await editor.getByTestId("site-api-limit-save").click();
    await expect
      .poll(() => writes)
      .toEqual([{ service: first, person: "42", limit: 60 }]);

    // The key works again and the limit is no longer met: the bell and the
    // conversation's notice are gone.
    await expect(bell(page)).toHaveCount(0);
    await page.goto(conversation);
    await expect(page.getByTestId("message-input")).toBeVisible();
    await expect(page.getByTestId("site-api-cap-notice")).toHaveCount(0);
    await expect(bell(page)).toHaveCount(0);
  });
}
