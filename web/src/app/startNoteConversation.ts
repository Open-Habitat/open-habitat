import { createTracked, send, sendReceipt } from "./conversations";
import {
  adoptCreation,
  bindPendingWorkspace,
  creationKeys,
  FirstMessageStorageError,
  type ReturnedDraft,
  releasePendingCreation,
  rememberPendingCreation,
  returnPendingCreation,
} from "./firstMessages";
import type { LocalHeld } from "./heldMessages";
import { jsonWrite, WriteRefused, writeOutcome } from "./mutations";
import { noteWorkspace } from "./noteInstruction";
import { readJSON } from "./readJSON";
import { readSnapshot } from "./snapshot";
import { draftModelKey, writeDraftModelChoice } from "./useDraftModelChoice";

export class NoteStartError extends Error {
  constructor(
    readonly stage: "workspace" | "conversation" | "send",
    readonly conversation?: { workspace: string; agent: string },
  ) {
    super(stage);
  }
}

/** A deliberate Start sends an ordinary user message, not a privileged
 * instruction. The deterministic directory name and existing creation marker
 * keep retries from multiplying workspaces or uncertain conversations. The
 * new shell's first message uses its own workspace name and recovery mark. */
export function noteStarter(options?: {
  workspaceName?: string;
  recovery?: string;
  /** Keep the person where they are when the first send fails; the
   * conversation and command stay recoverable without navigating away. */
  openOnSendFailure?: boolean;
}) {
  let busy = false;
  let binding:
    | { identity: string; workspace: string; agent: string; key: string }
    | undefined;
  return async ({
    identity,
    csrf,
    instruction,
    choice,
    source,
    workspaceId,
    recoveryId,
    current,
    open,
  }: {
    identity: string;
    csrf: string;
    instruction: string;
    choice?: Parameters<typeof createTracked>[4];
    source?: ReturnedDraft;
    /** Prefer this eligible workspace over the note starter's usual one. */
    workspaceId?: string;
    /** Keeps one handoff's lost-reply recovery apart from another's. */
    recoveryId?: string;
    current: () => boolean;
    open: (workspace: string, agent: string) => void;
  }): Promise<boolean> => {
    if (busy || !current()) return false;
    busy = true;
    let stage: "workspace" | "conversation" | "send" = "workspace";
    const firstMessage = options?.recovery === "first-message";
    const baseRecoveryKey = `nah:${identity}:${options?.recovery ?? "note-start"}`;
    const recoveryKey = recoveryId
      ? `${baseRecoveryKey}:${recoveryId}`
      : baseRecoveryKey;
    let attemptKey: string | undefined;
    let made: { workspace: string; agent: string } | undefined;
    try {
      if (binding?.identity !== identity) binding = undefined;
      if (binding) {
        // A retry after storage filled tries the binding, not another create.
        if (
          !adoptCreation(
            identity,
            binding.workspace,
            binding.agent,
            binding.key,
          )
        )
          throw new FirstMessageStorageError();
        const { workspace, agent } = binding;
        binding = undefined;
        open(workspace, agent);
        return true;
      }
      if (firstMessage) {
        const commandId = crypto.randomUUID();
        const uiWorkspace = options?.workspaceName ?? "muistiinpanot";
        const modelKey = draftModelKey(identity, uiWorkspace, "new");
        const draftModel = sessionStorage.getItem(modelKey);
        const draft =
          sessionStorage.getItem(creationKeys(identity, uiWorkspace).draft) ??
          instruction;
        const held: LocalHeld = {
          command_id: commandId,
          text: instruction,
          posted: false,
          ...(choice ? { choice: choice as LocalHeld["choice"] } : {}),
        };
        attemptKey = await rememberPendingCreation(
          identity,
          "",
          {
            held: [held],
            draft,
            uiWorkspaceId: uiWorkspace,
            workspaceName: options?.workspaceName ?? "personal",
            firstMessage: true,
          },
          source,
        );
        // The attempt now owns the model, including if its words have to
        // come back as a draft. Leave a newer choice made meanwhile alone.
        if (current() && sessionStorage.getItem(modelKey) === draftModel)
          writeDraftModelChoice(modelKey);
        sessionStorage.removeItem(recoveryKey);
      }
      const saved = firstMessage ? null : sessionStorage.getItem(recoveryKey);
      if (saved) {
        stage = "send";
        const recovery = JSON.parse(saved) as {
          workspace: string;
          agent?: string;
          command?: string;
        };
        if (!recovery.agent || !recovery.command) {
          stage = "conversation";
          // A normal catalog refresh clears the shared uncertainty marker,
          // but cannot identify which session this lost reply created. Keep
          // this attempt unresolved rather than creating a replacement.
          throw new NoteStartError(stage);
        } else {
          const receipt = await sendReceipt(
            recovery.agent,
            recovery.command,
            AbortSignal.timeout(15000),
          ).catch((error: Error) => {
            if (error.message === "identity_lost") throw error;
            return undefined;
          });
          if (!current()) return false;
          if (
            receipt === "accepted" ||
            receipt === "held" ||
            receipt === "pending"
          ) {
            sessionStorage.removeItem(recoveryKey);
            open(recovery.workspace, recovery.agent);
            return true;
          }
          if (options?.openOnSendFailure !== false)
            open(recovery.workspace, recovery.agent);
          throw new NoteStartError("send", {
            workspace: recovery.workspace,
            agent: recovery.agent,
          });
        }
      }
      const response = await fetch("/api/v1/snapshot", {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
        headers: {
          "X-Open-Habitat-Reply-Line": "1",
          "X-Open-Habitat-Question-Before-Turn": "1",
          "X-Open-Habitat-Question-Answer-Pending": "1",
          "X-Open-Habitat-Wire-Additions": "1",
        },
      });
      if (response.status === 401) throw new Error("identity_lost");
      if (!response.ok) throw new Error();
      const snapshot = await readSnapshot(response);
      if (!current()) return false;
      if (
        snapshot.identity.web_identity_id !== identity ||
        snapshot.write_state === "read_only"
      )
        throw new Error();
      const eligible = snapshot.workspaces.filter(
        (w) =>
          w.mutation_state === "allowed" &&
          w.facts.some(
            (f) => f.source === "filesystem" && f.state === "confirmed",
          ),
      );
      let workspace =
        (workspaceId &&
          eligible.find((w) => w.workspace_id === workspaceId)?.workspace_id) ||
        noteWorkspace(eligible)?.workspace_id;
      if (!workspace) {
        if (!snapshot.user_observation_token) throw new Error();
        const outcome = await writeOutcome(
          await jsonWrite(
            "workspace.create",
            "/api/v1/workspaces",
            {
              action: "create",
              name: options?.workspaceName ?? "personal",
              git: false,
              user_observation_token: snapshot.user_observation_token,
            },
            csrf,
            { signal: AbortSignal.timeout(15000) },
          ),
        );
        if (!current()) return false;
        if (outcome.kind === "login") throw new Error("identity_lost");
        if (outcome.kind !== "ok") throw new Error();
        const result = (await readJSON(outcome.response, 4096)) as {
          schema_version?: number;
          state?: string;
          workspace_id?: string;
        };
        if (
          result.schema_version !== 1 ||
          result.state !== "created" ||
          !/^ws_[A-Za-z0-9_-]{8,64}$/.test(result.workspace_id ?? "")
        )
          throw new Error();
        workspace = result.workspace_id;
      }
      if (!workspace || !current()) return false;
      stage = "conversation";
      const key = `nah:${identity}:uncertain:${workspace}`;
      // An uncertain native creation is inspected, never blindly retried.
      if (sessionStorage.getItem(key)) throw new Error();
      if (firstMessage) {
        if (!attemptKey) return false;
        bindPendingWorkspace(identity, attemptKey, workspace);
        const session = await createTracked(
          workspace,
          csrf,
          key,
          current,
          choice,
          undefined,
          undefined,
          AbortSignal.timeout(30000),
          attemptKey,
        );
        if (!session || !current()) return false;
        if (!adoptCreation(identity, workspace, session.agent_id, attemptKey)) {
          binding = {
            identity,
            workspace,
            agent: session.agent_id,
            key: attemptKey,
          };
          throw new FirstMessageStorageError();
        }
        attemptKey = undefined;
        open(workspace, session.agent_id);
        return true;
      }
      // A clone can change workspace ordering before a retry. Remember this
      // creation independently of which workspace would be selected next.
      sessionStorage.setItem(recoveryKey, JSON.stringify({ workspace }));
      const session = await createTracked(
        workspace,
        csrf,
        key,
        current,
        choice,
        undefined,
        undefined,
        AbortSignal.timeout(30000),
      ).catch((error) => {
        if (
          current() &&
          (!sessionStorage.getItem(key) ||
            (error as Error).message === "identity_lost")
        )
          sessionStorage.removeItem(recoveryKey);
        throw error;
      });
      if (!session || !current()) return false;
      made = { workspace, agent: session.agent_id };
      stage = "send";
      const command = crypto.randomUUID();
      sessionStorage.setItem(
        recoveryKey,
        JSON.stringify({ workspace, agent: session.agent_id, command }),
      );
      try {
        await send(
          session.agent_id,
          instruction,
          command,
          csrf,
          undefined,
          undefined,
          AbortSignal.timeout(30000),
        );
      } catch (error) {
        // The created conversation is the recovery surface, even if its first
        // send was refused or its receipt was lost. Never create a replacement.
        if (current() && options?.openOnSendFailure !== false)
          open(workspace, session.agent_id);
        throw error;
      }
      if (!current()) return false;
      sessionStorage.removeItem(recoveryKey);
      open(workspace, session.agent_id);
      return true;
    } catch (error) {
      if (firstMessage && attemptKey) {
        if (
          stage === "workspace" ||
          error instanceof WriteRefused ||
          error instanceof NoteStartError
        ) {
          returnPendingCreation(identity, attemptKey);
          attemptKey = undefined;
        } else releasePendingCreation(identity, attemptKey);
      }
      if (
        (error as Error).message === "identity_lost" ||
        (binding && error instanceof FirstMessageStorageError)
      )
        throw error;
      if (error instanceof NoteStartError) throw error;
      if (current() || stage === "send")
        throw new NoteStartError(stage, stage === "send" ? made : undefined);
      return false;
    } finally {
      busy = false;
    }
  };
}
