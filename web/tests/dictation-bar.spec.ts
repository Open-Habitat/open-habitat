import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// The composer's row and its dictation bar (proto-composer-actions round 2,
// Palkki; the default since dictation-bar-default): Sanele and Send anchored
// at the row's right end, the work controls born left of them, and dictation
// as a listening bar over the row's left part with Valmis in Sanele's slot.
// Against the browser host's synthetic Soniox and fake Pi; the microphone is
// an oscillator. It proves the row's geometry and silent cancellation in
// a real browser, not Soniox itself.

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  // Jari reviews the screenshots; 1x evidence was blurry.
  deviceScaleFactor: 2,
});

const evidence = "../issues/dictation-bar-default/evidence";
const capture = !!process.env.OH_VISUAL_CAPTURE;

/** The composer in light and dark, for Jari's eye. */
async function shot(page: Page, name: string) {
  if (!capture) return;
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.evaluate((theme) => {
      localStorage.setItem("nah:theme", theme);
      window.dispatchEvent(new Event("nah:theme-change"));
    }, colorScheme);
    await page
      .locator(".ah-composer")
      .screenshot({ path: `${evidence}/${name}-${colorScheme}.png` });
  }
  await page.evaluate(() => localStorage.removeItem("nah:theme"));
  await page.emulateMedia({ colorScheme: "light", reducedMotion: null });
}

const ownKey = `snx_proj_${"0".repeat(43)}.${"0".repeat(86)}.00Ab12`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices ?? ({} as MediaDevices);
    Object.defineProperty(navigator, "mediaDevices", { value: devices });
    devices.getUserMedia = async () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const out = context.createMediaStreamDestination();
      tone.connect(out);
      tone.start();
      return out.stream;
    };
  });
});

const soniox = async (page: Page) =>
  (await (await page.request.get("/fixture/soniox?action=state")).json()) as {
    open: number;
    ended: number;
  };

async function say(page: Page, text: string) {
  await expect.poll(async () => (await soniox(page)).open).toBe(1);
  expect(
    (
      await page.request.post("/fixture/soniox?action=say", {
        data: [{ text, start_ms: 0, end_ms: 400, is_final: true }],
      })
    ).status(),
  ).toBe(204);
}

async function setUp(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  await page.goto("/settings/speech");
  await page.getByTestId("speech-key-input").fill(ownKey);
  await page.getByTestId("speech-key-save").click();
  await expect(page.getByTestId("speech-key-source")).toHaveAttribute(
    "data-source",
    "own",
  );
  await page.goto("/workspaces");
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(mic(page)).toBeVisible();
}

function mic(page: Page) {
  return page.getByRole("button").and(page.getByTestId("dictation-mic"));
}
const done = (page: Page) =>
  page.getByRole("button").and(page.getByTestId("dictation-stop"));
const bar = (page: Page) => page.getByTestId("dictation-bar");
const send = (page: Page) =>
  page.getByRole("button").and(page.getByTestId("send"));
const stop = (page: Page) =>
  page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="agent"]'));
const field = (page: Page) => page.getByTestId("message-input");

type Box = { x: number; y: number; width: number; height: number };
async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  if (!b) throw new Error("no box");
  return b;
}
// Same place and size, to the pixel.
function same(a: Box, b: Box) {
  expect(Math.round(a.x)).toBe(Math.round(b.x));
  expect(Math.round(a.width)).toBe(Math.round(b.width));
}
const apart = (left: Box, right: Box) =>
  expect(left.x + left.width).toBeLessThanOrEqual(right.x + 0.5);

// Related controls must be measured in one browser task: a status refresh can
// remove Stop while the working chip remains, then put it back before the next
// locator call. Combining those two layouts invents an overlap.
async function rowBoxes<T extends string>(page: Page, ids: T[]) {
  return page.locator(".ah-crow").evaluate((row, ids) => {
    return Object.fromEntries(
      ids.map((id) => {
        const node = row.querySelector(`[data-testid="${id}"]`);
        if (!node) throw new Error(`missing row control: ${id}`);
        const { x, y, width, height } = node.getBoundingClientRect();
        if (!width || !height) throw new Error(`hidden row control: ${id}`);
        return [id, { x, y, width, height }];
      }),
    );
  }, ids) as Promise<Record<T, Box>>;
}

/** Hold the fake turn until host teardown; browser load cannot end it. */
async function work(page: Page) {
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await field(page).fill("held turn");
  await send(page).and(page.locator('[data-mode="send"]')).click();
  await expect(stop(page)).toBeVisible();
}

for (const where of [
  "microphone",
  "transcript",
  "live text",
  "bar",
  "keyboard",
] as const) {
  test(`@dictation-enter desktop Enter finishes from the ${where} without sending`, async ({
    page,
  }) => {
    await setUp(page);
    const stream = page.getByTestId("conversation-stream");
    await field(page).fill("Alku loppu");
    await field(page).evaluate((el: HTMLTextAreaElement) =>
      el.setSelectionRange(4, 4),
    );
    if (where === "keyboard") await mic(page).press("Enter");
    else await mic(page).click();
    await expect(done(page)).toBeFocused();
    if (where === "transcript") {
      await stream.click();
      await expect(stream).toBeFocused();
    } else if (where === "live text") {
      await page.getByTestId("dictation-live").click();
    } else if (where === "bar") {
      await bar(page).locator(".ah-dictation-wave").click();
    }
    await say(page, "sanelu");
    await expect(page.getByTestId("dictation-final")).toHaveText("sanelu");
    await page.keyboard.press("Enter");
    await expect(field(page)).toHaveValue("Alku sanelu loppu");
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveJSProperty("selectionStart", 11);
    await expect(field(page)).toHaveJSProperty("selectionEnd", 11);
    await expect(page.locator("main")).not.toContainText("Kysyit:");
  });
}

test("@dictation-enter holding the microphone still finishes on release", async ({
  page,
}) => {
  await setUp(page);
  await mic(page).hover();
  await page.mouse.down();
  await say(page, "Hold to talk.");
  await expect(page.getByTestId("dictation-final")).toHaveText("Hold to talk.");
  await expect(bar(page)).toContainText("päästä irti");
  await page.mouse.up();
  await expect(field(page)).toHaveValue("Hold to talk.");
  await expect(field(page)).toBeFocused();
  await expect(page.locator("main")).not.toContainText("Kysyit:");
});

for (const place of ["card", "details"] as const) {
  test(`@question-writing dictation and send belong to the open answer (${place})`, async ({
    page,
  }) => {
    await setUp(page);
    await field(page).fill("Fixture: open backup clarification");
    await send(page).click();
    await expect(page.locator(".ah-turn-reply").last()).toContainText(
      "Fixture: open backup clarification",
    );
    await expect(stop(page)).toHaveCount(0);
    await field(page).fill("An unsent conversation draft");
    await page.getByTestId("open-questions-notice").click();
    const panel = page.getByTestId("open-questions-panel");
    const mic = panel.getByTestId("dictation-mic");
    if (place === "details") {
      await panel.getByTestId("open-question-details").click();
      const opener = panel.getByTestId("open-question-own");
      await opener.click();
      await opener.focus();
      await expect(opener).toBeFocused();
    } else {
      await panel.getByTestId("open-question-inline-answer").click();
      await mic.focus();
      await expect(mic).toBeFocused();
    }
    // Start from a button, not the textarea: only this editor owns the key.
    await expect(mic).toBeEnabled();
    await page.keyboard.press("Control+Backquote");
    await expect(panel.getByTestId("dictation-bar")).toBeVisible();
    await expect(
      page.locator(".ah-composer-hold").getByTestId("dictation-bar"),
    ).toHaveCount(0);
    await say(page, "Pidä molemmat.");
    await expect(panel.getByTestId("dictation-final")).toHaveText(
      "Pidä molemmat.",
    );
    const sent = page.waitForResponse(
      (response) =>
        /\/(send|follow_up)$/.test(response.url()) &&
        response.request().method() === "POST",
    );
    await panel.getByTestId("open-question-send-answer").click();
    const response = await sent;
    expect(response.ok()).toBe(true);
    expect(response.request().postDataJSON()).toMatchObject({
      message: "Pidä molemmat.",
      reply_to: { entry_key: expect.any(String) },
    });
    expect((await soniox(page)).ended).toBe(1);
    await expect(panel).toHaveCount(0);
    await expect(field(page)).toHaveValue("An unsent conversation draft");
  });
}

test("@dictation-bar the bar covers the aids, Valmis takes Sanele's place, and nothing moves between rest, work and dictation", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setUp(page);
  const aids = [
    page.getByTestId("attach-file"),
    page.getByTestId("command-palette"),
    page.getByTestId("file-picker"),
  ];
  await field(page).fill("Alku");
  const rest = { mic: await box(mic(page)), send: await box(send(page)) };
  await shot(page, "tyopoyta-levossa");

  await mic(page).click();
  await expect(bar(page)).toBeVisible();
  same(await box(done(page)), rest.mic);
  same(await box(send(page)), rest.send);
  for (const aid of aids) await expect(aid).toBeHidden();
  await expect(bar(page)).toContainText("Enter");
  await say(page, " sanelu");
  await expect(page.getByTestId("dictation-final")).toHaveText("sanelu");
  await shot(page, "tyopoyta-sanelee");
  expect(
    (
      await new AxeBuilder({ page })
        .include(".ah-composer")
        .exclude(".ah-dictation-wave")
        .analyze()
    ).violations,
  ).toEqual([]);

  // × silently discards dictation: the field is as it was and Soniox
  // was not asked to finish.
  await page
    .getByRole("button")
    .and(page.getByTestId("dictation-cancel"))
    .click();
  await expect(bar(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("Alku");
  await expect(field(page)).toBeFocused();
  expect((await soniox(page)).ended).toBe(0);
  for (const aid of aids) await expect(aid).toBeVisible();
  await shot(page, "tyopoyta-peruttu");
  await expect(page.getByTestId("dictation-notice")).toHaveCount(0);

  // The shortcut starts one with Valmis focused; Enter is Valmis: the text
  // stays and nothing is sent.
  await page.keyboard.press("Control+Backquote");
  await expect(bar(page)).toBeVisible();
  await expect(done(page)).toBeFocused();
  await say(page, " sanelu");
  await expect(page.getByTestId("dictation-final")).toHaveText("sanelu");
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("Alku sanelu");
  await expect.poll(async () => (await soniox(page)).ended).toBe(1);
  await expect(page.locator("main")).not.toContainText("Kysyit:");

  // While the agent works, Ohjaa and Stop are born left of Sanele, which
  // stays put with Send, and stay put when the dictation starts.
  await work(page);
  let working!: { chip: Box; stop: Box };
  await expect(async () => {
    const row = await rowBoxes(page, [
      "composer-mode",
      "composer-stop",
      "dictation-mic",
      "send",
    ]);
    working = { chip: row["composer-mode"], stop: row["composer-stop"] };
    same(row["dictation-mic"], rest.mic);
    same(row.send, rest.send);
    apart(working.chip, working.stop);
    apart(working.stop, row["dictation-mic"]);
  }).toPass({ timeout: 5000 });
  await shot(page, "tyopoyta-tyossa");
  await mic(page).click();
  await expect(bar(page)).toBeVisible();
  await shot(page, "tyopoyta-sanelee-tyossa");
  await expect(async () => {
    const row = await rowBoxes(page, [
      "dictation-stop",
      "composer-mode",
      "composer-stop",
      "dictation-bar",
      "send",
    ]);
    same(row["dictation-stop"], rest.mic);
    same(row.send, rest.send);
    same(row["composer-mode"], working.chip);
    same(row["composer-stop"], working.stop);
    apart(row["dictation-bar"], row["composer-mode"]);
    apart(row["composer-mode"], row["composer-stop"]);
    apart(row["composer-stop"], row["dictation-stop"]);
  }).toPass({ timeout: 5000 });
  await page
    .getByRole("button")
    .and(page.getByTestId("dictation-cancel"))
    .click();
  await expect(field(page)).toHaveValue("");
});

for (const width of [390, 360])
  test(`@dictation-bar on a ${width} px phone the row fits, its controls are touch-sized and none overlaps another`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await setUp(page);
    // Opened at desktop width, where the sidebar is open.
    await page.setViewportSize({ width, height: 844 });
    await expect(mic(page)).toBeVisible();
    const controls = () => [
      page.getByTestId("attach-file"),
      page.getByTestId("command-palette"),
      page.getByTestId("file-picker"),
      mic(page),
      send(page),
    ];
    // At rest Sanele is not drawn under Send.
    const rest = { mic: await box(mic(page)), send: await box(send(page)) };
    apart(rest.mic, rest.send);
    await shot(page, `puhelin-${width}-levossa`);
    for (const c of controls())
      expect((await box(c)).height).toBeGreaterThanOrEqual(36);
    const row = await box(page.locator(".ah-crow"));
    expect(rest.send.x + rest.send.width).toBeLessThanOrEqual(
      row.x + row.width,
    );

    await work(page);
    let working!: { chip: Box; stop: Box };
    await expect(async () => {
      const row = await rowBoxes(page, [
        "composer-mode",
        "composer-stop",
        "dictation-mic",
        "send",
        "file-picker",
      ]);
      working = { chip: row["composer-mode"], stop: row["composer-stop"] };
      expect(working.chip.height).toBeGreaterThanOrEqual(36);
      same(row["dictation-mic"], rest.mic);
      same(row.send, rest.send);
      apart(working.chip, working.stop);
      apart(working.stop, row["dictation-mic"]);
      apart(row["file-picker"], working.chip);
    }).toPass({ timeout: 5000 });

    // Dictating while the agent works: Valmis does not cover Ohjaa.
    await mic(page).click();
    await expect(bar(page)).toBeVisible();
    await shot(page, `puhelin-${width}-sanelee-tyossa`);
    await expect(async () => {
      const row = await rowBoxes(page, [
        "dictation-stop",
        "composer-mode",
        "composer-stop",
        "dictation-bar",
        "send",
      ]);
      same(row["dictation-stop"], rest.mic);
      expect(row["dictation-stop"].height).toBeGreaterThanOrEqual(36);
      same(row["composer-mode"], working.chip);
      same(row["composer-stop"], working.stop);
      same(row.send, rest.send);
      apart(row["dictation-bar"], row["composer-mode"]);
      apart(row["composer-mode"], row["composer-stop"]);
      apart(row["composer-stop"], row["dictation-stop"]);
    }).toPass({ timeout: 5000 });
    await page
      .getByRole("button")
      .and(page.getByTestId("dictation-cancel"))
      .click();
    await expect(bar(page)).toHaveCount(0);
  });

test("@dictation-bar Esc while dictating silently discards the words like ×", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await setUp(page);
  await field(page).fill("Alku");
  await field(page).focus();
  await page.keyboard.press("Control+Backquote");
  await expect(bar(page)).toBeVisible();
  await say(page, " pitkä sanelu");
  await expect(page.getByTestId("dictation-final")).toHaveText("pitkä sanelu");
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("Alku");
  await expect(field(page)).toBeFocused();
  expect((await soniox(page)).ended).toBe(0);
  await expect(page.getByTestId("dictation-notice")).toHaveCount(0);
});

test("@dictation-bar the row's aids name themselves without covering the text and keep their names, also as icons", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await setUp(page);
  await field(page).fill("Kirjoitan tähän viestiä");
  const aids = [
    ["attach-file", "Lisää liite"],
    ["command-palette", "Komennot"],
    ["file-picker", "Tiedosto"],
    ["dictation-mic", "Sanele"],
  ] as const;
  const help = () => page.getByTestId("ordinary-box");
  const covered: string[] = [];
  const coversText = async (label: string) => {
    const helpBox = await help().boundingBox();
    const textBox = await field(page).boundingBox();
    if (!helpBox || !textBox)
      throw new Error(`Missing ${label} or message field box`);
    const overlaps =
      helpBox.x < textBox.x + textBox.width &&
      helpBox.x + helpBox.width > textBox.x &&
      helpBox.y < textBox.y + textBox.height &&
      helpBox.y + helpBox.height > textBox.y;
    if (overlaps)
      covered.push(
        `${label} ${JSON.stringify(helpBox)} covers message field ${JSON.stringify(textBox)}`,
      );
  };
  const check = async (focusStaysName = false) => {
    for (const [testId, name] of aids) {
      const aid = page.getByRole("button", { name, exact: true });
      await expect(aid).toHaveAttribute("data-testid", testId);
      // Not the browser's delayed title either.
      await expect(aid).not.toHaveAttribute("title", /./);
      await expect(aid).not.toHaveAttribute("aria-describedby", /./);
      await aid.hover();
      await expect(help()).toHaveAttribute("role", "tooltip");
      await coversText(`${name} name`);
      await expect(help()).toHaveAttribute("role", "note");
      await coversText(`${name} note`);
      // Let this read settle so it neither hushes the next aid nor counts as
      // a skipped explanation.
      await page.waitForTimeout(800);
      await page.mouse.move(0, 0);
      await expect(help()).toHaveCount(0);
    }
    // Keyboard focus brings the same help without covering the field.
    await field(page).focus();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      if (await mic(page).evaluate((el) => el === document.activeElement))
        break;
    }
    await expect(mic(page)).toBeFocused();
    await expect(help()).toHaveAttribute("role", "tooltip");
    await coversText("Sanele focus name");
    if (focusStaysName) {
      // Read twice, this aid has fallen silent and keeps its name only.
      await page.waitForTimeout(1200);
      await expect(help()).toHaveAttribute("role", "tooltip");
    } else {
      await expect(help()).toHaveAttribute("role", "note");
      await coversText("Sanele focus note");
    }
    await page.mouse.move(1, 1);
    await expect(help()).toHaveCount(0);
  };
  await check();
  // On a phone while Pi works the row drops its labels; the names still
  // say what each aid is.
  await page.setViewportSize({ width: 390, height: 844 });
  await work(page);
  for (const [testId] of aids)
    await expect(page.getByTestId(testId).locator(".ah-crow-lbl")).toBeHidden();
  await check(true);
  expect(covered).toEqual([]);
});
