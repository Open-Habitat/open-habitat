import common from "../../../contracts/v1/common.schema.json";
import schema from "../../../contracts/v1/side-answer.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, writeOutcome } from "./mutations";

// A side answer (ADR 0055): one question beside the running work. The daemon
// runs a separate read-only Pi on a temporary copy of the session; nothing is
// stored in the conversation.

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(schema);
const validResult = ajv.compile<SideAnswerResult>({
  $ref: `${schema.$id}#/$defs/result`,
});

export type SideAnswerResult = {
  schema_version: 1;
  agent_id: string;
  answer: string;
  limited: boolean;
};

export class SideAnswerFailed extends Error {
  constructor(
    readonly reason: "busy" | "unavailable" | "too_large" | "login" | "failed",
  ) {
    super(`side answer ${reason}`);
  }
}

const agent = /^pi:[0-9a-fA-F-]{36}$/;

export async function requestSideAnswer(
  id: string,
  question: string,
  csrf: string,
  signal: AbortSignal,
): Promise<SideAnswerResult> {
  if (!agent.test(id)) throw new SideAnswerFailed("unavailable");
  let response: Response | undefined;
  try {
    response = await jsonWrite(
      "conversation.side_answer",
      `/api/v1/conversations/${id.slice(3)}/side-answer`,
      { question },
      csrf,
      { signal },
    );
  } catch {
    response = undefined;
  }
  const outcome = await writeOutcome(response);
  if (outcome.kind === "login") throw new SideAnswerFailed("login");
  if (outcome.kind === "refused") {
    throw new SideAnswerFailed(
      outcome.code === "side_answer_busy"
        ? "busy"
        : outcome.code === "side_answer_too_large"
          ? "too_large"
          : outcome.code === "resource_not_found"
            ? "unavailable"
            : "failed",
    );
  }
  if (outcome.kind !== "ok") throw new SideAnswerFailed("failed");
  let value: unknown;
  try {
    value = await outcome.response.json();
  } catch {
    throw new SideAnswerFailed("failed");
  }
  if (!validResult(value) || value.agent_id !== id)
    throw new SideAnswerFailed("failed");
  return value;
}
