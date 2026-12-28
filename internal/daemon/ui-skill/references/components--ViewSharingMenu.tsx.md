# components/ViewSharingMenu.tsx

Generated from web/src/components/ViewSharingMenu.tsx; do not edit.

```tsx
import {
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Dialog, DialogTrigger, Popover } from "react-aria-components";
import type { ItemSharing, SharePerson } from "../app/internalShares";
import { fold, wordHits } from "../app/searchText";
import {
  ShareGuideStep,
  ShareGuideStop,
  shareNameList,
  shareRefusal,
  useShareMenuGuide,
} from "../app/shareGuide";
import { useText } from "../i18n";
import { sentences } from "../i18n/facts";
import { agentShowText } from "../text/agentShow";
import { internalSharesText } from "../text/internalShares";
import { shareFollowText } from "../text/shareFollow";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { PersonAvatar } from "./Multiplayer";
import "./ViewSharingMenu.css";
import { isImeKey } from "./ime";

const menuHeight = 520;
const edge = 12;
const chipLimit = 6;
const recipientLimit = 64;

const words = (value: string) =>
  fold(value)
    .split(/[\s-]+/u)
    .filter(Boolean);
export function sharePersonMatches(person: SharePerson, query: string) {
  const text = `${person.display_name} ${person.login ?? ""}`;
  // Unspaced scripts match anywhere in a word; Latin names only at its start.
  return words(query).every(
    (part) => wordHits(text, part, Infinity).length > 0,
  );
}

export function ViewSharingMenu({
  itemId,
  title,
  sharing,
  isPublic,
  paused = false,
  publicAvailable,
  disabled,
  onPublic,
}: {
  itemId?: string;
  title?: string;
  sharing: ItemSharing;
  isPublic: boolean;
  /** Published, and closed only by the site's rule. */
  paused?: boolean;
  publicAvailable: boolean;
  disabled?: boolean;
  onPublic: () => void;
}) {
  const t = useText(internalSharesText);
  const follow = useText(shareFollowText);
  const guideText = useText(agentShowText).share;
  const guide = useShareMenuGuide(itemId);
  const trigger = useRef<HTMLButtonElement>(null);
  const original = useRef(sharing);
  const search = useRef<HTMLInputElement>(null);
  const namedLevel = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [guideAnchor, setGuideAnchor] = useState<{
    step: "named" | "choose" | "save";
    el: HTMLElement;
  }>();
  const [guideFailure, setGuideFailure] = useState<string>();
  const activeRow = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [returningFocus, setReturningFocus] = useState(false);
  const [side, setSide] = useState<"bottom end" | "top end">("bottom end");
  const [height, setHeight] = useState(menuHeight);
  const [step, setStep] = useState<"level" | "people">("level");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [allChips, setAllChips] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [people, setPeople] = useState<SharePerson[]>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pickerFailed, setPickerFailed] = useState(false);

  const count = sharing.recipients.filter((p) => !p.removed).length;
  const level = isPublic ? "public" : count ? "named" : "own";
  const baseline = original.current.recipients;
  const entries = new Map(people?.map((p) => [p.subject, p]));
  // A deleted grant remains a disabled account row that can be cleared;
  // it never becomes a selectable fresh person if the account returns.
  for (const p of baseline)
    if (p.removed || !entries.has(p.subject)) entries.set(p.subject, p);
  const directory = [...entries.values()].sort(
    (a, b) =>
      a.display_name.localeCompare(b.display_name) ||
      a.subject.localeCompare(b.subject),
  );
  const rows = directory.filter((p) => sharePersonMatches(p, query));
  const added = selected.filter(
    (id) => !baseline.some((p) => p.subject === id),
  ).length;
  const removed = baseline.filter((p) => !selected.includes(p.subject)).length;
  const duplicate = (p: SharePerson) =>
    directory.some(
      (other) =>
        other.subject !== p.subject &&
        words(other.display_name)[0] === words(p.display_name)[0],
    );
  const isRemoved = (id: string) =>
    baseline.some((p) => p.subject === id && p.removed);
  const chosen = selected.filter((id) => !isRemoved(id));
  const names = chosen.flatMap((id) => {
    const person = entries.get(id);
    if (!person) return [];
    return [
      duplicate(person) && person.login
        ? `${person.display_name} (@${person.login})`
        : person.display_name,
    ];
  });
  const guideStep =
    step === "level"
      ? "named"
      : names.length && (added || removed)
        ? "save"
        : "choose";
  const pickerIssue =
    open &&
    step === "people" &&
    (pickerFailed ? "service" : people?.length === 0 ? "nobody" : undefined);
  useEffect(() => {
    if (guide && pickerIssue) guide.fail(pickerIssue);
  }, [guide, pickerIssue]);
  const guided = !!guide && open && !failed && !pickerIssue && !busy;
  useLayoutEffect(() => {
    const el = guided
      ? (guideStep === "named"
          ? namedLevel
          : guideStep === "save"
            ? saveButton
            : search
        ).current
      : null;
    setGuideAnchor((old) =>
      !el
        ? undefined
        : old?.el === el && old.step === guideStep
          ? old
          : { el, step: guideStep },
    );
  });
  const consequence =
    guide && title && guideStep === "save"
      ? sentences(
          (baseline.length ? guideText.saveEffect : guideText.effect)(
            shareNameList(names),
            title,
            names.length,
          ),
          sharing.following && guideText.laterVersions,
          isPublic && guideText.publicNote,
        )
      : undefined;

  useEffect(() => {
    if (!open || step !== "people") return;
    search.current?.focus();
    const request = new AbortController();
    void original.current.directory(request.signal).then(
      (list) => {
        if (!request.signal.aborted) setPeople(list);
      },
      () => {
        if (!request.signal.aborted) setPickerFailed(true);
      },
    );
    return () => request.abort();
  }, [open, step]);

  function onOpenChange(next: boolean) {
    if (!next && busy) return;
    if (next) {
      const rect = trigger.current?.getBoundingClientRect();
      if (rect) {
        const above = rect.top - edge;
        const below = window.innerHeight - rect.bottom - edge;
        const down = below >= menuHeight || below >= above;
        setSide(down ? "bottom end" : "top end");
        setHeight(
          Math.min(menuHeight, Math.max(220, down ? below : above) - 6),
        );
      }
      original.current = sharing;
      setStep("level");
      setSelected(sharing.recipients.map((p) => p.subject));
      setQuery("");
      setActive(-1);
      setAllChips(false);
      setFailed(false);
      setGuideFailure(undefined);
      setPickerFailed(false);
      setPeople(undefined);
    }
    setOpen(next);
  }
  function closeToTrigger() {
    setReturningFocus(true);
    setOpen(false);
    // Let the overlay's focus scope unmount before restoring focus. It
    // cannot infer the trigger from focus that moved between the two steps.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        trigger.current?.focus({ preventScroll: true });
        setReturningFocus(false);
      });
    });
  }
  function goBack() {
    setQuery("");
    setActive(-1);
    setStep("level");
    requestAnimationFrame(() => namedLevel.current?.focus());
  }
  function toggle(id: string) {
    if (busy) return;
    setSelected((previous) =>
      previous.includes(id)
        ? previous.filter((s) => s !== id)
        : previous.length < recipientLimit
          ? [...previous, id]
          : previous,
    );
  }
  async function save(next: string[], privateOnly = false) {
    if (busy || failed) return;
    setBusy(true);
    try {
      const receipt = await original.current.save(next, privateOnly);
      if (!privateOnly && chosen.length) guide?.confirm(receipt, chosen, title);
      closeToTrigger();
    } catch (error) {
      if (guide) setGuideFailure(guideText.reasons[shareRefusal(error)]);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  function keyboard(event: KeyboardEvent) {
    if (isImeKey(event)) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      if (guide) {
        guide.stop();
        return;
      }
      if (busy) return;
      if (step === "level") closeToTrigger();
      else if (query) {
        setQuery("");
        setActive(-1);
        search.current?.focus();
      } else goBack();
    }
  }
  function searchKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (isImeKey(event)) return;
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && rows.length) {
      event.preventDefault();
      const next =
        event.key === "ArrowDown"
          ? (active + 1) % rows.length
          : active <= 0
            ? rows.length - 1
            : active - 1;
      setActive(next);
      requestAnimationFrame(() =>
        activeRow.current?.scrollIntoView?.({ block: "nearest" }),
      );
    } else if (event.key === "Enter" && rows[active]) {
      event.preventDefault();
      const id = rows[active].subject;
      if (!isRemoved(id) || selected.includes(id)) toggle(id);
    } else if (event.key === "Backspace" && !query && selected.length) {
      toggle(selected[selected.length - 1]);
    }
  }

  return (
    <DialogTrigger isOpen={open} onOpenChange={onOpenChange}>
      <ControlButton
        ref={trigger}
        size="row"
        variant="quiet"
        className="ah-offer-ib"
        data-testid="view-sharing-level"
        data-share-guide-trigger={itemId}
        data-share-guide-active={guide ? true : undefined}
        data-sharing-open={open || returningFocus || undefined}
        data-public={isPublic || undefined}
        aria-label={`${t.levels} ${level === "named" ? t.namedCount(count) : t[level]}`}
        isDisabled={disabled}
      >
        <Icon
          name={
            level === "public" ? "globe" : level === "named" ? "users" : "lock"
          }
        />
      </ControlButton>
      <Popover
        placement={side}
        shouldFlip={false}
        isKeyboardDismissDisabled
        containerPadding={edge}
        style={{ "--sharing-height": `${height}px` } as React.CSSProperties}
        className="ah-popover ah-choice-popover ah-share-level-popover"
        data-testid="view-sharing-menu"
      >
        <Dialog
          className="ah-share-level-dialog"
          aria-label={step === "level" ? t.levels : t.named}
        >
          <div className="ah-share-level-body" onKeyDownCapture={keyboard}>
            {step === "level" ? (
              <>
                <h2>{t.levels}</h2>
                <div className="ah-share-levels">
                  <ControlButton
                    size="row"
                    variant="quiet"
                    data-testid="view-sharing-private"
                    autoFocus
                    onPress={() =>
                      isPublic || paused || baseline.length
                        ? void save([], true)
                        : closeToTrigger()
                    }
                    isDisabled={busy || failed}
                  >
                    <Icon name="lock" /> {t.own}
                    {level === "own" && <span aria-hidden="true">✓</span>}
                  </ControlButton>
                  <ControlButton
                    ref={namedLevel}
                    data-testid="view-sharing-named"
                    size="row"
                    variant="quiet"
                    onPress={() => setStep("people")}
                    isDisabled={busy || failed || !sharing.named}
                  >
                    <Icon name="users" /> {t.named}
                    <span aria-hidden="true">
                      {level === "named" ? "✓ ›" : "›"}
                    </span>
                  </ControlButton>
                  <ControlButton
                    size="row"
                    variant="quiet"
                    isDisabled
                    title={t.later}
                  >
                    <Icon name="users" /> {t.server}
                    <small>{t.later}</small>
                  </ControlButton>
                  <ControlButton
                    size="row"
                    variant="quiet"
                    data-testid="view-sharing-public"
                    isDisabled={busy || failed || !publicAvailable}
                    title={publicAvailable ? undefined : t.notAvailable}
                    onPress={() => {
                      if (!isPublic) onPublic();
                      closeToTrigger();
                    }}
                  >
                    <Icon name="globe" /> {t.public}
                    {isPublic && <span aria-hidden="true">✓</span>}
                  </ControlButton>
                </div>
                {guide && publicAvailable && (
                  <p>
                    {isPublic ? guideText.publicNote : guideText.publicChoice}
                  </p>
                )}
                {failed && <p role="alert">{guideFailure || t.failed}</p>}
                <p className="ah-share-level-note">
                  {!sharing.named
                    ? t.paused
                    : sharing.follows
                      ? follow.promise
                      : t.frozen}
                </p>
              </>
            ) : (
              <>
                <div className="ah-share-step-head">
                  <ControlButton
                    size="row"
                    variant="quiet"
                    aria-label={t.back}
                    onPress={goBack}
                    isDisabled={busy}
                  >
                    <Icon name="back" />
                  </ControlButton>
                  <h2>{t.named}</h2>
                </div>
                <p>{sentences(t.namedHelp, isPublic && t.publicStays)}</p>
                <div className="ah-share-chip-field">
                  {(allChips ? selected : selected.slice(-chipLimit)).map(
                    (id) => {
                      const name = entries.get(id)?.display_name ?? id;
                      return (
                        <ControlButton
                          key={id}
                          size="row"
                          className="ah-share-person-chip"
                          variant="quiet"
                          onPress={() => toggle(id)}
                          isDisabled={busy}
                          aria-label={t.remove(name)}
                        >
                          {name} <span aria-hidden="true">×</span>
                        </ControlButton>
                      );
                    },
                  )}
                  {!allChips && selected.length > chipLimit && (
                    <ControlButton
                      size="row"
                      variant="quiet"
                      aria-label={t.more(selected.length - chipLimit)}
                      onPress={() => setAllChips(true)}
                    >
                      +{selected.length - chipLimit}
                    </ControlButton>
                  )}
                  <input
                    ref={search}
                    value={query}
                    aria-label={t.search}
                    placeholder={t.search}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActive(-1);
                    }}
                    onKeyDown={searchKeys}
                    disabled={busy}
                  />
                </div>
                <ul className="ah-share-people">
                  {rows.map((person, index) => {
                    const gone = isRemoved(person.subject);
                    const picked = selected.includes(person.subject);
                    return (
                      <li
                        key={person.subject}
                        ref={active === index ? activeRow : undefined}
                        data-active={active === index || undefined}
                      >
                        <label data-removed={gone || undefined}>
                          <PersonAvatar
                            subject={person.subject}
                            name={person.display_name}
                          />
                          <span>
                            <span>{person.display_name}</span>
                            {duplicate(person) && (
                              <small>
                                {person.login
                                  ? `@${person.login}`
                                  : `…${person.subject.slice(-6)}`}
                              </small>
                            )}
                            {gone && <small>{t.removed}</small>}
                          </span>
                          <input
                            type="checkbox"
                            checked={picked}
                            disabled={
                              busy ||
                              (!picked &&
                                (gone || selected.length >= recipientLimit))
                            }
                            onChange={() => toggle(person.subject)}
                          />
                        </label>
                      </li>
                    );
                  })}
                  {!people && !pickerFailed && (
                    <li role="status">{t.loading}</li>
                  )}
                  {people && !rows.length && (
                    <li>{query ? t.noResults : t.noPeople}</li>
                  )}
                </ul>
                {pickerFailed && <p role="alert">{t.pickerFailed}</p>}
                {failed && <p role="alert">{guideFailure || t.failed}</p>}
                {guide && busy && (
                  <div>
                    <p role="status">{guideText.waiting}</p>
                    <ShareGuideStop stop={guide.stop} />
                  </div>
                )}
                <footer className="ah-share-step-footer">
                  <span aria-live="polite">
                    {added || removed ? t.changes(added, removed) : ""}
                  </span>
                  <ControlButton
                    size="row"
                    variant="quiet"
                    onPress={closeToTrigger}
                    isDisabled={busy}
                  >
                    {t.cancel}
                  </ControlButton>
                  <ControlButton
                    size="row"
                    variant="primary"
                    ref={saveButton}
                    data-testid="view-sharing-save"
                    onPress={() => void save(selected)}
                    isDisabled={busy || failed || (!added && !removed)}
                  >
                    {baseline.length ? t.save : t.share}
                  </ControlButton>
                </footer>
              </>
            )}
            {guided && guideAnchor?.step === guideStep && guide && (
              <ShareGuideStep
                key={guideStep}
                target={guideAnchor.el}
                step={guideStep}
                stop={guide.stop}
                keepClear={
                  guideStep === "save"
                    ? undefined
                    : (guideAnchor.el.closest<HTMLElement>(
                        ".ah-share-level-popover",
                      ) ?? undefined)
                }
                instruction={consequence}
              />
            )}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

```
