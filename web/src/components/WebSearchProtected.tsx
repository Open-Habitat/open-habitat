import { useCallback, useEffect, useRef, useState } from "react";
import {
  ProtectedError,
  type ProtectedState,
  protectedSearch,
} from "../app/webSearchProtected";
import { useText } from "../i18n";
import { microsoftCliText } from "../text/microsoftCli";
import { webSearchProtectedText } from "../text/webSearchProtected";
import { ControlButton } from "./ControlElements";
import { Modalish } from "./GuideParts";
import { MicrosoftCliConfirm } from "./MicrosoftCliConfirm";
import "./Integrations.css";
import "./MessagingSettings.css";

const keyShape = /^[A-Za-z0-9_-]{16,256}$/;
const sentinel = "OH_SENTINEL_brave_search_not_a_key";

/** The key dialog: write-only, nothing in it is ever filled from the host. */
function KeyDialog({
  replacesHome,
  onSave,
  onClose,
}: {
  replacesHome: boolean;
  /** Resolves with a failure to show, or undefined when saved. */
  onSave: (key: string) => Promise<string | undefined>;
  onClose: () => void;
}) {
  const t = useText(webSearchProtectedText);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const trimmed = key.trim();
  const valid = keyShape.test(trimmed) && trimmed !== sentinel;
  const wrong = key.length > 0 && !valid;
  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setFailed("");
    const why = await onSave(trimmed);
    setBusy(false);
    if (why) setFailed(why);
    else onClose();
  };
  return (
    <Modalish
      testId="search-protected-dialog"
      title={t.dialogTitle}
      dismissable={!busy}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p className="s-desc">{t.dialogIntro}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {replacesHome ? (
          <p className="s-desc" data-testid="search-protected-replaces">
            {t.replaces}
          </p>
        ) : null}
        <label className="s-field">
          {t.keyLabel}
          <input
            data-testid="search-protected-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            maxLength={256}
            value={key}
            aria-invalid={wrong || undefined}
            onChange={(event) => {
              setKey(event.target.value);
              setFailed("");
            }}
          />
        </label>
        {wrong ? (
          <p className="s-desc s-bad" role="alert">
            {t.notKey}
          </p>
        ) : null}
        <div className="s-actions">
          {busy ? null : (
            <ControlButton size="row" variant="quiet" onPress={onClose}>
              {t.cancel}
            </ControlButton>
          )}
          <ControlButton
            data-testid="search-protected-save"
            size="row"
            variant="primary"
            type="submit"
            isDisabled={busy || !valid}
          >
            {busy ? t.saving : t.save}
          </ControlButton>
        </div>
      </form>
      {failed ? (
        <p
          className="s-desc s-bad"
          role="alert"
          data-testid="search-protected-failed"
        >
          {failed}
        </p>
      ) : null}
    </Modalish>
  );
}

/** Hakuavain suojatussa säilössä: whether the companion holds the Brave
 * key, a write-only dialog to store or replace it, removal, and the
 * confirmation of a command-line request. homeSource is what the person's
 * own key file says, so a leftover sentinel can be removed. */
export function WebSearchProtected({
  csrf,
  homeSource,
  onChanged,
}: {
  csrf: string;
  homeSource: "own" | "site" | "protected" | null;
  /** The home key file may have changed; read it again. */
  onChanged: () => void;
}) {
  const t = useText(webSearchProtectedText);
  const cliText = useText(microsoftCliText);
  const [state, setState] = useState<ProtectedState>();
  const [failed, setFailed] = useState("");
  const [readFailed, setReadFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [cli, setCli] = useState(false);
  const [busy, setBusy] = useState(false);
  const scope = useRef<AbortController | null>(null);
  const signal = () => scope.current?.signal ?? AbortSignal.abort();
  const why = (e: unknown) =>
    t.failed[e instanceof ProtectedError ? e.code : ""] ?? t.failed.unknown;
  const read = useCallback(() => {
    const s = scope.current?.signal;
    if (!s || s.aborted) return;
    protectedSearch(csrf, { op: "status" }, s)
      .then((v) => {
        if (s.aborted) return;
        setState(v.state);
        setReadFailed(false);
      })
      .catch(() => {
        if (!s.aborted) setReadFailed(true);
      });
  }, [csrf]);
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    read();
    return () => controller.abort();
  }, [read]);
  const save = async (key: string) => {
    try {
      const v = await protectedSearch(csrf, { op: "key", key }, signal());
      setState(v.state);
      setFailed("");
      onChanged();
      return undefined;
    } catch (e) {
      read();
      onChanged();
      return why(e);
    }
  };
  const remove = async () => {
    setBusy(true);
    setFailed("");
    try {
      const v = await protectedSearch(csrf, { op: "disconnect" }, signal());
      setState(v.state);
    } catch (e) {
      setFailed(why(e));
      read();
    } finally {
      setBusy(false);
      onChanged();
    }
  };
  const leftover = state === "absent" && homeSource === "protected";
  return (
    <section
      className="ig"
      data-testid="search-protected"
      data-state={state}
      aria-label={t.title}
    >
      <h2>{t.title}</h2>
      <p className="ig-meta">{t.intro}</p>
      <p className="ig-meta" data-testid="search-protected-not-yet">
        {t.notYet}
      </p>
      {readFailed ? (
        <p role="alert" data-testid="search-protected-read-failed">
          {t.readFailed}{" "}
          <ControlButton size="row" onPress={read}>
            {t.retry}
          </ControlButton>
        </p>
      ) : null}
      {state ? (
        <p role="status" data-testid="search-protected-state">
          {leftover ? t.leftover : t[state]}
        </p>
      ) : null}
      {failed ? (
        <p role="alert" data-testid="search-protected-error">
          {failed}
        </p>
      ) : null}
      <div className="messaging-actions">
        {state ? (
          <ControlButton
            size="row"
            variant={state === "absent" ? "primary" : "secondary"}
            data-testid="search-protected-store"
            isDisabled={busy}
            onPress={() => setOpen(true)}
          >
            {state === "absent" ? t.store : t.replace}
          </ControlButton>
        ) : null}
        {state && (state !== "absent" || leftover) ? (
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="search-protected-remove"
            isDisabled={busy}
            onPress={() => void remove()}
          >
            {leftover ? t.removeLeftover : t.remove}
          </ControlButton>
        ) : null}
        <ControlButton
          size="row"
          data-testid="search-protected-cli"
          onPress={() => setCli(true)}
        >
          {cliText.open}
        </ControlButton>
      </div>
      {open ? (
        <KeyDialog
          replacesHome={homeSource === "own" || homeSource === "site"}
          onSave={save}
          onClose={() => setOpen(false)}
        />
      ) : null}
      {cli ? (
        <MicrosoftCliConfirm
          csrf={csrf}
          close={(done) => {
            setCli(false);
            if (done) {
              read();
              onChanged();
            }
          }}
        />
      ) : null}
    </section>
  );
}
