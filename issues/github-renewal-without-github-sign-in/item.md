---
created: 2027-01-02
updated: 2027-01-02
type: feature
status: in-progress
priority: high
preparation: ready
---

# Renew GitHub access on a site with organisational sign-in

On a site where people sign in through their organisation's identity provider, the button *Restore GitHub access* does not work: the renewal route belongs to GitHub sign-in and answers 404 (tried with v0.8.0 and the repository's test provider). An account that came from GitHub keeps its installed GitHub token, and `gh` goes on working until the token needs a new authorisation, for example when a GitHub organisation begins to require its own single sign-on. After that the person has no way in the browser to renew it, and nobody should be sent to a terminal for it.

The site configuration does not accept the GitHub OAuth fields beside `oidc`, so a site that moves its sign-in also loses the app that the renewal uses.

## Acceptance Criteria

- [ ] On a site with organisational sign-in, a person can connect and renew their GitHub account in the browser, including an organisation's single sign-on.
- [ ] It is a connection of a code host, never a way to sign in to Habitat: it cannot open another account or change who the person is.
- [ ] An account that was created from GitHub renews only the same GitHub account, or says plainly that another one was chosen.
- [ ] A site moving to OIDC does not need to configure its old GitHub OAuth app or enable GitHub sign-in.
- [ ] GitHub sign-in sites and local sign-in sites work as before.
