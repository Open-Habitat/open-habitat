import { afterEach, expect, it, vi } from "vitest";
import { creationKeys } from "./heldMessages";

const person = "person";
const ws = "ws_recovery123";
const unrelated = "pi:11111111-1111-4111-8111-111111111111";
const created = "pi:22222222-2222-4222-8222-222222222222";
const live = () => import("./heldMessages");

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
});

it("restores the words as a draft when no conversation carries the creation key", async () => {
  const message = "Synthetic first message";
  sessionStorage.setItem(
    creationKeys(person, ws).held,
    JSON.stringify([{ command_id: "cmd-1", text: message, posted: false }]),
  );
  const current = await live();
  current.rememberPendingCreation(person, ws, [unrelated]);
  // The tab goes away (fresh module) and another conversation was made.
  sessionStorage.clear();
  vi.resetModules();
  const reopened = await live();
  const recovered = reopened.recoverPendingCreations(person, [
    { agent_id: unrelated, workspace_id: ws, archive: "active" },
  ]);
  expect(recovered).toEqual([{ workspaceId: ws }]);
  expect(sessionStorage.getItem(creationKeys(person, ws).draft)).toBe(message);
  expect(sessionStorage.getItem(`nah:${person}:held:${unrelated}`)).toBeNull();
  expect(localStorage.getItem(`nah:${person}:creating:${ws}`)).toBeNull();
});

it("adopts only the conversation the creation key proves", async () => {
  const message = "Synthetic first message";
  sessionStorage.setItem(
    creationKeys(person, ws).held,
    JSON.stringify([{ command_id: "cmd-1", text: message, posted: false }]),
  );
  const current = await live();
  const creationKey = current.rememberPendingCreation(person, ws, [unrelated]);
  // The tab goes away; on the reopened page only the creation_key links it.
  sessionStorage.clear();
  vi.resetModules();
  const reopened = await live();
  const recovered = reopened.recoverPendingCreations(person, [
    { agent_id: unrelated, workspace_id: ws, archive: "active" },
    {
      agent_id: created,
      workspace_id: ws,
      archive: "active",
      creation_key: creationKey,
    },
  ]);
  expect(recovered).toEqual([{ workspaceId: ws, agentId: created }]);
  expect(
    JSON.parse(sessionStorage.getItem(`nah:${person}:held:${created}`) ?? "[]"),
  ).toMatchObject([{ text: message, posted: false }]);
  expect(sessionStorage.getItem(creationKeys(person, ws).draft)).toBeNull();
  expect(localStorage.getItem(`nah:${person}:creating:${ws}`)).toBeNull();
});

it("restores words from a pre-upgrade workspace marker without adopting", async () => {
  const message = "Old page first message";
  localStorage.setItem(
    `nah:${person}:creating:${ws}`,
    JSON.stringify({ known: [unrelated], at: Date.now() }),
  );
  localStorage.setItem(
    creationKeys(person, ws).held,
    JSON.stringify([{ command_id: "cmd-old", text: message, posted: false }]),
  );
  localStorage.setItem(creationKeys(person, ws).draft, "later edit");
  const reopened = await live();
  const recovered = reopened.recoverPendingCreations(person, [
    { agent_id: unrelated, workspace_id: ws, archive: "active" },
  ]);
  expect(recovered).toEqual([{ workspaceId: ws }]);
  expect(sessionStorage.getItem(creationKeys(person, ws).draft)).toBe(
    `${message}\n\nlater edit`,
  );
  expect(sessionStorage.getItem(`nah:${person}:held:${unrelated}`)).toBeNull();
  expect(localStorage.getItem(`nah:${person}:creating:${ws}`)).toBeNull();
});
