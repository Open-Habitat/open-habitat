import { useCallback, useEffect, useRef, useState } from "react";
import {
  accountRegionAndPlan,
  routePresentation,
} from "../components/aiRoutePresentation";
import { Callout } from "../components/Callout";
import {
  ControlButton,
  LinkRow,
  Segmented,
} from "../components/ControlElements";
import { CopyCommand } from "../components/CopyCommand";
import { Icon } from "../components/Icon";
import { NumberStepper } from "../components/NumberStepper";
import { Surface } from "../components/Surface";
import { formatDate, formatNumber, useLanguage, useText } from "../i18n";
import { factSeparator, listComma, sentences } from "../i18n/facts";
import { experimentalFeaturesText } from "../text/experimentalFeatures";
import { siteRulesText } from "../text/siteRules";
import { landedExperimentalFeatures } from "./accountPreferences";
import { useModelPickerServer } from "./modelPickerRoutes";
import { usePeopleNames } from "./peopleNames";
import { shownSettingsSections } from "./settingsIndex";
import { settingsHref } from "./settingsRoute";
import {
  type CloudLevel,
  dropboxLevels,
  googleLevels,
  type MicrosoftLevel,
  microsoftLevels,
  previewRule,
  type RuleChange,
  type RuleId,
  type RuleList,
  type RulePreview,
  type RuleRow,
  RulesApplyRequired,
  type RuleValue,
  readRules,
  rulesApplyCommand,
  sameRuleValue,
  saveRule,
} from "./siteRules";
import "./SiteRulesSettings.css";

const ruleRows = {
  "editor.extensions": "rule-editor",
  editor: "rule-vscode",
  server_browser: "rule-server-browser",
  read_page: "rule-read-page",
  own_machines: "rule-own-machines",
  server_history: "rule-server-history",
  scheduled_runs: "rule-schedules",
  public_links: "rule-links",
  "file_offers.max_bytes": "rule-files",
  "ai.providers": "rule-ai-routes",
  "ai.own_keys": "rule-own-keys",
  mail_accounts: "rule-mail",
  "microsoft.max_level": "rule-microsoft",
  "google.max_level": "rule-google",
  "dropbox.max_level": "rule-dropbox",
  shared_conversations: "rule-shared",
  experiments: "rule-experiments",
} as const;

type Summary = "aiavain" | "saneluavain" | "keskustelut" | "levy";
const groups: readonly {
  id: "people" | "agents" | "sharing" | "server";
  rules: readonly RuleId[];
  links?: readonly Summary[];
}[] = [
  {
    id: "people",
    rules: [
      "ai.providers",
      "ai.own_keys",
      "mail_accounts",
      "microsoft.max_level",
      "google.max_level",
      "dropbox.max_level",
      "own_machines",
      "server_browser",
      "editor",
      "editor.extensions",
    ],
  },
  {
    id: "agents",
    rules: ["scheduled_runs", "read_page"],
    links: ["keskustelut"],
  },
  {
    id: "sharing",
    rules: ["public_links", "shared_conversations", "file_offers.max_bytes"],
  },
  {
    id: "server",
    rules: ["server_history", "experiments"],
    links: ["aiavain", "saneluavain", "levy"],
  },
];

export function SiteRulesSettings({ csrf }: { csrf?: string }) {
  const t = useText(siteRulesText);
  const experiments = useText(experimentalFeaturesText);
  const language = useLanguage();
  const names = shownSettingsSections(language).find(
    ({ id }) => id === "saannot",
  );
  const [list, setList] = useState<RuleList>();
  const [readError, setReadError] = useState<"unavailable" | "apply">();
  const [notice, setNotice] = useState<
    "saved" | "conflict" | "saveError" | "strandsKey" | "strandsOffer"
  >();
  const { server } = useModelPickerServer();
  const people = usePeopleNames();
  const [change, setChange] = useState<RuleChange>();
  const [preview, setPreview] = useState<RulePreview>();
  const [previewError, setPreviewError] = useState(false);
  const [saving, setSaving] = useState(false);
  const previewRegion = useRef<HTMLElement>(null);
  const editRow = useRef<HTMLElement | null>(null);

  const refresh = useCallback(() => {
    setList(undefined);
    setReadError(undefined);
  }, []);
  useEffect(() => {
    if (list || readError) return;
    const controller = new AbortController();
    void readRules(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setList(data);
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setReadError(
            error instanceof RulesApplyRequired ? "apply" : "unavailable",
          );
      },
    );
    return () => controller.abort();
  }, [list, readError]);

  useEffect(() => {
    if (!change || !csrf) return;
    const controller = new AbortController();
    void previewRule(change, csrf, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.kind === "ok") setPreview(result.data);
      else if (result.kind === "conflict") {
        setChange(undefined);
        setNotice("conflict");
        refresh();
      } else if (
        result.kind === "strandsKey" ||
        result.kind === "strandsOffer"
      ) {
        setChange(undefined);
        setNotice(result.kind);
      } else setPreviewError(true);
    });
    return () => controller.abort();
  }, [change, csrf, refresh]);
  // A route toggled in an open change keeps the focus on its chip.
  const changing = change?.id;
  useEffect(() => {
    if (changing) previewRegion.current?.focus();
  }, [changing]);

  function propose(row: RuleRow, value?: RuleValue) {
    if (
      !list ||
      !csrf ||
      saving ||
      (change && !(change.id === row.id && Array.isArray(value))) ||
      row.locked ||
      (value !== undefined &&
        sameRuleValue(value, change?.value ?? row.value)) ||
      (!row.available && value !== undefined)
    )
      return;
    editRow.current = document.getElementById(ruleRows[row.id]);
    setNotice(undefined);
    setPreview(undefined);
    setPreviewError(false);
    setChange({ revision: list.revision, for: row.for, id: row.id, value });
  }

  async function save() {
    if (!change || !csrf || !preview || saving) return;
    setSaving(true);
    const result = await saveRule(change, csrf);
    setSaving(false);
    setChange(undefined);
    if (result.kind === "declined") return;
    if (result.kind === "ok") {
      setList(result.data);
      setNotice("saved");
      editRow.current?.focus();
    } else {
      setNotice(result.kind === "unavailable" ? "saveError" : result.kind);
      refresh();
    }
  }

  function displayValue(id: RuleId, value: RuleValue) {
    if (id === "experiments" && Array.isArray(value)) {
      const shown = value.filter((member) =>
        landedExperimentalFeatures.has(member),
      );
      return shown.length
        ? t.chosenExperiments(formatNumber(shown.length))
        : t.noExperiments;
    }
    if (Array.isArray(value))
      return value.length
        ? t.chosenRoutes(formatNumber(value.length))
        : t.noRoutes;
    if (typeof value === "boolean") return value ? t.ownKeysOn : t.off;
    if (typeof value === "string") {
      if (id === "microsoft.max_level")
        return t.microsoft[value as MicrosoftLevel];
      if (id === "google.max_level" || id === "dropbox.max_level")
        return t.cloud[value as CloudLevel];
      if (id === "server_browser" && value === "full") return t.browserFull;
      if (value === "app_folder") return t.cloud.app_folder;
      if (value === "nosend" || value === "drafts" || value === "read")
        return t.microsoft[value];
      return t[value];
    }
    if (value === 0) return t.off;
    if (id === "scheduled_runs") return t.maxSchedules(formatNumber(value));
    if (id === "public_links") return t.maxDays(formatNumber(value));
    const gib = 2 ** 30;
    return value < gib
      ? t.mib(formatNumber(value / 2 ** 20))
      : t.gib(formatNumber(value / gib));
  }

  function consequences(row: RuleRow, value: RuleValue) {
    switch (row.id) {
      case "ai.providers":
        return Array.isArray(value) && !value.length
          ? t.consequences.noRoutes
          : t.consequences.routes;
      case "ai.own_keys":
        return t.consequences.ownKeys;
      case "mail_accounts":
        return t.consequences.mail;
      case "microsoft.max_level":
        return t.microsoft.consequences;
      case "google.max_level":
      case "dropbox.max_level":
        return t.cloud.consequences;
      case "server_browser":
        return value === "nosave"
          ? t.consequences.browserNoSave
          : t.consequences.browserRestart;
      case "read_page":
        return t.consequences.pageReader;
      case "own_machines":
        return t.consequences.ownMachines;
      case "editor":
        return t.consequences.stopEditor;
      case "editor.extensions":
        return t.consequences.editor;
      case "scheduled_runs":
        return value === 0
          ? t.consequences.schedulesOff
          : t.consequences.schedules;
      case "public_links":
        return value === 0 ? t.consequences.linksOff : t.consequences.links;
      case "server_history":
        return t.consequences.serverHistory;
      case "experiments":
        return t.consequences.experiments;
      case "shared_conversations":
        return value === "off"
          ? t.consequences.sharedOff
          : t.consequences.sharedTalk;
      case "file_offers.max_bytes":
        return t.consequences.files;
    }
  }

  function routeName(id: string) {
    const route = server?.routes.find((r) => r.provider === id);
    return route
      ? `${routePresentation(route)[0]} · ${accountRegionAndPlan(route)}`
      : id;
  }

  function memberName(row: RuleRow, id: string) {
    if (row.id !== "experiments") return routeName(id);
    const features: Record<string, { name: string } | undefined> =
      experiments.features;
    return features[id]?.name ?? id;
  }

  /** Everything, or a set: subscriptions apart from API keys, and
   * experiments as one group. */
  function renderSet(
    row: RuleRow,
    members: { id: string; group: "subscription" | "key" | "experiments" }[],
    value: RuleValue,
    disabled: boolean,
    label: string,
  ) {
    const chosen = Array.isArray(value) ? value : undefined;
    const shown =
      row.id === "experiments"
        ? members.filter((r) => landedExperimentalFeatures.has(r.id))
        : members;
    return (
      <>
        <Segmented
          data-testid="rule-route-mode"
          label={label}
          value={chosen ? "chosen" : "all"}
          isDisabled={disabled}
          options={[
            { id: "all", label: t.all },
            { id: "chosen", label: t.onlyChosen },
          ]}
          onChange={(mode) =>
            propose(row, mode === "all" ? "all" : shown.map((r) => r.id))
          }
        />
        {chosen &&
          (["subscription", "key", "experiments"] as const)
            .filter((group) => shown.some((m) => m.group === group))
            .map((group) => (
              <fieldset key={group} className="sr-routes">
                <legend className="s-desc">{t.routeGroups[group]}</legend>
                {shown
                  .filter((r) => r.group === group)
                  .map((r) => {
                    const on = chosen.includes(r.id);
                    return (
                      <ControlButton
                        key={r.id}
                        size="row"
                        variant={on ? "secondary" : "quiet"}
                        data-testid={`rule-route-${r.id}`}
                        aria-pressed={on}
                        isDisabled={disabled}
                        onPress={() =>
                          propose(
                            row,
                            shown
                              .map((x) => x.id)
                              .filter((id) =>
                                id === r.id ? !on : chosen.includes(id),
                              ),
                          )
                        }
                      >
                        {on && <Icon name="check" />}
                        {memberName(row, r.id)}
                      </ControlButton>
                    );
                  })}
              </fieldset>
            ))}
      </>
    );
  }

  function renderRow(row: RuleRow) {
    const id = ruleRows[row.id];
    const name = names?.rows.find((item) => item.id === id);
    if (!name) return null;
    const label = name.label;
    const editing = change?.id === row.id;
    const disabled = !csrf || !!change;
    const allowed = row.allowed;
    const cloud =
      row.id === "google.max_level" || row.id === "dropbox.max_level";
    const accessOptions =
      row.id === "microsoft.max_level"
        ? microsoftLevels.map((id) => ({ id, label: t.microsoft[id] }))
        : cloud
          ? (row.id === "google.max_level" ? googleLevels : dropboxLevels).map(
              (id) => ({ id, label: t.cloud[id] }),
            )
          : undefined;
    const target =
      editing && Array.isArray(change.value)
        ? change.value
        : editing && preview
          ? preview.value
          : row.value;
    return (
      <div
        key={id}
        id={id}
        className="s-row sr-rule"
        data-settings-row={id}
        data-testid={id}
        tabIndex={-1}
      >
        <div className="s-lbl">
          <strong>{label}</strong>
          <span className="s-desc">{name.desc}</span>
          {row.id === "microsoft.max_level" && (
            <span className="s-desc">{t.microsoft.boundary}</span>
          )}
          {cloud && <span className="s-desc">{t.cloud.boundary}</span>}
          <span className="s-desc">
            {[
              t.everyone,
              t.source[row.source],
              row.locked ? t.locked : undefined,
              row.available ? undefined : t.unavailable,
            ]
              .filter(Boolean)
              .join(factSeparator())}
          </span>
          {people && row.by && row.at && (
            <span className="s-desc sr-attribution">
              {t.attribution(
                people[row.by] ?? row.by,
                formatDate(new Date(row.at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              )}
            </span>
          )}
        </div>
        <div className="s-val">
          {accessOptions ? (
            <Segmented
              data-testid="rule-value-choices"
              label={label}
              className="sr-segments"
              value={String(target)}
              isDisabled={disabled || row.locked || !row.available}
              options={accessOptions}
              onChange={(v) => propose(row, v as MicrosoftLevel | CloudLevel)}
            />
          ) : row.locked || !row.available ? (
            <>
              <strong>{displayValue(row.id, row.value)}</strong>
              {Array.isArray(row.value) && row.value.length > 0 && (
                <span className="s-desc">
                  {row.value
                    .filter(
                      (v) =>
                        row.id !== "experiments" ||
                        landedExperimentalFeatures.has(v),
                    )
                    .map((v) => memberName(row, v))
                    .join(listComma())}
                </span>
              )}
            </>
          ) : "routes" in allowed ? (
            renderSet(
              row,
              allowed.routes.map((r) => ({
                id: r.id,
                group: r.payment === "api_key" ? "key" : "subscription",
              })),
              target,
              !csrf || saving || (!!change && !editing),
              label,
            )
          ) : "members" in allowed ? (
            renderSet(
              row,
              allowed.members.map((id) => ({ id, group: "experiments" })),
              target,
              !csrf || saving || (!!change && !editing),
              label,
            )
          ) : "choices" in allowed ? (
            <Segmented
              data-testid="rule-value-choices"
              label={label}
              className="sr-segments"
              value={String(target)}
              isDisabled={disabled}
              options={allowed.choices.map((choice) => ({
                id: String(choice),
                label: displayValue(row.id, choice),
              }))}
              onChange={(value) => {
                const choice = allowed.choices.find((v) => String(v) === value);
                if (choice !== undefined) propose(row, choice);
              }}
            />
          ) : typeof row.value === "number" ? (
            <>
              <NumberStepper
                key={`${list?.revision}:${target}`}
                testId={`${id}-limit`}
                label={`${label} · ${t.limit}`}
                value={Number(target)}
                min={Math.max(1, allowed.min)}
                max={allowed.max}
                unit={row.id === "public_links" ? t.days : undefined}
                disabled={disabled}
                onChange={(value) => propose(row, value)}
              />
              <ControlButton
                variant="quiet"
                size="row"
                aria-pressed={target === 0}
                isDisabled={disabled || row.value === 0}
                data-testid="rule-off"
                onPress={() => propose(row, 0)}
              >
                {t.off}
              </ControlButton>
            </>
          ) : null}
          {row.source === "browser" && !row.locked && (
            <ControlButton
              variant="quiet"
              size="row"
              data-testid="rule-reset"
              isDisabled={disabled}
              onPress={() => propose(row)}
            >
              {t.reset}
            </ControlButton>
          )}
        </div>
        {editing && (
          <section
            className="s-editor sr-preview"
            data-testid="rule-preview"
            ref={previewRegion}
            tabIndex={-1}
            aria-label={label}
          >
            {preview ? (
              <Callout
                tone={preview.narrowing ? "warning" : "info"}
                title={t.compare(
                  displayValue(row.id, row.value),
                  displayValue(row.id, preview.value),
                )}
              >
                {(preview.narrowing ||
                  row.id === "editor.extensions" ||
                  row.id === "server_browser") &&
                  !sameRuleValue(row.value, preview.value) && (
                    <p>{consequences(row, preview.value)}</p>
                  )}
                <p>
                  {preview.affected === null
                    ? t.unknown
                    : t.affected(formatNumber(preview.affected))}
                </p>
              </Callout>
            ) : (
              <p role={previewError ? "alert" : "status"}>
                {previewError ? t.previewError : t.previewing}
              </p>
            )}
            <div className="s-val">
              <ControlButton
                size="row"
                variant="quiet"
                isDisabled={saving}
                data-testid="rule-cancel"
                onPress={() => {
                  setChange(undefined);
                  editRow.current?.focus();
                }}
              >
                {t.cancel}
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-testid="rule-save"
                isDisabled={!preview || saving}
                onPress={() => void save()}
              >
                {saving ? t.saving : t.save}
              </ControlButton>
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="s-stack" data-testid="site-rules-page">
      <p className="s-intro">{sentences(t.intro, t.native)}</p>
      {notice && (
        <p
          role={notice === "saved" ? "status" : "alert"}
          data-testid="site-rules-notice"
        >
          {t[notice]}
        </p>
      )}
      {!list ? (
        readError ? (
          <Callout tone="warning">
            {readError === "apply" ? (
              <div role="alert" data-testid="rules-apply-required">
                <p>{t.applyRequired}</p>
                <CopyCommand command={rulesApplyCommand} />
              </div>
            ) : (
              <p role="alert">{t.readError}</p>
            )}
            <ControlButton
              onPress={refresh}
              size="row"
              data-testid="rules-reload"
            >
              {t.retry}
            </ControlButton>
          </Callout>
        ) : (
          <p role="status">{t.loading}</p>
        )
      ) : (
        groups.map((group) => (
          <section key={group.id} aria-labelledby={`rules-${group.id}`}>
            <h3 id={`rules-${group.id}`}>{t.groups[group.id]}</h3>
            <Surface pad="none" divided className="s-card">
              {group.rules.map((id) => {
                const row = list.rows.find((row) => row.id === id);
                return row ? renderRow(row) : null;
              })}
              {group.links?.map((link) => (
                <div className="s-row" key={link}>
                  <div className="s-lbl">
                    <span>{t.summaries[link]}</span>
                    <span className="s-desc">{t.elsewhere}</span>
                  </div>
                  <LinkRow
                    href={settingsHref(link)}
                    kind="inline"
                    data-testid={`rule-settings-${link}`}
                  >
                    {t.summaries[link]}
                  </LinkRow>
                </div>
              ))}
            </Surface>
          </section>
        ))
      )}
    </div>
  );
}
