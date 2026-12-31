import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  open,
  readdir,
  readFile,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import type { Locator, Page } from "./worker-host";
import { workspaceId } from "./workspaces";

// A real Taskfleet supervisor and a disposable shell worker, not a shaped
// run record. Only the conversation Pi/model is synthetic, as in the lab.
const binary = process.env.OH_WORKER_ATTENTION_TASKFLEET;
const stub = process.env.OH_WORKER_ATTENTION_SYSTEMD_STUB;
const evidence = process.env.OH_WORKER_ATTENTION_EVIDENCE;
const exec = promisify(execFile);
const workspace = "tilastoharjoitus";
test.skip(
  !binary || !stub,
  "requires released Taskfleet and its user-manager test stub",
);
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  locale: "fi-FI",
  reducedMotion: "reduce",
});

async function get(page: Page, path: string, status = 204) {
  const response = await page.request.get(path);
  expect(response.status(), path).toBe(status);
  return response;
}

async function setup(page: Page, handoff: boolean) {
  await get(page, "/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const { csrf } = await (await get(page, "/auth/session", 200)).json();
  const headers = { Origin: labOrigin, "X-Agent-Host-CSRF": csrf };
  const model = await page.request.post("/api/v1/pi/models", {
    headers,
    data: { provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high" },
  });
  expect(model.ok(), await model.text()).toBe(true);
  // Prepare the source through its normal API without visiting its route.
  // The only conversation navigation in this journey follows the alert.
  const created = await page.request.post("/api/v1/conversations", {
    headers,
    data: { workspace_id: await workspaceId(page, workspace) },
  });
  expect(created.ok()).toBe(true);
  const id: string = (await created.json()).agent_id;
  const sent = await page.request.post(
    `/api/v1/conversations/${id.slice(3)}/send`,
    {
      headers,
      data: {
        command_id: randomUUID(),
        message: handoff
          ? "fixture jatkumo"
          : "Tarkista Kalliojärven puhelinnäkymä.",
      },
    },
  );
  expect(sent.ok(), await sent.text()).toBe(true);
  const status = `/api/v1/conversations/${id.slice(3)}/status`;
  const offer = status.replace(/status$/, "handoff");
  if (handoff)
    await expect
      .poll(
        async () =>
          (await (await get(page, offer, 200)).json()).offer?.idempotency_key,
      )
      .toBeDefined();
  await expect
    .poll(async () => (await (await get(page, status, 200)).json()).state)
    .toBe("idle");
  await page
    .getByTestId(`agent-item-${id}`)
    .getByTestId("rail-not-now-conversation")
    .click();
  return { id, status, offer, csrf };
}

async function capture(
  page: Page,
  folder: string,
  part: "row" | "card",
  visible: Locator,
) {
  await mkdir(folder, { mode: 0o700, recursive: true });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const drawer = part === "row" && width === 390;
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        colorScheme,
      );
      if (drawer) await page.getByTestId("navigation-open").click();
      await expect(visible).toBeVisible();
      await page.screenshot({
        path: join(folder, `${part}-${width}-${colorScheme}.png`),
        animations: "disabled",
      });
      if (drawer) await page.getByTestId("close-navigation").click();
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

for (const mode of ["live", "stopped", "restarted", "no-offer"] as const) {
  test(`@worker-attention a real unanswered worker raises one ${mode} conversation without starting Pi`, async ({
    page,
  }, info) => {
    if (!binary || !stub) throw new Error("native fixture binaries missing");
    const marker = createHash("sha256")
      .update(`${info.testId}:${info.retry}`)
      .digest("hex")
      .slice(0, 16);
    const root = await readFile(
      join(info.project.outputDir, `browser-host-marker-${marker}`),
      "utf8",
    );
    const home = join(root, "alice");
    const source = await setup(page, mode !== "no-offer");
    const row = page
      .getByTestId("rail-yours")
      .getByTestId(`agent-item-${source.id}`);
    const railReason = row.getByTestId("rail-worker-attention");
    const cardReason = page.getByTestId("handoff-worker-attention");
    const notice = page.getByTestId("worker-attention-notice");
    await expect(row).toHaveCount(0);
    if (mode === "stopped") {
      const stopped = await page.request.post(
        source.status.replace(/status$/, "stop"),
        {
          headers: { Origin: labOrigin, "X-Agent-Host-CSRF": source.csrf },
        },
      );
      expect(stopped.ok(), await stopped.text()).toBe(true);
      await expect
        .poll(
          async () =>
            (await (await get(page, source.status, 200)).json()).state,
        )
        .toBe("stopped");
    }

    const state = join(home, ".taskfleet");
    const repo = join(home, "src", workspace);
    const fifo = join(home, "ask-now");
    const runtime = join(root, "w");
    const resolver = join(home, "resolve-model");
    const shell = join(home, "ask-worker");
    const taskfleet = join(home, ".local", "bin", "taskfleet");
    await mkdir(state, { mode: 0o700, recursive: true });
    await mkdir(runtime, { mode: 0o700 });
    await unlink(taskfleet); // replace only the synthetic home's fixture executable
    await symlink(binary, taskfleet);
    await exec("/usr/bin/mkfifo", ["-m", "600", fifo], { timeout: 5000 });
    await writeFile(
      resolver,
      `#!/bin/sh\ncat >/dev/null\nprintf '%s\\n' '{"model":"fixture/worker","args":["--provider","fixture","--model","fixture/worker"]}'\n`,
      { mode: 0o700 },
    );
    await writeFile(
      shell,
      `#!/bin/sh\nset -eu\nread -r go < "$HOME/ask-now"\n"$HOME/.local/bin/taskfleet" node ask "$TASKFLEET_RUN_ID" "$TASKFLEET_NODE_ID" --question 'Should I keep the trial label?' --default keep --timeout 5m --wait 5m --idempotency-key trial-label --json > "$HOME/worker-answer.json"\nexec /bin/sleep 600\n`,
      { mode: 0o700 },
    );
    await writeFile(
      join(state, "config.toml"),
      `[profiles.fixture]\ndescription='Disposable fixture'\ncapability='fast'\nresidency='local'\nagents=[{harness='pi',command=[${JSON.stringify(shell)},'--model','fixture/worker','--provider=fixture'],telemetry='worker-v1'}]\n`,
      { mode: 0o600 },
    );
    const env = {
      HOME: home,
      PATH: "/usr/bin:/bin",
      LANG: "C",
      GIT_CONFIG_NOSYSTEM: "1",
      TASKFLEET_LOG: "off",
      TASKFLEET_HOME: state,
      TMPDIR: root,
      XDG_RUNTIME_DIR: runtime,
      SYSTEMD_RUN_BIN: stub,
      TASKFLEET_MODEL_RESOLVER: resolver,
      TASKFLEET_CREATOR_SESSION: source.id,
    };
    async function run(...args: string[]) {
      const { stdout } = await exec(taskfleet, [...args, "--json"], {
        cwd: repo,
        env,
        timeout: 12000,
      });
      return JSON.parse(stdout).data;
    }
    let runId: string | undefined;
    const trigger = await open(fifo, "r+");
    const observe = () => get(page, "/fixture/worker-attention");
    const fact = async () => {
      const reply = await page.request.get("/api/v1/snapshot", {
        headers: { "X-Open-Habitat-Worker-Attention": "1" },
      });
      expect(reply.ok()).toBe(true);
      return (await reply.json()).agents.find(
        (agent: { agent_id: string }) => agent.agent_id === source.id,
      )?.worker_attention;
    };
    try {
      ({ run_id: runId } = await run(
        "run",
        "create",
        "--kind",
        "spinoff",
        "--profile",
        "fixture",
        "--title",
        "Trial packager with a deliberately long title about the colours on all the test labels",
        "--headless",
        "--worker-launch",
        "direct",
        "--source-repo",
        repo,
        "--source-branch",
        "main",
        "--task",
        "Wait for the trial label decision",
      ));
      if (!runId) throw new Error("Taskfleet did not create the run");
      const id = runId;
      expect(id).toMatch(/^[a-z0-9]{26}$/);
      await trigger.write("go\n");
      let ask: number | undefined;
      await expect
        .poll(async () => {
          const detail = await run("run", "show", id);
          ask = detail.open_ask?.ask_id;
          return detail.open_ask?.state;
        })
        .toBe("open");
      if (mode === "restarted") {
        await get(page, "/fixture/daemon-restart");
        await expect
          .poll(
            async () =>
              (await (await get(page, source.status, 200)).json()).state,
          )
          .toBe("stopped");
        // Verify that the offer and its native history are readable in the
        // new daemon before stepping the two periodic observations.
        await expect
          .poll(
            async () =>
              (await (await get(page, source.offer, 200)).json()).offer
                ?.idempotency_key,
          )
          .toBeDefined();
      }
      await observe();
      if (mode !== "restarted") expect(await fact()).toBeUndefined();
      await observe();
      const episode = await fact();
      expect(episode).toMatchObject({
        kind: "question",
        others: 0,
      });
      await expect(railReason).toBeVisible();
      await expect(notice).toBeVisible();
      expect(typeof episode.handoff_id === "string").toBe(mode !== "no-offer");
      await observe();
      expect((await fact())?.key).toBe(episode.key);
      await expect(notice).toHaveCount(1);
      const folder =
        mode === "live" && info.repeatEachIndex === 0 ? evidence : undefined;
      if (folder) await capture(page, folder, "row", railReason);
      await row.getByTestId("agent-link").click();
      await expect(page).toHaveURL(
        (url) => url.searchParams.get("conversation") === source.id,
      );
      if (mode !== "no-offer") await expect(cardReason).toBeVisible();
      else await expect(cardReason).toHaveCount(0);
      await expect(notice).toHaveCount(0);
      expect((await (await get(page, source.status, 200)).json()).state).toBe(
        mode === "stopped" || mode === "restarted" ? "stopped" : "idle",
      );

      if (mode === "live") {
        const cardAxe = await new AxeBuilder({ page })
          .include('[data-testid="handoff-worker-attention"]')
          .include('[data-testid="rail-worker-attention"]')
          .analyze();
        expect(cardAxe.violations).toEqual([]);
        if (folder) await capture(page, folder, "card", cardReason);
      }
      await run(
        "run",
        "answer",
        id,
        "--ask",
        String(ask),
        "--text",
        "Keep the trial label",
      );
      await expect
        .poll(async () => (await run("run", "show", id)).open_ask)
        .toBeUndefined();
      await observe();
      expect(await fact()).toBeUndefined();
      await expect(railReason).toHaveCount(0);
      await expect(cardReason).toHaveCount(0);
      await expect(notice).toHaveCount(0);
    } finally {
      await trigger.close();
      try {
        if (runId) await run("run", "cancel", runId, "--with-children");
      } finally {
        // Stop only this case's private Taskfleet tmux server, if it exists.
        const sockets = join(runtime, "taskfleet");
        for (const entry of await readdir(sockets, {
          withFileTypes: true,
        }).catch(() => [])) {
          if (entry.isSocket())
            await exec(
              "/usr/bin/tmux",
              ["-S", join(sockets, entry.name), "kill-server"],
              { timeout: 5000 },
            ).catch(() => undefined);
        }
      }
    }
  });
}
