import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import { ControlButton, controlClassName } from "./ControlElements";
import { Icon, type IconName } from "./Icon";
import {
  ServiceFailureRow,
  type ServiceFailureStatus,
} from "./ServiceFailureRow";
import "./StatusBell.css";
import { liveText } from "../i18n";
import { statusText } from "../text/status";

const txt = liveText(statusText);

// The top bar's bell (proto-notification-bell, direction Tila): it is there
// only while an account- or server-wide condition holds. The bell does not
// store items or remember what was seen; an item source owns any snooze or
// dismissal. Conversation events stay in the conversation.

export type StatusTone = "danger" | "warning" | "info";

export type StatusAction = {
  label: string;
  testId?: string;
  primary?: boolean;
  icon?: IconName;
  /** A page elsewhere (GitHub), opened in a new tab. */
  href?: string;
  onPress?: () => void;
  /** The action changes the condition in place (a recheck): the panel stays. */
  keepOpen?: boolean;
};

export type StatusItem = {
  /** Which condition this is; also its data-key. */
  key: string;
  tone: StatusTone;
  /** The person's own account, or the server (administrators only). */
  group: "own" | "server";
  /** The words the bell shows for a serious item, without opening it. */
  short: string;
  shortCompact?: string;
  /** An urgent warning colours the bell and row even before anything breaks. */
  attention?: "badge" | "words";
  /** A condition with its own body, such as the worktree rule's controls. */
  content?: ReactNode;
  icon?: IconName;
  title?: string;
  meta?: string;
  body?: string;
  actions?: StatusAction[];
  serviceStatus?: ServiceFailureStatus;
  /** Facts the item carries as data attributes, for tests and styling. */
  data?: Record<string, string>;
};

function rank(item: StatusItem) {
  return item.tone === "danger"
    ? 0
    : item.tone === "warning"
      ? item.attention
        ? 1
        : 2
      : 3;
}

/** What holds now, provided once by the app and read wherever a bell sits. */
export const StatusItems = createContext<StatusItem[]>([]);

export function StatusBellProvider({
  items,
  children,
}: {
  items: StatusItem[];
  children: ReactNode;
}) {
  return <StatusItems.Provider value={items}>{children}</StatusItems.Provider>;
}

function ItemAction({
  action,
  danger,
  close,
}: {
  action: StatusAction;
  danger: boolean;
  close: () => void;
}) {
  const variant = action.primary
    ? danger
      ? "danger"
      : "primary"
    : "secondary";
  const content = (
    <>
      {action.icon ? <Icon name={action.icon} width={14} height={14} /> : null}
      {action.label}
    </>
  );
  if (action.href)
    return (
      <a
        data-testid={action.testId}
        href={action.href}
        target="_blank"
        rel="noopener noreferrer"
        referrerPolicy="no-referrer"
        className={controlClassName({ variant, size: "row", text: true })}
        onClick={close}
      >
        {content}
      </a>
    );
  return (
    <ControlButton
      data-testid={action.testId}
      size="row"
      variant={variant}
      onPress={() => {
        if (!action.keepOpen) close();
        action.onPress?.();
      }}
    >
      {content}
    </ControlButton>
  );
}

function Item({ item, close }: { item: StatusItem; close: () => void }) {
  const data = Object.fromEntries(
    Object.entries(item.data ?? {}).map(([k, v]) => [`data-${k}`, v]),
  );
  const actions = item.actions?.length ? (
    <div className="ah-bell-item-actions">
      {item.actions.map((action) => (
        <ItemAction
          key={action.label}
          action={action}
          danger={item.tone === "danger"}
          close={close}
        />
      ))}
    </div>
  ) : undefined;
  return (
    <article
      {...data}
      className={
        item.content
          ? "ah-bell-item ah-bell-custom"
          : item.serviceStatus
            ? "ah-bell-item ah-bell-service-item"
            : "ah-bell-item"
      }
      data-testid="status-item"
      data-key={item.key}
      data-tone={item.tone}
      data-attention={item.attention}
    >
      {item.content ? (
        item.content
      ) : item.serviceStatus ? (
        <ServiceFailureRow
          status={item.serviceStatus}
          message={<h3>{item.title}</h3>}
          detail={
            <>
              {item.body}
              {item.meta && <p>{item.meta}</p>}
            </>
          }
          action={actions}
        />
      ) : (
        <>
          {item.icon ? (
            <span className="ah-bell-item-icon">
              <Icon name={item.icon} />
            </span>
          ) : null}
          <h3>{item.title}</h3>
          {item.meta && <span className="ah-bell-item-meta">{item.meta}</span>}
          <p>{item.body}</p>
          {actions}
        </>
      )}
    </article>
  );
}

/** The bell and its panel. Absent while nothing holds; while open it stays
 * until closed, so a condition resolved from the panel is seen to go. */
export function StatusBell({ items: given }: { items?: StatusItem[] }) {
  const provided = useContext(StatusItems);
  const items = [...(given ?? provided)].sort((a, b) => rank(a) - rank(b));
  const [open, setOpen] = useState(false);
  // The bell swings once when a condition arrives that was not there before.
  const [rings, setRings] = useState(0);
  const known = useRef<Set<string>>(new Set());
  const keys = items.map((i) => i.key).join(" ");
  useEffect(() => {
    const now = new Set(keys ? keys.split(" ") : []);
    if ([...now].some((k) => !known.current.has(k))) setRings((r) => r + 1);
    known.current = now;
  }, [keys]);
  if (!items.length && !open) return null;
  const top = items[0];
  const danger = top?.tone === "danger";
  const urgent = top?.tone === "warning" && !!top.attention;
  const words =
    danger || (urgent && top.attention === "words") ? top.short : undefined;
  const n = items.length;
  const label = txt.bellLabel(n, words);
  // Keep the list in severity order even when the groups interleave.
  const groups: { group: StatusItem["group"]; items: StatusItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last?.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  const close = () => setOpen(false);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <ControlButton
        data-testid="status-bell"
        data-tone={
          danger ? "danger" : urgent ? "warning" : n ? "neutral" : "clear"
        }
        data-count={n}
        size="row"
        variant={danger ? "danger-subtle" : "quiet"}
        presentation={words ? undefined : "icon"}
        className={`ah-bell${words ? " ah-bell-serious" : ""}`}
        aria-label={label}
        title={label}
      >
        {/* A new key restarts the swing for each arrival. */}
        <Icon
          key={rings}
          name="bell"
          className={rings ? "ah-bell-icon ah-bell-ring" : "ah-bell-icon"}
        />
        {words ? (
          <span className="ah-bell-words" aria-hidden="true">
            {top.shortCompact ? (
              <>
                <span className="ah-bell-wide-word">{words}</span>
                <span className="ah-bell-compact-word">{top.shortCompact}</span>
              </>
            ) : (
              words
            )}
          </span>
        ) : null}
        {n && (!words || n > 1) ? (
          <span className="ah-bell-count" aria-hidden="true">
            {n}
          </span>
        ) : null}
      </ControlButton>
      <Popover
        placement="bottom end"
        className="ah-popover ah-bell-popover"
        offset={6}
      >
        <Dialog
          className="ah-bell-panel"
          data-testid="status-panel"
          aria-label={txt.notices}
        >
          <header className="ah-bell-head">
            <Heading slot="title" level={2}>
              {txt.notices}
            </Heading>
          </header>
          {n ? (
            groups.map(({ group, items: related }) => (
              <section
                key={related[0].key}
                aria-label={group === "own" ? txt.ownGroup : txt.serverGroup}
              >
                {groups.length > 1 ? (
                  <h3 className="ah-bell-group">
                    {group === "own" ? txt.ownGroup : txt.serverGroup}
                  </h3>
                ) : null}
                {related.map((item) => (
                  <Item key={item.key} item={item} close={close} />
                ))}
              </section>
            ))
          ) : (
            <p className="ah-bell-empty" data-testid="status-empty">
              {txt.allGood}
            </p>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
