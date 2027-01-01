# Result: agent texts name the Settings sections that exist

Guides, generated personal-data skills, Microsoft and Zoom tool errors, Slack
and mail draft messages, the UI's connection-state notices and the operations
guide now send people to **Settings › Data for agents** (Finnish **Tiedot
agenteille**) instead of the old Settings → Integrations name. The personal-data
skill's generated-file marker and the mail account comment use the Finnish name
**Tiedot agenteille**.

The generated UI reference was refreshed from the browser catalogs, and the
Japanese, Simplified Chinese and Traditional Chinese catalogs carry the same
section name; the `.source.json` records follow the changed English text.

## Verification

- `go test -count=1 ./internal/daemon/integrations -run 'TestRemoteMCPMigrationSnapshots|TestFullPersonalDataSkill|TestZoom|TestMicrosoft.*(Error|Skill|Message)|TestHimalaya.*Config'` passed.
- `go test -count=1 ./internal/msmcp ./internal/msgmcp` passed.
- `go test -count=1 ./internal/cli -run 'Test(Slack|MailDraft|Guide|Help)'` passed.
- `python3 scripts/generate-ui-reference.py --check` passed, and
  `vitest run src/i18n/catalogs.test.ts` passed.

## Limits

No live provider or browser was used; the change is text in catalogs, guides
and fixed error replies. The administrator page under Server administration is
still named Integrations and its references were left as they were.
