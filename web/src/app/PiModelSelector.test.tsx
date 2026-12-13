import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PiModelSelector } from "./PiModelSelector";
import { PiModelsProvider } from "./PiModels";

afterEach(() => vi.restoreAllMocks());
const server = {
  schema_version: 1,
  region: "global",
  world: "both",
  routes: [
    {
      provider: "openai-codex",
      service: "chatgpt",
      payment: "subscription",
      region: "world",
      us_service: true,
    },
    {
      provider: "openai",
      service: "openai",
      payment: "api_key",
      region: "world",
      us_service: true,
      key_shape: "sk",
    },
    {
      provider: "kimi-coding",
      service: "kimi-code",
      payment: "subscription_key",
      region: "mainland-china",
      key_shape: "kimi-code",
      interactive_only: true,
    },
  ],
};
const mockCatalog = (models: () => Response) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (path) =>
      path === "/api/v1/server/ai-settings" ? Response.json(server) : models(),
    );

it("keeps same-ID models distinct and publishes only the chosen route", async () => {
  const fetcher = mockCatalog(
    () =>
      new Response(
        JSON.stringify({
          schema_version: 1,
          default_provider: "openai-codex",
          default_model: "gpt-6-luna",
          default_thinking: "off",
          catalog_status: "native_cached",
          models: [
            {
              provider: "openai-codex",
              id: "gpt-6-luna",
              name: "Luna subscription",
              thinking_levels: ["off"],
            },
            {
              provider: "openai",
              id: "gpt-6-luna",
              name: "Luna API",
              thinking_levels: ["off"],
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
  );
  const onChoice = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" scope="new" onChoice={onChoice} />
    </PiModelsProvider>,
  );
  const keyModel = await screen.findByTestId("model-openai-gpt-6-luna");
  expect(screen.getByTestId("model-openai-codex-gpt-6-luna")).toHaveProperty(
    "checked",
    true,
  );
  expect(onChoice).not.toHaveBeenCalled();
  fireEvent.click(keyModel);
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai",
      model: "gpt-6-luna",
      thinking: "off",
    }),
  );
  expect(keyModel).toHaveProperty("checked", true);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[0][1]?.method).toBeUndefined();
});
it("recovery can choose a chat-only route without saving it as the account default", async () => {
  const fetcher = mockCatalog(() =>
    Response.json({
      schema_version: 1,
      default_provider: "openai-codex",
      default_model: "gpt-6-luna",
      models: [
        { provider: "openai-codex", id: "gpt-6-luna", name: "Luna" },
        { provider: "kimi-coding", id: "chat-test", name: "Chat model" },
      ],
    }),
  );
  const onChoice = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" scope="recovery" onChoice={onChoice} />
    </PiModelsProvider>,
  );
  expect(await screen.findByRole("checkbox")).toHaveProperty("checked", true);
  fireEvent.click(screen.getByTestId("model-kimi-coding-chat-test"));
  expect(screen.getByRole("checkbox")).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "kimi-coding", model: "chat-test" }),
    ),
  );
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});

it("does not unblock the applied refused model until an empty-conversation choice is confirmed", async () => {
  mockCatalog(
    () =>
      new Response(
        JSON.stringify({
          schema_version: 1,
          default_provider: "openai-codex",
          default_model: "refused",
          default_thinking: "off",
          models: [
            {
              id: "refused",
              name: "Refused",
              outcome: "refused",
              observed_at: new Date().toISOString(),
              thinking_levels: ["off"],
            },
            { id: "working", name: "Working", thinking_levels: ["off"] },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
  );
  const onBlocked = vi.fn();
  const onChoice = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector
        csrf="csrf"
        scope="conversation"
        onBlocked={onBlocked}
        onChoice={onChoice}
      />
    </PiModelsProvider>,
  );
  const radio = await screen.findByTestId("model-openai-codex-working");
  await waitFor(() => expect(onBlocked).toHaveBeenLastCalledWith(true));
  fireEvent.click(radio);
  expect(onBlocked).toHaveBeenLastCalledWith(true);
  expect(onChoice).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() => expect(onBlocked).toHaveBeenLastCalledWith(false));
  expect(onChoice).toHaveBeenCalledWith({
    provider: "openai-codex",
    model: "working",
    thinking: "off",
  });
});
it("keeps an unconfirmed choice while late native settings replace a qualified startup label", async () => {
  mockCatalog(
    () =>
      new Response(
        JSON.stringify({
          schema_version: 1,
          default_provider: "openai-codex",
          default_model: "current",
          default_thinking: "off",
          models: [
            {
              id: "current",
              name: "Current",
              thinking_levels: ["off", "high"],
            },
            { id: "chosen", name: "Chosen", thinking_levels: ["off", "high"] },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
  );
  const onChoice = vi.fn();
  const { rerender } = render(
    <PiModelsProvider enabled>
      <PiModelSelector
        csrf="csrf"
        scope="conversation"
        current="openai-codex/current"
        currentThinking="off"
        onChoice={onChoice}
      />
    </PiModelsProvider>,
  );
  fireEvent.click(await screen.findByTestId("model-openai-codex-chosen"));
  rerender(
    <PiModelsProvider enabled>
      <PiModelSelector
        csrf="csrf"
        scope="conversation"
        current="current"
        currentThinking="high"
        onChoice={onChoice}
      />
    </PiModelsProvider>,
  );
  expect(screen.getByTestId("model-openai-codex-chosen")).toHaveProperty(
    "checked",
    true,
  );
  expect(screen.getByTestId("segment-off").getAttribute("aria-pressed")).toBe(
    "true",
  );
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "chosen",
      thinking: "off",
    }),
  );
});

const startupCatalog = () =>
  Response.json({
    schema_version: 1,
    default_provider: "openai-codex",
    default_model: "start",
    models: [
      { id: "start", name: "Start", thinking_levels: ["off"] },
      { id: "local-choice", name: "Local choice", thinking_levels: ["off"] },
    ],
  });

it("does not keep a local choice after the parent resets the startup intent", async () => {
  mockCatalog(startupCatalog);
  const onChoice = vi.fn();
  const view = (current?: string) => (
    <PiModelsProvider enabled>
      <PiModelSelector
        csrf="csrf"
        scope="new"
        current={current}
        onChoice={onChoice}
      />
    </PiModelsProvider>
  );
  const { rerender } = render(view());
  fireEvent.click(await screen.findByTestId("model-openai-codex-local-choice"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "local-choice",
      thinking: "off",
    }),
  );
  rerender(view("openai-codex/local-choice"));
  expect(screen.getByTestId("model-openai-codex-local-choice")).toHaveProperty(
    "checked",
    true,
  );
  rerender(view());
  expect(screen.getByTestId("model-openai-codex-start")).toHaveProperty(
    "checked",
    true,
  );
});

it("can retry a failed server settings read without reopening the picker", async () => {
  let reads = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    if (path !== "/api/v1/server/ai-settings") return startupCatalog();
    return ++reads === 1
      ? new Response(null, { status: 503 })
      : Response.json(server);
  });
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" />
    </PiModelsProvider>,
  );
  const retry = await screen.findByTestId("model-picker-retry-settings");
  expect(screen.queryByTestId("model-openai-codex-start")).toBeNull();
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.getByTestId("model-openai-codex-start")).toHaveProperty(
      "checked",
      true,
    ),
  );
});
