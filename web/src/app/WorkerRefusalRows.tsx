import { useContext } from "react";
import { SpinoffContext } from "../components/Spinoffs";
import { InlineNotice } from "../components/Status";
import { useText } from "../i18n";
import { workerRefusalText } from "../text/workerRefusal";
import { chatOnlyRefusals } from "./workerRefusals";

// Render native launch facts, not another stored message or toast. The same
// rows are read in every window, whether or not a worker ever started.
export function useWorkerRefusalRows(
  owner?: string,
  reply?: (text: string) => void,
) {
  const t = useText(workerRefusalText);
  const context = useContext(SpinoffContext);
  const data =
    owner && context?.data?.parent_id === owner ? context.data : undefined;
  return chatOnlyRefusals(data).map(({ id, run, title, refusal, current }) => {
    const { launch, detail } = refusal;
    const helper = launch.kind === "resume";
    const pair = `${detail.provider}/${detail.model}`;
    // Do not suggest resuming a blocked resident: Taskfleet retains its model.
    // A reply can ask for a different worker, but cannot update the helper.
    const canReply =
      reply &&
      current &&
      !context?.stale &&
      (launch.kind === "create" ||
        (helper &&
          data?.runs.some(
            (r) => r.run_id === run && r.resident?.round_state === "refused",
          )));
    return {
      id,
      kind: "receipt",
      content: (
        <div id={id} tabIndex={-1}>
          <InlineNotice
            data-testid="worker-model-refusal"
            tone="warning"
            title={helper ? t.resume(title, launch.round) : t.create(title)}
            description={
              helper && current ? t.helperBlocked(pair) : t.chatOnly(pair)
            }
            actions={
              canReply
                ? [...new Set(detail.alternatives)].map((model) => ({
                    testId: "worker-refusal-reply",
                    label: helper ? t.newWorker(model) : t.retry(model),
                    onPress: () =>
                      reply(
                        helper
                          ? t.newWorkerReply(run, launch.round, model)
                          : t.retryReply(run, model),
                      ),
                  }))
                : undefined
            }
          />
        </div>
      ),
    };
  });
}
