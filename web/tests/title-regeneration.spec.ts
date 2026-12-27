import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page.getByTestId("command-palette")).toBeVisible();
  await page.getByTestId("message-input").fill("Check the synthetic workspace");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expectNativeContent(
    page,
    'Selvä. Kysyit: "Check the synthetic workspace".',
    { timeout: 20000 },
  );
}

test("@a11y compact header keeps the title on its phone row and model facts read-only", async ({
  page,
}) => {
  await openConversation(page);
  const header = page.locator(".ah-agent-header");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await header.locator("h1").evaluate((el) => {
        // Longer than the title's whole row, which the title has to itself
        // on a wide window.
        el.textContent =
          "Pitkä keskustelun otsikko jonka pitäisi saada tilaa työkalujen rinnalla silloinkin kun ikkuna on kapea ja sivupalkki auki. ".repeat(
            2,
          );
      });

      const title = await header.locator("h1").boundingBox();
      if (width !== 390) expect(title?.width).toBeGreaterThan(200);
      const measure = () =>
        header.locator("h1").evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          return {
            unshortened: text.width <= el.clientWidth + 1,
            oneLine:
              text.height <=
              Number.parseFloat(getComputedStyle(el).lineHeight) + 1,
          };
        });
      const long = await measure();
      expect(long.unshortened && long.oneLine).toBe(false);
      if (width === 390) {
        // On a phone the title shares its row with the menu, beside the
        // floating navigation; the facts line under it carries the model
        // (Alarivi, Jari 6.11.2026). The title takes all the room that row
        // leaves it.
        const model = await header
          .getByTestId("phone-header-facts")
          .locator(".ah-phone-model")
          .boundingBox();
        const titleGroup = await page
          .getByTestId("conversation-title")
          .boundingBox();
        const next = await page
          .getByTestId("conversation-title")
          .evaluate((el) => {
            const own = el.getBoundingClientRect();
            const right = [...(el.parentElement?.children ?? [])]
              .map((child) => child.getBoundingClientRect())
              .filter(
                (box) =>
                  box.width > 1 &&
                  box.left >= own.right - 1 &&
                  Math.abs(
                    box.top + box.height / 2 - (own.top + own.height / 2),
                  ) < 12,
              )
              .map((box) => box.left);
            return Math.min(...right);
          });
        const gap = await header
          .locator(".ah-agent-topline")
          .evaluate(
            (el) => Number.parseFloat(getComputedStyle(el).columnGap) || 0,
          );
        expect(
          (titleGroup?.x ?? 0) + (titleGroup?.width ?? 0) + gap,
        ).toBeCloseTo(next, 0);
        expect(model?.y).toBeGreaterThanOrEqual(
          (title?.y ?? 0) + (title?.height ?? 0),
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      // A bounded native title must fit without expanding the title control.
      // Retain the preceding long native-name case: user names are not shortened.
      // The phone's title row no longer shares its room with the panel
      // buttons, so it holds the bounded title whole as well.
      await header.locator("h1").evaluate((el) => {
        el.textContent = "Muistutuksen testaus";
      });
      expect(await measure(), `bounded title at ${width}px (${theme})`).toEqual(
        {
          unshortened: true,
          oneLine: true,
        },
      );
      // A phone reaches the model card from the facts line's model row.
      const pill =
        width === 390
          ? header.getByTestId("phone-header-facts")
          : header.locator(".md-chip-picker > summary");
      await pill.click();
      if (width === 390)
        await page
          .getByRole("menuitem")
          .and(page.getByTestId("menu-fact-model"))
          .click();
      const info = header.getByTestId("conversation-model-info");
      await expect(info).toBeVisible();
      await expect(info.locator("button, input, select")).toHaveCount(0);
      const box = await info.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      expect(
        (await new AxeBuilder({ page }).include(".ah-agent-header").analyze())
          .violations,
      ).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(pill).toBeFocused();
    }
  }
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
