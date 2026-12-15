# components/MessagingChatPicker.tsx

Generated from web/src/components/MessagingChatPicker.tsx; do not edit.

```tsx
import { type Dispatch, type SetStateAction, useState } from "react";
import { Checkbox, Radio, RadioGroup } from "react-aria-components";
import type { MessagingChat, MessagingView } from "../app/messagingSettings";
import {
  type ActivityFilter,
  bulkPick,
  type ChatDraft,
  canPick,
  chatNumber,
  chatSearchKey,
  signalMatches,
  togglePick,
  twinNames,
  twinNumberTail,
  undoBulk,
  unnamed,
} from "../app/signalPicker";
import { formatNumber, localeOf, useLanguage, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { messagingSettingsText } from "../text/messagingSettings";
import { ControlButton } from "./ControlElements";
import { isImeKey } from "./ime";

const filters = ["all", "7", "30", "unknown"] as const;
type Text = (typeof messagingSettingsText)["fi"];

function shortName(
  chat: MessagingChat,
  chats: MessagingChat[],
  twins: Set<string>,
  t: Text,
) {
  if (chat.group || !twins.has(chatSearchKey(chat.label))) return chat.label;
  const tail = twinNumberTail(chat, chats);
  if (tail) return t.numberTail(chat.label, tail);
  const detail =
    chat.profile_name !== chat.label && chat.profile_name
      ? t.profileName(chat.profile_name)
      : chat.shared_group && t.sharedGroup(chat.shared_group);
  return detail ? [chat.label, detail].join(factSeparator()) : chat.label;
}

export function SavedSignalChats({ chats }: { chats: MessagingChat[] }) {
  const t = useText(messagingSettingsText);
  const language = useLanguage();
  const twins = twinNames(chats);
  const saved = chats.filter((chat) => chat.selected && !chat.group);
  if (!saved.length) return null;
  const names = saved
    .slice(0, 3)
    .map((chat) => shortName(chat, chats, twins, t));
  if (saved.length > names.length)
    names.push(t.moreSaved(formatNumber(saved.length - names.length)));
  return (
    <p className="ig-meta messaging-saved" data-testid="messaging-saved-signal">
      {t.savedChats(new Intl.ListFormat(localeOf(language)).format(names))}
    </p>
  );
}

export function MessagingChatPicker({
  view,
  draft,
  setDraft,
  renamed,
  busy,
}: {
  view: MessagingView;
  draft: ChatDraft;
  setDraft: Dispatch<SetStateAction<ChatDraft>>;
  renamed: ReadonlyMap<string, string>;
  busy: boolean;
}) {
  const t = useText(messagingSettingsText);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [undone, setUndone] = useState(false);
  const signal = view.app === "signal";
  const query = chatSearchKey(search);
  const narrowed = signal && (query !== "" || filter !== "all");
  const rows = signal
    ? signalMatches(view.chats, search, filter, Date.now())
    : view.chats.filter((chat) => chatSearchKey(chat.label).includes(query));
  const matches = narrowed
    ? rows.filter((chat) => canPick(chat, view.state)).map((chat) => chat.id)
    : [];
  const byId = new Map(view.chats.map((chat) => [chat.id, chat]));
  const twins = signal ? twinNames(view.chats) : new Set<string>();
  const shown = new Set(rows.map((chat) => chat.id));
  const hidden = draft.picks.filter((id) => !shown.has(id)).length;
  return (
    <>
      <input
        type="search"
        data-testid="messaging-search"
        aria-label={t.searchChats}
        placeholder={signal ? t.signalSearch : t.searchChats}
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (isImeKey(event)) event.stopPropagation();
          else if (search) {
            event.preventDefault();
            event.stopPropagation();
            setSearch("");
          }
        }}
      />
      {signal && (
        <RadioGroup
          className="messaging-time"
          aria-label={t.activity}
          orientation="horizontal"
          value={filter}
          onChange={(value) => {
            const next = filters.find((f) => f === value);
            if (next) setFilter(next);
          }}
        >
          {filters.map((f) => (
            <Radio className="messaging-time-option" key={f} value={f}>
              {t.time[f]}
            </Radio>
          ))}
        </RadioGroup>
      )}
      {narrowed && (
        <div className="messaging-picker-line">
          <span role="status">{t.matchCount(matches.length)}</span>
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="messaging-select-matches"
            isDisabled={busy || matches.every((id) => draft.picks.includes(id))}
            onPress={() => {
              setUndone(false);
              setDraft((current) => bulkPick(current, matches));
            }}
          >
            {t.selectMatches}
          </ControlButton>
        </div>
      )}
      {signal && draft.batch && (
        <div className="messaging-picker-line">
          <span role="status">{t.bulkAdded(draft.batch.count)}</span>
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="messaging-undo-matches"
            isDisabled={busy}
            onPress={() => {
              setDraft(undoBulk);
              setUndone(true);
            }}
          >
            {t.undoBulk}
          </ControlButton>
        </div>
      )}
      {signal && undone && !draft.batch && <p role="status">{t.bulkUndone}</p>}
      {signal && draft.picks.length > 0 && (
        <fieldset className="messaging-picks" aria-label={t.picked}>
          {draft.picks.map((id) => {
            const chat = byId.get(id);
            const name = chat
              ? shortName(chat, view.chats, twins, t)
              : t.missingPick;
            return (
              <ControlButton
                key={id}
                size="inline"
                variant="secondary"
                presentation="pill"
                data-testid={`messaging-pick-${id}`}
                aria-label={t.removePick(name)}
                isDisabled={busy}
                onPress={() =>
                  setDraft((current) => togglePick(current, id, false))
                }
              >
                {name} <span aria-hidden="true">×</span>
              </ControlButton>
            );
          })}
        </fieldset>
      )}
      {signal && hidden > 0 && <p role="status">{t.hiddenPicks(hidden)}</p>}
      {signal && (
        <div role="status">
          {draft.picks.map((id) => {
            const was = renamed.get(id);
            const chat = byId.get(id);
            return was && chat ? (
              <p key={id}>
                {t.renamedPick(was, shortName(chat, view.chats, twins, t))}
              </p>
            ) : null;
          })}
        </div>
      )}
      {narrowed && rows.length === 0 && <p>{t.noMatches}</p>}
      <fieldset aria-label={t.choose} className="messaging-chat-list">
        {rows.map((chat) => {
          const checked = draft.picks.includes(chat.id);
          const sameName =
            signal && !chat.group && twins.has(chatSearchKey(chat.label));
          const was = renamed.get(chat.id);
          const detail = chat.group
            ? t.group
            : [
                sameName ? chatNumber(chat) : undefined,
                sameName &&
                chat.profile_name &&
                chat.profile_name !== chat.label
                  ? t.profileName(chat.profile_name)
                  : undefined,
                sameName && chat.shared_group
                  ? t.sharedGroup(chat.shared_group)
                  : undefined,
                signal && unnamed(chat) ? t.recognizeNumber : undefined,
                was ? t.formerName(was) : undefined,
              ]
                .filter(Boolean)
                .join(factSeparator()) ||
              (sameName ? t.noDistinction : undefined);
          const detailId = `messaging-detail-${chat.id}`;
          return (
            <Checkbox
              key={chat.id}
              data-testid={`messaging-chat-${chat.id}`}
              className="messaging-chat"
              aria-label={
                sameName ? shortName(chat, view.chats, twins, t) : chat.label
              }
              aria-describedby={detail ? detailId : undefined}
              isDisabled={busy || !canPick(chat, view.state)}
              isSelected={checked}
              onChange={(on) =>
                setDraft((current) => togglePick(current, chat.id, on))
              }
            >
              <span aria-hidden="true" className="messaging-chat-check">
                {checked ? "✓" : ""}
              </span>
              <span>
                {chat.label}
                {was && <span className="messaging-new-name">{t.newName}</span>}
                {detail && <small id={detailId}>{detail}</small>}
              </span>
            </Checkbox>
          );
        })}
      </fieldset>
    </>
  );
}

```
