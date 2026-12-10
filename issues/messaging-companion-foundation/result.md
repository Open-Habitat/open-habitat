# Offline messaging policy, use boundary and recovery — partial

ADR 0043 and the Settings, Signal and WhatsApp issues now record both parent decisions: the recorded person UID can send to selected chats without a gateway permit or permission prompt, and the trusted app children share the existing companion UID. Neither decision permits moving device credentials into the agent account. No default was used.

The uninstalled fixture exercises the companion's staged links, generation/account binding, selected-chat handles, bounded external text, and one dispatch without retry. A separate typed use handler is guarded by the person's kernel UID. The existing gateway control listener remains status-only. During a transient outage, the companion hides selected chats from use and rejects reads and sends. Recovery requires the same adapter-verified account and current canonical peers; choices for missing peers are dropped. Tests cover withdrawal while paused, ignored stale transport callbacks, terminal loss of the same device, and no retry of an uncertain send. Fixture evidence and review: `/var/tmp/agent-keep/messaging-companion-foundation/` (new recovery evidence in `recovery/`).

## Remaining work

Implement the gateway Settings-session control operations and session invalidation, daemon/stdio tool wiring, installed use listener lifecycle, and supervised fake child processes with private native state. Complete end-to-end withdrawal, late adapter results, and transient transport recovery tests against that wiring. The supervisor must drop provider backlog first delivered after reconnect, not just callbacks stamped before recovery, and never retry sends. Settings must show a stale selection write as refused rather than as a successful withdrawal. No provider, new installed unit or listener, operator action, or user-facing feature is shipped by this partial implementation.

## Checks and review

Focused companion, gateway and daemon tests, contract drift, Project View and diff checks passed. The main and MCP relay command packages compiled (neither has tests). The distinct-UID lab passed, including denial of the second person and gateway on the widened fixture use socket. The lab tests the socket peer boundary and existing companion state isolation, not a supervised messaging child or the full Settings/agent flow. No live verification was performed: this slice installs no route or provider.

Independent critical review and findings assessment covered the original recipient authority and Unix peer separation changes, and separately the recovery diff. Recovery review confirmed and fixed two gaps: terminal evidence from an old transport epoch must revoke the same device, and a paused link must permit narrowing selections without allowing new grants. No new issue was filed.

## Decisions for later review

- Keep policy and content in memory for the fixture instead of writing a new state format. Restart restores no selections or authority. A real provider rollout must qualify state recovery separately.
- Refuse a contended send rather than queue it. This keeps send dispatch from outliving the response window because of a backlog, and leaves room for a pending policy change to take effect.
- Keep selected labels stable rather than letting an external metadata update rewrite what the agent sees. Handles, never labels, route the actual send.
- Preserve still-eligible picks and unexpired text through a transient outage rather than forcing relink. Fence use while paused, allow the current Settings generation to narrow but not widen picks, and require renewed account/peer proof before resuming. Terminal evidence stays scoped to the linked device, not one transport epoch, so it can still revoke that device after a reconnect.
