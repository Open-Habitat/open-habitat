---
created: 2026-12-17
updated: 2026-12-17
type: task
reporter: jari
status: testing
priority: normal
preparation: ready
lane: docs-accuracy
---

# Operations guide and docs disagree with the code in six places

_Source: review_

## Description

Several statements in the documentation no longer match the code (checked against `main` on 17.12.2026):

1. `docs/operations.md` (Microsoft files section) says no Microsoft file tool uploads, moves, shares or deletes "at any level", but `internal/msmcp/areas.go` includes `upload-file-content`, `move-rename-onedrive-item`, `delete-onedrive-file`, `share-drive-item` and `create-drive-item-share-link` in the files area. Document per level what each tool can do.
2. `docs/operations.md` says the `nologin` shell makes the browser the only way in. The person and their agent own `~/.ssh/authorized_keys`, and a stock sshd may accept key login and `-N` port forwarding for a nologin account. Verify on a disposable machine and state what the operator has to configure (for example sshd `AllowUsers`/`AllowGroups` or a `Match` block) if SSH must be closed to Habitat accounts.
3. The backup list in `docs/operations.md` omits `/var/lib/oh-secrets/<person>`, although another section implies it is backed up.
4. `CHANGELOG.md` has no entries for 0.1.14 and 0.1.15.
5. ADR 0038 is cited in code and in `contracts/v1/conversation-*.schema.json` but does not exist in `docs/decisions/`.
6. The download block in `docs/operations.md` (installation, `curl` of the release archive) has no `--max-filesize`, so a misbehaving mirror can fill the disk before digest verification fails. Add a bound comfortably above the largest archive.

## Acceptance Criteria

- [x] Microsoft file tool levels match the files area, the pinned server's delegated scopes and the browser confirmation rules.
- [x] Verify what `nologin` does and does not block in a disposable Ubuntu 24.04 lab. Document the `sshd` allowlist that closes SSH access; no product change is needed.
- [x] Backup list includes each companion state directory, excluding messaging session state as required by the messaging section.
- [x] CHANGELOG includes 0.1.14 and 0.1.15, reconstructed from the tags and their commit ranges and dated by publication in UTC.
- [x] Schema descriptions no longer depend on ADR 0038. The decisions index gives the exact git-history lookup for code comments that still refer to the original decision.
- [x] The installation and upgrade block caps GitHub and mirror downloads with `--max-filesize`, including responses without a reported length on the documented curl version.

## Comments

### 2026-12-17T07:57:41Z · @worker

Ubuntu 24.04 with the stock OpenSSH 9.6p1 configuration: a locked nologin account rejected a command, but authenticated with a key and passed traffic through an SSH connection without a shell. With AllowUsers limited to the operator, the same key was rejected for the Habitat account and the operator still signed in. Existing SSH policy is operator-owned, so no product change or follow-up issue is needed. ADR 0038 was deliberately retired; keeping the historical pointer and removing schema dependencies is preferable to reviving an obsolete implementation description. The 1 GiB asset cap exceeds the largest inspected release asset (506,099,045 bytes); a loopback HTTPS test confirmed both advertised and unreported oversized bodies were rejected without leaving partial output.
