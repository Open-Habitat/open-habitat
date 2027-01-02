import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect } from "./lab-host";

const captureDir = process.env.OH_SMALL_FAULTS_CAPTURE;

/** Review pictures, never passing assertions: boxes are measured in the cases. */
export async function shot(page: Page, name: string, target?: Locator) {
  if (!captureDir) return;
  mkdirSync(captureDir, { recursive: true, mode: 0o700 });
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate((value) => {
      document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.emulateMedia({ colorScheme: theme });
    await page.waitForTimeout(150); // capture-only: let the theme transition paint
    if (target)
      await target.screenshot({
        path: join(captureDir, `${name}-${theme}.png`),
      });
    else
      await page.screenshot({ path: join(captureDir, `${name}-${theme}.png`) });
  }
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "light");
  });
  await page.emulateMedia({ colorScheme: "light" });
}

export async function headers(page: Page) {
  const s = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": s.csrf as string,
  };
}

export async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

export async function signInIn(page: Page, language: string) {
  await signIn(page);
  const reply = await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data: { language },
  });
  expect(reply.ok()).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

export async function trimWorld(page: Page) {
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const workspaces = body.workspaces.filter(
      (w: { presence: string; visibility: string }) =>
        w.presence === "present" && w.visibility === "visible",
    );
    const workspace = workspaces[0];
    body.workspaces = workspace ? [workspace] : [];
    body.agents = workspace
      ? body.agents
          .filter(
            (a: { workspace_id: string; archive?: string }) =>
              a.workspace_id === workspace.workspace_id &&
              a.archive !== "archived",
          )
          .slice(0, 1)
      : [];
    await route.fulfill({ response, json: body });
  });
}

export type PlaceMeasure = {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  nameW: number;
  nameCw: number;
  nameSw: number;
  nameH: number;
  nameCh: number;
  nameSh: number;
};

export async function placeMeasures(page: Page) {
  const rail = page.getByTestId("workspace-navigation");
  const box = await rail.boundingBox();
  if (!box) throw new Error("rail missing");
  const places = await rail.evaluate((nav) =>
    [...nav.querySelectorAll<HTMLElement>(".ah-nsp-place")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        const name = el.querySelector<HTMLElement>(".ah-nsp-name");
        const nr = name?.getBoundingClientRect();
        return {
          id: el.dataset.testid ?? "",
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          nameW: nr?.width ?? 0,
          nameCw: name?.clientWidth ?? 0,
          nameSw: name?.scrollWidth ?? 0,
          nameH: nr?.height ?? 0,
          nameCh: name?.clientHeight ?? 0,
          nameSh: name?.scrollHeight ?? 0,
        };
      }),
  );
  return { box, places: places as PlaceMeasure[] };
}

export function expectInsideRail(
  {
    box,
    places,
  }: {
    box: { x: number; y: number; width: number; height: number };
    places: PlaceMeasure[];
  },
  label: string,
) {
  expect(places.length, `${label}: places found`).toBeGreaterThan(0);
  for (const place of places) {
    expect(place.left, `${label}: ${place.id} left`).toBeGreaterThanOrEqual(
      box.x - 1,
    );
    expect(place.right, `${label}: ${place.id} right`).toBeLessThanOrEqual(
      box.x + box.width + 1,
    );
    expect(place.top, `${label}: ${place.id} top`).toBeGreaterThanOrEqual(
      box.y - 1,
    );
    expect(place.bottom, `${label}: ${place.id} bottom`).toBeLessThanOrEqual(
      box.y + box.height + 1,
    );
    // Names stay whole: no clipped glyphs or hidden lines.
    expect(
      place.nameSw,
      `${label}: ${place.id} text width`,
    ).toBeLessThanOrEqual(place.nameCw + 1);
    expect(
      place.nameSh,
      `${label}: ${place.id} text height`,
    ).toBeLessThanOrEqual(Math.max(place.nameCh, Math.ceil(place.nameH)) + 1);
  }
}

export async function dictationSetup(page: Page) {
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
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);
  await page.goto("/settings/speech");
  await page
    .getByTestId("speech-key-input")
    .fill(`snx_proj_${"0".repeat(43)}.${"0".repeat(86)}.00Ab12`);
  await page.getByTestId("speech-key-save").click();
  await expect(page.getByTestId("speech-key-source")).toHaveAttribute(
    "data-source",
    "own",
  );
}
