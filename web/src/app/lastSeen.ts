import { clearOutboxes } from "./outbox";

// Who this device last showed, kept in local storage so that a page opened
// without a connection can show that person's own unsent writing (the outbox
// and the draft). It is only "last seen": the page proves nothing with it and
// asks the host who is signed in as soon as it can. It goes the moment the
// person's browser state is cleared (sign-out, a 401, a session change), and
// another person's identity replacing it clears the previous person's
// writing too, which a page opened offline could otherwise show to them.

const key = "nah:last-seen-identity";
const shape = /^wid_[A-Za-z0-9_-]{8,80}$/;

export function lastSeenIdentity(): string | undefined {
  try {
    const value = window.localStorage.getItem(key);
    return value && shape.test(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Notes who is signed in; if somebody else was last seen, their unsent
 * writing on this device goes. */
export function rememberIdentity(identity: string) {
  const previous = lastSeenIdentity();
  try {
    window.localStorage.setItem(key, identity);
  } catch {
    /* Storage may be disabled: the page then just has no offline writing. */
  }
  if (previous && previous !== identity) {
    clearOutboxes(previous);
    for (const name of Object.keys(sessionStorage))
      if (name.startsWith(`nah:${previous}:`)) sessionStorage.removeItem(name);
  }
}

export function forgetIdentity() {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* As above. */
  }
}
