# components/QuickModelPicker.tsx

Generated from web/src/components/QuickModelPicker.tsx; do not edit.

```tsx
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useOverlayPosition } from "react-aria";
import type { ModelListEntry, ModelListUpdate } from "../app/modelList";
import {
  quickEntryName,
  quickFacts,
  quickGoodFor,
  quickModelNearest,
  quickThinkingName,
  type useQuickModelList,
} from "../app/quickModelList";
import { liveText } from "../i18n";
import { modelListPickerText } from "../text/modelListPicker";
import { quickModelChoiceText } from "../text/quickModelChoice";
import { routePresentation } from "./aiRoutePresentation";
import { ChatOnlyMark } from "./ChatOnlyMark";
import {
  ControlButton,
  controlClassName,
  IconButton,
  Segmented,
} from "./ControlElements";
import { useConversationPane } from "./ConversationFrame";
import { Icon } from "./Icon";
import { ModelChip } from "./ModelChip";
import { ModelGlyph } from "./ModelGlyph";
import type { ModelChoice } from "./ModelPicker";
import { legacyRoute, type ModelRoute } from "./modelRoutes";
import { Surface } from "./Surface";
import "./QuickModelPicker.css";

const txt = liveText(quickModelChoiceText);
const routeWords = liveText(modelListPickerText);

export type QuickModelSource = ReturnType<typeof useQuickModelList>;
export type QuickChoice = {
  provider: string;
  model: string;
  thinking?: string;
};

const pairOf = (provider: string, model: string) => `${provider}/${model}`;

function useBelowWidth(width: number) {
  const query = `(max-width: ${width}px)`;
  const [below, setBelow] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query);
    const update = () => setBelow(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, [query]);
  return below;
}

function routeName(route: ModelRoute, short = false) {
  const legacy = legacyRoute(route.provider);
  if (legacy && (!route.registered || route.group === "subscription"))
    return (short ? routeWords.short : routeWords.short)[legacy.provider];
  return route.registered
    ? routePresentation(route.registered)[0]
    : route.provider;
}

const Hidden = ({ children }: { children: ReactNode }) => (
  <span className="ah-visually-hidden">{children}</span>
);

function Bars({ kind, n, word }: { kind: string; n?: number; word: string }) {
  return (
    <span className="qm-fact">
      <Hidden>{`, ${kind} ${word}`}</Hidden>
      {n ? (
        <span className="qm-bars" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <i key={i} data-on={i <= n || undefined} />
          ))}
        </span>
      ) : (
        <span aria-hidden="true">–</span>
      )}
    </span>
  );
}

function Facts({
  provider,
  model,
  quick,
}: {
  provider: string;
  model: string;
  quick: QuickModelSource;
}) {
  const payment = quick.metered(provider);
  const facts = quickFacts(model, payment, quick.models);
  return (
    <span className="qm-facts" data-testid={`quick-facts-${provider}-${model}`}>
      {facts.map((f) => (
        <Bars key={f.kind} {...f} />
      ))}
    </span>
  );
}

function QuickLevel({
  quick,
  provider,
  model,
  level,
  note,
  onChange,
  heading: Heading = "h3",
}: {
  quick: QuickModelSource;
  provider: string;
  model: string;
  level: string;
  note?: string;
  onChange: (level: string) => void;
  heading?: "h2" | "h3";
}) {
  const entry = quick.entry(provider, model);
  const levels = quick.levelsOf(provider, model, entry);
  if (levels.length < 2) return null;
  const about = txt.levels[level as keyof typeof txt.levels];
  return (
    <div
      className="qm-level"
      data-testid={`quick-level-${provider}-${model}`}
      data-level={pairOf(provider, model)}
    >
      <Heading>{txt.level}</Heading>
      <Segmented
        label={`${txt.level}, ${quickEntryName(provider, model, quick.models)}`}
        size="inline"
        value={level}
        onChange={onChange}
        options={levels.map((id) => ({
          id,
          label: quickThinkingName(id),
          title: txt.levels[id as keyof typeof txt.levels],
        }))}
      />
      <p aria-live="polite">
        {about}
        {note ? <b>{` ${note}`}</b> : null}
      </p>
    </div>
  );
}

function News({
  quick,
  entry,
  onSwap,
}: {
  quick: QuickModelSource;
  entry: ModelListEntry;
  onSwap: (update: ModelListUpdate) => void;
}) {
  const update = entry.update;
  if (!update) return null;
  const name = quickEntryName(
    entry.provider,
    entry.model,
    quick.models,
    update,
    true,
  );
  return (
    <div
      className="qm-news"
      data-testid={`quick-news-${entry.provider}-${entry.model}`}
    >
      <span>{txt.fresh(name)}</span>
      <ControlButton
        size="inline"
        variant="primary"
        data-testid={`quick-news-swap-${entry.provider}-${entry.model}`}
        onPress={() => onSwap(update)}
      >
        {txt.swap}
      </ControlButton>
      <ControlButton
        size="inline"
        variant="quiet"
        data-testid={`quick-news-keep-${entry.provider}-${entry.model}`}
        onPress={() => void quick.keepOld(entry.provider, entry.model)}
      >
        {txt.keepOld}
      </ControlButton>
    </div>
  );
}

function Said({ quick }: { quick: QuickModelSource }) {
  const notice = quick.notice;
  return (
    <p className="qm-said" role="status" data-testid="quick-said">
      {notice ? (
        <>
          <span>{notice.text}</span>
          {notice.undo ? (
            <ControlButton
              size="inline"
              data-testid="quick-undo"
              onPress={() => void notice.undo?.()}
            >
              {txt.undo}
            </ControlButton>
          ) : null}
        </>
      ) : null}
    </p>
  );
}

function RowLabel({
  quick,
  provider,
  model,
  level,
  lead,
  update,
}: {
  quick: QuickModelSource;
  provider: string;
  model: string;
  level?: string;
  lead?: string;
  update?: ModelListUpdate;
}) {
  const reason = quick.unavailable(provider, model);
  const entry = quick.entry(provider, model);
  const levels = quick.levelsOf(provider, model, entry);
  const shownLevel = levels.length > 1 && level && !reason;
  const payment = quick.metered(provider);
  const sub = [
    reason ?? lead,
    shownLevel ? quickThinkingName(level) : undefined,
    !reason && payment ? txt.perUse : undefined,
  ].filter(Boolean);
  return (
    <>
      <ModelGlyph
        model={pairOf(provider, model)}
        models={quick.models}
        thinking={level}
        size={20}
      />
      <span className="qm-name">
        <span>{quickEntryName(provider, model, quick.models, update)}</span>
        {sub.length ? <span className="qm-sub">{sub.join(" · ")}</span> : null}
        {reason ? <Hidden>{`, ${reason}`}</Hidden> : null}
      </span>
      {quick.chatOnly(provider) ? <ChatOnlyMark /> : null}
    </>
  );
}

/** The panel over the message field and the inline panel of the workspace
 * and schedule choices. One row is a model; a press takes it. */
export function QuickModelPanel({
  quick,
  value,
  onPick,
  onEdit,
  onClose,
  unavailable,
  auto,
  className,
  initialFace = "short",
  showEnd = true,
  maxHeight,
  levelNote = txt.onlyHere,
  routes: routeList,
  showLevel = true,
  before,
  after,
  closeOnPick = true,
  closeOnLevelChange = closeOnPick,
}: {
  quick: QuickModelSource;
  value?: QuickChoice;
  onPick: (choice: QuickChoice) => void;
  onEdit?: () => void;
  onClose?: () => void;
  unavailable?: (provider: string, model: string) => string | undefined;
  auto?: ReactNode;
  className?: string;
  initialFace?: "short" | "all";
  showEnd?: boolean;
  maxHeight?: number;
  levelNote?: string;
  /** The routes the all-models face offers (default: the provider's routes). */
  routes?: readonly ModelRoute[];
  showLevel?: boolean;
  before?: ReactNode;
  after?: ReactNode;
  closeOnPick?: boolean;
  closeOnLevelChange?: boolean;
}) {
  const [face, setFace] = useState<"short" | "all">(initialFace);
  const [older, setOlder] = useState<string[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const was = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = face;
    const el = panel.current?.querySelector<HTMLElement>(
      face === "all"
        ? '[data-testid="quick-back"]'
        : before === "all"
          ? '[data-testid="quick-all"]'
          : "[data-current]",
    );
    el?.focus({ preventScroll: true });
  }, [face]);
  const take = (choice: QuickChoice) => {
    onPick(choice);
    if (closeOnPick) onClose?.();
  };
  const blocked = (provider: string, model: string) =>
    unavailable?.(provider, model) ?? quick.unavailable(provider, model);
  const levelsFor = (provider: string, model: string, entry?: ModelListEntry) =>
    quick.levelsOf(provider, model, entry);
  const valueEntry = value && quick.entry(value.provider, value.model);
  const valueLevels = value
    ? levelsFor(value.provider, value.model, valueEntry)
    : [];
  const valueOther =
    !!valueEntry &&
    !!value &&
    value.thinking !== undefined &&
    value.thinking !== valueEntry.thinking;
  const newsEntries = quick.list?.entries.filter((entry) => entry.update) ?? [];

  const entries = quick.list?.entries ?? [];
  const outside =
    !!value &&
    !entries.some(
      (e) => e.provider === value.provider && e.model === value.model,
    );
  const row = (entry: ModelListEntry, lead?: string) => {
    const key = pairOf(entry.provider, entry.model);
    const now =
      value?.provider === entry.provider && value?.model === entry.model;
    const reason = blocked(entry.provider, entry.model);
    const level = now && value?.thinking ? value.thinking : entry.thinking;
    return (
      <button
        key={key}
        type="button"
        className="qm-row"
        data-testid={`quick-pick-${entry.provider}-${entry.model}`}
        data-current={now || undefined}
        aria-pressed={now}
        disabled={!!reason}
        onClick={() =>
          take({
            provider: entry.provider,
            model: entry.model,
            thinking: level,
          })
        }
      >
        <RowLabel
          quick={quick}
          provider={entry.provider}
          model={entry.model}
          level={level}
          lead={lead}
          update={entry.update}
        />
        {now ? <Icon name="check" /> : null}
      </button>
    );
  };

  const short = (
    <>
      <div className="qm-scroll" data-scroll="">
        {auto}
        {quick.list?.has_unrepresented_patterns ? (
          <p className="qm-note" data-testid="quick-unrepresented">
            {txt.unrepresented}
          </p>
        ) : null}
        {quick.list?.chosen === false && entries.length === 0 ? (
          <p className="qm-note">{txt.empty}</p>
        ) : null}
        {outside && value ? (
          <>
            <button
              type="button"
              className="qm-row"
              data-testid={`quick-pick-${value.provider}-${value.model}`}
              data-current
              disabled={!!blocked(value.provider, value.model)}
              onClick={() =>
                take({
                  provider: value.provider,
                  model: value.model,
                  thinking: value.thinking ?? "off",
                })
              }
            >
              <RowLabel
                quick={quick}
                provider={value.provider}
                model={value.model}
                level={value.thinking}
                lead={txt.outside}
              />
              <Icon name="check" />
            </button>
            <hr />
          </>
        ) : null}
        {entries.map((entry) => row(entry))}
        {!quick.list && quick.loading ? (
          <p className="qm-note" role="status">
            {txt.loading}
          </p>
        ) : null}
        {!quick.list && quick.error ? (
          <>
            <p className="qm-note" role="alert">
              {quick.error}
            </p>
            <ControlButton size="row" onPress={quick.refresh}>
              {txt.retry}
            </ControlButton>
          </>
        ) : null}
      </div>
      {newsEntries.map((entry) => (
        <div className="qm-foot" key={pairOf(entry.provider, entry.model)}>
          <News
            quick={quick}
            entry={entry}
            onSwap={(update) => {
              if (
                quick.swap(entry.provider, entry.model, update) &&
                value?.provider === entry.provider &&
                value.model === entry.model
              )
                onPick({
                  ...value,
                  provider: update.provider,
                  model: update.model,
                  thinking: value.thinking ?? entry.thinking,
                });
            }}
          />
        </div>
      ))}
      <Said quick={quick} />
      {before ? <div className="qm-before">{before}</div> : null}
      {showLevel && value && valueLevels && valueLevels.length > 1 ? (
        <div className="qm-foot">
          <QuickLevel
            quick={quick}
            provider={value.provider}
            model={value.model}
            level={value.thinking ?? valueEntry?.thinking ?? "medium"}
            note={valueOther && levelNote ? levelNote : undefined}
            onChange={(level) => {
              onPick({ ...value, thinking: level });
              if (closeOnLevelChange) onClose?.();
            }}
            heading="h2"
          />
        </div>
      ) : null}
      {showEnd ? (
        <div className="qm-end">
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="quick-all"
            onPress={() => setFace("all")}
          >
            {txt.all}
          </ControlButton>
          {onEdit ? (
            <IconButton
              size="row"
              variant="quiet"
              data-testid="quick-edit"
              aria-label={txt.edit}
              onPress={() => {
                onClose?.();
                onEdit();
              }}
            >
              <Icon name="pencil" />
            </IconButton>
          ) : null}
        </div>
      ) : null}
    </>
  );

  const everything = (
    <>
      <header className="qm-top">
        <IconButton
          size="row"
          variant="quiet"
          data-testid="quick-back"
          aria-label={txt.back}
          onPress={() => setFace("short")}
        >
          <Icon name="back" />
        </IconButton>
        <h2>{txt.all}</h2>
      </header>
      <div className="qm-scroll" data-scroll="">
        {(routeList ?? quick.routes).map((route) => {
          const own = quick.models.filter(
            (m) => (m.provider ?? "openai-codex") === route.provider,
          );
          if (!own.length) return null;
          const provider = route.provider;
          const paused = !quick.ready(provider) || route.unavailable;
          const listed = (m: ModelChoice) =>
            entries.some((e) => e.provider === provider && e.model === m.id);
          const old = own.filter((m) => m.older && !listed(m));
          const open = older.includes(provider);
          return (
            <section key={provider} data-testid={`model-route-${provider}`}>
              <header className="qm-sect">
                <h3 className="qm-supplier">
                  <ModelGlyph
                    model={`${provider}/${own[0].id}`}
                    models={quick.models}
                    size={18}
                  />
                  <span>
                    {routeName(route)}
                    {paused ? (
                      <span className="qm-sub">{txt.paused}</span>
                    ) : null}
                  </span>
                </h3>
              </header>
              {paused
                ? null
                : own
                    .filter((m) => !m.older || listed(m) || open)
                    .map((m) => {
                      const reason = blocked(provider, m.id);
                      const now =
                        value?.provider === provider && value?.model === m.id;
                      const entry = quick.entry(provider, m.id);
                      const level =
                        now && value?.thinking
                          ? value.thinking
                          : (entry?.thinking ??
                            quickModelNearest(
                              levelsFor(provider, m.id, entry),
                            ));
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className="qm-row"
                          data-testid={`quick-pick-${provider}-${m.id}`}
                          data-current={now || undefined}
                          aria-pressed={now}
                          disabled={!!reason}
                          onClick={() =>
                            take({
                              provider,
                              model: m.id,
                              thinking: level,
                            })
                          }
                        >
                          <ModelGlyph
                            model={`${provider}/${m.id}`}
                            models={quick.models}
                            thinking={now ? level : entry?.thinking}
                            size={20}
                          />
                          <span className="qm-name">
                            <span>
                              {quickEntryName(provider, m.id, quick.models)}
                            </span>
                            <span className="qm-sub">
                              {reason ?? quickGoodFor(m.id) ?? txt.unknown}
                            </span>
                          </span>
                          {now ? <Icon name="check" /> : null}
                        </button>
                      );
                    })}
              {old.length && !open && !paused ? (
                <button
                  type="button"
                  className="qm-older"
                  data-testid={`quick-older-${provider}`}
                  onClick={() => setOlder([...older, provider])}
                >
                  {txt.older(old.length)}
                  <Icon name="down" />
                </button>
              ) : null}
            </section>
          );
        })}
      </div>
      <Said quick={quick} />
      {before ? <div className="qm-before">{before}</div> : null}
    </>
  );

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape closes the open picker panel while focus stays on its controls.
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is dialog or group, by where the panel stands.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: both roles take a label.
    <div
      className={`qm-panel ${className ?? ""}`}
      ref={panel}
      // Part of a page unless it can be closed: page shortcuts and Escape
      // take any dialog in the document for an open overlay.
      role={onClose ? "dialog" : "group"}
      aria-label={txt.title}
      data-face={face}
      data-testid="quick-model-panel"
      style={maxHeight ? { maxHeight } : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        if (face === "all") {
          event.stopPropagation();
          setFace("short");
        } else if (onClose) {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      {face === "short" ? short : everything}
      {after ? <div className="qm-after">{after}</div> : null}
    </div>
  );
}

/** The chip and its panel, over the message field and a new conversation. */
export function QuickModelPicker({
  quick,
  value,
  onPick,
  onEdit,
  onClose,
  testId = "composer-model-picker",
  ariaLabel,
  unavailable,
  className,
  disabled,
}: {
  quick: QuickModelSource;
  value?: QuickChoice;
  onPick: (choice: QuickChoice) => void;
  onEdit?: () => void;
  onClose?: () => void;
  testId?: string;
  ariaLabel?: string;
  unavailable?: (provider: string, model: string) => string | undefined;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const phone = useBelowWidth(760);
  const { boundaryElement, containerPadding, maxWidth } = useConversationPane();
  const { overlayProps, updatePosition } = useOverlayPosition({
    isOpen: open && !phone,
    targetRef: button,
    overlayRef: pop,
    boundaryElement,
    containerPadding,
    placement: "top start",
    offset: 8,
  });
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const element = box.current;
      if (element && !event.composedPath().includes(element)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  useLayoutEffect(() => {
    // A rail or editor resize moves the anchor without resizing the window.
    if (open && !phone && maxWidth !== undefined) updatePosition();
  }, [open, phone, updatePosition, maxWidth]);
  const overlayMax = overlayProps.style?.maxHeight;
  const panelMax =
    typeof overlayMax === "number" ? Math.min(620, overlayMax) : undefined;
  const close = (focus = false) => {
    setOpen(false);
    onClose?.();
    if (focus) button.current?.focus();
  };
  const qualified = value ? pairOf(value.provider, value.model) : undefined;
  const name = value
    ? quickEntryName(value.provider, value.model, quick.models)
    : txt.loading;
  const label = ariaLabel ?? `${txt.title}: ${name}`;
  return (
    <div
      className={`qm-pick ${className ?? ""}`}
      ref={box}
      data-open={open || undefined}
    >
      <button
        ref={button}
        type="button"
        className={`qm-chip ${controlClassName({ size: "inline", presentation: "pill" })}`}
        data-testid={testId}
        data-model={qualified}
        data-thinking={value?.thinking}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          if (open) close(true);
          else setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            close(true);
          }
        }}
      >
        <ModelChip
          model={qualified}
          thinking={value?.thinking}
          models={[...quick.models]}
          className="md-pill"
        />
      </button>
      {open ? (
        <div
          className="qm-pop"
          ref={pop}
          data-phone={phone || undefined}
          data-testid="quick-model-pop"
          style={
            phone
              ? undefined
              : { ...overlayProps.style, position: "fixed", maxWidth }
          }
        >
          <QuickModelPanel
            quick={quick}
            value={value}
            onPick={onPick}
            onEdit={onEdit}
            onClose={() => close(true)}
            closeOnLevelChange={false}
            unavailable={unavailable}
            maxHeight={phone ? undefined : panelMax}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Settings › AI › Models: one's own list beside every model, with the level
 * of each, a new version in one row, and Undo. */
export function QuickModelsPage({
  quick,
  onDone,
}: {
  quick: QuickModelSource;
  onDone: () => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const rows = useRef<HTMLOListElement>(null);
  const [narrow, setNarrow] = useState<boolean>();
  const [at, setAt] = useState<string>();
  const [tab, setTab] = useState<"own" | "all">("own");
  const [older, setOlder] = useState<string[]>([]);
  const [arrowsAt, setArrowsAt] = useState<string>();
  const [told, setTold] = useState("");
  const dragRef = useRef<
    | {
        pointer: number;
        start: number;
        from: number;
        to: number;
        moved: boolean;
        items: { key: string; row: HTMLElement; rect: DOMRect }[];
      }
    | undefined
  >(undefined);
  const draggedClick = useRef<string | undefined>(undefined);
  const keepMoveFocus = useRef<HTMLElement | undefined>(undefined);
  const finishDrag = () => {
    const drag = dragRef.current;
    dragRef.current = undefined;
    for (const { row } of drag?.items ?? []) {
      row.style.transform = "";
      delete row.dataset.drag;
    }
    return drag;
  };
  useEffect(() => top.current?.focus({ preventScroll: true }), []);
  useLayoutEffect(() => {
    const element = page.current;
    if (!element) return;
    const size = () => setNarrow(element.clientWidth < 586);
    size();
    const observer = new ResizeObserver(size);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const entries = quick.list?.entries ?? [];
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const started = useRef(false);
  const lastNarrow = useRef<boolean | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: rerun when the first list arrives so the selected row can start on an offer or the first model.
  useLayoutEffect(() => {
    if (narrow === undefined) return;
    const changed = lastNarrow.current !== narrow;
    lastNarrow.current = narrow;
    if (narrow) {
      if (changed) setAt(undefined);
      return;
    }
    if (!changed && started.current) return;
    const list = entriesRef.current;
    if (!list.length) return;
    started.current = true;
    const offered = list.find((entry) => entry.update) ?? list[0];
    setAt(offered ? pairOf(offered.provider, offered.model) : undefined);
  }, [narrow, entries.length]);
  const names = entries.map((e) => pairOf(e.provider, e.model));
  const was = useRef(names);
  useLayoutEffect(() => {
    const drag = dragRef.current;
    if (
      drag &&
      (!drag.items[drag.from].row.isConnected ||
        drag.items.length !== names.length ||
        drag.items.some((item, i) => item.key !== names[i]))
    ) {
      // A stale rebase can change the visible order during the gesture. Do
      // not drop a different row at an index calculated for the old order.
      if (drag.moved) draggedClick.current = drag.items[drag.from].key;
      finishDrag();
    }
    const index = at ? was.current.indexOf(at) : -1;
    if (index >= 0 && at && !names.includes(at)) {
      if (names.length === was.current.length) setAt(names[index]);
      else setAt(narrow ? undefined : names[Math.min(index, names.length - 1)]);
    }
    was.current = names;
    const focus = keepMoveFocus.current;
    keepMoveFocus.current = undefined;
    if (focus?.isConnected && document.activeElement === document.body)
      focus.focus({ preventScroll: true });
  });
  const suppliedLevel = at
    ? (() => {
        const slash = at.indexOf("/");
        return entries.find(
          (e) =>
            e.provider === at.slice(0, slash) &&
            e.model === at.slice(slash + 1),
        );
      })()
    : undefined;
  const put = (from: number, to: number) => {
    if (to < 0 || to >= entries.length || to === from) return;
    const moved = entries[from];
    if (quick.move(names[from], names[to], to < from)) {
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && rows.current?.contains(focused))
        keepMoveFocus.current = focused;
      setTold(
        txt.at(
          quickEntryName(moved.provider, moved.model, quick.models),
          to + 1,
          entries.length,
        ),
      );
    }
  };
  const handle = (entry: ModelListEntry, index: number) => {
    const key = pairOf(entry.provider, entry.model);
    const name = quickEntryName(entry.provider, entry.model, quick.models);
    return (
      <button
        type="button"
        className="qm-handle"
        data-testid={`quick-handle-${entry.provider}-${entry.model}`}
        data-handle={key}
        disabled={entries.length < 2}
        aria-expanded={arrowsAt === key}
        aria-label={txt.move(name, index + 1, entries.length)}
        onPointerDown={(event) => {
          if (
            !event.isPrimary ||
            event.button ||
            entries.length < 2 ||
            dragRef.current
          )
            return;
          const list =
            rows.current?.querySelectorAll<HTMLElement>("[data-item]");
          if (!list || list.length !== entries.length) return;
          draggedClick.current = undefined;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = {
            pointer: event.pointerId,
            start: event.clientY,
            from: index,
            to: index,
            moved: false,
            items: [...list].map((row, i) => ({
              row,
              key: names[i],
              rect: row.getBoundingClientRect(),
            })),
          };
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (drag?.pointer !== event.pointerId) return;
          const dy = event.clientY - drag.start;
          if (!drag.moved && Math.abs(dy) < 4) return;
          drag.moved = true;
          const from = drag.from;
          const picked = drag.items[from];
          const mid = picked.rect.top + picked.rect.height / 2 + dy;
          const to = drag.items.filter(
            ({ rect }, i) => i !== from && rect.top + rect.height / 2 < mid,
          ).length;
          // Move only the affected rows, not a render of the whole picker on
          // every pointer sample. Pointer capture also works outside the grip.
          picked.row.dataset.drag = "";
          picked.row.style.transform = `translateY(${dy}px)`;
          if (to === drag.to) return;
          drag.to = to;
          drag.items.forEach(({ row }, i) => {
            if (i === from) return;
            const shift =
              i > from && i <= to
                ? -picked.rect.height
                : i < from && i >= to
                  ? picked.rect.height
                  : 0;
            row.style.transform = shift ? `translateY(${shift}px)` : "";
          });
        }}
        onPointerUp={(event) => {
          if (dragRef.current?.pointer !== event.pointerId) return;
          const drag = finishDrag();
          if (drag?.moved) {
            draggedClick.current = key;
            put(drag.from, drag.to);
          }
        }}
        onLostPointerCapture={(event) => {
          if (dragRef.current?.pointer === event.pointerId) finishDrag();
        }}
        onClick={(event) => {
          if (event.detail && draggedClick.current === key) {
            draggedClick.current = undefined;
            return;
          }
          setArrowsAt(arrowsAt === key ? undefined : key);
        }}
        onKeyDown={(event) => {
          const to = {
            ArrowUp: index - 1,
            ArrowDown: index + 1,
            Home: 0,
            End: entries.length - 1,
          }[event.key];
          if (to === undefined) return;
          event.preventDefault();
          event.stopPropagation();
          put(index, to);
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          {[4, 8, 12].flatMap((y) =>
            [6, 10].map((x) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />
            )),
          )}
        </svg>
      </button>
    );
  };
  const shouldNarrow = narrow === true;
  const levelFor = (entry: ModelListEntry) => {
    const levels = quick.levelsOf(entry.provider, entry.model, entry);
    if (levels.length < 2) return null;
    return (
      <QuickLevel
        quick={quick}
        provider={entry.provider}
        model={entry.model}
        level={entry.thinking}
        onChange={(level) =>
          void quick.setLevel(entry.provider, entry.model, level)
        }
      />
    );
  };
  const own = (
    <section
      className="qm-side"
      aria-label={txt.own}
      data-testid="quick-models-own"
    >
      {!shouldNarrow ? <h2>{txt.own}</h2> : null}
      <Surface pad="none" className="qm-own">
        <ol ref={rows} aria-label={txt.own} className="qm-rows">
          {entries.map((entry, index) => {
            const key = pairOf(entry.provider, entry.model);
            const here = at === key;
            const arrows = arrowsAt === key;
            const levels = quick.levelsOf(entry.provider, entry.model, entry);
            const name = quickEntryName(
              entry.provider,
              entry.model,
              quick.models,
            );
            const reason = quick.unavailable(entry.provider, entry.model);
            const sub = [
              reason,
              levels.length > 1 ? quickThinkingName(entry.thinking) : undefined,
              !reason && quick.metered(entry.provider) ? txt.perUse : undefined,
            ].filter(Boolean);
            return (
              <li
                key={key}
                className="qm-item"
                data-item={key}
                data-current={here || undefined}
              >
                {handle(entry, index)}
                <button
                  type="button"
                  className="qm-main"
                  data-testid={`quick-open-${entry.provider}-${entry.model}`}
                  data-open-row={key}
                  data-off={!!reason || undefined}
                  aria-pressed={here}
                  onClick={() =>
                    setAt(shouldNarrow && at === key ? undefined : key)
                  }
                >
                  <ModelGlyph
                    model={key}
                    models={quick.models}
                    thinking={entry.thinking}
                    size={20}
                  />
                  <span className="qm-name">
                    <span>{name}</span>
                    {sub.length ? (
                      <span className="qm-sub">{sub.join(" · ")}</span>
                    ) : null}
                  </span>
                  {entry.update ? (
                    <span className="qm-mark" title={txt.isNew}>
                      <Icon name="spark" />
                      <Hidden>{`, ${txt.isNew}`}</Hidden>
                    </span>
                  ) : null}
                </button>
                {arrows ? (
                  <span className="qm-arrows">
                    <IconButton
                      size="row"
                      variant="quiet"
                      data-testid={`quick-up-${entry.provider}-${entry.model}`}
                      aria-label={txt.up(name)}
                      isDisabled={index === 0}
                      onPress={() => put(index, index - 1)}
                    >
                      <Icon name="arrowUp" />
                    </IconButton>
                    <IconButton
                      size="row"
                      variant="quiet"
                      data-testid={`quick-down-${entry.provider}-${entry.model}`}
                      aria-label={txt.down(name)}
                      isDisabled={index === entries.length - 1}
                      onPress={() => put(index, index + 1)}
                    >
                      <Icon name="arrowDown" />
                    </IconButton>
                  </span>
                ) : (
                  <IconButton
                    size="row"
                    variant="quiet"
                    className="qm-drop"
                    data-testid={`quick-drop-${entry.provider}-${entry.model}`}
                    aria-label={txt.dropName(name)}
                    onPress={() =>
                      void quick.remove(entry.provider, entry.model)
                    }
                  >
                    <Icon name="cross" />
                  </IconButton>
                )}
                {entry.update ? (
                  <div className="qm-under">
                    <News
                      quick={quick}
                      entry={entry}
                      onSwap={(update) =>
                        void quick.swap(entry.provider, entry.model, update)
                      }
                    />
                  </div>
                ) : null}
                {shouldNarrow && here ? (
                  <div className="qm-under">{levelFor(entry)}</div>
                ) : null}
              </li>
            );
          })}
        </ol>
        {quick.list?.has_unrepresented_patterns ? (
          <p className="qm-note" data-testid="quick-unrepresented">
            {txt.unrepresented}
          </p>
        ) : null}
        {entries.length === 0 && quick.list?.chosen === false ? (
          <p className="qm-note">{txt.empty}</p>
        ) : null}
        <p className="ah-visually-hidden" role="status">
          {told}
        </p>
      </Surface>
      {!shouldNarrow && at && suppliedLevel && levelFor(suppliedLevel) ? (
        <Surface
          as="section"
          level="sunken"
          className="qm-about"
          aria-label={quickEntryName(
            suppliedLevel.provider,
            suppliedLevel.model,
            quick.models,
          )}
        >
          <h2>
            <ModelGlyph
              model={pairOf(suppliedLevel.provider, suppliedLevel.model)}
              models={quick.models}
              thinking={suppliedLevel.thinking}
              size={20}
            />
            {quickEntryName(
              suppliedLevel.provider,
              suppliedLevel.model,
              quick.models,
            )}
          </h2>
          {levelFor(suppliedLevel)}
        </Surface>
      ) : null}
    </section>
  );
  let saidCost = "";
  const everything = (
    <section
      className="qm-all"
      aria-label={txt.all}
      data-testid="quick-models-all"
    >
      {!shouldNarrow ? <h2>{txt.all}</h2> : null}
      <Surface pad="none" className="qm-table">
        {quick.routes.map((route) => {
          const provider = route.provider;
          const ownModels = quick.models.filter(
            (m) => (m.provider ?? "openai-codex") === provider,
          );
          if (!ownModels.length) return null;
          const paused = !quick.ready(provider) || route.unavailable;
          const listed = (m: ModelChoice) =>
            entries.some((e) => e.provider === provider && e.model === m.id);
          const old = ownModels.filter((m) => m.older && !listed(m));
          const open = older.includes(provider);
          const cost = quick.metered(provider) ? txt.price : txt.use;
          const heads = !paused && cost !== saidCost;
          if (heads) saidCost = cost;
          return (
            <section key={provider} data-testid={`model-route-${provider}`}>
              <header className="qm-sect">
                <h3 className="qm-supplier">
                  <ModelGlyph
                    model={`${provider}/${ownModels[0].id}`}
                    models={quick.models}
                    size={18}
                  />
                  <span>
                    {routeName(route)}
                    {paused ? (
                      <span className="qm-sub">{txt.paused}</span>
                    ) : null}
                  </span>
                </h3>
                {heads ? (
                  <>
                    <span aria-hidden="true" className="qm-col">
                      {txt.speed}
                    </span>
                    <span aria-hidden="true" className="qm-col">
                      {cost}
                    </span>
                  </>
                ) : null}
              </header>
              {paused
                ? null
                : ownModels
                    .filter((m) => !m.older || listed(m) || open)
                    .map((m) => {
                      const key = pairOf(provider, m.id);
                      const reason = quick.unavailable(provider, m.id);
                      const on = listed(m);
                      const here = at === key;
                      return (
                        <div
                          key={m.id}
                          className="qm-line"
                          data-current={here && on ? "" : undefined}
                          data-off={!!reason || undefined}
                        >
                          <div className="qm-text">
                            <span className="qm-name">
                              <span>
                                {quickEntryName(provider, m.id, quick.models)}
                              </span>
                              {reason ? <Hidden>{`, ${reason}`}</Hidden> : null}
                            </span>
                            {!reason ? (
                              <span className="qm-for">
                                {quickGoodFor(m.id) ?? ""}
                              </span>
                            ) : (
                              <span className="qm-for">{reason}</span>
                            )}
                            {!reason ? (
                              <Facts
                                provider={provider}
                                model={m.id}
                                quick={quick}
                              />
                            ) : null}
                          </div>
                          {on ? (
                            <span className="qm-tick" title={txt.listed}>
                              <Icon name="check" />
                              <Hidden>{`, ${txt.listed}`}</Hidden>
                            </span>
                          ) : reason ? (
                            <span />
                          ) : (
                            <IconButton
                              size="row"
                              variant="quiet"
                              data-testid={`quick-add-${provider}-${m.id}`}
                              aria-label={txt.addName(
                                quickEntryName(provider, m.id, quick.models),
                              )}
                              onPress={() => {
                                if (quick.add(provider, m.id)) setAt(key);
                              }}
                            >
                              <Icon name="plus" />
                            </IconButton>
                          )}
                        </div>
                      );
                    })}
              {old.length && !open && !paused ? (
                <button
                  type="button"
                  className="qm-older"
                  data-testid={`quick-older-${provider}`}
                  onClick={() => setOlder([...older, provider])}
                >
                  {txt.older(old.length)}
                  <Icon name="down" />
                </button>
              ) : null}
            </section>
          );
        })}
      </Surface>
    </section>
  );
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape leaves the Models page or closes the reorder arrows.
    // biome-ignore lint/a11y/noStaticElementInteractions: the page is a focusable surface whose Escape returns to the view it came from.
    <div
      ref={page}
      className="qm-page"
      data-testid="quick-models-page"
      data-narrow={shouldNarrow || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (arrowsAt) setArrowsAt(undefined);
          else onDone();
        }
      }}
    >
      <header className="qm-head">
        <IconButton
          size="row"
          variant="quiet"
          data-testid="quick-models-back"
          aria-label={txt.back}
          onPress={onDone}
        >
          <Icon name="back" />
        </IconButton>
        <h1 ref={top} tabIndex={-1}>
          {txt.title}
        </h1>
      </header>
      {quick.error ? (
        <p className="qm-note qm-error" role="alert">
          {quick.error}
        </p>
      ) : null}
      {!quick.list && quick.loading ? (
        <p className="qm-note" role="status">
          {txt.loading}
        </p>
      ) : narrow === undefined ? null : shouldNarrow ? (
        <>
          <Segmented
            className="qm-tabs"
            label={txt.title}
            size="row"
            value={tab}
            onChange={(value) => {
              setTab(value);
              setAt(undefined);
            }}
            options={[
              { id: "own", label: txt.ownTab(entries.length) },
              { id: "all", label: txt.all },
            ]}
          />
          {tab === "own" ? own : everything}
        </>
      ) : (
        <div className="qm-bench">
          {own}
          {everything}
        </div>
      )}
      <Said quick={quick} />
    </div>
  );
}

```
