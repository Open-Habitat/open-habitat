import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// An administrator write from a session whose sign-in is more than ten
// minutes old is held by the gateway until the person signs in again. One
// sheet rises over whatever change was waiting, and the write goes once the
// sign-in is made; for the next ten minutes nothing is asked.

const host = hostOrigin.replace("127.0.0.1", "localhost");
const stale = async (page: Page, origin: string) => {
  const r = await page.request.post(
    `${origin}/fixture/passkey-clock?seconds=601`,
  );
  expect(r.status()).toBe(204);
};

const local = createHostTest(false, { BROWSER_HOST_LOCAL_SIGN_IN: "1" });
local.use({
  baseURL: host,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
  reducedMotion: "reduce",
});
async function owner(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const secret = (
    await (await page.request.post(`${host}/fixture/sign-in-link`)).json()
  ).secret as string;
  await page.goto(`/setup#${secret}`);
  await expect(page.getByTestId("name-taken")).toBeVisible();
  await page.getByTestId("name-alternative").click();
  await page.getByTestId("create-passkey").click();
  await expect(page).not.toHaveURL(/\/setup/);
}

local(
  "integrations saved by a passkey administrator load again",
  async ({ page }) => {
    await owner(page);
    const csrf = (await (await page.request.get(`${host}/auth/session`)).json())
      .csrf as string;
    const saved = await page.request.post(
      `${host}/api/v1/server/integrations/set`,
      {
        headers: { Origin: host, "X-Agent-Host-CSRF": csrf },
        data: {
          provider: "google",
          fields: {
            client_id:
              "915508263417-a8d2kq0zr7m3vh1ts9pe5wybc6lfnjxu.apps.googleusercontent.com",
            client_secret: "GOCSPX-synthetic",
          },
        },
      },
    );
    expect(saved.status()).toBe(200);
    await page.goto("/settings/server-integrations");
    await expect(page.getByTestId("si-row-google")).toHaveAttribute(
      "data-status",
      "ready",
    );
  },
);

local(
  "Back drops a server name edit without a failure or a save",
  async ({ page }) => {
    await owner(page);
    await page.goto("/settings/server");
    const name = page.getByTestId("server-name-input");
    await expect(name).toBeVisible();
    const original = await name.inputValue();
    await stale(page, host);
    await name.fill("Synthetic demonstration server");
    await name.press("Enter");
    const sheet = page.getByTestId("confirm-sheet");
    await expect(sheet).toBeVisible();
    await sheet.getByTestId("confirm-back").click();
    await expect(sheet).toHaveCount(0);
    await expect(name).toHaveValue(original);
    await expect(page.getByTestId("inline-setting-status")).toHaveAttribute(
      "data-state",
      "idle",
    );
    const data = await (
      await page.request.get("/api/v1/server/administration")
    ).json();
    expect(data.name).toBe(original);
  },
);

for (const width of [1440, 390]) {
  local(
    `an invitation waits for the passkey and is made after it at ${width}px`,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await owner(page);
      await page.goto("/settings/users");
      const invites = page.getByTestId("server-invites");
      const mint = async (note: string) => {
        await invites.getByTestId("invite-open").click();
        await invites.getByTestId("invite-note").fill(note);
        await invites.getByTestId("invite-mint").click();
      };
      const made = invites.getByTestId("invite-created").getByRole("textbox");
      const sheet = page
        .getByRole("dialog")
        .and(page.getByTestId("confirm-sheet"));

      await stale(page, host);
      await mint("First");
      await expect(sheet).toBeVisible();
      await expect(sheet).toHaveAttribute("data-sign-in", "passkey");
      await expect(sheet.getByTestId("confirm-change")).toHaveAttribute(
        "data-purpose",
        "/api/v1/server/access/invites/mint",
      );
      await expect(sheet.getByTestId("confirm-github")).toHaveCount(0);
      if (width < 500) {
        // A bottom sheet: the whole width, flush with the bottom, and
        // nothing of it out of view.
        const box = await sheet.boundingBox();
        const modal = await page.locator(".ah-confirm-sheet").boundingBox();
        expect(modal?.x).toBe(0);
        expect(modal?.width).toBe(width);
        expect(Math.round((modal?.y ?? 0) + (modal?.height ?? 0))).toBe(844);
        expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
      }

      // Going back changes nothing.
      await sheet.getByTestId("confirm-back").click();
      await expect(sheet).toHaveCount(0);
      await expect(made).toHaveCount(0);
      await expect(invites.getByTestId("invite-mint")).toBeEnabled();
      await expect(invites.getByTestId("invite-problem")).toHaveCount(0);
      const before = await (
        await page.request.get(`${host}/api/v1/server/access/invites`)
      ).json();
      expect(JSON.stringify(before)).not.toContain("First");

      // The passkey makes the waiting invitation, once.
      await invites.getByTestId("invite-mint").click();
      await expect(sheet).toBeVisible();
      await sheet.getByTestId("confirm-passkey").click();
      await expect(sheet).toHaveCount(0);
      await expect(made).toHaveValue(/\/setup#[\w-]{43}$/);
      const after = await (
        await page.request.get(`${host}/api/v1/server/access/invites`)
      ).json();
      expect(JSON.stringify(after).split("First").length - 1).toBe(1);

      // For the next ten minutes nothing is asked.
      await invites.getByTestId("invite-done").click();
      await mint("Second");
      await expect(made).toHaveValue(/\/setup#[\w-]{43}$/);
      await expect(sheet).toHaveCount(0);
    },
  );
}
