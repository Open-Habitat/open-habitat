# Result

New workspace opens on the folder form when GitHub is known to be disconnected and the person has not selected a source or followed a repository link. Choosing Clone preserves that choice on reload. For a person who signs in to Habitat without GitHub, the GitHub notice links to the existing connection row in Settings. GitHub sign-in still uses its existing reconnect flow.

## Proof and limits

The local sign-in regression reproduced the missing folder form on desktop and phone. Four Chromium cases passed in Finnish and English at 1440 and 390 CSS pixels. They cover starting a folder, selecting Clone, reading the connection action in Explain mode, and going to Settings without first starting GitHub OAuth. The browser test for GitHub sign-in exercises the existing reconnect action from the explicit Clone choice. A component test verifies the link from a configured Gitea repository back to the clone list with GitHub disconnected. No real GitHub account or installed host was used.

## Decisions for later review

- Default to the folder when GitHub is known to be disconnected, rather than waiting on or jumping to another repository catalog. A clone from any configured provider is still one selection away. A repository link or explicit source still takes precedence.
- Send people to the existing connection flow rather than starting an authorization from the workspace form. This keeps consent and the permissions explanation in Settings for non-GitHub sign-in.
