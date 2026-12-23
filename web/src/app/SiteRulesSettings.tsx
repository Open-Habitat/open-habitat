import { useCallback, useEffect, useRef, useState } from "react";
import { Callout } from "../components/Callout";
import {
  ControlButton,
  LinkRow,
  Segmented,
} from "../components/ControlElements";
import { NumberStepper } from "../components/NumberStepper";
import { Surface } from "../components/Surface";
import { formatDate, formatNumber, useLanguage, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { siteRulesText } from "../text/siteRules";
import { shownSettingsSections } from "./settingsIndex";
import { settingsHref } from "./settingsRoute";
import {
  previewRule,
  type RuleChange,
  type RuleId,
  type RuleList,
  type RulePreview,
  type RuleRow,
  type RuleValue,
  readRules,
  saveRule,
} from "./siteRules";
import "./SiteRulesSettings.css";

const ruleRows = {
  "editor.extensions": "rule-editor",
  scheduled_runs: "rule-schedules",
  public_links: "rule-links",
  "file_offers.max_bytes": "rule-files",
} as const;

type Summary = "aiavain" | "saneluavain" | "keskustelut" | "levy";
const groups: readonly {
  id: "people" | "agents" | "sharing" | "server";
  rules: readonly RuleId[];
  links?: readonly Summary[];
}[] = [
  { id: "people", rules: ["editor.extensions"] },
  { id: "agents", rules: ["scheduled_runs"], links: ["keskustelut"] },
  { id: "sharing", rules: ["public_links", "file_offers.max_bytes"] },
  { id: "server", rules: [], links: ["aiavain", "saneluavain", "levy"] },
];

export function SiteRulesSettings({ csrf }: { csrf?: string }) {
  const t = useText(siteRulesText);
  const language = useLanguage();
  const names = shownSettingsSections(language).find(
    ({ id }) => id === "saannot",
  );
  const [list, setList] = useState<RuleList>();
  const [readError, setReadError] = useState(false);
  const [notice, setNotice] = useState<"saved" | "conflict" | "saveError">();
  const [change, setChange] = useState<RuleChange>();
  const [preview, setPreview] = useState<RulePreview>();
  const [previewError, setPreviewError] = useState(false);
  const [saving, setSaving] = useState(false);
  const previewRegion = useRef<HTMLElement>(null);
  const editRow = useRef<HTMLElement | null>(null);

  const refresh = useCallback(() => {
    setList(undefined);
    setReadError(false);
  }, []);
  useEffect(() => {
    if (list || readError) return;
    const controller = new AbortController();
    void readRules(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setList(data);
      },
      () => {
        if (!controller.signal.aborted) setReadError(true);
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
      } else setPreviewError(true);
    });
    return () => controller.abort();
  }, [change, csrf, refresh]);
  useEffect(() => {
    if (change) previewRegion.current?.focus();
  }, [change]);

  function propose(row: RuleRow, value?: RuleValue) {
    if (
      !list ||
      !csrf ||
      change ||
      row.locked ||
      value === row.value ||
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
    if (result.kind === "ok") {
      setList(result.data);
      setNotice("saved");
      editRow.current?.focus();
    } else {
      setNotice(result.kind === "conflict" ? "conflict" : "saveError");
      refresh();
    }
  }

  function displayValue(id: RuleId, value: RuleValue) {
    if (typeof value !== "number") return t[value];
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
      case "editor.extensions":
        return t.consequences.editor;
      case "scheduled_runs":
        return value === 0
          ? t.consequences.schedulesOff
          : t.consequences.schedules;
      case "public_links":
        return t.consequences.links;
      case "file_offers.max_bytes":
        return t.consequences.files;
    }
  }

  function renderRow(row: RuleRow) {
    const id = ruleRows[row.id];
    const name = names?.rows.find((item) => item.id === id);
    if (!name) return null;
    const label = name.label;
    const editing = change?.id === row.id;
    const disabled = !csrf || !!change;
    const allowed = row.allowed;
    const target = editing && preview ? preview.value : row.value;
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
          {row.by && row.at && (
            <span className="s-desc sr-attribution">
              {t.attribution(
                row.by,
                formatDate(new Date(row.at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              )}
            </span>
          )}
        </div>
        <div className="s-val">
          {row.locked || !row.available ? (
            <strong>{displayValue(row.id, row.value)}</strong>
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
                {preview.narrowing && <p>{consequences(row, preview.value)}</p>}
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
      <p className="s-intro">
        {t.intro} {t.native}
      </p>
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
            <p role="alert">{t.readError}</p>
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
                  <LinkRow href={settingsHref(link)} kind="inline">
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
