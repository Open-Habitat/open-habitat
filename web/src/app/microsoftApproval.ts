import { useCallback, useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/microsoft-approvals.schema.json";
import type {
  Permission,
  PermissionDecision,
} from "../components/PermissionQuestion";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, mutationFetch } from "./mutations";

/** One guarded Microsoft call that the person's secrets companion holds
 * (contracts/v1/microsoft-approvals.schema.json). params is the exact JSON
 * the call would send, kept as a string so it is shown byte for byte. */
export type MicrosoftApproval = {
  id: string;
  conversation: string;
  account: string;
  area: string;
  tool: string;
  params: string;
  digest: string;
  generation: string;
  expires: string;
};
type List = { schema_version: 1; approvals: MicrosoftApproval[] };
type Outcome = {
  schema_version: 1;
  outcome: "decided" | "refused" | "expired";
};

const ajv = new LazyAjv({ strict: false, addFormats: true }).addSchema(schema);
const validateList = ajv.getSchema<List>(`${schema.$id}#/$defs/list`);
const validateOutcome = ajv.getSchema<Outcome>(
  `${schema.$id}#/$defs/decideReply`,
);

export const approvalsPath = "/api/v1/account/microsoft/approvals";
const pollMs = 2000;
const maxRefused = 5;

// Pi names an MCP tool mcp__<server>__<tool>; Habitat's Microsoft servers
// are ms<n>-<area>. Any running Microsoft call may be one the companion
// holds, so the conversation looks while one runs, and only then.
const microsoftTool =
  /^mcp__ms[0-9]*_(mail|calendar|contacts|files|admin|teams)__/;
export function isMicrosoftTool(name: string | undefined): boolean {
  return !!name && microsoftTool.test(name);
}

/** The question a held call shows: the tool and account it names, and the
 * parameters exactly as they would be sent. Nothing is read from the account
 * to describe it, since what the person approves is these bytes. */
export function approvalPermission(
  a: MicrosoftApproval,
  text: {
    provider: string;
    action: (tool: string) => string;
    consequence: string;
  },
): Permission {
  return {
    action: text.action(a.tool),
    consequence: text.consequence,
    account: { provider: text.provider, address: a.account },
    call: { area: a.area, tool: a.tool, arguments: a.params },
  };
}

export type ApprovalNotice = "expired" | "refused" | "uncertain";

/** The calls this conversation's agent is waiting on in the person's
 * secrets companion, read from the gateway while a Microsoft call runs
 * (`active`), and the decision of the first one. A decision names the call
 * by its id and repeats the digest, generation and conversation it was
 * shown with; the companion makes the call only if all of them still hold.
 * Each id is answered at most once from this page. */
export function useMicrosoftApproval({
  agentId,
  csrf,
  active,
  onLogin,
}: {
  agentId: string | undefined;
  csrf?: string;
  active: boolean;
  onLogin: () => void;
}) {
  const [approvals, setApprovals] = useState<MicrosoftApproval[]>([]);
  // A notice belongs to the conversation whose answer it reports.
  const [said, setNotice] = useState<{
    agent?: string;
    notice: ApprovalNotice;
  }>();
  const notice = said && said.agent === agentId ? said.notice : undefined;
  const answered = useRef(new Set<string>());
  const [, setAnsweredCount] = useState(0);
  const polling = !!(active && agentId && csrf);
  /** Reads the listing; false when it was refused (no companion, or a busy
   * gateway), which the poll counts toward giving up on this call. */
  const read = useCallback(async (): Promise<boolean> => {
    if (!agentId || !csrf) return false;
    const response = await mutationFetch("microsoft.approvals", approvalsPath, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Agent-Host-CSRF": csrf },
    });
    if (response.status === 401) {
      onLogin();
      return false;
    }
    if (!response.ok) return false;
    const body: unknown = await response.json();
    if (!validateList(body)) return false;
    setApprovals(body.approvals.filter((a) => a.conversation === agentId));
    return true;
  }, [agentId, csrf, onLogin]);
  useEffect(() => {
    if (!polling) {
      setApprovals((a) => (a.length ? [] : a));
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The first read waits one interval: an ordinary call has finished by
    // then, and only a held one is still running. A refused read may be a
    // busy gateway, so the poll goes on, but a companion that keeps refusing
    // is not asked again for this call (it would only log the refusals).
    let refused = 0;
    const tick = async () => {
      try {
        refused = (await read()) ? 0 : refused + 1;
      } catch {
        // A transport failure shows nothing new; the next read tries again.
      }
      if (!stopped && refused < maxRefused)
        timer = setTimeout(() => void tick(), pollMs);
    };
    timer = setTimeout(() => void tick(), pollMs);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [polling, read]);
  const current = approvals.find((a) => !answered.current.has(a.id));
  const answer = async (decision: PermissionDecision) => {
    if (!current || !csrf) return;
    const id = current.id;
    answered.current.add(id);
    setAnsweredCount((n) => n + 1);
    setNotice(undefined);
    // Whether an uncertain answer arrived is unknown here. The companion
    // removes a call at its first decision, so a later listing that still
    // shows this id says it did not arrive: the question opens again for
    // another explicit answer, never resent by itself. The listing on hand
    // is cleared so that only a fresh one can reopen it.
    const uncertain = () => {
      answered.current.delete(id);
      setApprovals([]);
      setNotice({ agent: agentId, notice: "uncertain" });
    };
    try {
      const response = await jsonWrite(
        "microsoft.decide",
        `${approvalsPath}/decide`,
        {
          id: current.id,
          digest: current.digest,
          generation: current.generation,
          conversation: current.conversation,
          decision,
        },
        csrf,
      );
      if (response.status === 401) {
        onLogin();
        uncertain();
        return;
      }
      const body: unknown = response.ok ? await response.json() : undefined;
      if (!validateOutcome(body)) uncertain();
      else if (body.outcome !== "decided")
        setNotice({ agent: agentId, notice: body.outcome });
    } catch {
      uncertain();
    } finally {
      void read().catch(() => undefined);
    }
  };
  return { open: current, notice, answer };
}
