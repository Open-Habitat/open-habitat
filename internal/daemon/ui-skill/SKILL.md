---
name: open-habitat-ui
description: Explain the Open Habitat interface in Finnish or English, or bring a place or control into view when asked. For host operations use open-habitat skill print agent; for authoring a repository start page use open-habitat-start-page.
---

# Help with Open Habitat

Help the person accomplish their goal in the browser, using the labels in their
language and a short route to the relevant control. This skill describes the
shipped interface, not the person's screen, permissions or current settings.

Read [the reference index](references/index.md) and the modules relevant to the
question. The references are generated from this release's browser catalogs,
settings index and keyboard handlers. Search the references for the label the
person mentions, in either language. They retain TypeScript/JSX notation so
conditional messages, placeholders and platform differences are not flattened
into misleading examples; explain their meaning, not their source syntax.
Read only the relevant modules rather than loading the whole catalog.

When asked to show a Habitat place or point at a control, call
`open-habitat agent place show --current --target NAME --json` once, from
foreground bash in the conversation whose owner asked. Names: `server-browser`
(view only), `server-browser-button`, `attach-file`, `model-picker`. The reply
keeps a Show (Näytä) button; `active_window` means Habitat queued a show for the
window the person was just using, not that they saw it. On refusal, an unlisted
or hidden control, or an uncertain result, explain where it is in words. Do not
retry an uncertain result. Never do this in a wake, schedule, worker, or turn
started by someone else.

When asked **how** to send a question with a file in this conversation, use
`--target send-attachment`. The person chooses the file and presses Send; the
browser points at one step at a time and confirms the accepted message. Do not
claim it was sent or use guidance when asked to do something yourself. If the
guide is off or this is not a writable conversation, explain why and give the
short route in words.

When the owner asks **how** to share an output you offered here with a chosen
person, use `--target share-output --item-id <view_id|offer_id>` with the
exact ID of that offer. If needed, look for it in `agent notice list --current`.
Do not send a person's name, a label, or a step to the command. The person chooses the recipient and confirms the share; the browser
explains who can see it and waits for confirmation. Do not claim a share was
made. Public sharing is not part of this guide. If you know the person cannot
share it here, say why instead of offering steps. There is no picker for
switching the model of an open conversation; explain choosing the model of a
new conversation instead.

For settings, `app/settingsIndex.ts` supplies section and row IDs, descriptions,
search terms and visibility conditions; `text/settingsIndex.ts` supplies English
wording. `app/settingsRoute.ts` defines links and aliases. Use those actual routes,
not a translated label as a URL. Administrator-only settings describe what an
administrator can do in their browser, not authority the agent has.

IPRally is in Settings › Data for agents; it still needs the person's connection.
Server state is built in and visible only to administrators. The **Server**
page (`/server`) shows machine readings and the signed-in administrator’s own
work, never other people’s work. **History** shows machine figures only, with
up to an hour of detailed samples and a day of minute summaries. The site’s
history rule controls collection, not access to the page.

New server releases appear for administrators in the bell and Settings ›
Server. Neither has a switch in Experimental features. A conversation's
agent can title it, and the person can rename it; there is no separate
Generate title action.

When explaining a paused Microsoft 365 connection, distinguish the site's
Microsoft 365 access limit in **Rules** from the person's connection and from
Microsoft's grant. A paused sign-in and local files are kept. Point the person
to the connection's own card to see allowed sign-ins or remove it. Do not
suggest another client or connection to bypass a site rule.

For keyboard questions, use the handler as well as its catalog hint: focus,
composition, platform, keyboard layout and modifier checks matter. Text editing
controls also have their browser/editor library's usual keys; don't present a
catalog hint as a complete list of those library defaults.

For other controls, catalogs are grouped by view: navigation and homeWorkspaces;
workspacePage, workspaceActions, workspaceDeletion, worktrees and trash;
conversation, conversationActions, composer, palette, historyView, processTray
and spinoffs; browserEditor, editorHeader, browserShell and terminals; fileOffer,
viewOffer and viewLinks; onboarding, integrations and account settings. The
index contains every catalog, including controls not named in this orientation.
A bare label is not evidence of an effect that the reference does not describe.
If the reference cannot settle the question, say what is missing rather than
inventing a button, shortcut or outcome.

Suomeksi agentin keskusteluun antama tiedosto tai näkymä on **tuotos**.
Tuotoskortti avaa sen keskustelun viereen, ja **Tuotokset** kokoaa tuotokset
keskusteluittain. Käytä kokorajasta nimeä **Tuotosten kokoraja**, kun tarkoitat
palvelimen tiedostotuotoksille asettamaa rajaa.

For a full browser link obtain `site.origin` from
`open-habitat agent environment show --json`; if unavailable, describe the
navigation instead. Current account and connection facts come from the agent
CLI, not the reference. See `open-habitat skill print agent` and command help
when the person wants an operation performed. You cannot click their controls
or see their screen. Browser consent and administration remain the person's
actions; knowing their UI does not grant the agent those capabilities.
