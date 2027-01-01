---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: high
related: ['@github-saml-reauthorization']
preparation: ready
lane: unlaned
---

# Renewing GitHub access after single sign-on must not need the terminal

## Description

When an organisation starts using SAML single sign-on, people lose access to its repositories in Habitat until their GitHub credential is authorised again. The guidance from `github-saml-reauthorization` sends everybody to the terminal for `gh auth refresh --hostname github.com`. Most of these people are not developers, and the maintainer does not accept that they have to run such a command (1.1.2027).

It is also the wrong first advice for many. Which application GitHub refuses depends on whose token `gh` holds:

- **The site's own GitHub app**, where the person signed in to Habitat with GitHub and that token was installed. A live case on 1.1.2027: GitHub named the site's app in the 403, and *Reconnect* on Code hosts restored both `git fetch` and `gh`. No terminal was needed. This answers the check that `github-saml-reauthorization` left open about the site app.
- **GitHub CLI**, where the token came from a device sign-in or the person's own `gh auth login`. Here *Reconnect* authorises another app. Habitat already runs GitHub CLI's device sign-in from the browser for a first connection (`ConnectDevice`), but offers only *Disconnect* once connected.

The warning lost its button when the guidance changed, so the first group now has a longer way than before.

## Expected behaviour

The warning about single sign-on has one button that renews the credential the person really uses, in the browser. GitHub's `X-OAuth-Client-Id` response header tells which app the token belongs to, without guessing from the name. For the site's app it starts the reconnect; for GitHub CLI, the device sign-in with its code in the browser. The terminal command stays in the guide for credentials Habitat does not manage.

## Constraints

- The organisation's own sign-in has to be active in the browser first, so the button leads through it in order.
- The result is checked against the repository that was refused, not against the account alone.
- Renewing keeps the account and the scopes, and never replaces a credential the person made themselves without telling them.
- SSH keys are authorised on GitHub's own page; say so only to those who use one.

## Acceptance Criteria

- [ ] A person whose token belongs to the site's app gets access back with the button and GitHub's own pages only.
- [ ] The same holds for a token of GitHub CLI.
- [ ] The guidance names the terminal only when Habitat cannot renew the credential.
- [ ] After renewal the refused repository is read again, and the warning goes away or says what is still missing.
