import { join } from "node:path";
import { languages } from "../src/i18n/languages";
import { expect, test } from "./lab-host";

const address =
  "the.account.for.records.and.correspondence@international-document-services.example.test";
const organisation = "International Document Services and Records Management";
const services = [
  "mail",
  "calendar",
  "contacts",
  "onedrive",
  "sharepoint",
  "teams",
];
const levels = ["full", "nosend", "drafts", "read"].map((id) => ({
  id,
  available: true,
}));
const tenant_id = "00000000-0000-4000-8000-0000000000aa";
const initialScopes = ["Mail.ReadWrite", "Mail.Send"];
const addedScopes = [
  "Calendars.ReadWrite",
  "Contacts.ReadWrite",
  "Files.ReadWrite.All",
  "Sites.ReadWrite.All",
  "Chat.Read",
  "ChannelMessage.Read.All",
];
const readScopes = [
  "Mail.Read",
  "Calendars.Read",
  "Contacts.Read",
  "Files.Read.All",
  "Sites.Read.All",
  "Chat.Read",
  "ChannelMessage.Read.All",
];

for (const language of languages) {
  test.describe(language.tag, () => {
    test.use({ locale: language.intl });
    test("account card keeps its address, level and actions inside", async ({
      page,
    }) => {
      if (language.source === "pseudo") {
        await page.addInitScript(
          (tag) => localStorage.setItem("nah:language-override", tag),
          language.tag,
        );
      }
      let state: "missing" | "approved" | "refused" | "read" = "missing";
      await page.route("**/api/v1/integrations", (route) =>
        route.fulfill({
          json: {
            schema_version: 1,
            providers: [
              {
                id: "microsoft",
                available: true,
                login: "device_code",
                services,
                levels,
                organisations: [
                  { tenant_id, label: organisation, own: true, levels },
                  {
                    tenant_id: "00000000-0000-4000-8000-0000000000bb",
                    label: "Example Research",
                    own: false,
                    levels,
                  },
                ],
              },
            ],
            accounts: [
              {
                provider: "microsoft",
                address,
                tenant_id,
                organisation,
                checked_at: "2027-01-01T08:30:00Z",
                level:
                  state === "approved"
                    ? "full"
                    : state === "read"
                      ? "read"
                      : undefined,
                services: services.map((id) => ({
                  id,
                  access:
                    state === "refused"
                      ? undefined
                      : state === "read"
                        ? "read"
                        : state === "approved" || id === "mail"
                          ? "full"
                          : "none",
                  state:
                    state === "refused"
                      ? "login_expired"
                      : state !== "missing" || id === "mail"
                        ? "ok"
                        : "unknown",
                })),
                grant:
                  state === "refused"
                    ? undefined
                    : {
                        granted:
                          state === "approved"
                            ? [...initialScopes, ...addedScopes]
                            : state === "read"
                              ? readScopes
                              : initialScopes,
                        not_granted: state === "missing" ? addedScopes : [],
                      },
              },
            ],
            skill: "current",
          },
        }),
      );
      await page.goto("/settings/agent-data");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      const card = page.getByTestId("integration-account-microsoft");
      const head = card.locator(".ig-acc");
      const email = head.getByText(address, { exact: true });
      const pill = head.getByTestId("integration-account-level");
      await expect(page.locator("html")).toHaveAttribute("lang", language.tag);
      const org = card.getByTestId("integration-account-organisation");
      await expect(org).toHaveText(organisation);
      const notice = card.getByTestId("integration-account-narrowed");
      await expect(notice).toBeVisible();
      await expect(head.getByRole("button")).toHaveCount(4);

      for (const width of [390, 760, 900, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        const capture = process.env.OH_CAPTURE_DIR;
        if (capture) {
          await head.scrollIntoViewIfNeeded();
          await page.screenshot({
            path: join(capture, `${language.tag}-${width}.png`),
          });
        }
        const overflow = await card.evaluate((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return [...el.querySelectorAll("*")]
            .filter((child) => {
              if (child.closest("details:not([open]) > :not(summary)"))
                return false;
              const box = child.getBoundingClientRect();
              return (
                box.width > 0 &&
                box.height > 0 &&
                (box.left < left - 1 ||
                  box.right > right + 1 ||
                  box.top < top - 1 ||
                  box.bottom > bottom + 1)
              );
            })
            .map((child) => child.outerHTML.slice(0, 100));
        });
        expect(overflow, `card overflow at ${width}px`).toEqual([]);
        expect(
          await head.evaluate((el) => el.scrollWidth - el.clientWidth),
          `header content overflow at ${width}px`,
        ).toBeLessThanOrEqual(1);
        const lines = await email.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length;
        });
        expect(lines, `address lines at ${width}px`).toBeLessThanOrEqual(4);
        if (width === 390) {
          const orgBottom = await org.evaluate(
            (el) => el.getBoundingClientRect().bottom,
          );
          for (const button of await head.getByRole("button").all()) {
            expect((await button.boundingBox())?.y).toBeGreaterThanOrEqual(
              orgBottom,
            );
          }
        }
      }
      expect((await pill.innerText()).length).toBeLessThan(20);
      const files = card
        .getByTestId("integration-service-onedrive")
        .locator(".ig-rn");
      await expect(files).toBeVisible();
      if (language.source !== "pseudo")
        await expect(files).toContainText(/OneDrive.*SharePoint/);
      await expect(
        card.getByTestId("integration-service-sharepoint"),
      ).toHaveCount(0);
      expect(
        (await notice.innerText()).split(await files.innerText()),
      ).toHaveLength(2);

      const captures = process.env.OH_MS_PERMISSIONS_CAPTURE;
      if (!captures || language.tag !== "en-US") return;
      for (const current of [
        "missing",
        "approved",
        "refused",
        "read",
      ] as const) {
        state = current;
        for (const theme of ["light", "dark"] as const) {
          await page.evaluate(
            (choice) => localStorage.setItem("nah:theme", choice),
            theme,
          );
          await page.reload();
          await expect(card).toBeVisible();
          await expect(notice).toHaveCount(current === "missing" ? 1 : 0);
          await expect(card.getByTestId("integration-reauth")).toHaveCount(
            current === "missing" || current === "refused" ? 1 : 0,
          );
          for (const width of [390, 900]) {
            // Keep the entire card clear of the sticky phone header.
            await page.setViewportSize({ width, height: 1400 });
            await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
            await card.screenshot({
              path: join(captures, `${current}-${theme}-${width}.png`),
            });
          }
        }
      }
    });
  });
}
