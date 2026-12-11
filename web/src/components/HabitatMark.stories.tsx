import type { Meta, StoryObj } from "@storybook/react-vite";
import { HabitatMark, type MarkAsk, type MarkState } from "./HabitatMark";
import { type AgentNavModel, NowSections } from "./Navigation";
import type { WorkspaceIconModel } from "./WorkspaceIcon";

// The Open Habitat mark as the agent state indicator: every state, the
// state matrix (workers 0–32 × processes × the waiting states, wide and
// narrow) and the wide (B) and narrow (N2) rail.
const meta = {
  title: "Production/State mark",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const states: MarkState[] = [
  "idle",
  "thinking",
  "working",
  "waiting",
  "read",
  "background",
  "done",
  "error",
  "unknown",
  "awaited",
  "stopping",
  "loading",
];
const icon = (letters: string, hue: number): WorkspaceIconModel => ({
  name: letters,
  glyph: { letters, hue },
  show: { kind: "glyph" },
  source: "Kirjaintunnus",
});
const row = (
  id: string,
  title: string,
  over: Partial<AgentNavModel>,
): AgentNavModel => ({
  agentId: id,
  href: `/agents/${id}`,
  title,
  activity: "waiting",
  activityLabel: "Odottaa viestiä",
  controlLabel: "",
  workspaceId: `ws_${id}0000000`,
  workspaceName: "kasvimaa",
  workspaceIcon: icon(id.toUpperCase(), Number(id.slice(1)) % 8),
  detail: "kasvimaa",
  changedAt: Date.now() - 4 * 60000,
  ...over,
});
const yours = [
  row("y1", "Uusi vastaus", { attentionLabel: "Uusi vastaus" }),
  row("y2", "Luettu vastaus", { turnMark: "read" }),
  row("y3", "Epäonnistui", { failed: true }),
  row("y4", "Pyytää lupaa", { question: true, askKind: "permission" }),
  row("y5", "Kysyy sinulta", { question: true, askKind: "question" }),
  row("y6", "Worker odottaa", {
    spinoffIdle: true,
    spinoffCounts: { working: 9, idle: 1 },
    processCount: 2,
  }),
];
const running = [
  row("r1", "Työskentelee", { activity: "working" }),
  row("r2", "Odottaa taustatyötä", {
    activity: "waiting_background",
    spinoffWorking: true,
    spinoffCounts: { working: 2, idle: 1 },
  }),
  row("r3", "Viisi workeria", {
    activity: "working",
    spinoffWorking: true,
    spinoffCounts: { working: 4, idle: 1 },
  }),
  row("r6", "Kolmekymmentä workeria", {
    activity: "working",
    spinoffWorking: true,
    spinoffCounts: { working: 32, idle: 0 },
    processCount: 4,
  }),
  row("r4", "Tila ei tiedossa", { activity: "unknown" }),
  row("r5", "Valmis", { activity: "waiting" }),
];

/** The matrix's axes: the workers (dots to seven, a wave from eight), the
 * processes (arcs of the spindle) and the states where the person's turn
 * and the corner disc come in. */
const WORKERS = [0, 1, 3, 7, 8, 16, 32];
const PROCESSES = [0, 1, 2, 4];
const MATRIX: {
  name: string;
  state: MarkState;
  idle?: number;
  ask?: MarkAsk;
}[] = [
  { name: "Työskentelee", state: "working" },
  { name: "Odottaa muuta", state: "background" },
  { name: "Uusi vastaus", state: "waiting" },
  { name: "Luettu", state: "read" },
  { name: "Worker odottaa sinua", state: "waiting", idle: 1 },
  { name: "Kysyy lupaa", state: "waiting", ask: "permission" },
  { name: "Kysyy sinulta", state: "waiting", ask: "question" },
  { name: "Valmis", state: "done" },
];

function Matrix({ narrow }: { narrow: boolean }) {
  const size = narrow ? 40 : 20;
  return (
    <table style={{ borderCollapse: "collapse" }}>
      <caption style={{ textAlign: "left", fontWeight: 600, padding: 4 }}>
        {narrow ? "Kapea palkki (rengas)" : "Leveä palkki ja puhelin (20 px)"}
      </caption>
      <thead>
        <tr>
          <th />
          <th />
          {WORKERS.map((n) => (
            <th key={n} scope="col" style={{ padding: 2 }}>
              {n}
            </th>
          ))}
        </tr>
      </thead>
      {MATRIX.map((m) => (
        <tbody key={m.name}>
          {PROCESSES.map((p) => (
            <tr key={p}>
              {p === 0 ? (
                <th
                  rowSpan={PROCESSES.length}
                  scope="rowgroup"
                  style={{ textAlign: "left", paddingRight: 12 }}
                >
                  {m.name}
                </th>
              ) : null}
              <th scope="row" style={{ paddingRight: 6, fontWeight: 400 }}>
                {p}
              </th>
              {WORKERS.map((n) => (
                <td key={n} style={{ padding: 2, textAlign: "center" }}>
                  {n === 0 && m.idle ? null : (
                    <HabitatMark
                      state={m.state}
                      size={size}
                      variant={narrow ? "ring" : "mark"}
                      workers={
                        n || m.idle
                          ? {
                              working: Math.max(0, n - (m.idle ?? 0)),
                              idle: m.idle ?? 0,
                            }
                          : undefined
                      }
                      processes={p}
                      ask={m.ask}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function Example({ theme }: { theme: "light" | "dark" | "contrast" }) {
  return (
    <div
      data-theme={theme}
      style={{
        display: "grid",
        gap: 24,
        padding: 24,
        background: "var(--ah-bg)",
        color: "var(--ah-ink)",
      }}
    >
      <table style={{ borderCollapse: "collapse" }}>
        <tbody>
          {states.map((state) => (
            <tr key={state}>
              <th style={{ textAlign: "left", paddingRight: 16 }}>
                <code>{state}</code>
              </th>
              {[14, 16, 20, 48].map((size) => (
                <td key={size} style={{ padding: 4 }}>
                  <HabitatMark state={state} size={size} />
                </td>
              ))}
              <td style={{ padding: 4 }}>
                <span
                  style={{
                    position: "relative",
                    display: "inline-grid",
                    placeItems: "center",
                    width: 40,
                    height: 40,
                  }}
                >
                  <HabitatMark
                    variant="ring"
                    state={state}
                    size={40}
                    className="ah-now-dot-ring"
                  />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Matrix narrow={false} />
      <Matrix narrow />
      <div style={{ display: "flex", gap: 24, alignItems: "start" }}>
        {[false, true].map((collapsed) => (
          <nav
            key={String(collapsed)}
            className={collapsed ? "ah-rail ah-rail-collapsed" : "ah-rail"}
            style={{ width: collapsed ? 56 : 296, height: 520 }}
          >
            <div className="ah-rail-content">
              <NowSections
                collapsed={collapsed}
                yours={yours}
                running={running}
                card={{ onNew: () => {} }}
              />
            </div>
          </nav>
        ))}
      </div>
    </div>
  );
}
export const Light: Story = { render: () => <Example theme="light" /> };
export const Dark: Story = { render: () => <Example theme="dark" /> };
export const Contrast: Story = { render: () => <Example theme="contrast" /> };
