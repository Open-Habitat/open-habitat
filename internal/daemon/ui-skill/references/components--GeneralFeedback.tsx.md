# components/GeneralFeedback.tsx

Generated from web/src/components/GeneralFeedback.tsx; do not edit.

```tsx
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { useText } from "../i18n";
import { explainModeText } from "../text/explainMode";
import { generalFeedbackText } from "../text/generalFeedback";
import {
  type FeedbackIssue,
  feedbackText,
  GENERAL_NOTE_MAX,
  generalFeedbackIssue,
  readVersion,
} from "./explainFeedback";
import { Icon } from "./Icon";
import { useAccountSheetDrag } from "./useAccountSheet";
import "./ExplainMode.css";
import "./GeneralFeedback.css";
import { isImeKey } from "./ime";

/** A general report has no part context. The caller owns its entry point. */
export function GeneralFeedback({
  anchor,
  onClose,
  explain = false,
  placement = "below",
  sheet = false,
  draft,
  onDraftChange,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  explain?: boolean;
  sheet?: boolean;
  draft?: string;
  onDraftChange?: (note: string) => void;
  placement?: "below" | "above";
}) {
  const t = useText(generalFeedbackText);
  const f = useText(explainModeText).feedback;
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const outside = useRef(false);
  const [ownNote, setOwnNote] = useState("");
  const note = draft ?? ownNote;
  const setNote = onDraftChange ?? setOwnNote;
  const [need, setNeed] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [version, setVersion] = useState<string>();
  const [done, setDone] = useState<FeedbackIssue>();
  const [copyStatus, setCopyStatus] = useState("");
  const close = () => {
    onClose();
    if (!sheet) anchor.current?.focus({ preventScroll: true });
  };
  const drag = useAccountSheetDrag(() => {
    if (note.trim() && !done) setNudge(true);
    else close();
  });
  useEffect(() => {
    let active = true;
    void readVersion().then((v) => {
      if (active) setVersion(v);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!nudge) return;
    const timer = setTimeout(() => setNudge(false), 2400);
    return () => clearTimeout(timer);
  }, [nudge]);
  useLayoutEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (done)
      panel.current
        ?.querySelector<HTMLElement>('[data-testid="general-done"]')
        ?.focus();
  }, [done]);
  useLayoutEffect(() => {
    if (sheet) return;
    const place = () => {
      const el = panel.current;
      const r = anchor.current?.getBoundingClientRect();
      if (!el || !r) return;
      el.style.left = `${Math.max(8, Math.min(placement === "above" ? r.left : r.right - el.offsetWidth, innerWidth - el.offsetWidth - 8))}px`;
      if (placement === "above") {
        el.style.bottom = `${innerHeight - r.top + 10}px`;
        el.style.maxHeight = `${Math.max(80, r.top - 18)}px`;
      } else {
        el.style.top = `${r.bottom + 10}px`;
        el.style.maxHeight = `${Math.max(80, innerHeight - r.bottom - 18)}px`;
      }
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor, placement, sheet]);
  const currentFeedback = useEffectEvent(() => ({
    anchor,
    close,
    explain,
    hasDraft: !!note.trim() && !done,
    onClose,
    sheet,
  }));
  // Replacing a capture listener during dispatch can make it miss that
  // press. Keep these listeners for the panel's lifetime, not each render.
  useLayoutEffect(() => {
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    const down = (e: PointerEvent) => {
      const { anchor, explain, hasDraft } = currentFeedback();
      outside.current = false;
      if (
        !(e.target instanceof Element) ||
        panel.current?.contains(e.target) ||
        anchor.current?.contains(e.target) ||
        (explain && e.target.closest(".ah-explain-bar"))
      )
        return;
      outside.current = true;
      block(e);
      if (hasDraft) setNudge(true);
    };
    const swallow = (e: Event) => {
      if (outside.current) block(e);
    };
    const click = (e: Event) => {
      if (!outside.current) return;
      block(e);
      outside.current = false;
      const { hasDraft, close } = currentFeedback();
      if (!hasDraft) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isImeKey(e)) {
        block(e);
        const { hasDraft, sheet, close } = currentFeedback();
        if (sheet && hasDraft) setNudge(true);
        else close();
      }
    };
    const focus = (e: FocusEvent) => {
      const { anchor, hasDraft, onClose, sheet } = currentFeedback();
      if (sheet) return;
      if (
        !(e.target instanceof Element) ||
        panel.current?.contains(e.target) ||
        e.target === anchor.current ||
        e.target.closest(".ah-explain-bar")
      )
        return;
      if (!hasDraft) onClose();
    };
    window.addEventListener("focusin", focus);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", swallow, true);
    window.addEventListener("mousedown", swallow, true);
    window.addEventListener("mouseup", swallow, true);
    window.addEventListener("click", click, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("focusin", focus);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", swallow, true);
      window.removeEventListener("mousedown", swallow, true);
      window.removeEventListener("mouseup", swallow, true);
      window.removeEventListener("click", click, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);
  const empty = !note.trim();
  const content = (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: Both conditional roles (group inside the modal, dialog on desktop) support aria-labelledby.
    <div
      ref={panel}
      className="ah-explain-ui ah-general-feedback"
      role={sheet ? "group" : "dialog"}
      aria-labelledby={`${id}-title`}
      data-testid="general-feedback"
    >
      {sheet ? (
        <div className="ah-account-sheet-head" {...drag.head}>
          <div className="ah-account-sheet-grip" aria-hidden="true" />
        </div>
      ) : null}
      <div
        className={`ah-general-head${sheet ? " ah-account-sheet-head" : ""}`}
        {...(sheet ? drag.head : {})}
      >
        <h2 id={`${id}-title`}>{t.title}</h2>
        <button
          type="button"
          className="ah-explain-x"
          data-testid="general-close"
          aria-label={sheet ? t.back : t.close}
          onClick={close}
        >
          {sheet ? (
            <>
              <Icon name="back" />
              {t.back}
            </>
          ) : (
            "×"
          )}
        </button>
      </div>
      {done ? (
        <div
          className="ah-explain-done"
          data-testid="general-done"
          tabIndex={-1}
        >
          <p>
            <Icon name="check" aria-hidden="true" />
            {t.done}
          </p>
          <p className="ah-explain-meta">{f.noAccount}</p>
          <button
            type="button"
            className="ah-explain-link"
            data-testid="general-copy"
            onClick={() => {
              void (
                navigator.clipboard?.writeText(feedbackText(done)) ??
                Promise.reject()
              )
                .then(() => setCopyStatus(f.copied))
                .catch(() => setCopyStatus(f.copyFailed));
            }}
          >
            {f.copy}
          </button>
          <p role="status">{copyStatus}</p>
        </div>
      ) : (
        <div className="ah-explain-report-note">
          <p className="ah-general-lead">{t.lead}</p>
          {explain ? <p className="ah-general-lead">{t.partHow}</p> : null}
          <label htmlFor={`${id}-note`}>{t.label}</label>
          <textarea
            ref={field}
            id={`${id}-note`}
            data-testid="general-text"
            required
            aria-invalid={(need && empty) || undefined}
            aria-describedby={`${id}-facts`}
            placeholder={t.placeholder}
            rows={3}
            maxLength={GENERAL_NOTE_MAX}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setNeed(false);
            }}
          />
          {need && empty ? (
            <p className="ah-explain-nudge" role="alert">
              {t.need}
            </p>
          ) : null}
          <div className="ah-explain-report-row">
            <button
              type="button"
              className="ah-explain-send"
              data-testid="general-send"
              data-empty={empty || undefined}
              onClick={() => {
                if (empty) {
                  setNeed(true);
                  field.current?.focus();
                  return;
                }
                const issue = generalFeedbackIssue(note, version);
                window.open(issue.url, "_blank", "noopener,noreferrer");
                setDone(issue);
                setNote("");
              }}
            >
              <Icon name="github" aria-hidden="true" />
              {f.send}
              <Icon name="external" aria-hidden="true" />
              <span className="ah-visually-hidden">{f.newTab}</span>
            </button>
            <button
              type="button"
              className="ah-general-cancel"
              data-testid="general-cancel"
              onClick={() => {
                setNote("");
                close();
              }}
            >
              {f.cancel} <kbd>Esc</kbd>
            </button>
          </div>
          {nudge ? (
            <p
              className="ah-explain-nudge"
              role="status"
              data-testid="general-nudge"
            >
              {t.finishFirst}
            </p>
          ) : null}
          <p className="ah-explain-meta" id={`${id}-facts`}>
            {t.facts}
          </p>
        </div>
      )}
    </div>
  );
  return sheet ? (
    <ModalOverlay
      isOpen
      className="ah-overlay ah-account-sheet-overlay"
      isKeyboardDismissDisabled
    >
      <Modal
        className="ah-modal ah-account-sheet ah-feedback-sheet"
        style={drag.style}
      >
        <Dialog aria-labelledby={`${id}-title`}>{content}</Dialog>
      </Modal>
    </ModalOverlay>
  ) : (
    content
  );
}

```
