import type { Page } from "@playwright/test";

/** Deliver the host's normal snapshot-invalidation event to the live page.
 * Fixture changes alone don't always emit the corresponding native event. */
export async function noticeSnapshotChange(page: Page) {
  const response = await page.request.get(
    "/fixture/snapshot-hold?action=notice",
  );
  if (!response.ok()) throw new Error(`snapshot notice ${response.status()}`);
}

/** A fixture workspace's id from the host snapshot. */
export async function workspaceId(page: Page, name = "ordinary-dir") {
  const response = await page.request.get("/api/v1/snapshot");
  if (!response.ok()) throw new Error(`snapshot ${response.status()}`);
  const body = (await response.json()) as {
    workspaces: { workspace_id: string; name: string }[];
  };
  const workspace = body.workspaces.find((w) => w.name === name);
  if (!workspace) throw new Error(`workspace ${name} missing`);
  return workspace.workspace_id;
}

/** Opens a workspace page in the new shell, as its row on the Workspaces
 * page does. */
export async function openWorkspacePage(page: Page, name = "ordinary-dir") {
  await page.goto(`/workspaces/${await workspaceId(page, name)}`);
}

/** Creates an empty native conversation through the browser and opens it,
 * the state the old start button produced at once. Tests about the
 * deferred first-message flow start and send through the UI themselves. */
export async function startEmptyConversation(
  page: Page,
  workspace?: string,
  extra: Record<string, unknown> = {},
) {
  const fromUrl = /^\/workspaces\/(ws_[A-Za-z0-9_-]+)/.exec(
    new URL(page.url()).pathname,
  )?.[1];
  const workspaceId =
    workspace || fromUrl
      ? fromUrl || (await workspaceIdFor(page, workspace ?? "ordinary-dir"))
      : await workspaceIdFor(page, "ordinary-dir");
  const csrf = (
    (await (await page.request.get("/auth/session")).json()) as {
      csrf: string;
    }
  ).csrf;
  const response = await page.evaluate(
    async ({ workspace_id, csrf, extra }) => {
      const reply = await fetch("/api/v1/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Host-CSRF": csrf,
          Origin: location.origin,
        },
        body: JSON.stringify({ workspace_id, ...extra }),
      });
      return {
        ok: reply.ok,
        status: reply.status,
        body: await reply.json().catch(() => null),
      };
    },
    { workspace_id: workspaceId, csrf, extra },
  );
  if (!response.ok)
    throw new Error(
      `create conversation ${response.status}: ${JSON.stringify(response.body)}`,
    );
  const agent = (response.body as { agent_id: string }).agent_id;
  await page.goto(
    `/workspaces/${workspaceId}?conversation=${encodeURIComponent(agent).replace(/%3A/gi, ":")}`,
  );
  return agent;
}

async function workspaceIdFor(page: Page, name: string) {
  const response = await page.request.get("/api/v1/snapshot");
  if (!response.ok()) throw new Error(`snapshot ${response.status()}`);
  const body = (await response.json()) as {
    workspaces: { workspace_id: string; name: string }[];
  };
  const workspace = body.workspaces.find((w) => w.name === name);
  if (!workspace) throw new Error(`workspace ${name} missing`);
  return workspace.workspace_id;
}
