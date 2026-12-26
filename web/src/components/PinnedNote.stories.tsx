import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n";
import { explainModeText } from "../text/explainMode";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { PinnedNote } from "./PinnedNote";
import { Surface } from "./Surface";

const meta = {
  title: "Production/Pinned note",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** The catalog shows the four shapes a control can take under the raised
 * note: small, large, partly cut by its list, and already green. */
function Example({
  card,
  half = false,
  renderControl,
}: {
  card: "Y07" | "K11" | "S09" | "S15";
  half?: boolean;
  renderControl: (setEl: (el: HTMLElement | null) => void) => React.ReactNode;
}) {
  const text = useText(explainModeText);
  const cardText = text.cards[card] as {
    name: string;
    lead: string;
    grey?: string;
  };
  const [el, setEl] = useState<HTMLElement | null>(null);
  const set = useCallback((node: HTMLElement | null) => setEl(node), []);
  const onClose = useCallback(() => undefined, []);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!half || !list.current) return;
    // A row as the person sees it when the list has been scrolled part way
    // past it: a little over half of it remains in sight.
    list.current.scrollTop = 140;
  }, [half]);
  return (
    <div style={{ padding: "72px 48px", minHeight: 640 }}>
      <div style={{ maxWidth: 600 }}>
        {half ? (
          <div
            className="ah-rail ah-rail-convs"
            ref={list}
            style={{
              position: "relative",
              width: 280,
              height: 178,
              overflow: "auto",
              padding: "8px 4px 0",
              border: "1px solid var(--ah-line)",
              borderRadius: "var(--ah-r-lg)",
              background: "var(--ah-rail)",
            }}
          >
            <div aria-hidden="true" style={{ height: 120 }} />
            {renderControl(set)}
            <div aria-hidden="true" style={{ height: 200 }} />
          </div>
        ) : (
          renderControl(set)
        )}
      </div>
      {el ? (
        <PinnedNote el={el} name={cardText.name} onClose={onClose}>
          <span>{cardText.lead}</span>
        </PinnedNote>
      ) : null}
    </div>
  );
}

export const Small: Story = {
  render: () => (
    <Example
      card="Y07"
      renderControl={(setEl) => (
        <ControlButton
          ref={setEl}
          size="row"
          variant="quiet"
          aria-label="Editori"
          title="Editori"
        >
          <Icon name="editor" />
        </ControlButton>
      )}
    />
  ),
};

export const Large: Story = {
  render: () => (
    <Example
      card="K11"
      renderControl={(setEl) => (
        <Surface
          ref={setEl}
          level="card"
          style={{ width: 520, maxWidth: "100%" }}
        >
          <p>
            Ilmoittautuneita on 46, ja bussissa on 49 paikkaa, joten kaikki
            mahtuvat.
          </p>
          <p>
            Neljä pyysi kasvisruokaa ja kaksi nousee kyytiin vasta
            huoltoasemalta.
          </p>
        </Surface>
      )}
    />
  ),
};

export const Half: Story = {
  render: () => (
    <Example
      card="S09"
      half
      renderControl={(setEl) => (
        <button
          ref={setEl}
          type="button"
          style={{
            display: "block",
            width: "100%",
            minHeight: 32,
            padding: "0 8px",
            border: 0,
            borderRadius: "var(--ah-r-nav)",
            background: "transparent",
            color: "var(--ah-ink)",
            textAlign: "left",
            font: "inherit",
          }}
        >
          Kesämökin laiturin puutavara
        </button>
      )}
    />
  ),
};

export const Green: Story = {
  render: () => (
    <Example
      card="S15"
      renderControl={(setEl) => (
        <ControlButton
          ref={setEl}
          size="row"
          variant="primary"
          data-testid="workspace-create"
        >
          Uusi työtila
        </ControlButton>
      )}
    />
  ),
};
