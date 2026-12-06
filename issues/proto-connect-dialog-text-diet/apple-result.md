# Apple account connection: rank 4 result

The new-account opening replaces the generic agent warning with short access descriptions on the existing service checkboxes, in Finnish and English. Mail explicitly includes sending as well as reading, deleting and saving drafts: the Apple connection configures SMTP, so the former “Reading and drafts” hint was not enough on its own. Calendar and contacts each name their own read, create, edit and delete access. No warning about unrelated files appears in the picker.

The controls and service defaults are unchanged. The password-creation steps and two-factor help still appear on the password step; the credential-use and storage disclosure is still visible on the credentials step before Connect. Add-service and renewal screens, permissions, credential handling and authentication behavior were not changed.

## Verification

- `./scripts/test-focused.sh --area web` passed Biome, TypeScript and all 2,466 Vitest tests.
- `./scripts/test-focused.sh --area browser --spec integrations-apple.spec.ts` passed both isolated Chromium cases. The spec checks the picker’s accessible service copy and axe scan, password help at its step, and disclosure before submission. The synthetic journeys also cover contacts-only connection, refused credentials, adding mail and calendar without resending the stored password, removal and onboarding.

No prototype or live provider interaction. The browser cases use synthetic providers and do not establish live Apple behavior.
