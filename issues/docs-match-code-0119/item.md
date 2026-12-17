---
created: 2026-12-17
updated: 2026-12-17
type: task
reporter: jari
status: open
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

- [ ] Microsoft file tool levels documented to match `internal/msmcp/areas.go`.
- [ ] SSH access for nologin accounts verified and documented, with the operator configuration that closes it; follow-up issue filed if a product change is warranted.
- [ ] Backup list includes the per-person secrets directory.
- [ ] CHANGELOG has 0.1.14 and 0.1.15 entries.
- [ ] ADR 0038 exists or the references are corrected.
- [ ] Download `curl` commands carry `--max-filesize`.
