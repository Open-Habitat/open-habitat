# Integrations page loads whoever saved it

`contracts/v1/common.schema.json` now holds the one definition of a person: `subject`, `qualifiedSubject`, and `actor` (root or a subject). The integrations page and the access list's teams use `actor` in place of a pattern that knew only root and GitHub. The other copies of the correct patterns refer to the same definitions, so a new sign-in source is admitted everywhere at once. Nothing is migrated: the saved data was right and only its reading failed.

The row used to call any unknown actor a GitHub id. It now names the administrator as the access list does, or shows only the day.

## Proof

- `web/src/app/serverIntegrations.test.ts` loads integrations and teams saved by root, GitHub, local and OpenID Connect administrators. Before the fix the local and OpenID Connect cases failed.
- `TestContractAdmitsEveryForm` in `internal/subject` holds the contract to the forms the product makes.
- A browser case signs in with a virtual passkey, saves an app and opens the page.

## Limits

Not tried on an installed server, and no real OpenID Connect administrator.

## Decisions for later review

- **One malformed row still refuses the whole integrations list.** The access list instead leaves such a row out and says that the list is incomplete. Here a missing row reads as "not set up", and an administrator could then overwrite a working app. The alternative is a row marked unreadable; it needs its own state in the page.
