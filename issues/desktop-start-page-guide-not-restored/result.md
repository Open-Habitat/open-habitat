# Result

The saved guide reference resolves from the authored workspace start page once the conversation workspace is known. Reloading does not depend on the running agent answering a command-discovery request, reopen an explicitly closed guide, or replay the goal's action. The scope and selection remain owned by the conversation's panel memory.

The focused UI test covers the workspace arriving after the panel host. On Chromium, the open desktop guide, explicitly closed phone guide, and first-send goal recovery each passed 3/3 with two workers and reply jitter. The desktop case also passed in isolation. An exploratory 4× run exhausted the existing case budget during history loading or capture; that run is not counted as passing. The original desktop lab case passed 3/3 at v0.4.0 (`15a8e6cf2`).

## Changelog

- An open start-page guide stays open when you reload its conversation. A guide you closed stays closed.
