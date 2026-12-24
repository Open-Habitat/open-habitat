# Result

A setup link made by root itself no longer suggests `root`. Both the name and the account field start empty, and the page asks for the name first. A link made with `sudo` from another account still suggests that account.

## Proof

`TestGrantPreview` covers the preview and the link itself; it failed before the fix. The provision package passes.

## Limits

- A name already saved as `root` stays until the person changes it.

## Decisions for later review

- The suggestion is dropped where the link is made, so the command's own output does not name it either. Only the page could have ignored it, but `root` is never a free account name.
- Administrator tables still show account names, not display names.
