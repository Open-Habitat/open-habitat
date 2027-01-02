# The account menu shows the recognised address

After GitHub sign-in or reconnect, the account menu and Settings show the verified address from a preferred domain if this sign-in successfully recorded or reconfirmed it for the same account. If there is no preferred address, verification is unavailable, the address conflicts, or the store fails, the session keeps GitHub's public profile address (or no address if it is hidden). Recognition and token handoff are unchanged.

Existing sessions keep their saved profile through an upgrade and through idle renewal. The person sees the new address after a fresh GitHub sign-in or GitHub reconnect that confirms it. Profile completion can still fill missing fields, but cannot replace an address already in the session.

**Git author suggestion:** Keep using the session profile address as the editable suggestion during onboarding when no Git address was chosen. The person confirms or changes it before saving. Sign-in, reconnect and profile completion do not rewrite an existing Git author address.

## Verification

- Focused gateway tests passed ten times under `-race`, covering the fallback cases, proof superseded during handoff, and reconnect with a persisted pre-upgrade session. The daemon's Git identity tests passed under `-race`.
- The focused account-menu and Git identity onboarding browser checks passed with one worker, 4× CPU throttling and up to 250 ms reply jitter. `scripts/test-web-fast.sh` (3,331 tests), the UI reference and generated-contract checks passed.
- Astra reviewed the change and Fable independently checked the privacy boundary, with no findings. The review receipt was verified. No installed host or live GitHub account was used.

## Changelog

On sites that prefer organisation email domains, the account menu and Settings now show the verified address Habitat recorded at GitHub sign-in.
