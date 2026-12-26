import { useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import { QuickModelPanel } from "../components/QuickModelPicker";
import { useText } from "../i18n";
import { antigravityText } from "../text/antigravityConversation";
import { newConversationModelDialogText } from "../text/newConversationModelDialog";
import { ACPErrorText } from "./AntigravityConversation";
import { useExperimentalFeature } from "./accountPreferences";
import { type ACPSession, acpProblemCode, openACP } from "./antigravity";
import { type Choice, PiModelSelector } from "./PiModelSelector";
import { useQuickModelList } from "./quickModelList";

/** A refused native default needs an explicit choice, not a dead + button. */
export function NewConversationModelDialog({
  csrf,
  onClose,
  onCreate,
  canStartDefault = false,
  antigravity,
}: {
  csrf?: string;
  onClose: () => void;
  onCreate: (choice?: Choice) => void;
  canStartDefault?: boolean;
  antigravity?: { workspace: string; onOpened: (session: ACPSession) => void };
}) {
  const t = useText(newConversationModelDialogText);
  const a = useText(antigravityText);
  const quick = useQuickModelList();
  const quickEnabled = useExperimentalFeature("quick-model-choice");
  const [choice, setChoice] = useState<Choice>();
  const [agy, setAgy] = useState(false);
  const [problem, setProblem] = useState("");
  const [starting, setStarting] = useState(false);
  const pending = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const acp = agy && !!antigravity;
  const start = () => {
    if (!acp) {
      onCreate(choice);
      return;
    }
    if (!csrf || !antigravity || pending.current || problem === "uncertain")
      return;
    pending.current = true;
    setStarting(true);
    setProblem("");
    void openACP(antigravity.workspace, csrf)
      .then(
        (session) => {
          if (alive.current) antigravity.onOpened(session);
        },
        (error) => {
          if (alive.current) setProblem(acpProblemCode(error));
        },
      )
      .finally(() => {
        pending.current = false;
        if (alive.current) setStarting(false);
      });
  };
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(open) => {
        if (!open && !pending.current) onClose();
      }}
      className="ah-overlay"
      isDismissable
    >
      <Modal className="ah-modal">
        <Dialog
          data-testid="new-conversation-model"
          className="ah-dialog"
          aria-label={t.title}
        >
          <Heading slot="title">{t.title}</Heading>
          {antigravity ? (
            <label className="ah-acp-runtime">
              {a.runtime}
              <select
                data-testid="acp-runtime"
                disabled={starting}
                value={acp ? "agy" : "pi"}
                onChange={(e) => setAgy(e.currentTarget.value === "agy")}
              >
                <option value="pi">Pi</option>
                <option value="agy">{a.title}</option>
              </select>
            </label>
          ) : null}
          {acp ? (
            starting ? (
              <p role="status">{a.opening}</p>
            ) : problem ? (
              <p role="status" data-testid="acp-start-error">
                <ACPErrorText
                  code={problem}
                  fallback="create"
                  onOpenSettings={onClose}
                />
              </p>
            ) : null
          ) : (
            <>
              {!canStartDefault && !antigravity ? (
                <p>{t.defaultUnavailable}</p>
              ) : null}
              {quickEnabled ? (
                <QuickModelPanel
                  quick={quick}
                  value={
                    choice
                      ? {
                          provider: choice.provider ?? "openai-codex",
                          model: choice.model,
                          thinking: choice.thinking,
                        }
                      : undefined
                  }
                  onPick={(value) =>
                    setChoice({
                      provider: value.provider,
                      model: value.model,
                      thinking: value.thinking,
                    })
                  }
                  showEnd={false}
                />
              ) : (
                <PiModelSelector csrf={csrf} scope="new" onChoice={setChoice} />
              )}
            </>
          )}
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="cancel"
              size="page"
              variant="secondary"
              isDisabled={starting}
              onPress={onClose}
            >
              {t.cancel}
            </ControlButton>
            <ControlButton
              data-testid="conversation-model-start"
              data-explain={acp ? "acp-start" : undefined}
              size="page"
              variant="primary"
              isDisabled={
                !csrf ||
                (acp
                  ? starting || problem === "uncertain"
                  : !choice && !canStartDefault)
              }
              onPress={start}
            >
              {acp ? a.start : t.start}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
