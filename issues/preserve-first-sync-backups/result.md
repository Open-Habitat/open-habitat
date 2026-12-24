# First-sync backup preservation

Google Drive, Dropbox, OneDrive and SharePoint now give each first sync a dated backup folder beneath `~/.local/share/rclone/first-sync-backups/`, grouped by the local sync path. A retry of an interrupted choice keeps its dated folder and saves new copies in a different subfolder, so editing the same file between attempts cannot overwrite the first saved copy. An empty pass creates no backup directory. Microsoft connection-name migration leaves legacy recovery paths where they were.

Settings → Integrations and the generated `personal-data` skill point to new and old backups; Settings → Storage explains that they count toward storage use. No automatic cleanup or remote backup was added.

## Decisions for later review

- Use a new backup tree instead of creating dated children inside the old per-provider directories. Legacy trees can contain arbitrary filenames; separating the namespaces leaves those trees unchanged, and the recovery location follows the local sync path rather than the connection's mutable identity.
- Keep one dated folder per choice, with a unique subfolder per invocation, instead of reusing the exact rclone backup destination on retry. This retains both local versions if the same filename was edited again after interruption. rclone's high-level retries are disabled for the first pass for the same reason.
- Keep the choice ID in the existing native work directory and let rclone create backup folders on demand. A bisync ID alone does not authorize a retry; the unfinished native state still has to qualify. Mirrors have no native listings, so their pending marker records the choice before copying.

## Verification

Focused integration checks use pinned rclone v1.76.0 against synthetic folders. They verify mirror and bisync first choices in the same second, empty backups, spaces and ä in paths, interrupted mirror and bisync retries after another edit, and two native bisync conflicts retaining both numbered copies. The rule-pause fixture checks retries with and without a daemon restart; the Microsoft fixtures check skipped-library retry and preservation of legacy recovery paths during name migration.

An independent GPT-6 Astra review found no concrete way for a first sync to overwrite the only saved copy. The reviewer inspected the rebased tree; a local Git comparison confirmed that production integration code and the pin were unchanged from the requested review snapshot. Local inspection also found and fixed a Microsoft skipped-library retry that would have used a new dated folder before rclone had written resume listings. Review receipt: `2026-12-24-llm-review-preserve-first-sync-backups`.

Web type checking, 44 Integrations and Storage component tests, and both Chinese catalog checks passed. No browser spec or live provider account was used, and no installation was changed. Steady read-only mirrors still overwrite local changes by design; the backup guarantee covers the first sync and its retries. The issue stays in testing for a live connection trial.
