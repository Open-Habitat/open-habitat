import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Workspace } from "../app/snapshot";
import { ModelGlyph, ThinkingMark, thinkingLevels } from "./ModelGlyph";
import { RouteProviderMark } from "./ProviderMark";
import { WorkspaceActions } from "./WorkspaceActions";
import { WorkspaceStrip } from "./WorkspaceStrip";
import "../app/WorkspaceHeader.css";
import "../app/WorkspacePage.css";

const meta = {
  title: "Production/Model icon",
  component: ModelGlyph,
  parameters: { layout: "padded" },
} satisfies Meta<typeof ModelGlyph>;
export default meta;
type Story = StoryObj<typeof meta>;

const models = [
  "claude-bridge/claude-fable-5-2",
  "claude-bridge/claude-opus-5-5",
  "claude-bridge/claude-sonnet-5-5",
  "claude-bridge/claude-haiku-4-5",
  "openai-codex/gpt-6-astra",
  "openai-codex/gpt-6.1-sol",
  "openai-codex/gpt-6.1-terra",
  "openai-codex/gpt-6-luna",
  "google-ai-ultra/gemini-3-pro",
  "deepseek/deepseek-chat",
  "kimi-coding/kimi-k2.5",
  "zai/glm-5",
  "minimax/minimax-m2.5",
  "qwen-token-plan/qwen3.5-plus",
  "xai/grok-5",
];
const fallback = "example/claude-opus-5-5";

/** A logo alone at the tile, picker row and chip sizes. */
export const ProviderLogos: Story = {
  render: () => (
    <ul>
      {models.map((model) => (
        <li
          key={model}
          style={{ display: "flex", alignItems: "center", gap: 8 }}
        >
          {[48, 22, 16].map((size) => (
            <ModelGlyph key={size} model={model} size={size} />
          ))}
          {model}
        </li>
      ))}
    </ul>
  ),
};

/** The glyph remains for unbranded models; the picker segments show thinking on its own. */
export const FallbackAndThinking: Story = {
  render: () => (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", color: "var(--ah-ink)" }}>
        <thead>
          <tr>
            <th />
            {thinkingLevels.map((level) => (
              <th key={level} style={{ padding: "0 8px", fontWeight: 400 }}>
                {level}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[fallback, "example/unranked-model"].map((model) => (
            <tr key={model}>
              <th
                scope="row"
                style={{ textAlign: "left", fontWeight: 400, paddingRight: 12 }}
              >
                {model}
              </th>
              {thinkingLevels.map((level) => (
                <td key={level} style={{ padding: 6 }}>
                  <ModelGlyph model={model} thinking={level} size={48} />{" "}
                  <ModelGlyph model={model} thinking={level} size={16} />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">Thinking segment</th>
            {thinkingLevels.map((level) => (
              <td key={level} style={{ padding: 6 }}>
                <ThinkingMark level={level} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  ),
};

/** The icon in one colour, as on the green New conversation button. */
export const OnButton: Story = {
  render: () => (
    <div
      style={{
        display: "flex",
        gap: 8,
        padding: 12,
        background: "var(--ah-accent)",
        color: "var(--ah-on-accent)",
        width: "fit-content",
        flexWrap: "wrap",
      }}
    >
      {[...models, fallback].map((model) => (
        <ModelGlyph key={model} model={model} thinking="high" mono />
      ))}
    </div>
  ),
};

export const RouteMarks: Story = {
  render: () => (
    <ul>
      {[...new Set(models.map((model) => model.split("/")[0]))].map((route) => (
        <li
          key={route}
          style={{ display: "flex", alignItems: "center", gap: 8 }}
        >
          <RouteProviderMark route={route} size={36} fallback={null} />
          <RouteProviderMark route={route} size={22} fallback={null} />
          {route}
        </li>
      ))}
    </ul>
  ),
};

const workspace: Workspace = {
  workspace_id: "ws_story0000000000",
  name: "aurinkokello",
  kind: "git_main_worktree",
  visibility: "visible",
  git_summary: { github_repo: "example/aurinkokello" },
} as Workspace;

function Header({ multiplayer }: { multiplayer: boolean }) {
  return (
    <div className="ah-workspace-page">
      <WorkspaceStrip
        workspaceId={workspace.workspace_id}
        name="aurinkokello"
        folder="~/src/aurinkokello"
        headingPath={<code>~/src/aurinkokello</code>}
        sound="tuulikello"
        defaultSound="tuulikello"
        length="short"
        enabled
        onPreview={() => {}}
        modelTile={
          <button type="button" className="ws-item ws-square ws-model-square">
            <span className="ws-label">Malli</span>
            <span className="ws-box">
              <ModelGlyph
                model="claude-bridge/claude-opus-5-5"
                thinking="high"
                size={48}
              />
            </span>
            <span className="ws-value">Opus 5.5</span>
          </button>
        }
        actions={
          <WorkspaceActions
            page
            workspace={workspace}
            onNew={() => {}}
            onNewWorktree={() => {}}
            onHide={() => {}}
            onDelete={() => {}}
            settingsAvailable
            startModel={{
              model: "claude-bridge/claude-opus-5-5",
              thinking: "high",
            }}
            multiplayer={
              multiplayer ? (
                <button type="button" className="ah-button ah-c2a-multiplayer">
                  Moninpeli
                </button>
              ) : undefined
            }
          />
        }
      />
    </div>
  );
}

/** The Sarake header: starts stacked, small buttons in a column. Resize the
 * canvas to see the narrow and phone rows. */
export const HeaderSarake: Story = {
  render: () => <Header multiplayer />,
  parameters: { layout: "fullscreen" },
};
export const HeaderWithoutMultiplayer: Story = {
  render: () => <Header multiplayer={false} />,
  parameters: { layout: "fullscreen" },
};
