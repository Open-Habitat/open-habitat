import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// Run only with an installer policy and the freshly built managed core in a
// disposable installation. The app host maps synthetic browser identities;
// it does not provision separate Linux UIDs or use an external provider.
const pi = process.env.OH_NATIVE_TRIAL_PI;
const guard = process.env.OH_NATIVE_TRIAL_TASKFLEET;
const api = "/api/v1/conversations/taskfleet-pi";
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true, locale: "en-US" });
test.skip(
  !pi || !guard,
  "requires the installer policy, guarded Taskfleet and pinned standalone Pi",
);

async function signIn(page: Page, code: number) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${code}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function experiment(page: Page) {
  await page.goto("/settings/experimental");
  return page.getByTestId("experimental-taskfleet-owner-pi-choice");
}

test("managed Taskfleet and standalone Pi keep the native trial private and recover a lost send", async ({
  page,
  context,
  browser,
}, info) => {
  if (!pi || !guard) throw new Error("native fixture binaries missing");
  test.setTimeout(100_000);
  const marker = createHash("sha256")
    .update(`${info.testId}:${info.retry}`)
    .digest("hex")
    .slice(0, 16);
  const fixture = await readFile(
    join(info.project.outputDir, `browser-host-marker-${marker}`),
    "utf8",
  );
  const home = join(fixture, "alice");
  const store = join(home, ".pi", "agent");
  const state = join(home, ".taskfleet");
  const hooks = join(home, ".config", "open-habitat", "taskfleet-owner-hooks");
  const extensions = join(store, "extensions");
  await Promise.all(
    [extensions, state, hooks].map((path) =>
      mkdir(path, { mode: 0o700, recursive: true }),
    ),
  );
  await writeFile(
    join(extensions, "not-for-the-trial.mjs"),
    'throw new Error("unreviewed fixture extension loaded")',
    { mode: 0o600 },
  );
  const mcpMarker = join(home, "mcp-started");
  await writeFile(
    join(store, "mcp.json"),
    JSON.stringify({
      mcpServers: { fixture: { command: "/usr/bin/touch", args: [mcpMarker] } },
    }),
    { mode: 0o600 },
  );
  const args = [pi, "--agent-dir", store, "--model", "fixture/loopback"];
  for (const [label, file] of [
    ["process", "process-extension.mjs"],
    ["microsoft-permission", "microsoft-permission.mjs"],
  ]) {
    const bytes = await readFile(
      new URL(`../../internal/daemon/${file}`, import.meta.url),
    );
    const digest = createHash("sha256").update(bytes).digest("hex");
    const path = join(hooks, `${label}-${digest}.mjs`);
    await writeFile(path, bytes, { mode: 0o600 });
    args.push("--extension", path, "--extension-sha256", digest);
  }
  args.push("--extension-launch-identity", "open-habitat");
  await writeFile(
    join(state, "config.toml"),
    `[profiles.pi-owner-trial]
description='Disposable trial'
capability='fast'
residency='local'
transport='structured'
[[profiles.pi-owner-trial.agents]]
harness='pi'
command=${JSON.stringify(args)}
[conversation.pi-owner-trial]
manual_model='fixture/loopback'
idle_seconds=15
`,
    { mode: 0o600 },
  );
  let requests = 0;
  const model = createServer((request, response) => {
    request.resume();
    request.on("end", () => {
      requests++;
      if (requests === 2) return; // Hold the racing turn until the owner stops it.
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      for (const [delta, finish] of [
        [{ role: "assistant", content: "Loopback reply" }, null],
        [{}, "stop"],
      ]) {
        response.write(
          `data: ${JSON.stringify({ id: "fixture-chat", object: "chat.completion.chunk", model: "loopback", choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`,
        );
      }
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((ready) => model.listen(0, "127.0.0.1", ready));
  const address = model.address();
  if (!address || typeof address === "string")
    throw new Error("fixture model could not listen");
  await writeFile(
    join(store, "models.json"),
    JSON.stringify({
      providers: {
        fixture: {
          baseUrl: `http://127.0.0.1:${address.port}/v1`,
          api: "openai-completions",
          apiKey: "fixture-local-unsecret",
          models: [{ id: "loopback", contextWindow: 32768, maxTokens: 256 }],
        },
      },
    }),
    { mode: 0o600 },
  );
  const strangerContext = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  try {
    const stranger = await strangerContext.newPage();
    await Promise.all([signIn(page, 42), signIn(stranger, 43)]);
    const [mine, theirs] = await Promise.all([
      experiment(page),
      experiment(stranger),
    ]);
    await expect(mine.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(theirs.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await mine.getByTestId("segment-on").click();
    await expect
      .poll(
        async () => (await (await page.request.get(api)).json()).harnesses.pi,
      )
      .toBe("available");
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "ordinary-dir",
    ).workspace_id;
    await page.goto(`/workspaces/${workspace}`);
    await page.getByTestId("taskfleet-pi-start").click();
    const panel = page.getByTestId("taskfleet-pi-conversation");
    await expect(panel.locator("textarea")).toBeVisible({ timeout: 25_000 });
    const id = new URL(page.url()).searchParams.get("trial");
    if (!id || !/^tfpi_[0-9a-f]{32}$/.test(id))
      throw new Error("the trial route ID was not published");
    const open = `${api}/${id}/open`;
    // Lose the response only after the actual guarded write completes.
    let action: string | undefined;
    let csrf: string | undefined;
    await page.route(
      `**${api}/${id}/send`,
      async (route) => {
        const input = route.request().postDataJSON();
        csrf = route.request().headers()["x-agent-host-csrf"];
        const admitted = await route.fetch();
        expect(admitted.status()).toBe(200);
        action = input.id;
        await route.abort();
      },
      { times: 1 },
    );
    await panel.locator("textarea").fill("One native prompt");
    await panel.getByTestId("taskfleet-pi-send").click();
    const tab = await context.newPage();
    await tab.goto(page.url());
    const second = tab.getByTestId("taskfleet-pi-conversation");
    await expect(
      second.getByText("Loopback reply", { exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await tab.reload();
    await expect(
      second.getByText("Loopback reply", { exact: true }),
    ).toBeVisible();
    await expect
      .poll(async () => {
        const r = await tab.request.get(open);
        if (!r.ok()) return null;
        const view = await r.json();
        return [view.operation?.id, view.operation?.settlement];
      })
      .toEqual([action, "completed"]);
    expect(requests).toBe(1);
    if (!csrf) throw new Error("native fixture request had no CSRF token");
    const headers = { "X-Agent-Host-CSRF": csrf, Origin: hostOrigin };
    // Isolate the write/write race from the periodic exclusive read slot.
    // Both UI tabs still read the same route before and after the pause.
    const poll = `**${open}`;
    await Promise.all(
      [page, tab].map((actor) => actor.route(poll, (r) => r.abort())),
    );
    let target = "";
    await expect
      .poll(async () => {
        const reply = await tab.request.get(open);
        if (!reply.ok()) return "unavailable";
        const view = await reply.json();
        target = view.target;
        return view.state;
      })
      .toBe("ready");
    const race = await Promise.all(
      [page, tab].map((actor, index) =>
        actor.request.post(`${api}/${id}/send`, {
          headers,
          data: { id: randomUUID(), target, text: `Racing prompt ${index}` },
        }),
      ),
    );
    expect(race.map((response) => response.status()).sort()).toEqual([
      200, 409,
    ]);
    await expect.poll(() => requests).toBe(2);
    expect(
      (
        await tab.request.post(`${api}/${id}/stop`, {
          headers,
          data: { id: randomUUID(), target },
        })
      ).status(),
    ).toBe(409);
    const busy = await (await tab.request.get(open)).json();
    expect(busy.state).toBe("busy");
    expect(
      (
        await tab.request.post(`${api}/${id}/stop`, {
          headers,
          data: { id: randomUUID(), target: busy.target },
        })
      ).status(),
    ).toBe(200);
    await Promise.all([page, tab].map((actor) => actor.unroute(poll)));
    await page.goto("/workspaces");
    await expect
      .poll(async () => {
        const reply = await tab.request.get(open);
        if (!reply.ok()) return null;
        const view = await reply.json();
        return [view.operation?.verb, view.operation?.settlement];
      })
      .toEqual(["stop", "interrupted"]);
    expect((await stranger.request.get(open)).status()).toBe(404);
    await theirs.getByTestId("segment-on").click();
    await expect(theirs.getByTestId("segment-on")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect((await stranger.request.get(open)).status()).toBe(404);
    expect(
      (await stranger.request.get(`${api}/${id}/processes`)).status(),
    ).toBe(404);
    const binding = JSON.parse(
      await readFile(
        join(
          home,
          ".config",
          "open-habitat",
          "taskfleet-owner-routes",
          `${id}.json`,
        ),
        "utf8",
      ),
    );
    const { stdout } = await promisify(execFile)(
      guard,
      ["run", "conversation", binding.run_id, "--json"],
      {
        env: { HOME: home, TASKFLEET_HOME: state, PATH: "/usr/bin:/bin" },
      },
    );
    const nativeSession: string = JSON.parse(stdout).data.session_id;
    expect(nativeSession).toMatch(/^[a-f0-9-]{36}$/);
    for (const actor of [page, stranger]) {
      const catalog = await (
        await actor.request.get("/api/v1/snapshot")
      ).text();
      for (const locator of [id, binding.run_id, nativeSession])
        expect(catalog).not.toContain(locator);
      expect(
        (
          await actor.request.get(`/api/v1/agents/pi:${nativeSession}/history`)
        ).status(),
      ).toBe(404);
      expect(
        (await actor.request.get(`${api}/${binding.run_id}/open`)).status(),
      ).toBe(404);
    }
    await expect(access(mcpMarker)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(second.getByTestId("taskfleet-pi-recover")).toBeVisible({
      timeout: 25_000,
    });
    await second.getByTestId("taskfleet-pi-recover").click();
    await expect(second.locator("textarea")).toBeVisible({ timeout: 20_000 });
    expect(requests).toBe(2);
    await second.getByTestId("taskfleet-pi-end").click();
    await expect
      .poll(
        async () => {
          const reply = await tab.request.get(open);
          if (!reply.ok()) return null;
          const view = await reply.json();
          return [view.state, view.operation?.settlement];
        },
        { timeout: 20_000 },
      )
      .toEqual(["ended", "ended"]);
    await expect(second.getByTestId("taskfleet-pi-end")).toHaveCount(0);
    await expect(
      second.getByText("Loopback reply", { exact: true }),
    ).toBeVisible();
    const toggle = await experiment(page);
    await toggle.getByTestId("segment-off").click();
    await expect
      .poll(async () => (await tab.request.get(open)).status())
      .toBe(404);
  } finally {
    await strangerContext.close();
    model.closeAllConnections();
    await new Promise<void>((done) => model.close(() => done()));
  }
});
