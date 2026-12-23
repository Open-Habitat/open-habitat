# A signed-out link offers to sign in

View and file links say "Sign in" on every server. The sign-in behind the button already followed the server's source. Putting the passkey sheet away leaves the offer in place.

## Proof

A component test failed first, on the label and on the error after a cancelled passkey.

## Decisions for later review

- **The button names no provider.** Asking the server for its source first would allow "Sign in with a passkey", at the cost of another request before the page can show anything.
- **A withdrawn link still asks for a sign-in.** Saying that it was withdrawn would tell a signed-out visitor which addresses have existed; the page treats withdrawn, unknown and another person's addresses alike on purpose.
