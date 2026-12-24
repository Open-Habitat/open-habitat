import { sharedRoute } from "./signInReturn";

// What another person shared opens without an AI account of one's own: the
// outputs place with its received shares, and an invitation to a shared
// conversation, whose agent runs on the owner's side. Every other view
// starts or continues the person's own agent work and waits for onboarding.
export const opensWithoutAI = (pathname: string) =>
  pathname === "/shares" || sharedRoute.test(pathname);
