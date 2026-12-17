# IPRally OAuth registration: verification

`460fd10ab` shipped in v0.1.19. A first Habitat-managed connection selects dynamic client registration and retains `offline_access`. Reconnect upgrades the old default only if it has no stored tokens, so a failed metadata-client attempt can be retried without removing the connection. Pi still owns the credentials, and existing tokens and explicit native settings are left alone.

Re-ran the focused integrations race tests with the sealed Pi wrapper: `go test -race -count=1 -v ./internal/daemon/integrations -run 'Test(IPRally|PiOAuthBuiltRuntimeIPRallyRegistration|RemoteMCPMigrationSnapshots|Trello|Atlassian)'`, with `OH_INTEGRATIONS_PI` pointing to the release runtime's `bin/pi`. New-entry configuration, grant and settings preservation, and the Trello and Atlassian checks passed. The pinned Pi test passed against a loopback provider: the old metadata client was refused; normal reconnect reached the authorization step with a dynamically registered client, then accepted the synthetic callback and refreshed without opening a browser.

No licensed IPRally account or live IPRally endpoint was used. This verifies the shipped fix, not live consent or a licensed search.
