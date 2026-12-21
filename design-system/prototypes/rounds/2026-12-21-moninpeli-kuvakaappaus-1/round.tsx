import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: osallistujan kuvakaappaus';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="st-tyhja"]', '[data-testid="st-odottaessa"]', '[data-testid="st-ei-kuvia"]', '[data-testid="st-malli-vaihtui"]', '[data-testid="st-jonossa"]', '[data-testid="st-peruttu"]', '[data-testid="st-perilla"]'],
    ['[data-testid="st-tyhja"]', '[data-testid="st-odottaessa"]', '[data-testid="st-ei-kuvia"]', '[data-testid="st-malli-vaihtui"]', '[data-testid="st-jonossa"]', '[data-testid="st-peruttu"]', '[data-testid="st-perilla"]'],
  ],
};
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { type Attachment, joinAttachments, splitAttachments } from "../../../../web/src/components/AttachmentChips";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ImageViewer } from "../../../../web/src/components/ImageViewer";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import type { ModelChoice } from "../../../../web/src/components/ModelPicker";
import { ConversationLine, ParticipantMessage, PersonAvatar, SharedViewer } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Button } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { WarningBanner } from "../../../../web/src/components/WarningBanner";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { AUDIENCE, cancelled, type Dir, first, NAMES, PRESETS, type Sent, SHOT, type Story, T, type Who } from "./story";
import "./round.css";

// Multiplayer, step 9: where a participant reviews one screenshot and its
// audience before sending it (issue proto-multiplayer-views).
// 1 Kentän yllä: in the message field's own box, above the text (the slot a
//   reply's quote uses); the ordinary Send sends image and caption.
// 2 Tarkistusarkki: a modal sheet with the image large, the people by name,
//   the caption and its own Send.
// The settled parts are drawn as decided: the people chip Merkki last in the
// row above the field, the blocking request docked in Kentässä, ordinary
// named messages, the rail. Each view is a production layout at a real width
// in a srcdoc iframe; the story lives on the review page and is posted to
// every frame, so a press in one moves the others.
setPersonalLanguage("fi");

const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Cfg = { who: "owner" | "guest"; dir: Dir; device: "desk" | "phone"; theme: "light" | "dark"; story: Story };
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const act = (patch: Partial<Story>) => parent.postMessage({ mpf: "act", patch }, "*");

const MODELS = Object.values(T.models).map((m) => {
  const [provider, id] = m.id.split("/");
  return { provider, id, name: m.name } as ModelChoice;
});

// The composer holds a draft as text plus attachment references. A staged
// screenshot rides as one, so the production Send works with an empty
// caption; the round draws its own review in place of the plain chip.
const STAGED: Attachment = {
  image: false,
  name: "shot",
  url: "/api/v1/attachments/00000000-0000-4000-8000-000000000000",
  source: "[shot](/api/v1/attachments/00000000-0000-4000-8000-000000000000)",
};

// ---------- The conversation ----------

function Line({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <>
      <p className="ah-mp-line" role="note" data-testid="habitat-line">
        <span className="ah-mp-line-mark" aria-hidden="true" />
        {children}
      </p>
      {action ? <div className="mpk-line-action">{action}</div> : null}
    </>
  );
}

/** The image at a readable size: production's viewer in production's modal. */
function Viewer({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(open) => !open && onClose()}>
      <Modal className="ah-modal ah-attachment-preview">
        <AriaDialog className="ah-dialog" aria-label={T.shotName} data-testid="shot-viewer">
          <ImageViewer src={src} name={T.shotName} />
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose} data-testid="viewer-close">
              {T.close}
            </ControlButton>
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function ShotButton({ src, className }: { src: string; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={T.open} title={T.open} data-testid="shot-open" onClick={() => setOpen(true)}>
        <img src={src} alt="" />
      </button>
      {open ? <Viewer src={src} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** ParticipantMessage with its image: the same article, image after text as a
 * sent attachment's thumbnail is in the owner's own messages. */
function PersonMessage({ m, me, at, onCancel }: { m: Sent; me: Who; at: string; onCancel?: () => void }) {
  const t = useText(multiplayerText);
  const own = m.who === me;
  return (
    <>
      <article className={`ah-message ah-mp-message${own ? "" : " ah-message-other-human"}`} data-testid="participant-message" data-subject={m.who}>
        <header>
          <PersonAvatar subject={m.who} name={NAMES[m.who]} />
          <strong>{own ? `${NAMES[m.who]} (${t.you})` : NAMES[m.who]}</strong>
          <span className="ah-mp-role" data-role="participant">
            {t.roles.participant}
          </span>
          <time>{at}</time>
        </header>
        <div className="ah-prose">
          {m.text ? <p className="ah-mp-text">{m.text}</p> : null}
          {m.shot ? <ShotButton src={m.shot} className="mpk-sent" /> : null}
        </div>
      </article>
      {m.state === "queued" ? (
        <div className="mps-tag-row mpk-queued" data-own={own || undefined}>
          <span className="mps-tag" data-testid="queue-tag">
            <Icon name="clock" aria-hidden="true" />
            {T.queuedTag}
          </span>
          {onCancel ? <Button data-testid="cancel-sent" size="row" variant="quiet" label={T.cancel} aria-label={T.cancelLabel} onPress={onCancel} /> : null}
        </div>
      ) : null}
    </>
  );
}

type Item = { id: string; kind?: "user" | "assistant"; content: ReactNode };

function threadItems(s: Story, cfg: Cfg): Item[] {
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  const agent = (id: string, text: string, at: string): Item => ({
    id,
    kind: "assistant",
    content: (
      <AssistantMessage streamState="complete" time={at} onCopy={noop}>
        <Markdown text={text} />
      </AssistantMessage>
    ),
  });
  const said = (id: string, who: Who, text: string, at: string): Item =>
    who === "aino" && !guest
      ? {
          id,
          kind: "user",
          content: (
            <UserMessage sourceText={text} onCopy={noop} time={at}>
              <Markdown text={text} />
            </UserMessage>
          ),
        }
      : {
          id,
          content: (
            <ParticipantMessage at={at} fact={{ message_id: id, subject: who, display_name: NAMES[who], role: (who === "aino" ? "owner" : "participant") as "participant", text }} />
          ),
        };
  const joined = (id: string, who: Who): Item => ({
    id,
    content: <ConversationLine fact={{ line_id: id, kind: "membership", event: "joined", subject: who, display_name: NAMES[who] }} />,
  });
  const items: Item[] = [
    { id: "l0", content: <Line>{T.lineStarted}</Line> },
    said("m1", "aino", T.m1, "13.40"),
    agent("r1", T.r1, "13.40"),
    joined("j1", "ville"),
    joined("j2", "eero"),
  ];
  if (s.wait !== "none") items.push(said("m2", "eero", T.mEero, "13.52"), agent("rstop", T.rStop, "13.52"));
  for (const m of s.sent) {
    if (m.state === "cancelled") {
      const mine = m.who === me;
      items.push({
        id: m.id,
        content: (
          <Line
            action={
              mine && cfg.dir === 2 && m.shot && !s.shot ? (
                <Button data-testid="reopen" size="row" variant="secondary" label={T.reopen} onPress={() => act({ shot: m.shot, field: { n: s.field.n + 1, who: me, text: m.text } })} />
              ) : undefined
            }
          >
            {mine ? T.cancelledYou : T.cancelledOther(first(m.who))}
          </Line>
        ),
      });
    } else if (m.shot || m.state === "queued") {
      items.push({ id: m.id, content: <PersonMessage m={m} me={me} at="13.55" onCancel={m.who === me && m.state === "queued" ? () => act(cancelled(s, cfg.dir, m.id)) : undefined} /> });
    } else items.push(said(m.id, m.who, m.text, "13.55"));
  }
  if (s.wait === "allow" || s.wait === "decline") {
    items.push({ id: "decision", content: <ConversationLine fact={{ line_id: "d", kind: s.wait === "allow" ? "continue" : "declined", mode: "tools", subject: "eero", display_name: first("eero") }} /> });
    if (s.wait === "allow") items.push(agent("rallow", T.rAllow, "14.03"));
  }
  if (s.sent.some((m) => m.shot && m.state === "read")) items.push(agent("rshot", T.rShot, "14.04"));
  return items;
}

// ---------- Settled parts: people chip and menu, the blocking request ----------

const PEOPLE: { who: Who; presence: "here" | "away" }[] = [
  { who: "aino", presence: "here" },
  { who: "ville", presence: "here" },
  { who: "eero", presence: "here" },
  { who: "maija", presence: "away" },
];

function People({ cfg, model }: { cfg: Cfg; model: string }) {
  const t = useText(multiplayerText);
  const me: Who = cfg.who === "guest" ? "ville" : "aino";
  const label = T.peopleLabel(PEOPLE.length, PEOPLE.filter((p) => p.presence === "here").length);
  return (
    <DialogTrigger>
      <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-bg-badge mpc-chip" data-testid="people-open" aria-label={label} title={label}>
        <Icon name="users" className="ah-bg-kind-ic" />
        <span className="ah-bg-n mpc-n">
          <span className="mpc-dot" aria-hidden="true" />
          {PEOPLE.length}
        </span>
      </ControlButton>
      <Popover placement={cfg.device === "phone" ? "top" : "top end"} offset={8} className="ah-popover mpi-popover" isNonModal>
        <AriaDialog aria-label={T.menuTitle} className="mpi-dialog-root">
          <div className="mpi-menu" data-testid="people-menu">
            <Heading slot="title" className="mpi-menu-title">
              {T.menuTitle}
            </Heading>
            <ul className="mpi-people">
              {PEOPLE.map((p) => (
                <li key={p.who} className="mpi-person">
                  <PersonAvatar subject={p.who} name={NAMES[p.who]} presence={p.presence} />
                  <span className="mpi-person-text">
                    <strong>{p.who === me ? `${NAMES[p.who]} (${T.you})` : NAMES[p.who]}</strong>
                    <span>
                      {p.who === "aino" ? T.roleOwner : t.roles.participant} · {p.presence === "here" ? T.here : T.away}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <section className="mpi-settings">
              <dl>
                <div>
                  <dt>{T.modelLabel}</dt>
                  <dd>
                    <span className="mpi-model">
                      <span className="mpi-model-name">{model}</span>
                      <span className="mpi-tag">{T.modelServer}</span>
                    </span>
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

function Dock({ cfg, story }: { cfg: Cfg; story: Story }) {
  const t = useText(multiplayerText);
  const owner = cfg.who === "owner";
  const queued = story.sent.filter((m) => m.state === "queued").length;
  const decide = (wait: "allow" | "decline") => act({ wait, sent: story.sent.map((m) => (m.state === "queued" ? { ...m, state: "read" } : m)) });
  const heading = owner ? t.waitingTitle : T.dockGuestTitle;
  return (
    <section className="mps-dock" data-who={cfg.who} data-testid="stop-state" aria-label={heading}>
      <Icon name="clock" className="mps-dock-ic" aria-hidden="true" />
      <div className="mps-dock-text">
        <strong>{heading}</strong>
        <span>
          {t.requester(first("eero"))} · {owner ? T.dockOwner : T.dockGuest}
          {owner && queued ? <span className="mps-count"> {T.queuedCount(queued)}</span> : null}
        </span>
      </div>
      {owner ? (
        <div className="mps-dock-actions">
          <Button data-testid="waiting-allow-all" size="row" label={t.allowAll} onPress={() => decide("allow")} />
          <Button data-testid="waiting-approve-each" size="row" variant="secondary" label={t.approveEach} onPress={() => decide("allow")} />
          <Button data-testid="waiting-decline" size="row" variant="quiet" label={t.decline} onPress={() => decide("decline")} />
        </div>
      ) : null}
    </section>
  );
}

// ---------- The two reviews ----------

type Review = {
  shot: string;
  reads: boolean;
  model: string;
  text: string;
  onText: (text: string) => void;
  onRemove: () => void;
  onSend: () => void;
  onSendText: () => void;
};

function Changed({ r }: { r: Review }) {
  return (
    <WarningBanner
      data-testid="model-changed"
      tone="warning"
      title={T.changedTitle}
      actions={r.text.trim() ? <Button data-testid="send-text-only" size="row" variant="secondary" label={T.sendTextOnly} onPress={r.onSendText} /> : undefined}
    >
      {T.changedText(r.model)}
    </WarningBanner>
  );
}

/** Direction 1: the first row of the field's box. */
function InField({ r }: { r: Review }) {
  const [large, setLarge] = useState(false);
  return (
    <section className="mpk-infield" data-testid="review-inline" aria-label={T.reviewTitle}>
      <ShotButton src={r.shot} className="mpk-infield-shot" />
      <div className="mpk-infield-facts">
        {r.reads ? (
          <>
            <p>
              <Icon name="users" aria-hidden="true" />
              <span>
                {T.seenBy}: <strong>{T.seenByNames}</strong> {T.alsoLaterShort}
              </span>
            </p>
            <p>
              <Icon name="spark" aria-hidden="true" />
              <span>
                {T.readBy}: <strong>{r.model}</strong>, {T.serverModel}
              </span>
            </p>
          </>
        ) : (
          <Changed r={r} />
        )}
        <Button data-testid="shot-enlarge" size="row" variant="secondary" label={T.enlarge} onPress={() => setLarge(true)} />
      </div>
      <ControlButton className="mpk-infield-remove" size="inline" variant="quiet" presentation="icon" aria-label={T.removeLabel} data-testid="shot-remove" onPress={r.onRemove}>
        <Icon name="cross" />
      </ControlButton>
      {large ? <Viewer src={r.shot} onClose={() => setLarge(false)} /> : null}
    </section>
  );
}

/** Direction 2: a sheet over the conversation. Leaving it takes the image
 * away and keeps the caption in the field. */
function Sheet({ r }: { r: Review }) {
  const id = useId();
  return (
    <ModalOverlay className="ah-overlay mpk-overlay" isOpen onOpenChange={(open) => !open && r.onRemove()}>
      <Modal className="ah-modal mpk-sheet">
        <AriaDialog className="ah-dialog" aria-label={T.reviewTitle} data-testid="review-sheet">
          <Heading slot="title" className="mpk-sheet-title">
            {T.reviewTitle}
          </Heading>
          <div className="mpk-sheet-body">
            <div className="mpk-sheet-image">
              <ImageViewer src={r.shot} name={T.shotName} />
            </div>
            <div className="mpk-sheet-side">
              {r.reads ? (
                <>
                  <section aria-labelledby={`${id}-seen`}>
                    <h3 id={`${id}-seen`}>{T.seenBy}</h3>
                    <ul className="mpk-audience">
                      {AUDIENCE.map((who) => (
                        <li key={who}>
                          <PersonAvatar subject={who} name={NAMES[who]} />
                          {NAMES[who]}
                        </li>
                      ))}
                    </ul>
                    <p>{T.alsoLater}</p>
                  </section>
                  <section aria-labelledby={`${id}-read`}>
                    <h3 id={`${id}-read`}>{T.readBy}</h3>
                    <p className="mpk-model">
                      <strong>{r.model}</strong>, {T.serverModel}
                    </p>
                  </section>
                </>
              ) : (
                <Changed r={r} />
              )}
              <label className="mpk-caption">
                {T.caption}
                <textarea
                  rows={3}
                  value={r.text}
                  placeholder={T.captionPlaceholder}
                  data-testid="sheet-caption"
                  onChange={(e) => r.onText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    if (r.reads) r.onSend();
                  }}
                />
              </label>
            </div>
          </div>
          <div className="ah-dialog-actions mpk-sheet-actions">
            <ControlButton size="page" variant="secondary" data-testid="sheet-cancel" onPress={r.onRemove}>
              {T.cancelReview}
            </ControlButton>
            {r.reads ? <Button size="page" label={T.send} data-testid="sheet-send" onPress={r.onSend} /> : null}
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** The affordance in the composer's own tool row, where the owner's paperclip
 * is. Production would render it there; the round places it by portal. */
function AddButton({ onAdd }: { onAdd: () => void }) {
  const [row, setRow] = useState<Element | null>(null);
  useLayoutEffect(() => setRow(document.querySelector(".ah-composer .ah-crow-lz")), []);
  return row
    ? createPortal(
        <ControlButton size="inline" className="ah-crow-btn mpk-add" aria-label={T.addLabel} data-testid="shot-add" onPress={onAdd}>
          <Icon name="image" />
          <span className="ah-crow-lbl">{T.add}</span>
        </ControlButton>,
        row,
      )
    : null;
}

// ---------- One frame ----------

function Rail({ cfg, story }: { cfg: Cfg; story: Story }) {
  const status = useText(statusText);
  const id = useId();
  const owner = cfg.who === "owner";
  const waits = story.wait === "pending";
  const row = {
    agentId: "mp-varaus",
    href: "/c/mp-varaus",
    title: T.conversation,
    workspaceId: T.workspace,
    workspaceName: T.workspace,
    changedAt: REAL_NOW - 120_000,
    activity: waits ? "waiting" : "idle",
    activityLabel: waits ? (owner ? T.waitingOwner : T.waitingGuest) : "",
    attentionLabel: waits && owner ? T.waitingOwner : undefined,
    controlLabel: "",
    detail: owner ? "" : T.ownerOf(NAMES.aino),
    selected: true,
  } as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: owner ? NAMES.aino : NAMES.ville, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-labelledby={id}>
          <h2 className="ah-rail-section-head" id={id}>
            {owner ? T.workspace : mpt.sharedWithYou}
          </h2>
          <ul>
            <AgentNavItem {...row} now={REAL_NOW} />
          </ul>
        </section>
      }
    >
      {owner ? <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} /> : null}
    </WorkspaceRail>
  );
}

function FrameApp({ cfg }: { cfg: Cfg }) {
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  const [story, setStory] = useState(cfg.story);
  const latest = useRef(story);
  const [draft, setDraft] = useState(story.field.who === me ? story.field.text : "");
  const model = story.reads ? T.models.yes : T.models.no;
  const waits = story.wait === "pending";
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf !== "story") return;
      const next = e.data.story as Story;
      if (next.field.n !== latest.current.field.n && (next.field.who === me || e.data.fresh)) setDraft(next.field.who === me ? next.field.text : "");
      latest.current = next;
      setStory(next);
    };
    window.addEventListener("message", on);
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
    return () => window.removeEventListener("message", on);
  }, [me]);
  // Each moment is shown at its newest message, as a person following it sees it.
  useLayoutEffect(() => {
    const end = () => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ah-conversation-stream, .ah-conversation-stream *")))
        if (el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== "visible") el.scrollTop = el.scrollHeight;
    };
    const id = requestAnimationFrame(end);
    const later = setTimeout(end, 120);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(later);
    };
  }, [story]);

  const add = useCallback((src: string) => {
    if (latest.current.reads) act({ shot: src, refused: false });
    else act({ refused: true });
    // The caption is written next. A sheet takes the focus itself.
    if (cfg.dir === 1 || !latest.current.reads) requestAnimationFrame(() => document.querySelector<HTMLElement>(".ah-cbox-field")?.focus());
  }, [cfg.dir]);
  // An image pasted into the participant's field; ordinary text pastes as before.
  useEffect(() => {
    if (!guest) return;
    const paste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => /^image\/(png|jpeg)$/.test(f.type));
      if (!file) return;
      e.preventDefault();
      const reader = new FileReader();
      reader.onload = () => add(String(reader.result));
      reader.readAsDataURL(file);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [guest, add]);

  const send = (whole: string, withShot = true) => {
    const text = splitAttachments(whole).text.trim();
    const shot = withShot && guest ? (story.shot ?? undefined) : undefined;
    if (!text && !shot) return;
    if (shot && !story.reads) return;
    act({
      shot: guest ? null : story.shot,
      refused: false,
      field: { n: story.field.n + 1, who: me, text: "" },
      sent: [...story.sent, { id: `s${story.sent.length}-${me}`, who: me, text, shot, state: waits ? "queued" : "read" }],
    });
  };
  const review: Review | null =
    guest && story.shot
      ? {
          shot: story.shot,
          reads: story.reads,
          model: model.name,
          text: draft,
          onText: setDraft,
          onRemove: () => act({ shot: null }),
          onSend: () => send(draft),
          onSendText: () => send(draft, false),
        }
      : null;
  const inline = cfg.dir === 1 ? review : null;
  const onSend = (text?: string) => send(text ?? draft);
  const phone = cfg.device === "phone";

  return (
    <MemoryRouter initialEntries={["/c/mp-varaus"]}>
      <StatusBellProvider items={[]}>
        <div className="mpi-frame" data-who={cfg.who} data-dir={cfg.dir} data-device={cfg.device}>
          <AppShell
            mobileTitle={T.conversation}
            rail={<Rail cfg={cfg} story={story} />}
            main={
              <ConversationFrame>
                <AgentHeader
                  title={T.conversation}
                  workspaceLabel={guest ? T.ownerOf(first("aino")) : T.workspace}
                  workspaceHref={guest ? "/shared" : `/workspaces/${T.workspace}`}
                  activityLabel={waits && !phone ? (guest ? T.waitingGuest : T.waitingOwner) : ""}
                  activityKind="neutral"
                  activityAnimated={false}
                  controlLabel=""
                  detailsExpanded={false}
                  onToggleDetails={noop}
                  settings={{ model: model.name }}
                  guideControl={
                    <span className="mpi-mark">
                      <Icon name="users" aria-hidden="true" />
                      <span className="mpi-mark-text">{T.mpMark}</span>
                    </span>
                  }
                />
                <ConversationStream>
                  <SharedViewer.Provider value={guest ? { subject: "ville", owner: NAMES.aino, share: "s-proto", agentId: "mp-varaus", revision: "1" } : undefined}>
                    <ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={threadItems(story, cfg)} />
                  </SharedViewer.Provider>
                </ConversationStream>
                <Composer
                  value={inline ? joinAttachments(draft, [STAGED]) : draft}
                  onChange={(value) => setDraft(splitAttachments(value).text)}
                  activity="idle"
                  selectedWorkingMode={guest ? "follow_up" : "steer"}
                  onModeChange={noop}
                  onSendNow={onSend}
                  onSteer={onSend}
                  onFollowUp={onSend}
                  availability={inline && !inline.reads ? { state: "disabled", reason: T.blockedReason } : undefined}
                  editorAvailability={{ state: "enabled" }}
                  suppressAvailabilityReason
                  idlePlaceholder={inline ? T.captionPlaceholder : guest ? (phone ? T.phonePlaceholder : T.placeholder) : mpt.placeholder}
                  beforeField={
                    <>
                      {waits ? <Dock cfg={cfg} story={story} /> : null}
                      {guest && story.refused ? (
                        <WarningBanner data-testid="shot-refused" tone="neutral" title={T.refusedTitle}>
                          {T.refusedText(model.name)}
                        </WarningBanner>
                      ) : null}
                      <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel}>
                        <span className="mpv-row-end">
                          <People cfg={cfg} model={model.name} />
                        </span>
                      </section>
                    </>
                  }
                  fieldQuote={inline ? <InField r={inline} /> : undefined}
                  modelPicker={<ModelChip compact model={model.id} models={MODELS} />}
                />
                {guest ? <AddButton onAdd={() => add(SHOT)} /> : null}
                {cfg.dir === 2 && review ? <Sheet r={review} /> : null}
              </ConversationFrame>
            }
          />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = "";
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll("style"))
      .map((s) => s.textContent)
      .join("\n");
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  }
  return SRC.replace("__THEME__", theme);
}

const SIZE = { desk: { w: 1180, h: 760 }, phone: { w: 390, h: 780 } };

function Frame({ cfg, label, testId }: { cfg: Cfg; label: string; testId: string }) {
  const size = SIZE[cfg.device];
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  // The frame keeps its first name: later story changes arrive as messages.
  const [name] = useState(() => `mpf:${JSON.stringify(cfg)}`);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  return (
    <figure className="mf-figure" data-device={cfg.device} data-testid={testId}>
      <figcaption>{label}</figcaption>
      <div className="mf-box" ref={box} style={{ height: size.h * scale, maxWidth: size.w }}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{ transform: `scale(${scale})` }} /> : null}
      </div>
    </figure>
  );
}

// The chosen moment stays when the direction changes, so the two are compared
// in the same situation.
let chosen = Math.max(0, PRESETS.findIndex((p) => p.id === (new URLSearchParams(location.search).get("s") ?? "tarkistus")));

function ReviewApp({ v }: { v: number }) {
  const dir = (v + 1) as Dir;
  const [theme] = useState(() => initialTheme(["light", "dark"]) as "light" | "dark");
  const [step, setStep] = useState(chosen);
  const [initial] = useState(() => PRESETS[chosen].make(dir));
  const story = useRef(initial);
  const [ready, setReady] = useState<Set<string>>(new Set());
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = "fi";
  }, [theme]);
  const broadcast = (next: Story, fresh = false) => {
    story.current = next;
    for (const f of Array.from(document.querySelectorAll<HTMLIFrameElement>(".mf-box iframe"))) f.contentWindow?.postMessage({ mpf: "story", story: next, fresh }, "*");
  };
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf === "ready") setReady((s) => new Set(s).add(String(e.data.name)));
      if (e.data?.mpf === "act") broadcast({ ...story.current, ...(e.data.patch as Partial<Story>) });
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  const go = (i: number) => {
    chosen = i;
    setStep(i);
    const next = PRESETS[i].make(dir);
    broadcast({ ...next, field: { ...next.field, n: story.current.field.n + 1 } }, true);
  };
  const frames = (["guest", "owner"] as const).flatMap((who) =>
    (["desk", "phone"] as const).map((device) => ({
      id: `f-${who}-${device}`,
      label: `${who === "guest" ? T.guestSide : T.ownerSide} · ${T[device]}`,
      cfg: { who, dir, device, theme, story: initial } as Cfg,
    })),
  );
  return (
    <div className="ra-review" data-frames-ready={ready.size >= frames.length || undefined}>
      <header className="ra-bar">
        <strong className="ra-title">{T.title}</strong>
        <ol className="ra-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === v || undefined}>
              <strong>{T.directions[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <span className="ra-group" role="group" aria-label={T.stepLabel}>
            {T.stepLabel}{" "}
            <span className="ra-views">
              {PRESETS.map((p, i) => (
                <button key={p.id} type="button" data-testid={`st-${p.id}`} aria-pressed={i === step} onClick={() => go(i)}>
                  {p.label}
                </button>
              ))}
            </span>
          </span>
          <label>
            {T.theme}{" "}
            <select
              data-testid="rq-theme"
              value={theme}
              onChange={(e) => {
                const p = new URLSearchParams(location.search);
                p.set("theme", e.target.value);
                p.set("v", String(v + 1));
                p.set("s", PRESETS[step].id);
                location.search = p.toString();
              }}
            >
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="ra-step" data-testid="step-note">
          {PRESETS[step].note}
        </p>
      </header>
      <main className="mf-page mpk-grid">
        {frames.map((f) => (
          <Frame key={f.id} cfg={f.cfg} label={f.label} testId={f.id} />
        ))}
      </main>
    </div>
  );
}

// ---------- Host stand-in: only what the production shell asks for ----------

const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path === "/api/v1/server") return json({ schema_version: 1, name: "Habitat", administrator: false, version: "0.0.0-proto" });
  return new Response("", { status: 404 });
};

const root = createRoot(document.getElementById("root")!);
if (FRAME) {
  // Ville's two frames mirror each other: the one not in use must not take
  // the focus from the one being typed in, nor scroll the review page.
  let inUse = false;
  for (const type of ["pointerdown", "focusin"]) window.addEventListener(type, () => (inUse = true), true);
  window.addEventListener("blur", () => (inUse = false));
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options) {
    if (!inUse) return;
    focus.call(this, { ...options, preventScroll: true });
  };
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = "fi";
  root.render(<FrameApp cfg={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.directions.map((_, v) => () => <ReviewApp key={v} v={v} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(T.directions.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
  T.directions.forEach((n, i) => {
    const button = document.createElement("button");
    button.className = "proto-picker-item";
    button.textContent = n;
    if (i === startAt) {
      button.setAttribute("data-active", "");
      button.setAttribute("aria-current", "true");
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function("stage", "variants", pickerSource)(stageSink, variants);
}
