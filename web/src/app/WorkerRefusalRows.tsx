import { useContext, useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import {
  findListModel,
  type ListPick,
  ModelListPicker,
} from "../components/ModelListPicker";
import type { ModelChoice } from "../components/ModelPicker";
import {
  chosenModelName,
  modelDisplayName,
} from "../components/modelPresentation";
import type { ModelRoute } from "../components/modelRoutes";
import { QuickModelPanel } from "../components/QuickModelPicker";
import { SpinoffContext } from "../components/Spinoffs";
import { InlineNotice } from "../components/Status";
import { useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { workerRefusalText } from "../text/workerRefusal";
import { useExperimentalFeature } from "./accountPreferences";
import type { HistoryEntry } from "./history";
import { pickerRoutes, useModelPickerServer } from "./modelPickerRoutes";
import { usePiModels } from "./PiModels";
import { useQuickModelList } from "./quickModelList";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";
import {
  modelPair,
  olderWorkerChoices,
  oldestWorkerChoiceTime,
  recentWorkerModels,
  workerChoiceLaunchKey,
  workerChoiceReply,
  workerChoices,
  workerEligibleModels,
} from "./workerRefusalChoices";
import { chatOnlyRefusals } from "./workerRefusals";

type RefusalRow = ReturnType<typeof chatOnlyRefusals>[number];
type Reply = (text: string) => Promise<unknown> | undefined;

// Read both states from the conversation: Taskfleet records the refusal, and
// Pi's native messages (or its follow-up queue) record the person's choice.
export function useWorkerRefusalRows(
  owner: string | undefined,
  entries: HistoryEntry[],
  options: {
    before?: string;
    pending?: string[];
    reply?: Reply;
    workspaceModel?: string;
  } = {},
) {
  const context = useContext(SpinoffContext);
  const data =
    owner && context?.data?.parent_id === owner ? context.data : undefined;
  const rows = chatOnlyRefusals(data);
  const { before, pending, reply, workspaceModel } = options;
  const chosen = rows.length
    ? workerChoices(entries, pending)
    : new Map<string, string>();
  const oldest =
    before && rows.length ? oldestWorkerChoiceTime(entries) : -Infinity;
  const targets = rows.flatMap(({ id, refusal }) => {
    const at = Date.parse(refusal.at);
    return at < oldest && !chosen.has(id) ? [[id, at] as const] : [];
  });
  const targetKey = targets.length ? JSON.stringify(targets) : "";
  const [older, setOlder] = useState<{
    key: string;
    choices: Map<string, string>;
  }>();
  const lookup =
    before && owner && targetKey ? `${owner}:${before}:${targetKey}` : "";
  useEffect(() => {
    if (!lookup || !owner || !before) return;
    const controller = new AbortController();
    void olderWorkerChoices(
      owner,
      before,
      new Map(JSON.parse(targetKey)),
      controller.signal,
    )
      .then((choices) => {
        if (!controller.signal.aborted) setOlder({ key: lookup, choices });
      })
      .catch(() => {
        /* An incomplete read does not prove a card is unanswered. */
      });
    return () => controller.abort();
  }, [before, lookup, owner, targetKey]);
  const checked = lookup && older?.key === lookup ? older.choices : undefined;
  for (const [id, model] of checked ?? []) chosen.set(id, model);
  const canReply = ({ current, refusal, run, id }: RefusalRow) =>
    reply &&
    current &&
    !context?.stale &&
    !chosen.has(id) &&
    (!!checked || !targets.some(([target]) => target === id)) &&
    (refusal.launch.kind === "create" ||
      (refusal.launch.kind === "resume" &&
        data?.runs.some(
          (r) => r.run_id === run && r.resident?.round_state === "refused",
        )));
  const active = rows.some(canReply);
  const hasRefusals = rows.length > 0;
  const { data: catalog, error, refresh } = usePiModels();
  const { server } = useModelPickerServer(active);
  const claudeReady = useClaudeReady(active ? catalog : undefined);
  useEffect(() => {
    if (hasRefusals) refresh();
  }, [hasRefusals, refresh]);
  const routes = server ? pickerRoutes(server, true) : [];
  const models = catalog?.models ?? [];
  const ready = !!server && catalog?.catalog_status === "native_cached";
  const eligible = ready
    ? workerEligibleModels(models, routes, !!claudeReady)
    : [];
  const defaults = [workspaceModel ?? ""];
  if (catalog?.default_model)
    defaults.push(
      `${catalog.default_provider ?? "openai-codex"}/${catalog.default_model}`,
    );
  const quick = recentWorkerModels(eligible, defaults);
  const availability = ready
    ? claudeReady === undefined && eligible.length === 0
      ? "loading"
      : "ready"
    : server === null || error || catalog?.catalog_status === "unavailable"
      ? "unknown"
      : "loading";
  return rows.map((row) => ({
    id: row.id,
    kind: "receipt",
    content: (
      <WorkerRefusalRow
        key={row.id}
        row={row}
        chosen={chosen.get(row.id)}
        reply={canReply(row) ? reply : undefined}
        models={models}
        eligible={eligible}
        quick={quick}
        routes={routes}
        availability={availability}
      />
    ),
  }));
}

function WorkerRefusalRow({
  row: { id, run, title, refusal, current },
  chosen,
  reply,
  models,
  eligible,
  quick,
  routes,
  availability,
}: {
  row: RefusalRow;
  chosen?: string;
  reply?: Reply;
  models: ModelChoice[];
  eligible: ModelChoice[];
  quick: ModelChoice[];
  routes: ModelRoute[];
  availability: "loading" | "unknown" | "ready";
}) {
  const t = useText(workerRefusalText);
  const quickEnabled = useExperimentalFeature("quick-model-choice");
  const quickList = useQuickModelList();
  const [dialog, setDialog] = useState(false);
  const [draft, setDraft] = useState<ListPick>();
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const { launch, detail } = refusal;
  const helper = launch.kind === "resume";
  const pair = `${detail.provider}/${detail.model}`;
  const why = helper && current ? t.helperBlocked(pair) : t.chatOnly(pair);
  const name = (pair: string) => modelDisplayName(pair, models);
  const send = async (choice: ModelChoice) => {
    if (!reply || lock.current || chosen) return;
    lock.current = true;
    setSending(true);
    setDialog(false);
    const model = modelPair(choice);
    const instructions = helper
      ? t.newWorkerReply(run, launch.round, model)
      : t.retryReply(run, model);
    try {
      await reply(
        workerChoiceReply(
          `${instructions}${gapAfter(instructions)}${t.launchArgs(model, workerChoiceLaunchKey(id))}`,
          id,
          model,
        ),
      );
    } finally {
      lock.current = false;
      setSending(false);
    }
  };
  const canChoose = !!reply && !chosen && !sending;
  const guidance =
    canChoose && eligible.length === 0 && availability !== "loading"
      ? availability === "unknown"
        ? t.catalogUnavailable
        : t.noModel
      : undefined;
  const showPicker =
    canChoose && eligible.some((model) => !quick.includes(model));
  const picked = findListModel(eligible, draft);
  return (
    <div id={id} tabIndex={-1}>
      <InlineNotice
        data-testid="worker-model-refusal"
        tone="warning"
        title={helper ? t.resume(title, launch.round) : t.create(title)}
        description={
          chosen ? (
            `${why}${gapAfter(why)}${t.selected(chosenModelName(chosen, models))}`
          ) : guidance ? (
            <>
              {why}
              {gapAfter(why)}
              {guidance}
              {gapAfter(guidance)}
              <a href={settingsHref("tekoaly")}>{t.settings}</a>
            </>
          ) : (
            why
          )
        }
        actions={
          canChoose
            ? [
                ...quick.map((model) => ({
                  testId: "worker-refusal-reply",
                  label: name(modelPair(model)),
                  onPress: () => void send(model),
                })),
                ...(showPicker
                  ? [
                      {
                        testId: "worker-refusal-other",
                        label: t.other,
                        onPress: () => {
                          setDraft(undefined);
                          setDialog(true);
                        },
                      },
                    ]
                  : []),
              ]
            : undefined
        }
      />
      {dialog && canChoose && (
        <ModalOverlay
          className="ah-overlay"
          isOpen
          isDismissable
          onOpenChange={setDialog}
        >
          <Modal className="ah-modal">
            <Dialog className="ah-dialog" aria-label={t.other}>
              <Heading slot="title">{t.other}</Heading>
              {quickEnabled ? (
                <QuickModelPanel
                  quick={quickList}
                  value={
                    draft
                      ? { provider: draft.provider, model: draft.model }
                      : undefined
                  }
                  onPick={(choice) =>
                    setDraft({
                      provider: choice.provider,
                      model: choice.model,
                    })
                  }
                  routes={routes}
                  unavailable={(provider, model) =>
                    eligible.some(
                      (m) =>
                        (m.provider ?? "openai-codex") === provider &&
                        m.id === model,
                    )
                      ? undefined
                      : t.noModel
                  }
                  showLevel={false}
                  levelNote=""
                  closeOnPick={false}
                />
              ) : (
                <ModelListPicker
                  models={eligible}
                  routes={routes}
                  selected={draft}
                  ready={() => true}
                  onSelect={setDraft}
                  showLinks={false}
                />
              )}
              <div className="ah-dialog-actions">
                <ControlButton
                  size="page"
                  variant="secondary"
                  onPress={() => setDialog(false)}
                >
                  {t.cancel}
                </ControlButton>
                <ControlButton
                  size="page"
                  variant="primary"
                  data-testid="worker-refusal-reply"
                  isDisabled={!picked}
                  onPress={() => {
                    if (picked) void send(picked);
                  }}
                >
                  {t.sendChoice}
                </ControlButton>
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      )}
    </div>
  );
}
