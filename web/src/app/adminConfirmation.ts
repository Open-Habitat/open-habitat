import { useSyncExternalStore } from "react";
import { readJSON } from "./readJSON";

// An administrator write asks for a sign-in from the last ten minutes. The
// gateway alone decides which writes do: it answers 403
// reauthentication_required, naming the sign-in that clears it and the
// write it was for, and the mutation layer hands that refusal here. The
// shared sheet (AdminConfirmation.tsx) rises over whatever the person was
// doing, and the write is sent once more after the sign-in. Nothing here
// knows a list of administrator writes, and nothing here is authority: the
// gateway checks the sign-in again on the repeated write.

export type ConfirmSignIn = "passkey" | "github" | "oidc";
export type ConfirmRefusal = { signIn: ConfirmSignIn; purpose: string };

/** A write waiting for the sign-in, as the mutation layer sent it. */
export type PendingWrite = ConfirmRefusal & {
  command: string;
  url: string;
  init: RequestInit;
};

type Confirmation = "confirmed" | "declined" | "unavailable";
type Waiting = PendingWrite & { settle: (outcome: Confirmation) => void };

let waiting: Waiting | undefined;
let hosts = 0;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

/** Mounted by the sheet; without one a refusal reaches its caller as is. */
export function hostConfirmations(): () => void {
  hosts++;
  return () => {
    hosts--;
    if (hosts === 0 && waiting) settleWaiting("unavailable");
  };
}

/** The write waiting for the sign-in, if any. */
export function waitingWrite(): PendingWrite | undefined {
  return waiting;
}

export function useWaitingWrite(): PendingWrite | undefined {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, waitingWrite);
}

export function settleWaiting(outcome: Confirmation) {
  const w = waiting;
  waiting = undefined;
  emit();
  w?.settle(outcome);
}

/** The refusal in a 403, or nothing when it is another refusal. */
export async function confirmRefusal(
  response: Response,
): Promise<ConfirmRefusal | undefined> {
  if (response.status !== 403) return undefined;
  try {
    const body = (await readJSON(response.clone(), 4096)) as {
      error?: {
        code?: unknown;
        details?: { sign_in?: unknown; purpose?: unknown };
      };
    };
    const e = body.error;
    if (e?.code !== "reauthentication_required") return undefined;
    const signIn = e.details?.sign_in;
    const purpose = e.details?.purpose;
    if (
      (signIn !== "passkey" && signIn !== "github" && signIn !== "oidc") ||
      typeof purpose !== "string" ||
      !/^\/api\/v1\/server\/[a-z0-9/_-]{1,120}$/.test(purpose)
    )
      return undefined;
    return { signIn, purpose };
  } catch {
    return undefined;
  }
}

const declinedReplies = new WeakSet<Response>();

export function markSignInDeclined(response: Response) {
  declinedReplies.add(response);
}

/** A refusal marked by the local sheet, not a refusal from an unavailable
 * sheet or a second refusal after the write was sent again. */
export const signInDeclined = (response: Response) =>
  declinedReplies.has(response);

/** For write helpers that return a decoded value or throw. */
export class SignInDeclined extends Error {}

/** One write waits at a time. If the sheet cannot take this write, the
 * gateway's refusal stands; that is not the person's choice to go Back. */
export function awaitConfirmation(write: PendingWrite): Promise<Confirmation> {
  if (hosts === 0 || waiting) return Promise.resolve("unavailable");
  return new Promise((settle) => {
    waiting = { ...write, settle };
    emit();
  });
}

// GitHub's confirmation leaves the page. The tab remembers the write so the
// change can be made with one press on return; the gateway still checks
// the sign-in when it arrives. A body that carries a key or secret is
// never written to storage: that change is opened again by hand.
const returnKey = "oh.admin-confirmation";
const secretPurposes = [
  "/api/v1/server/onboarding/ai-key/set",
  "/api/v1/server/speech-key/set",
  "/api/v1/server/search-key/set",
  "/api/v1/server/site-api-keys/test",
  "/api/v1/server/site-api-keys/save",
  "/api/v1/server/integrations/set",
];
/** How long a remembered write is offered after the person left for
 * GitHub: the gateway's own flow lasts five minutes. */
const returnLifetime = 10 * 60_000;

export type ReturnedWrite = {
  purpose: string;
  command: string;
  url: string;
  method: string;
  /** Absent when the body held a secret. */
  body?: string;
};

export function rememberForReturn(write: PendingWrite, identity: string) {
  const body =
    typeof write.init.body === "string" &&
    !secretPurposes.includes(write.purpose)
      ? write.init.body
      : undefined;
  try {
    sessionStorage.setItem(
      returnKey,
      JSON.stringify({
        identity,
        signIn: write.signIn,
        at: Date.now(),
        path: window.location.pathname,
        write: {
          purpose: write.purpose,
          command: write.command,
          url: write.url,
          method: write.init.method ?? "POST",
          body,
        } satisfies ReturnedWrite,
      }),
    );
  } catch {
    // Without storage the person makes the change again after returning.
  }
}

/** The address that confirms with the identity provider and returns here. */
export function providerConfirmationURL(provider: "github" | "oidc"): string {
  return `/auth/${provider}/start?${new URLSearchParams({
    return_to: window.location.pathname,
    confirm: "1",
  })}`;
}

export type ConfirmOutcome =
  | "confirmed"
  | "cancelled"
  | "wrong_account"
  | "expired"
  | "failed";
const outcomes: ConfirmOutcome[] = [
  "confirmed",
  "cancelled",
  "wrong_account",
  "expired",
  "failed",
];

export type ConfirmReturn = {
  outcome: ConfirmOutcome;
  signIn?: "oidc";
  /** The other GitHub account, as GitHub's login grammar allows. */
  account?: string;
  write?: ReturnedWrite;
};

/** Reads and removes what the gateway's return carries in the address and
 * what this tab remembered before it left. */
export function takeConfirmationReturn(
  identity: string,
): ConfirmReturn | undefined {
  const params = new URLSearchParams(window.location.search);
  const outcome = params.get("confirmation") as ConfirmOutcome | null;
  if (!outcome) return undefined;
  const account = params.get("account") ?? undefined;
  params.delete("confirmation");
  params.delete("account");
  const rest = params.toString();
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash,
  );
  if (!outcomes.includes(outcome)) return undefined;
  let write: ReturnedWrite | undefined;
  let signIn: "oidc" | undefined;
  try {
    const raw = sessionStorage.getItem(returnKey);
    sessionStorage.removeItem(returnKey);
    const mark = JSON.parse(raw ?? "null") as {
      identity?: unknown;
      signIn?: unknown;
      at?: unknown;
      path?: unknown;
      write?: Partial<ReturnedWrite>;
    } | null;
    const w = mark?.write;
    if (
      mark &&
      mark.identity === identity &&
      mark.path === window.location.pathname &&
      typeof mark.at === "number" &&
      Date.now() >= mark.at &&
      Date.now() - mark.at < returnLifetime &&
      w &&
      typeof w.purpose === "string" &&
      typeof w.command === "string" &&
      typeof w.url === "string" &&
      w.url.startsWith("/api/v1/server/") &&
      typeof w.method === "string" &&
      (w.body === undefined || typeof w.body === "string")
    ) {
      write = w as ReturnedWrite;
      if (mark.signIn === "oidc") signIn = "oidc";
    }
  } catch {
    write = undefined;
  }
  return {
    outcome,
    ...(signIn && { signIn }),
    account:
      account && /^[A-Za-z0-9](?:-?[A-Za-z0-9]){0,38}$/.test(account)
        ? account
        : undefined,
    write,
  };
}
