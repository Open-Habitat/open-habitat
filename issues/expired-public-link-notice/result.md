An expired public entry shows a generic notice. Public content links use the same notice for an expired, withdrawn or unknown token. The notice has no title, owner or content. Signed-in owners still open their private view from the stable entry. Never-published, withdrawn and unknown stable entries retain the existing sign-in flow because that address also serves as a private bookmark.

The gateway regression returned the application shell before the fix. Focused tests cover expiry by the publication’s own deadline and by the site cap, owner access, republishing, localised notice, and the upstream access assertion boundary. No installation was changed.

## Decisions for later review

- Use a non-cacheable generic 404, not an expired-specific status or metadata. Do not widen upstream access exemptions to show the notice on an access-protected origin.
