import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  Composer,
  ConversationFrame,
  ConversationStream,
  ConversationTimeline,
  InlineNotice,
  PermissionQuestion,
} from "../components";
import { ThinkingRow } from "../components/AgentTurn";
import { ControlButton } from "../components/ControlElements";
import {
  AssistantMessage,
  ToolRow,
  UserMessage,
} from "../components/Conversation";
import { Markdown } from "../components/Markdown";
import { useLanguage, useText } from "../i18n";
import { antigravityText } from "../text/antigravityConversation";
import {
  type ACPBlock,
  type ACPSession,
  type ACPView,
  acpHref,
  acpProblemCode,
  acpView,
  controlACP,
  listACP,
  openACP,
  watchACP,
} from "./antigravity";
import { settingsHref } from "./settingsRoute";
import { useConversationDraft, useDraftValue } from "./useConversationDraft";
import "./AntigravityConversation.css";

export function ACPConversationList({ workspace }: { workspace: string }) {
  const t = useText(antigravityText);
  const language = useLanguage();
  const [sessions, setSessions] = useState<ACPSession[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void listACP(controller.signal).then(setSessions, () => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, []);
  const here = sessions?.filter((s) => s.workspace_id === workspace);
  if (!here?.length && !failed) return null;
  return (
    <section aria-label={t.list} data-testid="acp-conversation-list">
      <h2>{t.list}</h2>
      {failed ? (
        <p>{t.errors.acp_unavailable}</p>
      ) : (
        <ul>
          {here?.map((s) => (
            <li key={s.id}>
              <Link to={acpHref(workspace, s.id)}>
                {new Intl.DateTimeFormat(language, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(s.created_at))}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ACPErrorText({
  code,
  fallback,
  onOpenSettings,
}: {
  code: string;
  fallback?: "create" | "send";
  onOpenSettings?: () => void;
}) {
  const t = useText(antigravityText);
  if (code === "acp_signed_out") {
    return (
      <>
        {t.errors.acp_signed_out}{" "}
        <Link
          to={settingsHref("tekoaly", "antigravity")}
          data-testid="acp-sign-in-settings"
          onClick={onOpenSettings}
        >
          {t.signInSettings}
        </Link>
      </>
    );
  }
  return (
    t.errors[code as keyof typeof t.errors] ??
    (fallback === "create"
      ? t.createUnknown
      : fallback === "send"
        ? t.sendUnknown
        : t.errors.acp_unavailable)
  );
}

function ACPTool({ block }: { block: ACPBlock }) {
  const t = useText(antigravityText);
  const [open, setOpen] = useState(false);
  return (
    <ToolRow
      name={block.title || t.tool}
      state={
        block.status === "completed" ? "succeeded" : (block.status ?? "pending")
      }
      statusLabel={
        block.status === "completed"
          ? t.toolDone
          : block.status === "failed"
            ? t.toolFailed
            : block.status === "in_progress"
              ? t.toolWorking
              : t.toolPending
      }
      targetText={block.detail}
      expanded={open}
      onToggle={() => setOpen((o) => !o)}
    >
      {block.detail ? <pre>{block.detail}</pre> : null}
      {block.text ? <pre>{block.text}</pre> : null}
    </ToolRow>
  );
}

export function AntigravityConversation({
  id,
  workspace,
  workspaceName,
  csrf,
  identity,
}: {
  id: string;
  workspace: string;
  workspaceName: string;
  csrf?: string;
  identity: string;
}) {
  const t = useText(antigravityText);
  const draft = useConversationDraft(identity, workspace, `agy:${id}`);
  const value = useDraftValue(draft, (value) => value);
  const [view, setView] = useState<ACPView>();
  const [run, setRun] = useState(0);
  const [opening, setOpening] = useState(true);
  const [offline, setOffline] = useState(false);
  const [problem, setProblem] = useState("");
  const [sendUnknown, setSendUnknown] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const openRequest = useRef<
    { key: string; promise: Promise<ACPSession> } | undefined
  >(undefined);
  const stream = useRef<HTMLElement>(null);
  const following = useRef(true);
  useEffect(() => {
    if (!csrf) {
      setOffline(true);
      setOpening(false);
      return;
    }
    let live = true;
    let source: EventSource | undefined;
    const key = `${workspace}:${id}:${csrf}:${run}`;
    if (openRequest.current?.key !== key)
      openRequest.current = { key, promise: openACP(workspace, csrf, id) };
    const onError = () => {
      if (!live) return;
      setOffline(true);
    };
    setOpening(true);
    void openRequest.current.promise.then(
      () => {
        if (!live) return;
        source = watchACP(id);
        source.onmessage = (event) => {
          if (!live) return;
          try {
            const parsed: unknown = JSON.parse(event.data);
            if (!acpView(parsed)) {
              source?.close();
              onError();
              return;
            }
            setView(parsed);
            if (parsed.state === "closed" || parsed.state === "interrupted")
              source?.close();
            setOpening(false);
            setOffline(false);
          } catch {
            source?.close();
            onError();
          }
        };
        source.onerror = () => {
          onError();
          setOpening(false);
        };
      },
      (error) => {
        if (!live) return;
        setProblem(acpProblemCode(error));
        setOpening(false);
        setOffline(true);
      },
    );
    return () => {
      live = false;
      source?.close();
    };
  }, [workspace, id, csrf, run]);
  useLayoutEffect(() => {
    if (following.current && stream.current && view)
      stream.current.scrollTop = stream.current.scrollHeight;
  }, [view]);

  const active =
    view?.state === "working" ||
    view?.state === "waiting" ||
    view?.state === "cancelling";
  const ready =
    view?.state === "idle" &&
    !opening &&
    !offline &&
    !busy &&
    !sendUnknown &&
    problem !== "acp_stale_view" &&
    !!csrf;
  const ended = view?.state === "closed" || view?.state === "interrupted";
  const status = opening
    ? t.opening
    : view?.state === "waiting"
      ? t.waiting
      : view?.state === "cancelling"
        ? t.cancelling
        : active
          ? t.working
          : ready
            ? t.idle
            : undefined;
  const write = async (
    action: Parameters<typeof controlACP>[2],
    body: object,
    accepted?: () => void,
  ) => {
    if (!csrf || offline || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setProblem("");
    try {
      await controlACP(id, csrf, action, body);
      accepted?.();
    } catch (error) {
      const code = acpProblemCode(error);
      if (action === "prompt" && code === "uncertain") setSendUnknown(true);
      else setProblem(code);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const stop = () => {
    if (view?.turn) void write("cancel", { turn: view.turn });
  };
  const send = (message = draft.get()) => {
    if (!view || !ready || !message.trim()) return;
    void write(
      "prompt",
      { message, command_id: crypto.randomUUID(), instance: view.instance },
      () => {
        if (draft.get() === message) draft.change("");
      },
    );
  };
  const reload = () => {
    setProblem("");
    setSendUnknown(false);
    setOpening(true);
    setRun((i) => i + 1);
  };
  const question = view?.permission;
  const accept =
    [
      view?.images ? "image/png,image/jpeg,image/gif,image/webp" : "",
      view?.text_files ? "text/plain,.md,.txt" : "",
    ]
      .filter(Boolean)
      .join(",") || null;
  const copy = (text: string) => () => {
    void navigator.clipboard?.writeText(text).catch(() => {});
  };
  const blockContent = (block: ACPBlock, last: boolean) => {
    const text = block.text ?? "";
    switch (block.kind) {
      case "user":
        return <UserMessage sourceText={text} onCopy={copy(text)} />;
      case "assistant":
        return (
          <AssistantMessage
            onCopy={copy(text)}
            streamState={
              last && active
                ? "streaming"
                : last && view?.state === "interrupted"
                  ? "interrupted"
                  : undefined
            }
          >
            <Markdown text={text} />
          </AssistantMessage>
        );
      case "thinking":
        return <ThinkingRow text={text} />;
      case "tool":
        return <ACPTool block={block} />;
    }
  };
  return (
    <ConversationFrame view="antigravity">
      <header
        className="ah-agent-header ah-acp-header"
        data-testid="antigravity-conversation"
        data-activity="unknown"
      >
        <Link to={`/workspaces/${workspace}`} aria-label={t.back}>
          {workspaceName}
        </Link>
        <strong>{t.title}</strong>
        {status ? <span role="status">{status}</span> : null}
      </header>
      <ConversationStream
        streamRef={stream}
        onScroll={() => {
          const el = stream.current;
          if (el)
            following.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 96;
        }}
      >
        {view?.truncated ? <InlineNotice title={t.historyLimited} /> : null}
        <ConversationTimeline
          state={
            view
              ? view.blocks.length
                ? "ready"
                : "empty"
              : opening
                ? "loading"
                : "unavailable"
          }
          suppressProblem
          onJumpToLatest={() => {
            following.current = true;
            if (stream.current)
              stream.current.scrollTop = stream.current.scrollHeight;
          }}
          items={
            view?.blocks.map((b, i) => ({
              id: String(b.key),
              kind: b.kind,
              content: blockContent(b, i === view.blocks.length - 1),
            })) ?? []
          }
        />
      </ConversationStream>
      <div className="ah-composer-stack">
        {view?.problem || problem || offline || sendUnknown ? (
          <p className="ah-acp-notice" role="status">
            {sendUnknown ? (
              t.sendUnknown
            ) : problem || view?.problem ? (
              <ACPErrorText code={problem || view?.problem || ""} />
            ) : (
              t.offline
            )}
          </p>
        ) : null}
        {(ended || offline || sendUnknown || problem === "acp_stale_view") &&
        csrf &&
        !opening ? (
          <ControlButton
            variant="secondary"
            size="row"
            data-testid="acp-reload"
            onPress={reload}
          >
            {t.openAgain}
          </ControlButton>
        ) : null}
        {question && !ended ? (
          <PermissionQuestion
            requestId={question.token}
            available={!!csrf && !offline && !busy}
            permission={{
              action: question.title || t.tool,
              consequence: question.allow ? t.approval : t.approvalUnavailable,
              call: {
                area: t.title,
                tool: question.title,
                arguments: question.detail,
              },
            }}
            allowLabel={t.allowOnce}
            allowDisabled={!question.allow}
            showArguments
            onAnswer={(decision) =>
              void write("permission", { token: question.token, decision })
            }
            onStop={stop}
            stopDisabled={!csrf || offline || busy}
          />
        ) : (
          <Composer
            value={value}
            onChange={draft.change}
            csrf={csrf}
            attachmentAccept={accept}
            activity={active ? "working" : "idle"}
            allowQueue={false}
            selectedWorkingMode="follow_up"
            availability={
              ready
                ? { state: "enabled" }
                : { state: "disabled", reason: status ?? t.offline }
            }
            editorAvailability={{ state: "enabled" }}
            suppressAvailabilityReason
            onSendNow={send}
            onSteer={() => {}}
            onFollowUp={() => {}}
            onModeChange={() => {}}
            onInterrupt={active && !offline ? stop : undefined}
            stopState={view?.state === "cancelling" ? "pending" : undefined}
            modelPicker={
              view?.settings.length ? (
                <div className="ah-acp-settings">
                  {view.settings.map((setting) => (
                    <label key={setting.id}>
                      {setting.category === "model" ? t.model : t.thinking}
                      <select
                        data-testid={`acp-choice-${setting.category}`}
                        value={setting.current}
                        disabled={!ready}
                        onChange={(e) =>
                          void write("config", {
                            id: setting.id,
                            instance: view.instance,
                            value: e.currentTarget.value,
                          })
                        }
                      >
                        {setting.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              ) : undefined
            }
          />
        )}
      </div>
    </ConversationFrame>
  );
}
