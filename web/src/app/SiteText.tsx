import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { OnboardingFrame } from "../components/OnboardingFrame";
import { TextArea } from "../components/Primitives";
import {
  SiteTextBody,
  SiteTextCard,
  SiteTextReadOnly,
} from "../components/SiteText";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { colon } from "../i18n/facts";
import { onboardingSettingsText } from "../text/onboardingSettings";
import { siteTextCopy } from "../text/siteText";
import { useSession } from "./accountPreferences";
import {
  maxSiteTextBytes,
  readSiteText,
  type SiteTextView,
  writeSiteText,
} from "./siteText";

export function useSiteTextEditor(
  enabled: boolean,
  identity?: string,
  csrf?: string,
) {
  const [loaded, setLoaded] = useState<{ csrf: string; view: SiteTextView }>();
  const base =
    loaded?.csrf === csrf && loaded?.view.web_identity_id === identity
      ? loaded?.view
      : undefined;
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<
    | "loading"
    | "ready"
    | "read-error"
    | "saving"
    | "saved"
    | "conflict"
    | "uncertain"
  >("loading");
  const [retry, setRetry] = useState(0);
  const session = useRef<AbortSignal>(undefined);
  const locked = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an explicit reload starts a fresh read of the same session
  useEffect(() => {
    if (!enabled || !identity || !csrf) return;
    const controller = new AbortController();
    const signal = controller.signal;
    session.current = signal;
    locked.current = false;
    setStatus("loading");
    void readSiteText(identity, true, signal)
      .then((view) => {
        if (signal.aborted) return;
        setLoaded({ csrf, view });
        setDraft(view.text);
        setStatus("ready");
      })
      .catch(() => {
        if (!signal.aborted) setStatus("read-error");
      });
    return () => controller.abort();
  }, [enabled, identity, csrf, retry]);
  const tooLong =
    new TextEncoder().encode(draft.trim()).length > maxSiteTextBytes;
  const canEdit = !!base && (status === "ready" || status === "saved");
  const canSave = canEdit && !tooLong && draft.trim() !== base?.text;
  const save = async () => {
    const signal = session.current;
    if (
      !canSave ||
      locked.current ||
      !signal ||
      signal.aborted ||
      !base ||
      !csrf
    )
      return;
    locked.current = true;
    setStatus("saving");
    const result = await writeSiteText(base, csrf, draft.trim());
    if (signal.aborted) return;
    locked.current = false;
    if (result.kind === "declined") {
      setDraft(base.text);
      setStatus("ready");
    } else if (result.kind === "saved") {
      setLoaded({ csrf, view: result.view });
      setDraft(result.view.text);
      setStatus("saved");
    } else setStatus(result.kind === "conflict" ? "conflict" : "uncertain");
  };
  return {
    published: base?.text,
    draft,
    setDraft,
    status,
    tooLong,
    save,
    canEdit,
    canSave,
    reload: () => setRetry((n) => n + 1),
  };
}

export function SiteTextEditor({
  editor,
}: {
  editor: ReturnType<typeof useSiteTextEditor>;
}) {
  const t = useText(siteTextCopy);
  const { status, draft, setDraft, tooLong, canEdit, canSave, save, reload } =
    editor;
  const problem =
    status === "read-error"
      ? t.unavailable
      : status === "conflict"
        ? t.saveConflict
        : status === "uncertain"
          ? t.saveFailed
          : undefined;
  return (
    <div className="ob-site-details" data-testid="site-text-editor">
      <p className="ob-effect">
        <strong>{t.preview}</strong>
        {colon()}
        {t.effect}
      </p>
      <p className="ob-muted">{t.reach}</p>
      <strong className="ob-lbl">{t.order}</strong>
      <ol className="ob-site-order" data-testid="site-text-agent-order">
        <li>{t.habitat}</li>
        <li>
          <strong>{t.title}</strong>
        </li>
        <li>{t.personal}</li>
        <li>{t.project}</li>
      </ol>
      {status === "loading" ? (
        <p role="status">{t.loading}</p>
      ) : (
        <>
          <TextArea
            data-testid="site-text-field"
            label={t.editor}
            value={draft}
            onChange={setDraft}
            rows={6}
            availability={
              canEdit
                ? undefined
                : { state: "read_only", reason: problem ?? t.saving }
            }
            hint={t.clearHint}
          />
          {tooLong && <p role="alert">{t.tooLong}</p>}
          <Surface
            pad="card"
            className="s-card ob-site-details"
            data-testid="site-text-person-preview"
          >
            <strong>{t.title}</strong>
            {draft.trim() ? (
              <>
                <p className="s-desc">{t.introduction}</p>
                <SiteTextBody text={draft.trim()} />
                <p className="s-desc">{t.acknowledge}</p>
              </>
            ) : (
              <p className="s-desc">{t.previewEmpty}</p>
            )}
          </Surface>
          <p className="s-desc">{t.limit}</p>
          <div className="ob-save">
            <ControlButton
              variant="primary"
              size="row"
              data-testid="site-text-save"
              isDisabled={!canSave}
              onPress={() => void save()}
            >
              {t.save}
            </ControlButton>
            <span
              role="status"
              data-testid="site-text-status"
              data-state={status}
            >
              {status === "saving"
                ? t.saving
                : status === "saved"
                  ? t.saved
                  : null}
            </span>
          </div>
          {problem && (
            <>
              <p role="alert">{problem}</p>
              <ControlButton
                size="row"
                data-testid="site-text-reload"
                onPress={reload}
              >
                {status === "read-error" ? t.reload : t.discardAndReload}
              </ControlButton>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function SiteTextOnboarding({
  initial,
  csrf,
  onDone,
}: {
  initial: SiteTextView;
  csrf: string;
  onDone: () => void;
}) {
  const t = useText(siteTextCopy);
  const frame = useText(onboardingSettingsText);
  const [view, setView] = useState(initial);
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<"conflict" | "failed">();
  const locked = useRef(false);
  const acknowledge = async () => {
    if (!read || locked.current) return;
    locked.current = true;
    setBusy(true);
    setProblem(undefined);
    const result = await writeSiteText(view, csrf);
    if (result.kind === "saved") return onDone();
    if (result.kind === "conflict") {
      try {
        const next = await readSiteText(view.web_identity_id);
        if (!next.text || next.acknowledged_at) return onDone();
        setView(next);
        setRead(false);
        setProblem("conflict");
      } catch {
        setProblem("failed");
      }
    } else setProblem("failed");
    setBusy(false);
    locked.current = false;
  };
  return (
    <OnboardingFrame step="site-text">
      <SiteTextCard
        text={view.text}
        read={read}
        onRead={setRead}
        problem={
          problem === "failed"
            ? t.ackFailed
            : problem === "conflict"
              ? t.ackConflict
              : undefined
        }
        action={
          <ControlButton
            variant="primary"
            size="page"
            data-testid="site-text-continue"
            isDisabled={!read || busy}
            onPress={() => void acknowledge()}
          >
            {frame.continue}
          </ControlButton>
        }
      />
    </OnboardingFrame>
  );
}

export function AccountSiteText() {
  const { identity, csrf } = useSession();
  const [view, setView] = useState<{ csrf: string; data: SiteTextView }>();
  useEffect(() => {
    if (!identity || !csrf) return;
    const controller = new AbortController();
    void readSiteText(identity, false, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setView({ csrf, data });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [identity, csrf]);
  if (
    !view ||
    view.csrf !== csrf ||
    view.data.web_identity_id !== identity ||
    !view.data.text
  )
    return null;
  return (
    <SiteTextReadOnly
      text={view.data.text}
      acknowledgedAt={view.data.acknowledged_at}
    />
  );
}
