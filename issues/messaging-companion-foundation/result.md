# Offline messaging policy and use boundary — partial

ADR 0043 and the Settings, Signal and WhatsApp issues now record both parent decisions: the recorded person UID can send to selected chats without a gateway permit or permission prompt, and the trusted app children share the existing companion UID. Neither decision permits moving device credentials into the agent account. No default was used.

The uninstalled fixture exercises the companion's staged links, generation/account binding, selected-chat handles, bounded external text, and one dispatch without retry. A separate typed use handler is guarded by the person's kernel UID. The existing gateway control listener remains status-only. Fixture evidence and review: `/var/tmp/agent-keep/messaging-companion-foundation/`.

## Remaining work

Implement the gateway Settings-session control operations and session invalidation, daemon/stdio tool wiring, installed use listener lifecycle, and supervised fake child processes with private native state. Complete end-to-end withdrawal, late adapter results, and non-destructive transient transport recovery tests against that wiring. No provider, new installed unit or listener, operator action, or user-facing feature is shipped by this partial implementation.

## Checks and review

Focused companion tests and contracts passed; the distinct-UID lab passed, including denial of the second person and gateway on the widened fixture use socket. The lab tests the socket peer boundary and existing companion state isolation, not a supervised messaging child or the full Settings/agent flow. Project View and diff checks passed. Gateway and daemon/relay qualification did not run; they are not wired. No live verification was performed.

Independent critical review (recipient authority and Unix peer separation) and findings assessment covered the partial diff. The fixes reject contended sends instead of queueing, fence malformed wrong-account events, freeze selected labels, and remove unread expired text. The unimplemented recovery and wiring remain in this issue; no new issue was filed.

## Decisions for later review

- Keep policy and content in memory for the fixture instead of writing a new state format. Restart restores no selections or authority. A real provider rollout must qualify state recovery separately.
- Refuse a contended send rather than queue it. This keeps send dispatch from outliving the response window because of a backlog, and leaves room for a pending policy change to take effect.
- Keep selected labels stable rather than letting an external metadata update rewrite what the agent sees. Handles, never labels, route the actual send.
