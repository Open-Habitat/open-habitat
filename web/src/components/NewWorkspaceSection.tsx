import { useId, useState } from "react";
import { formatNumber, useText } from "../i18n";
import { newWorkspaceMarksText } from "../text/newWorkspaceMarks";
import { ControlButton, DisclosureButton } from "./ControlElements";
import { Icon } from "./Icon";
import { WorkspaceIcon, type WorkspaceIconModel } from "./WorkspaceIcon";
import "./NewWorkspaceSection.css";

export function NewWorkspaceSection({
  workspaces,
  current,
  collapsed,
  onOpen,
}: {
  workspaces: readonly {
    id: string;
    name: string;
    icon?: WorkspaceIconModel;
  }[];
  current?: string;
  collapsed: boolean;
  onOpen?: (id: string) => void;
}) {
  const t = useText(newWorkspaceMarksText);
  const [unfolded, setUnfolded] = useState(false);
  const [pressedId, setPressedId] = useState<string>();
  const pressed = workspaces.find((w) => w.id === pressedId);
  const title = useId();
  const rows = useId();
  const newest = workspaces[0];
  if (!newest) return null;
  const glyph = (workspace: (typeof workspaces)[number]) =>
    workspace.icon ? (
      <WorkspaceIcon icon={workspace.icon} size={collapsed ? "m" : "s"} />
    ) : (
      <Icon name="folder" />
    );
  if (collapsed) {
    const dot = pressed ?? newest;
    return (
      <>
        <ul aria-label={t.section}>
          <li>
            <ControlButton
              variant="quiet"
              size="row"
              className="ah-now-dot ah-new-workspace-link"
              data-testid="rail-new-workspace"
              key={dot.id}
              aria-label={t.startIn(dot.name)}
              aria-current={dot.id === current ? "page" : undefined}
              isDisabled={!onOpen}
              onPressChange={(down) => setPressedId(down ? dot.id : undefined)}
              onPress={() => onOpen?.(dot.id)}
            >
              {glyph(dot)}
              <span className="ah-new-workspace-dot-plus" aria-hidden="true">
                <Icon name="plus" />
              </span>
            </ControlButton>
          </li>
        </ul>
        <hr />
      </>
    );
  }

  const first = pressed ?? workspaces.find((w) => w.id === current) ?? newest;
  const shown = unfolded ? workspaces : [first];
  return (
    <section
      className="ah-now ah-rail-new-workspaces"
      data-testid="rail-new"
      aria-labelledby={title}
    >
      <h2 className="ah-rail-section-head">
        <span id={title}>{t.section}</span>
        {workspaces.length > 1 ? (
          <span className="ah-rail-count">
            {formatNumber(workspaces.length)}
          </span>
        ) : null}
      </h2>
      <ul id={rows}>
        {shown.map((w) => (
          <li key={w.id}>
            <ControlButton
              variant="quiet"
              size="row"
              className="ah-new-workspace-link"
              data-testid="rail-new-workspace"
              aria-label={t.startIn(w.name)}
              title={w.name}
              aria-current={w.id === current ? "page" : undefined}
              isDisabled={!onOpen}
              onPressChange={(down) => setPressedId(down ? w.id : undefined)}
              onPress={() => onOpen?.(w.id)}
            >
              <span className="ah-new-workspace-plus" aria-hidden="true">
                <Icon name="plus" />
              </span>
              {glyph(w)}
              <span className="ah-new-workspace-name">{w.name}</span>
              <span className="ah-new-workspace-start">{t.start}</span>
            </ControlButton>
          </li>
        ))}
      </ul>
      {workspaces.length > 1 ? (
        <DisclosureButton
          className="ah-new-workspace-more"
          data-testid="rail-new-more"
          aria-expanded={unfolded}
          aria-controls={rows}
          onPress={() => setUnfolded((open) => !open)}
        >
          <Icon name={unfolded ? "down" : "forward"} />
          {unfolded ? t.fewer : t.more(workspaces.length - 1)}
        </DisclosureButton>
      ) : null}
    </section>
  );
}
