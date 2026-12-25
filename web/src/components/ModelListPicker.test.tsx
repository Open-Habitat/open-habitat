import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ModelListPicker } from "./ModelListPicker";
import type { ModelChoice } from "./ModelPicker";
import { modelRoutes } from "./modelRoutes";

// The catalog's order is Pi's, not the settings order the list follows.
const models: ModelChoice[] = [
  { provider: "deepseek", id: "deepseek-chat", name: "DeepSeek Chat" },
  { id: "gpt-6-luna", name: "GPT-6 Luna", thinking_levels: ["off", "low"] },
  { provider: "claude-bridge", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
  {
    provider: "openai",
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    thinking_levels: ["off", "low", "high"],
  },
];
const radios = () =>
  screen
    .getAllByRole("radio")
    .map((r) => r.getAttribute("data-testid") as string);
const sections = () =>
  [...document.querySelectorAll("[data-testid^='model-route-']")].map((s) =>
    s.getAttribute("data-testid"),
  );
const picker = (props: Partial<Parameters<typeof ModelListPicker>[0]>) =>
  render(
    <ModelListPicker
      models={models}
      ready={(p) => p !== "claude-bridge"}
      onSelect={vi.fn()}
      onThinking={vi.fn()}
      onCommit={vi.fn()}
      {...props}
    />,
  );

describe("one-list model picker", () => {
  it("lists connected routes in the settings order and hides an unconfirmed Claude sign-in", () => {
    picker({});
    expect(sections()).toEqual([
      "model-route-openai-codex",
      "model-route-openai",
      "model-route-deepseek",
    ]);
    // The same model id under two routes stays two distinct choices.
    expect(radios()).toEqual([
      "model-openai-codex-gpt-6-luna",
      "model-openai-gpt-6-luna",
      "model-deepseek-deepseek-chat",
    ]);
  });

  it("keeps the chosen route visible but unusable when its sign-in is not confirmed", () => {
    picker({
      selected: { provider: "claude-bridge", model: "claude-opus-5-5" },
    });
    const claude = screen.getByTestId(
      "model-claude-bridge-claude-opus-5-5",
    ) as HTMLInputElement;
    expect(claude.checked).toBe(true);
    expect(claude.disabled).toBe(true);
    expect(
      (screen.getByTestId("model-commit") as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByTestId("settings-claude")).toBeTruthy();
  });

  it("selects by route, and the levels follow the chosen route's model", () => {
    const onSelect = vi.fn();
    const { rerender } = picker({
      onSelect,
      selected: { provider: "openai-codex", model: "gpt-6-luna" },
      thinking: "low",
    });
    expect(
      (screen.getByTestId("segment-high") as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByTestId("model-openai-gpt-6-luna"));
    expect(onSelect).toHaveBeenCalledWith({
      provider: "openai",
      model: "gpt-6-luna",
    });
    rerender(
      <ModelListPicker
        models={models}
        ready={() => true}
        selected={{ provider: "openai", model: "gpt-6-luna" }}
        thinking="low"
        onSelect={onSelect}
        onThinking={vi.fn()}
        onCommit={vi.fn()}
      />,
    );
    expect(
      (screen.getByTestId("segment-high") as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(
      (screen.getByTestId("model-openai-codex-gpt-6-luna") as HTMLInputElement)
        .checked,
    ).toBe(false);
  });

  it.each(["missing", "refused", "busy", "blocked"])(
    "does not allow explicit apply for a %s choice",
    (reason) => {
      const onCommit = vi.fn();
      picker({
        models: models.map((model) =>
          reason === "refused" && !model.provider
            ? {
                ...model,
                outcome: "refused",
                observed_at: new Date().toISOString(),
              }
            : model,
        ),
        selected: {
          provider: "openai-codex",
          model: reason === "missing" ? "not-in-catalog" : "gpt-6-luna",
        },
        busy: reason === "busy",
        canCommit: reason !== "blocked",
        onCommit,
      });
      const button = screen.getByTestId("model-commit") as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
      expect(onCommit).not.toHaveBeenCalled();
    },
  );

  it("activates a pick on click or Enter and Space, not while arrows move", () => {
    const onSelect = vi.fn();
    const onActivate = vi.fn();
    const onAuto = vi.fn();
    const onAutoActivate = vi.fn();
    picker({
      onSelect,
      onActivate,
      auto: {
        label: "Default",
        detail: "",
        selected: false,
        onSelect: onAuto,
        onActivate: onAutoActivate,
      },
    });
    const radio = screen.getByTestId("model-openai-gpt-6-luna");
    const pick = { provider: "openai", model: "gpt-6-luna" };
    for (const key of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"])
      fireEvent.keyDown(radio, { key });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onActivate).not.toHaveBeenCalled();
    fireEvent.keyDown(radio, { key: "Enter" });
    expect(onSelect).toHaveBeenLastCalledWith(pick);
    expect(onActivate).toHaveBeenLastCalledWith(pick);
    onSelect.mockClear();
    onActivate.mockClear();
    fireEvent.keyDown(radio, { key: " " });
    expect(onSelect).toHaveBeenLastCalledWith(pick);
    expect(onActivate).toHaveBeenLastCalledWith(pick);
    onSelect.mockClear();
    onActivate.mockClear();
    fireEvent.click(radio, { detail: 1 });
    expect(onSelect).toHaveBeenLastCalledWith(pick);
    expect(onActivate).toHaveBeenLastCalledWith(pick);
    const auto = screen.getByTestId("model-automatic");
    fireEvent.keyDown(auto, { key: "Enter" });
    expect(onAuto).toHaveBeenCalledTimes(1);
    expect(onAutoActivate).toHaveBeenCalledTimes(1);
    fireEvent.click(auto, { detail: 1 });
    expect(onAuto).toHaveBeenCalledTimes(2);
    expect(onAutoActivate).toHaveBeenCalledTimes(2);
  });

  it("offers the Google AI Ultra connection when nothing is connected", () => {
    picker({
      models: models.filter((m) => m.provider === "claude-bridge"),
    });
    expect(screen.queryByTestId("model-list")).toBeNull();
    expect(screen.queryByTestId("model-commit")).toBeNull();
    const links = [
      ...document.querySelectorAll("[data-testid^='model-connect-']"),
    ].map((a) => a.getAttribute("data-testid"));
    expect(links).toEqual([
      "model-connect-openai-codex",
      "model-connect-claude-bridge",
      "model-connect-google-ai-ultra",
      "model-connect-openai",
      "model-connect-anthropic",
      "model-connect-deepseek",
      "model-connect-google",
    ]);
  });

  it.each([
    ["paused", /Ylläpitäjä on keskeyttänyt/],
    ["unknown", /käyttörajoja ei voitu tarkistaa/],
    ["not_set_up", /ei ole määritetty/],
  ] as const)(
    "shows %s without offering setup links",
    (emptyReason, message) => {
      picker({ models: [], routes: [], emptyReason });
      expect(screen.getByTestId("model-list-empty").textContent).toMatch(
        message,
      );
      expect(screen.queryByRole("link")).toBeNull();
    },
  );

  it("does not offer an existing-only route as a new connection", () => {
    picker({
      models: [],
      routes: modelRoutes.map((r) =>
        r.provider === "google-ai-ultra" ? { ...r, existingOnly: true } : r,
      ),
    });
    expect(screen.queryByTestId("model-connect-google-ai-ultra")).toBeNull();
  });
});
