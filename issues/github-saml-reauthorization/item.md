---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Reported code-host failure
source_ref: taskfleet:01mb7rtrrxm1qtz5643w4ck2td/github-saml-reauthorization
originating_run: 01mb7rtrrxm1qtz5643w4ck2td
originating_run_kind: spinoff
---

# GitHub single sign-on blocks repositories without saying how to re-authorize GitHub CLI

## Description

After a member first links their SAML identity, GitHub can still accept their CLI token for /user while denying a private organization repository. In a reported occurrence GitHub named the GitHub CLI OAuth app in the 403. The offered SSO link did not repair the credential; signing in through the organization and running gh auth refresh did.

With a synthetic account, return 200 from /user and 403 with X-GitHub-SSO: required from GET /repos/example-org/private. A device-connected account currently shows a generic lookup error. The sign-in-bound warning offers Reconnect, which authorizes the site OAuth app rather than GitHub CLI. Identify the refusal without treating a plain 403 as SSO, say how to renew the right credential, and keep the authorization URL private.
