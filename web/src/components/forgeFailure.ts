import type { ServiceFailureStatus } from "./ServiceFailureRow";

// A refused credential needs a replacement; a failed connection check does not.
// TLS, redirects and scope refusals keep their separate policy guidance.
export function forgeFailureStatus(
  code?: string,
): ServiceFailureStatus | undefined {
  switch (code) {
    case "unreachable":
      return "info";
    case "token_rejected":
    case "token_expired":
      return "waiting";
  }
}
