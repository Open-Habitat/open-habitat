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

type TestModel = {
  provider?: string;
  id: string;
  name: string;
  thinking_levels?: string[];
  outcome?: "answered" | "refused";
  observed_at?: string;
};
const json = (body: unknown) => Response.json(body);
const listOf = (models: TestModel[], thinking = "off") => ({
  schema_version: 1,
  chosen: false,
  revision: "0".repeat(64),
  entries: models.map((m) => ({
    provider: m.provider ?? "openai-codex",
    model: m.id,
    thinking: m.thinking_levels?.includes(thinking)
      ? thinking
      : (m.thinking_levels?.[0] ?? thinking),
    used_by: { schedules: [], workspaces: [] },
  })),
  kept_old: [],
  has_unrepresented_patterns: false,
});
const mockFetch = (
  models: () => Response,
  list: () => unknown = () => listOf([]),
) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/v1/server/ai-settings") return json(server);
    if (url === "/api/v1/pi/model-list")
      return json(init?.method === "PUT" ? list() : list());
    if (url === "/api/v1/pi/claude-login")
      return json({ schema_version: 1, state: "completed" });
    return models();
  });

it("keeps same-ID models distinct and publishes only the chosen route", async () => {
  const models: TestModel[] = [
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
  ];
  mockFetch(
    () =>
      json({
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "gpt-6-luna",
        default_thinking: "off",
        catalog_status: "native_cached",
        models,
      }),
    () => listOf(models),
  );
  const onChoice = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" scope="new" onChoice={onChoice} />
    </PiModelsProvider>,
  );
  const keyModel = await screen.findByTestId("quick-pick-openai-gpt-6-luna");
  expect(
    screen
      .getByTestId("quick-pick-openai-codex-gpt-6-luna")
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(onChoice).not.toHaveBeenCalled();
  fireEvent.click(keyModel);
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai",
      model: "gpt-6-luna",
      thinking: "off",
    }),
  );
  expect(keyModel.getAttribute("aria-pressed")).toBe("true");
});

it("recovery can choose a chat-only route without saving it as the account default", async () => {
  const models: TestModel[] = [
    { provider: "openai-codex", id: "gpt-6-luna", name: "Luna" },
    { provider: "kimi-coding", id: "chat-test", name: "Chat model" },
  ];
  const fetch = mockFetch(
    () =>
      json({
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "gpt-6-luna",
        models,
      }),
    () => listOf(models),
  );
  const onChoice = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" scope="recovery" onChoice={onChoice} />
    </PiModelsProvider>,
  );
  expect(await screen.findByRole("checkbox")).toHaveProperty("checked", true);
  fireEvent.click(
    await screen.findByTestId("quick-pick-kimi-coding-chat-test"),
  );
  expect(screen.getByRole("checkbox")).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "kimi-coding", model: "chat-test" }),
    ),
  );
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});

it("does not unblock the applied refused model until an empty-conversation choice is confirmed", async () => {
  const models: TestModel[] = [
    {
      id: "refused",
      name: "Refused",
      outcome: "refused",
      observed_at: new Date().toISOString(),
      thinking_levels: ["off"],
    },
    { id: "working", name: "Working", thinking_levels: ["off"] },
  ];
  mockFetch(
    () =>
      json({
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "refused",
        default_thinking: "off",
        models,
      }),
    () => listOf(models),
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
  const row = await screen.findByTestId("quick-pick-openai-codex-working");
  await waitFor(() => expect(onBlocked).toHaveBeenLastCalledWith(true));
  fireEvent.click(row);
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
  const models: TestModel[] = [
    { id: "current", name: "Current", thinking_levels: ["off", "high"] },
    { id: "chosen", name: "Chosen", thinking_levels: ["off", "high"] },
  ];
  mockFetch(
    () =>
      json({
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "current",
        default_thinking: "off",
        models,
      }),
    () => listOf(models),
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
  fireEvent.click(await screen.findByTestId("quick-pick-openai-codex-chosen"));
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
  expect(
    screen
      .getByTestId("quick-pick-openai-codex-chosen")
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    screen
      .getByTestId("quick-level-openai-codex-chosen")
      .querySelector('[data-testid="segment-off"]')
      ?.getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "chosen",
      thinking: "off",
    }),
  );
});

const startupModels: TestModel[] = [
  { id: "start", name: "Start", thinking_levels: ["off"] },
  { id: "local-choice", name: "Local choice", thinking_levels: ["off"] },
];
const startupCatalog = () =>
  json({
    schema_version: 1,
    default_provider: "openai-codex",
    default_model: "start",
    models: startupModels,
  });

it("does not keep a local choice after the parent resets the startup intent", async () => {
  mockFetch(startupCatalog, () => listOf(startupModels));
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
  fireEvent.click(
    await screen.findByTestId("quick-pick-openai-codex-local-choice"),
  );
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "local-choice",
      thinking: "off",
    }),
  );
  rerender(view("openai-codex/local-choice"));
  expect(
    screen
      .getByTestId("quick-pick-openai-codex-local-choice")
      .getAttribute("aria-pressed"),
  ).toBe("true");
  rerender(view());
  expect(
    screen
      .getByTestId("quick-pick-openai-codex-start")
      .getAttribute("aria-pressed"),
  ).toBe("true");
});

it("can retry a failed server settings read without reopening the picker", async () => {
  let reads = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/api/v1/server/ai-settings")
      return ++reads <= 2 ? new Response(null, { status: 503 }) : json(server);
    if (url === "/api/v1/pi/model-list") return json(listOf(startupModels));
    if (url === "/api/v1/pi/claude-login")
      return json({ schema_version: 1, state: "completed" });
    return startupCatalog();
  });
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" />
    </PiModelsProvider>,
  );
  const retry = await screen.findByTestId("model-picker-retry-settings");
  expect(screen.queryByTestId("quick-pick-openai-codex-start")).toBeNull();
  fireEvent.click(retry);
  await waitFor(() =>
    expect(
      screen
        .getByTestId("quick-pick-openai-codex-start")
        .getAttribute("aria-pressed"),
    ).toBe("true"),
  );
});

it("offers only the model's native thinking levels and keeps background work off Fable and Opus", async () => {
  const models: TestModel[] = [
    {
      provider: "openai-codex",
      id: "capped",
      name: "Capped",
      thinking_levels: ["off", "low"],
    },
    {
      provider: "openai-codex",
      id: "claude-opus-5-5",
      name: "Opus 5.5",
      thinking_levels: ["off", "high"],
    },
    {
      provider: "openai-codex",
      id: "claude-sonnet-5-5",
      name: "Sonnet 5.5",
      thinking_levels: ["off", "high"],
    },
  ];
  mockFetch(
    () =>
      json({
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "capped",
        default_thinking: "low",
        models,
      }),
    () => listOf(models, "low"),
  );
  const onChoice = vi.fn();
  const { unmount } = render(
    <PiModelsProvider enabled>
      <PiModelSelector
        csrf="csrf"
        scope="conversation"
        current="openai-codex/capped"
        currentThinking="low"
        onChoice={onChoice}
      />
    </PiModelsProvider>,
  );
  const level = await screen.findByTestId("quick-level-openai-codex-capped");
  expect(level.querySelector('[data-testid="segment-xhigh"]')).toBeNull();
  expect(level.querySelector('[data-testid="segment-low"]')).toBeTruthy();
  const off = level.querySelector<HTMLButtonElement>(
    '[data-testid="segment-off"]',
  );
  expect(off).toBeTruthy();
  fireEvent.click(off as HTMLButtonElement);
  fireEvent.click(screen.getByTestId("model-commit"));
  await waitFor(() =>
    expect(onChoice).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "capped",
      thinking: "off",
    }),
  );
  unmount();

  const onBackground = vi.fn();
  render(
    <PiModelsProvider enabled>
      <PiModelSelector csrf="csrf" scope="background" onChoice={onBackground} />
    </PiModelsProvider>,
  );
  const auto = await screen.findByTestId("model-automatic");
  expect(auto.getAttribute("aria-pressed")).toBe("true");
  expect(
    (
      await screen.findByTestId("quick-pick-openai-codex-claude-opus-5-5")
    ).hasAttribute("disabled"),
  ).toBe(true);
  const sonnet = screen.getByTestId(
    "quick-pick-openai-codex-claude-sonnet-5-5",
  );
  expect(sonnet.hasAttribute("disabled")).toBe(false);
  fireEvent.click(sonnet);
  await waitFor(() =>
    expect(onBackground).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "openai-codex",
        model: "claude-sonnet-5-5",
      }),
    ),
  );
});
