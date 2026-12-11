import AxeBuilder from "@axe-core/playwright";
import {
  type APIRequestContext,
  request as apiRequest,
  type Page,
} from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

// The trusted CLI (contracts/v1/microsoft-cli.schema.json): a client with no
// session asks the gateway for one operation and gets a code, which Alice
// confirms in Settings. The stand-in companion and Alice's legacy
// Microsoft connection are test/browser-host/microsoft_companion.go's.
const test = createHostTest(false, { BROWSER_HOST_MICROSOFT_COMPANION: "1" });
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const name = "person@work.example.test~e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";

async function signIn(page: Page) {
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf as string,
  };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers,
        data: { experimental: { "microsoft-protected": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
}

// The CLI's side: no cookie, no Origin, the transaction kept in memory.
async function cliClient() {
  return apiRequest.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
}

async function begin(cli: APIRequestContext, data: Record<string, string>) {
  const r = await cli.post("/api/v1/cli/microsoft/begin", { data });
  expect(r.status()).toBe(200);
  return (await r.json()) as { transaction: string; code: string };
}

async function run(cli: APIRequestContext, transaction: string) {
  const r = await cli.post("/api/v1/cli/microsoft/run", {
    data: { transaction, action: "poll" },
  });
  expect(r.status()).toBe(200);
  return r.json();
}

async function enterCode(page: Page, code: string) {
  await page.getByTestId("microsoft-cli-open").click();
  const dialog = page.getByTestId("microsoft-cli-dialog");
  await dialog.getByTestId("microsoft-cli-code").fill(code);
  await dialog.getByTestId("microsoft-cli-next").click();
  return dialog;
}

const held = async (page: Page) =>
  ((await (await page.request.get("/api/v1/integrations")).json())
    .microsoft_held ?? []) as string[];

test("a CLI move and disconnect run once each after their codes are confirmed in Settings", async ({
  page,
}) => {
  await signIn(page);
  const cli = await cliClient();
  const move = await begin(cli, {
    operation: "move",
    connection: name,
    level: "full",
  });
  expect(move.code).toMatch(/^[B-Z2-9]{4}-[B-Z2-9]{4}$/);
  expect((await run(cli, move.transaction)).state).toBe("unconfirmed");

  // Typed in lower case without the separator, as a person might.
  const dialog = await enterCode(
    page,
    move.code.toLowerCase().replace("-", ""),
  );
  const shown = dialog.getByTestId("microsoft-cli-request");
  await expect(shown).toHaveAttribute("data-operation", "move");
  await expect(shown).toContainText("person@work.example.test");
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="microsoft-cli-dialog"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
  // Claiming runs nothing.
  expect((await run(cli, move.transaction)).state).toBe("unconfirmed");

  await dialog.getByTestId("microsoft-cli-confirm").click();
  await expect(dialog.getByTestId("microsoft-cli-result")).toHaveAttribute(
    "role",
    "status",
  );
  // The Microsoft code goes to the CLI's own reads.
  const waiting = await run(cli, move.transaction);
  expect(waiting.state).toBe("running");
  expect(waiting.sign_in.user_code).toBe("FIXT-CODE");
  expect(await held(page)).toEqual([]);
  await dialog.getByTestId("microsoft-cli-close").click();

  expect(
    (
      await page.request.post("/fixture/microsoft-companion", {
        params: { step: "approve" },
      })
    ).status(),
  ).toBe(204);
  await expect
    .poll(async () => (await run(cli, move.transaction)).state, {
      timeout: 15_000,
    })
    .toBe("done");
  expect(await held(page)).toEqual([name]);
  // The confirmed code is spent.
  const again = await enterCode(page, move.code);
  await expect(again).toContainText("Koodia ei löytynyt");
  await again.getByTestId("microsoft-cli-close").click();

  await page.reload();
  await expect(
    page
      .getByTestId("microsoft-protected")
      .locator(`[data-connection="${name}"]`)
      .getByTestId("microsoft-isolation"),
  ).toHaveAttribute("data-state", "isolated");

  const disconnect = await begin(cli, {
    operation: "disconnect",
    connection: name,
  });
  const second = await enterCode(page, disconnect.code);
  await expect(second.getByTestId("microsoft-cli-request")).toHaveAttribute(
    "data-operation",
    "disconnect",
  );
  await second.getByTestId("microsoft-cli-confirm").click();
  await expect(second.getByTestId("microsoft-cli-result")).toBeVisible();
  expect((await run(cli, disconnect.transaction)).state).toBe("done");
  expect(await held(page)).toEqual([]);
  await cli.dispose();
});

test("a wrong code finds nothing and a denied request runs nothing", async ({
  page,
}) => {
  await signIn(page);
  const cli = await cliClient();
  const status = await begin(cli, { operation: "status" });
  const wrong = status.code === "BBBB-BBBB" ? "CCCC-CCCC" : "BBBB-BBBB";
  const dialog = await enterCode(page, wrong);
  await expect(dialog).toContainText("Koodia ei löytynyt");
  await dialog.getByTestId("microsoft-cli-code").fill(status.code);
  await dialog.getByTestId("microsoft-cli-next").click();
  await expect(dialog.getByTestId("microsoft-cli-request")).toHaveAttribute(
    "data-operation",
    "status",
  );
  // Deny is the first button of the question.
  await dialog.getByTestId("microsoft-cli-close").click();
  await expect(dialog.getByTestId("microsoft-cli-result")).toContainText(
    "hylättiin",
  );
  expect((await run(cli, status.transaction)).state).toBe("denied");
  // A browser page cannot start a CLI transaction.
  const forged = await page.request.post("/api/v1/cli/microsoft/begin", {
    headers: { Origin: new URL(page.url()).origin },
    data: { operation: "status" },
  });
  expect(forged.status()).toBe(403);
  await cli.dispose();
});
