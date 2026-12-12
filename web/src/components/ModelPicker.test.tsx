import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ModelListPicker } from "./ModelListPicker";
import { backgroundExcluded } from "./ModelPicker";

describe("native model observations", () => {
  it("blocks a recent refusal, but permits an old refusal and an untried future family", () => {
    const choose = vi.fn();
    render(
      <ModelListPicker
        ready={() => true}
        models={[
          {
            id: "recent",
            name: "Recent",
            outcome: "refused",
            observed_at: new Date().toISOString(),
          },
          {
            id: "old",
            name: "Old",
            outcome: "refused",
            observed_at: "2000-01-01T00:00:00Z",
            older: true,
          },
          { id: "future", name: "Future" },
        ]}
        selected={{ provider: "openai-codex", model: "old" }}
        onSelect={choose}
      />,
    );
    const recent = screen.getByTestId("model-openai-codex-recent");
    expect((recent as HTMLInputElement).disabled).toBe(true);
    expect(
      screen.getByTestId("model-openai-codex-old").closest("details")?.open,
    ).toBe(true);
    expect(
      (screen.getByTestId("model-openai-codex-old") as HTMLInputElement)
        .disabled,
    ).toBe(false);
    fireEvent.click(screen.getByTestId("model-openai-codex-future"));
    expect(choose).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "future",
    });
  });
  it("offers only native supported thinking levels, not a guessed high/xhigh capability", () => {
    const thinking = vi.fn();
    render(
      <ModelListPicker
        ready={() => true}
        models={[
          { id: "capped", name: "Capped", thinking_levels: ["off", "low"] },
        ]}
        selected={{ provider: "openai-codex", model: "capped" }}
        thinking="low"
        onSelect={vi.fn()}
        onThinking={thinking}
      />,
    );
    expect(
      (screen.getByTestId("segment-xhigh") as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByTestId("segment-off"));
    expect(thinking).toHaveBeenCalledWith("off");
  });
});

describe("background use (Tilannekatsaus › Malli)", () => {
  it("offers Automaattinen first and refuses Fable and Opus classes", () => {
    const choose = vi.fn();
    const automatic = vi.fn();
    render(
      <ModelListPicker
        ready={() => true}
        models={[
          { id: "claude-opus-5-5", name: "Opus 5.5" },
          { id: "proxy", name: "Fable via proxy" },
          { id: "claude-sonnet-5-5", name: "Sonnet 5.5" },
        ]}
        onSelect={choose}
        unavailable={(m) => (backgroundExcluded(m) ? "x" : undefined)}
        auto={{ detail: "", selected: true, onSelect: automatic }}
      />,
    );
    const auto = screen.getByTestId("model-automatic") as HTMLInputElement;
    expect(auto.checked).toBe(true);
    // Automatic is the choice, so the model it now picks is not checked.
    expect(
      (
        screen.getByTestId(
          "model-openai-codex-claude-sonnet-5-5",
        ) as HTMLInputElement
      ).checked,
    ).toBe(false);
    for (const id of ["claude-opus-5-5", "proxy"])
      expect(
        (screen.getByTestId(`model-openai-codex-${id}`) as HTMLInputElement)
          .disabled,
      ).toBe(true);
    fireEvent.click(screen.getByTestId("model-openai-codex-claude-sonnet-5-5"));
    expect(choose).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "claude-sonnet-5-5",
    });
  });
});
