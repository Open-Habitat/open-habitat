#!/usr/bin/env python3
"""Offline JSON Schema and cross-fixture validation for host contract v1."""
from __future__ import annotations
import json
from pathlib import Path
from datetime import datetime
from uuid import UUID
from referencing import Registry, Resource
from jsonschema import Draft202012Validator, FormatChecker, ValidationError

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "contracts" / "v1"
SCHEMA_FILES = sorted(BASE.glob("*.schema.json"))

format_checker = FormatChecker()

@format_checker.checks("date-time")
def valid_datetime(value: object) -> bool:
    if not isinstance(value, str):
        return True
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.tzinfo is not None
    except ValueError:
        return False

@format_checker.checks("uuid")
def valid_uuid(value: object) -> bool:
    if not isinstance(value, str):
        return True
    try:
        UUID(value)
        return True
    except ValueError:
        return False

schemas = {}
registry = Registry()
for path in SCHEMA_FILES:
    data = json.loads(path.read_text())
    Draft202012Validator.check_schema(data)
    schemas[path.name] = data
    registry = registry.with_resource(data["$id"], Resource.from_contents(data))

checks = {
    "account-preferences.json": "account-preferences.schema.json",
    "workspace-quick-choices.json": "workspace-quick-choices.schema.json",
    "antigravity-waiting.json": "antigravity.schema.json",
    "antigravity-login.json": "antigravity-login.schema.json",
    "secrets-status.json": "secrets-status.schema.json",
    "teams-signatures.json": "teams-signature.schema.json",
    "microsoft-protected-view.json": "microsoft-protected.schema.json",
    "microsoft-protected-location.json": "microsoft-protected.schema.json",
    "microsoft-protected-allow.json": "microsoft-protected.schema.json",
    "messaging-settings-linking.json": "messaging-settings.schema.json",
    "messaging-settings-available.json": "messaging-settings.schema.json",
    "messaging-settings-selection.json": "messaging-settings.schema.json",
    "site-language.json": "site-language.schema.json",
    "site-sign-in.json": "site-sign-in.schema.json",
    "passkey-list.json": "passkeys.schema.json",
    "passkey-list-link-session.json": "passkeys.schema.json",
    "sign-in-link-setup.json": "passkeys.schema.json",
    "sign-in-link-invite.json": "passkeys.schema.json",
    "sign-in-link-recovery.json": "passkeys.schema.json",
    "sign-in-link-name.json": "passkeys.schema.json",
    "passkey-sign-in-ceremony.json": "passkeys.schema.json",
    "passkey-setup-ceremony.json": "passkeys.schema.json",
    "passkey-revoked.json": "passkeys.schema.json",
    "account-keys.json": "account-keys.schema.json",
    "account-keys-none.json": "account-keys.schema.json",
    "own-machines.json": "own-machines.schema.json",
    "own-machines-off.json": "own-machines.schema.json",
    "search.json": "search.schema.json",
    "search-building.json": "search.schema.json",
    "first-route.json": "first-route.schema.json",
    "active-device.json": "active-device.schema.json",
    "agent-instructions.json": "agent-instructions.schema.json",
    "agent-instructions-missing.json": "agent-instructions.schema.json",
    "editor-file-read.json": "workspace-editor-files.schema.json",
    "editor-file-save.json": "workspace-editor-files.schema.json",
    "editor-file-list.json": "workspace-editor-files.schema.json",
    "editor-file-stat.json": "workspace-editor-files.schema.json",
    "file-view.json": "file-view.schema.json",
    "file-view-list.json": "file-view.schema.json",

    "agent-history-list.json": "agent-history-list.schema.json",

    "notice.json": "notice.schema.json",
    "notice-full-quota.json": "notice.schema.json",
    "agent-environment.json": "agent-environment.schema.json",
    "agent-environment-not-in-use.json": "agent-environment.schema.json",
    "agent-workspaces.json": "agent-workspaces.schema.json",
    "agent-conversation.json": "agent-conversation.schema.json",
    "agent-conversation-successor.json": "agent-conversation.schema.json",
    "conversation-archived-error.json": "error.schema.json",
    "agent-conversation-list.json": "agent-conversation-list.schema.json",
    "agent-work.json": "agent-work.schema.json",
    "agent-message-sent.json": "agent-message-sent.schema.json",
    "agent-title-set.json": "agent-title-set.schema.json",

    "workspace-git.json": "workspace-git.schema.json",
    "workspace-icon-suggestions.json": "workspace-icon-suggestions.schema.json",
    "workspace-icon-suggestions-failed.json": "workspace-icon-suggestions.schema.json",
    "terminal-list.json": "terminal.schema.json",
    "workspace-deletion-check.json": "workspace-deletion.schema.json",
    "workspace-trash.json": "workspace-deletion.schema.json",
    "directory-restored.json": "workspace-deletion.schema.json",
    "workspace-trash-emptied.json": "workspace-deletion.schema.json",
    "workspace-worktrees.json": "workspace-worktrees.schema.json",
    "workspace-worktrees-cleaned.json": "workspace-worktrees.schema.json",
    "workspace-worktree-rule.json": "workspace-worktrees.schema.json",
    "attachments.json": "attachments.schema.json",
    "pi-message.json": "pi-message.schema.json",
    "pi-message-reply.json": "pi-message.schema.json",
    "pi-message-reply-file.json": "pi-message.schema.json",
    "pi-held.json": "pi-held.schema.json",
    "conversation-members.json": "conversation-members.schema.json",
    "conversation-shares.json": "conversation-shares.schema.json",
    "conversation-guest.json": "conversation-guest.schema.json",
    "turn-mark.json": "turn-mark.schema.json",
    "turn-mark-not-now.json": "turn-mark.schema.json",
    "read-position-result.json": "read-position.schema.json",
    "read-position-stale.json": "read-position.schema.json",
    "read-position-list.json": "read-position.schema.json",
    "agent-section.json": "agent-section.schema.json",
    "agent-show-history.json": "agent-show.schema.json",
    "agent-show-delivery.json": "agent-show.schema.json",
    "agent-runs.json": "agent-runs.schema.json",
    "agent-wake.json": "agent-wake.schema.json",
    "agent-wake-list.json": "agent-wake.schema.json",
    "agent-schedule-list.json": "agent-schedule.schema.json",
    "agent-schedule-change.json": "agent-schedule.schema.json",
    "agent-schedule-runs.json": "agent-schedule.schema.json",
    "process-inventory.json": "process.schema.json",
    "process-output.json": "process.schema.json",
    "process-stop.json": "process-control.schema.json",
    "process-event.json": "process-event.schema.json",
    "spinoffs.json": "spinoffs.schema.json",
    "spinoffs-chain.json": "spinoffs.schema.json",
    "spinoff-work.json": "spinoff-work.schema.json",
    "rest.json": "rest.schema.json",
    "snapshot.json": "snapshot.schema.json",
    "account-storage.json": "account-storage.schema.json",
    "account-storage-not-in-use.json": "account-storage.schema.json",
    "account-storage-breakdown.json": "account-storage-breakdown.schema.json",
    "subscription-usage.json": "subscription-usage.schema.json",
    "account-storage-breakdown-measuring.json": "account-storage-breakdown.schema.json",
    "account-sessions.json": "device-link.schema.json",
    "device-link-status.json": "device-link.schema.json",
    "server-storage.json": "server-storage.schema.json",
    "server-release.json": "server-release.schema.json",
    "server-storage-not-in-use.json": "server-storage.schema.json",
    "server-conversations.json": "server-conversations.schema.json",
    "server-resources.json": "server-resources.schema.json",
    "server-resources-unavailable.json": "server-resources.schema.json",
    "server-resources-history-hour.json": "server-resources-history.schema.json",
    "server-resources-history-day.json": "server-resources-history.schema.json",
    "server-processes-off.json": "server-processes.schema.json",
    "server-processes.json": "server-processes.schema.json",
    "account-resource-stop-request.json": "account-resource-stop-request.schema.json",
    "account-resource-stop.json": "account-resource-stop.schema.json",
    "account-resources.json": "account-resources.schema.json",
    "account-resources-partial.json": "account-resources.schema.json",
    "conversation-capacity.json": "conversation-capacity.schema.json",
    "server-access.json": "server-access.schema.json",
    "server-invites.json": "server-invites.schema.json",
    "server-access-change.json": "server-access.schema.json",
    "server-access-changed.json": "server-access.schema.json",
    "server-access-lookup.json": "server-access.schema.json",
    "server-access-role.json": "server-access.schema.json",
    "server-integrations.json": "server-integrations.schema.json",
    "server-integrations-set.json": "server-integrations.schema.json",
    "server-integrations-clear.json": "server-integrations.schema.json",
    "server-integrations-tenant-set.json": "server-integrations.schema.json",
    "server-integrations-tenant-remove.json": "server-integrations.schema.json",
    "server-ai-settings.json": "server-ai-settings.schema.json",
    "server-ai-settings-change.json": "server-ai-settings.schema.json",
    "server-onboarding.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-set.json": "server-onboarding.schema.json",
    "server-onboarding-change.json": "server-onboarding.schema.json",
    "server-onboarding-site-key.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-delete.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-copies.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-check.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-seed.json": "server-onboarding.schema.json",
    "server-onboarding-site-key-rotation.json": "server-onboarding.schema.json",
    "site-onboarding.json": "site-onboarding.schema.json",
    "server-storage-change.json": "server-storage-change.schema.json",
    "server-conversations-change.json": "server-conversations-change.schema.json",
    "command-request.json": "command.schema.json",
    "command-result.json": "command.schema.json",
    "github-disconnect-request.json": "command.schema.json",
    "error.json": "error.schema.json",
    "origin-error.json": "error.schema.json",
    "reauthentication-required.json": "error.schema.json",
    "operation-partial.json": "operation.schema.json",
    "annotations.json": "annotations.schema.json",
    "history-page.json": "history.schema.json",
    "recap.json": "recap.schema.json",
    "rewind-preview.json": "rewind.schema.json",
    "rewind-request.json": "rewind.schema.json",
    "rewind-result.json": "rewind.schema.json",
    "rewind-turn-changes.json": "rewind.schema.json",
    "rewind-turn-diff.json": "rewind.schema.json",
    "context-detail.json": "context-detail.schema.json",
    "compaction-request.json": "compaction.schema.json",
    "compaction-result.json": "compaction.schema.json",
    "side-answer-request.json": "side-answer.schema.json",
    "side-answer-result.json": "side-answer.schema.json",
    "reload-request.json": "reload.schema.json",
    "reload-result.json": "reload.schema.json",
    "claude-login.json": "claude-login.schema.json",
    "google-login.json": "google-login.schema.json",
    "pi-status.json": "pi-status.schema.json",
    "pi-attempt.json": "pi-attempt.schema.json",
    "agent-pi-attempt.json": "pi-attempt.schema.json",
    "pi-models.json": "pi-models.schema.json",
    "pi-models-default-update.json": "pi-models.schema.json",
    "pi-model-update-undo.json": "pi-model-update.schema.json",
    "pi-models-registered-routes.json": "pi-models.schema.json",
    "pi-model-list.json": "pi-model-list.schema.json",
    "pi-credentials-registered-routes.json": "pi-credentials.schema.json",
    "experimental-features.json": "experimental-features.schema.json",
    "experimental-feature-update.json": "experimental-features.schema.json",
    "workspace-subscriptions.json": "workspace-subscriptions.schema.json",
    "workspace-subscription-change.json": "workspace-subscriptions.schema.json",
    "workspace-subscription-login-refused.json": "workspace-subscription-login.schema.json",
    "recap-settings.json": "recap-settings.schema.json",
    "recap-settings-update.json": "recap-settings.schema.json",
    "pi-conversation-create.json": "pi-conversation-create.schema.json",
    "workspace-change.json": "workspace-change.schema.json",
    "conversation-archive-request.json": "conversation-archive.schema.json",
    "conversation-archive-reply.json": "conversation-archive.schema.json",
    "conversation-archive-refusal.json": "conversation-archive.schema.json",
    "github-repos.json": "github-repos.schema.json",
    "github-repository.json": "github-repository.schema.json",
    "github-clones.json": "github-clone.schema.json",
    "integrations.json": "integrations.schema.json",
    "gitea-connect.json": "gitea-connection.schema.json",
    "gitea-connected.json": "gitea-connection-change.schema.json",
    "gitea-disconnected.json": "gitea-connection-change.schema.json",
    "gitea-repos.json": "gitea-repos.schema.json",
    "gitlab-connect.json": "gitlab-connection.schema.json",
    "gitlab-connected.json": "gitlab-connection-change.schema.json",
    "gitlab-checked-expired.json": "gitlab-connection-change.schema.json",
    "gitlab-disconnected.json": "gitlab-connection-change.schema.json",
    "gitlab-tokens.json": "gitlab-tokens.schema.json",
    "integration-files-roots.json": "integration-files.schema.json",
    "integration-files-folder.json": "integration-files.schema.json",
    "microsoft-pin-quote.json": "microsoft-pin.schema.json",
    "microsoft-pin-resume.json": "microsoft-pin.schema.json",
    "microsoft-pin-status.json": "microsoft-pin.schema.json",
    "microsoft-pin-stop.json": "microsoft-pin.schema.json",
    "gitlab-repos.json": "gitlab-repos.schema.json",
    "integration-connect.json": "integration-account.schema.json",
    "integration-connected.json": "integration-change.schema.json",
    "integration-removed.json": "integration-change.schema.json",
    "integration-apple-add.json": "integration-account.schema.json",
    "integration-apple-added.json": "integration-change.schema.json",
    "integration-login-device.json": "integration-login.schema.json",
    "integration-login-paste.json": "integration-login.schema.json",
    "integration-login-folders.json": "integration-login.schema.json",
    "editor-status.json": "editor.schema.json",
    "browser-status.json": "browser.schema.json",
    "browser-stopped.json": "browser.schema.json",
    "browser-control.json": "browser.schema.json",
    "browser-agent-status.json": "browser.schema.json",
    "browser-agent-request.json": "browser.schema.json",
    "editor-handoff.json": "editor.schema.json",
    "editor-open.json": "editor.schema.json",
    "views.json": "view.schema.json",
    "view-handoff.json": "view.schema.json",
    "view-addresses.json": "view-address.schema.json",
    "view-shares.json": "view-share.schema.json",
    "view-address.json": "view-address.schema.json",
    "view-address-ensure.json": "view-address.schema.json",
    "view-address-ensure-offer.json": "view-address.schema.json",
    "view-address-publish.json": "view-address.schema.json",
    "view-address-delete.json": "view-address.schema.json",
    "view-address-open.json": "view-address.schema.json",
    "server-view-publications.json": "view-address.schema.json",
    "notice-view.json": "notice.schema.json",
    "file-offers.json": "file-offer.schema.json",
    "file-offer.json": "file-offer.schema.json",
    "notice-file-offer.json": "notice.schema.json",
    "composer-start-page.json": "composer.schema.json",
    "start-page-check-request.json": "start-page-check.schema.json",
    "start-page-check-valid.json": "start-page-check.schema.json",
    "start-page-check-invalid.json": "start-page-check.schema.json",
    "composer-commands.json": "composer.schema.json",
    "composer-start-page-unavailable.json": "composer.schema.json",
    "composer-files.json": "composer.schema.json",
    "composer-file-preview.json": "composer.schema.json",
    "composer-file-tree.json": "composer.schema.json",
    "composer-bash.json": "composer.schema.json",
    "speech-key.json": "speech.schema.json",
    "speech-key-update.json": "speech.schema.json",
    "speech-project-key-update.json": "speech.schema.json",
    "speech-session.json": "speech.schema.json",
    "speech-error.json": "error.schema.json",
    "server-speech-key.json": "server-speech-key.schema.json",
    "server-speech-key-set.json": "server-speech-key.schema.json",
    "slack-settings.json": "slack-settings.schema.json",
    "web-search-key.json": "web-search-key.schema.json",
    "web-search-key-refused.json": "web-search-key.schema.json",
    "web-search-key-update.json": "web-search-key.schema.json",
    "web-search-error.json": "error.schema.json",
    "server-search-key.json": "server-search-key.schema.json",
    "server-search-key-set.json": "server-search-key.schema.json",
}
for fixture, schema in checks.items():
    instance = json.loads((BASE / "examples" / fixture).read_text())
    Draft202012Validator(schemas[schema], registry=registry, format_checker=format_checker).validate(instance)

exchanges = json.loads((BASE / "examples" / "exchanges.json").read_text())
Draft202012Validator(schemas["exchange.schema.json"], registry=registry, format_checker=format_checker).validate(exchanges)
for exchange in exchanges:
    request_file = exchange["request"].get("body_file")
    if request_file:
        assert (BASE / "examples" / request_file).is_file(), f"missing exchange request body {request_file}"
    response_file = exchange["response"]["body_file"]
    assert (BASE / "examples" / response_file).is_file(), f"missing exchange response body {response_file}"


clone_progress = json.loads((BASE / "examples" / "github-clone-progress.json").read_text())
for seq, frame in enumerate(clone_progress, start=1):
    Draft202012Validator(schemas["github-clone-progress.schema.json"], registry=registry, format_checker=format_checker).validate(frame)
    assert frame["sequence"] == seq
assert clone_progress[-1]["kind"] == "terminal"

events = json.loads((BASE / "examples" / "events.json").read_text())
event_validator = Draft202012Validator(schemas["event.schema.json"], registry=registry, format_checker=format_checker)
for event in events:
    event_validator.validate(event)
# The server's first replay slice emits this closed invalidation shape rather
# than structured native deltas; keep it exercised by the offline gate.
assert any(event["kind"] == "snapshot.invalidated" and event["resource"] == {"scope": "user"} and event["payload"] == {"reason": "source_changed"} for event in events)
for previous, current in zip(events, events[1:]):
    assert current["server_instance_id"] == previous["server_instance_id"]
    assert current["sequence"] == previous["sequence"] + 1
    assert current["cursor"].endswith(f":{current['sequence']}")

scenarios = json.loads((BASE / "scenarios.json").read_text())
Draft202012Validator(schemas["scenario.schema.json"], registry=registry, format_checker=format_checker).validate(scenarios)
ids = [scenario["id"] for scenario in scenarios]
assert len(ids) == len(set(ids)), "scenario IDs must be unique"
for scenario in scenarios:
    for fixture in scenario.get("fixtures", []):
        assert (BASE / fixture).is_file(), f"missing fixture {fixture}"

required_coverage = {
    "two users", "cross-user denial", "snapshot/SSE race", "replay expiry", "gap", "resnapshot",
    "duplicate command", "uncertain command", "browser loss", "daemon loss", "TUI read-only",
    "malformed/untrusted content", "long output", "agent title and person rename", "path escape",
    "partial host operation", "annotation corruption", "CSRF", "origin denial",
    "confirmation mismatch", "session expiry during SSE",
    "schema version rejection", "Last-Event-ID reconnect", "empty account create",
    "user observation token", "native GitHub disconnect", "registered AI routes",
    "named export sharing", "named grant withdrawal", "workspace sign-in isolation"
}
covered = {label for scenario in scenarios for label in scenario["covers"]}
missing = required_coverage - covered
assert not missing, f"missing required scenario coverage: {sorted(missing)}"

def must_accept(schema: str, instance: object) -> None:
    Draft202012Validator(schemas[schema], registry=registry, format_checker=format_checker).validate(instance)

# Negative checks prove important rejection boundaries, not only happy fixtures.
def must_reject(schema: str, instance: object) -> None:
    try:
        Draft202012Validator(schemas[schema], registry=registry, format_checker=format_checker).validate(instance)
    except ValidationError:
        return
    raise AssertionError(f"{schema} unexpectedly accepted negative fixture: {instance!r}")

# A browser revision is not a payer selector and a cancelled login has no code.
workspace_sign_ins = json.loads((BASE / "examples" / "workspace-subscriptions.json").read_text())
personal, assigned, pending = workspace_sign_ins["workspaces"]
for row in ({**assigned, "revision": 0}, {**personal, "subscription_id": assigned["subscription_id"]},
            {**pending, "choice": "assigned"}):
    must_reject("workspace-subscriptions.schema.json", {**workspace_sign_ins, "workspaces": [row]})
for login in ({"intent": "reconnect", "label": "Other"},
              {"schema_version": 1, "id": "00000000-0000-4000-8000-000000000001", "status": "cancelled", "user_code": "ABCD"}):
    must_reject("workspace-subscription-login.schema.json", login)
must_reject("pi-conversation-create.schema.json", {"workspace_id": assigned["workspace_id"], "expected_assignment_revision": 0})

# Messaging Settings never carries pairing outside linking, a provider
# identity in place of an opaque id, or chats without their generation.
messaging_view = json.loads((ROOT / "contracts/v1/examples/messaging-settings-available.json").read_text())
for change in (
    {"state": "available", "pairing": {"uri": "sgnl://x", "expires_at": "2026-01-01T12:02:00Z"}},
    {"chats": [{"id": "+15550100", "label": "Example", "selected": True}]},
    {"generation": None},
    {"peer": "example"},
):
    bad = {**messaging_view, **change}
    bad = {k: v for k, v in bad.items() if v is not None}
    must_reject("messaging-settings.schema.json", bad)
must_reject("messaging-settings.schema.json", {"generation": "0123456789abcdef0123456789abcdef", "chats": ["x"]})
# A ready connection always names its organisation, and only switches this
# release enforces exist.
must_reject("microsoft-protected.schema.json", {"schema_version": 1, "available": True, "organisations": [], "connections": [{"id": "0" * 32, "state": "ready", "granted": [], "allowed": [], "new": []}]})
must_reject("microsoft-protected.schema.json", {"connection": "0" * 32, "generation": "0" * 32, "allowed": ["mail_send"]})
must_reject("microsoft-protected.schema.json", {"schema_version": 1, "location": "https://login.example.test/authorize"})

# A permission question has its typed parts, and only a permission question does.
permission_event = next(e for e in events if e["kind"] == "question.requested" and e["payload"]["question_kind"] == "permission")
permission_payload = permission_event["payload"]
for change in (
    {"permission": None},
    {"question_kind": "confirm"},
    {"permission": {**permission_payload["permission"], "html": "<b>x</b>"}},
    {"permission": {**permission_payload["permission"], "action": ""}},
    {"permission": {**permission_payload["permission"], "call": {"area": "ms-admin", "tool": "delete-mail-folder", "arguments": {"id": "x"}}}},
    {"permission": {**permission_payload["permission"], "account": {"provider": "Microsoft"}}},
):
    must_reject("event.schema.json", {**permission_event, "payload": {k: v for k, v in {**permission_payload, **change}.items() if v is not None}})
must_reject("event.schema.json", {**permission_event, "payload": {k: v for k, v in permission_payload.items() if k != "permission"}})
for missing in ("action", "consequence", "call"):
    must_reject("event.schema.json", {**permission_event, "payload": {**permission_payload, "permission": {k: v for k, v in permission_payload["permission"].items() if k != missing}}})

# An approval question carries the call's complete arguments, and only an
# approval question does.
approval_event = next(e for e in events if e["kind"] == "question.requested" and e["payload"]["question_kind"] == "approval")
approval_payload = approval_event["payload"]
for change in (
    {"approval": None},
    {"question_kind": "select"},
    {"approval": {**approval_payload["approval"], "arguments": "x" * 32769}},
    {"approval": {**approval_payload["approval"], "call_id": ""}},
    {"approval": {**approval_payload["approval"], "request": "not-a-message"}},
    {"approval": {**approval_payload["approval"], "html": "<b>x</b>"}},
    {"permission": permission_payload["permission"]},
):
    must_reject("event.schema.json", {**approval_event, "payload": {k: v for k, v in {**approval_payload, **change}.items() if v is not None}})

# Agent messages: the sender is a conversation or null, never free text; a
# sent message carries only the kinds and states the agent route answers.
history_page = json.loads((BASE / "examples/history-page.json").read_text())
received = next(e for e in history_page["entries"] if "agent_message" in e)
sent = next(e for e in history_page["entries"] if "sent_agent_message" in e)
for change in ({"from_agent_id": "someone"}, {"message_id": "not-a-uuid"}, {"extra": True}, {"quote": {"message_id": "00000000-0000-4000-8000-000000000003", "excerpt": ""}}):
    must_reject("history.schema.json", {**history_page, "entries": [{**received, "agent_message": {**received["agent_message"], **change}}]})
for change in ({"delivery": "later"}, {"state": "accepted"}, {"text": ""}):
    must_reject("history.schema.json", {**history_page, "entries": [{**sent, "sent_agent_message": {**sent["sent_agent_message"], **change}}]})
sent_many = next(e for e in history_page["entries"] if "sent_agent_messages" in e)
must_reject("history.schema.json", {**history_page, "entries": [{**sent_many, "sent_agent_messages": sent_many["sent_agent_messages"][:1]}]})
must_reject("history.schema.json", {**history_page, "entries": [{**sent_many, "sent_agent_messages": [{**sent_many["sent_agent_messages"][0], "delivery": "later"}, sent_many["sent_agent_messages"][1]]}]})
sent_reply = json.loads((BASE / "examples/agent-message-sent.json").read_text())
for missing in ("message_id", "to", "title", "text"):
    must_reject("agent-message-sent.schema.json", {k: v for k, v in sent_reply.items() if k != missing})
must_reject("agent-message-sent.schema.json", {**sent_reply, "message_url": "https://example.invalid/"})
conversation_successor = json.loads((BASE / "examples/agent-conversation-successor.json").read_text())
for change in ({"title": ""}, {"agent_id": "someone"}, {"extra": True}, {"title": None}):
    must_reject("agent-conversation.schema.json", {**conversation_successor, "successor": {**conversation_successor["successor"], **change}})
for missing in ("agent_id", "title"):
    must_reject("agent-conversation.schema.json", {**conversation_successor, "successor": {k: v for k, v in conversation_successor["successor"].items() if k != missing}})
archived_error = json.loads((BASE / "examples/conversation-archived-error.json").read_text())
must_accept("error.schema.json", {**archived_error, "error": {k: v for k, v in archived_error["error"].items() if k != "details"}})
for change in ({"title": ""}, {"agent_id": "someone"}, {"extra": True}):
    must_reject("error.schema.json", {**archived_error, "error": {**archived_error["error"], "details": {"successor": {**archived_error["error"]["details"]["successor"], **change}}}})
conversation_list = json.loads((BASE / "examples/agent-conversation-list.json").read_text())
conversation_row = conversation_list["sessions"][0]
for change in ({"lifecycle": "idle"}, {"lifecycle": None}, {"title": None}, {"uid": 123}):
    must_reject("agent-conversation-list.schema.json", {**conversation_list, "sessions": [{**conversation_row, **change}]})
for missing in ("title", "lifecycle", "agent_id", "workspace_id"):
    must_reject("agent-conversation-list.schema.json", {**conversation_list, "sessions": [{k: v for k, v in conversation_row.items() if k != missing}]})

handoff_offer = {"idempotency_key": "00000000-0000-4000-8000-000000000003", "title": "Review", "preview": "Review the draft", "prompt": "Check the examples."}
handoff_choice = {"provider": "anthropic", "model": "example", "thinking": "high"}
handoff_request = {**handoff_offer, "model_choice": handoff_choice}
handoff_read = {"schema_version": 1, "ancestors": [], "offer": {**handoff_request, "model_name": "Synthetic Example"}}
for schema, data in (("agent-handoff.schema.json", handoff_offer), ("agent-handoff.schema.json", handoff_request), ("conversation-handoff.schema.json", handoff_read)):
    Draft202012Validator(schemas[schema], registry=registry).validate(data)
for choice in (None, {"provider": "anthropic"}, {"model": "example"}, {**handoff_choice, "thinking": "turbo"}):
    must_reject("agent-handoff.schema.json", {**handoff_offer, "model_choice": choice})
must_reject("agent-handoff.schema.json", handoff_read["offer"])
must_reject("conversation-handoff.schema.json", {**handoff_read, "offer": {**handoff_offer, "model_name": "Synthetic Example"}})
handoff_uuid = "00000000-0000-4000-8000-000000000004"
stopped_instance = {"id": "proc_a11a", "name": "preview", "command_preview": "npm run dev", "directory": "/home/example/src/project", "process_token": "pt_1780000000000", "status": "killed"}
handoff_write = {"offer_id": handoff_offer["idempotency_key"], "action": "start", "stop_processes": [{"id": "proc_a11a", "process_token": "pt_1780000000000"}]}
handoff_result = {"schema_version": 1, "state": "opening", "transition": {"from": handoff_uuid, "to": handoff_uuid, "key": handoff_offer["idempotency_key"], "archived": False, "stopped_processes": [stopped_instance]}, "opening": {"title": "Review", "prompt": "Check the examples."}, "stopped_processes": [stopped_instance]}
handoff_read_prev = {**handoff_read, "previous": "pi:" + handoff_uuid, "previous_state": "source_kept", "previous_stopped_processes": [stopped_instance]}
handoff_read_archived = {**handoff_read, "transition_state": "archived", "successor": {"agent_id": "pi:" + handoff_uuid, "title": "Next phase"}}
for data in (handoff_write, handoff_result, handoff_read_prev, handoff_read_archived):
    Draft202012Validator(schemas["conversation-handoff.schema.json"], registry=registry).validate(data)
for change in ({"title": ""}, {"agent_id": "someone"}, {"extra": True}):
    must_reject("conversation-handoff.schema.json", {**handoff_read_archived, "successor": {**handoff_read_archived["successor"], **change}})
for bad in (
    {"offer_id": handoff_offer["idempotency_key"], "action": "dismiss", "stop_processes": handoff_write["stop_processes"]},
    {"offer_id": handoff_offer["idempotency_key"], "action": "start", "stop_processes": [{"id": "proc_a11a", "process_token": ""}]},
    {"offer_id": handoff_offer["idempotency_key"], "action": "start", "stop_processes": [{"id": "proc_a11a", "token": "pt_1"}]},
):
    must_reject("conversation-handoff.schema.json", bad)
must_reject("conversation-handoff.schema.json", {**handoff_result, "stopped_processes": [{**stopped_instance, "directory": "x" * 4097}]})

work = json.loads((BASE / "examples/agent-work.json").read_text())
work_row = work["conversations"][1]
for change in ({"activities": []}, {"activities": ["idle"]}, {"processes": [{"id": "p", "name": "x", "command": "make"}]}, {"workspace_id": ""}, {"uid": 123}):
    must_reject("agent-work.schema.json", {**work, "conversations": [{**work_row, **change}]})
for missing in ("agent_id", "activities", "processes"):
    must_reject("agent-work.schema.json", {**work, "conversations": [{k: v for k, v in work_row.items() if k != missing}]})
for change in ({"kind": "naming"}, {"kind": None}):
    must_reject("agent-work.schema.json", {**work, "jobs": [{**work["jobs"][0], **change}]})

# Change exactly one field of a valid reply, so a newly required field
# cannot make every negative check pass for the wrong reason.
preferences_reply = json.loads((BASE / "examples/account-preferences.json").read_text())
for change in ({"engine": "monaco"}, {"uid": 123}, {"experimental": {"worker-row-sentence": False}}, {"experimental": {"../x": True}}, {"language": "sv"}, {"quiet_sort": "oldest"}, {"quiet_workspace": "../x"}, {"quiet_workspace": ""}, {"yours_workspace": "../x"}, {"running_workspace": ""}, {"recent_count": 5}, {"github_workflow": "yes"}, {"github_workflow": None}, {"risky": {"unknown-feature": {"allowed_at": "2026-01-02T07:43:00Z"}}}, {"risky": {"conversation-links": True}}, {"risky": {"conversation-links": {}}}, {"risky": {"conversation-links": {"allowed_at": "2026-01-02T07:43:00Z", "by": "agent"}}}):
    must_reject("account-preferences.schema.json", {**preferences_reply, **change})
for change in ({"default": "harppu"}, {"length": "medium"}, {"in_view": "loud"}, {"enabled": None}, {"night": "yes"}, {"volume": 70}, {"muted": True}, {"workspaces": {"../x": "pisara"}}, {"workspaces": {"ws_example123": "harppu"}}, {"workspaces": {f"ws_example{i:03d}": "lasit" for i in range(33)}}):
    must_reject("account-preferences.schema.json", {**preferences_reply, "sound": {**preferences_reply["sound"], **change}})
for missing in ("enabled", "default", "length", "in_view", "night", "workspaces"):
    must_reject("account-preferences.schema.json", {**preferences_reply, "sound": {k: v for k, v in preferences_reply["sound"].items() if k != missing}})
for missing in ("language", "quiet_sort", "quiet_workspace", "yours_workspace", "running_workspace", "github_workflow", "sound", "risky"):
    must_reject("account-preferences.schema.json", {k: v for k, v in preferences_reply.items() if k != missing})
# The pre-sign-in language names only the server's default.
must_reject("site-language.schema.json", {"schema_version": 1, "default_language": "sv"})
must_reject("site-language.schema.json", {"schema_version": 1, "default_language": "fi", "name": "Example"})
# The pre-sign-in source is a supported method, and names nobody.
must_reject("site-sign-in.schema.json", {"schema_version": 1, "source": "saml"})
must_reject("site-sign-in.schema.json", {"schema_version": 1})
must_reject("site-sign-in.schema.json", {"schema_version": 1, "source": "local", "owner": "Example"})
# Local sign-in (ADR 0041): no reply names a person's id or a credential id,
# a list never says a session may change passkeys without saying until when
# it cannot tell, and a setup link's description names no account.
passkey_list = json.loads((BASE / "examples" / "passkey-list.json").read_text())
must_reject("passkeys.schema.json", {**passkey_list, "subject": "local:abcdefghijklmnopqrstuvwxya"})
must_reject("passkeys.schema.json", {**passkey_list, "passkeys": [{**passkey_list["passkeys"][0], "credential": "AAAA"}]})
must_reject("passkeys.schema.json", {**passkey_list, "change": "denied"})
must_reject("passkeys.schema.json", {**passkey_list, "session_method": "github"})
must_reject("passkeys.schema.json", {"schema_version": 1, "kind": "setup", "expires_at": "2026-12-04T09:30:00Z", "account": "example"})
must_reject("passkeys.schema.json", {"schema_version": 1, "kind": "recovery", "expires_at": "2026-12-04T09:30:00Z"})
must_reject("passkeys.schema.json", {"schema_version": 1, "state": "free", "alternatives": ["a", "b", "c"]})
must_reject("passkeys.schema.json", {"schema_version": 1, "signed_out": True, "sessions": 2})
must_reject("account-session.schema.json", {"schema_version": 1, "provider": "saml", "web_identity_id": "wid_example-a", "csrf": "c" * 43, "profile": {"name": "", "email": "", "avatar_url": ""}})

# Account keys carry public halves only: no field a private key could fill,
# no age identity in a recipient's place, and a creation names one kind.
keys = json.loads((BASE / "examples" / "account-keys.json").read_text())
must_reject("account-keys.schema.json", {**keys, "keys": [{**keys["keys"][0], "private_key": "-----BEGIN OPENSSH PRIVATE KEY-----"}]})
must_reject("account-keys.schema.json", {**keys, "keys": [{**keys["keys"][1], "public_key": "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ"}]})
must_reject("account-keys.schema.json", {**keys, "keys": [{**keys["keys"][0], "public_key": "-----BEGIN OPENSSH PRIVATE KEY-----"}]})
must_reject("account-keys.schema.json", {**keys, "keys": [{**keys["keys"][0], "fingerprint": "MD5:00"}]})
must_reject("account-keys.schema.json", {**keys, "keys": [{**keys["keys"][0], "file": "/home/someone/.ssh/id_ed25519"}]})
must_reject("account-keys.schema.json", {**keys, "missing": [{"kind": "ssh", "file": "~/.ssh/id_rsa", "can_create": True}]})
keys_create = Draft202012Validator({"$ref": schemas["account-keys.schema.json"]["$id"] + "#/$defs/create"}, registry=registry)
keys_create.validate({"kind": "age"})
for bad in ({}, {"kind": "rsa"}, {"kind": "ssh", "file": "~/.ssh/other"}):
    assert not keys_create.is_valid(bad), f"key creation accepted {bad!r}"

# Own machines: the login link is Tailscale's own, an address is a tailnet
# address, and a request names a new machine only by its tailnet name.
browser = json.loads((BASE / "examples" / "browser-status.json").read_text())
must_reject("browser.schema.json", {**browser, "windows": [{**browser["windows"][0], "origin": "https://login.example.invalid/path?token=x"}]})
must_reject("browser.schema.json", {**browser, "windows": [{**browser["windows"][0], "url": "https://login.example.invalid/"}]})
must_reject("browser.schema.json", {**browser, "pointer": {**browser["pointer"], "x": 1.5}})
must_reject("browser.schema.json", {**browser, "windows": [{**browser["windows"][0], "popup": False}]})
must_reject("browser.schema.json", {"schema_version": 1, "state": "running", "agent_connected": False, "windows": [], "cdp_endpoint": "ws://127.0.0.1:9222/devtools/browser"})
search = json.loads((BASE / "examples" / "search.json").read_text())
search_hit = search["conversations"][0]["hits"][0]
# Only what the list shows: no message text beyond the snippet, no path, no title.
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "title": "Karttatiilet"}]})
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "hits": [{**search_hit, "text": "whole message"}]}]})
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "cwd": "/home/example/ws"}]})
# Tool output and thinking are never hits.
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "hits": [{**search_hit, "role": "toolResult"}]}]})
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "agent_id": "11111111-1111-4111-8111-111111111111"}]})
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "hits": []}]})
must_reject("search.schema.json", {**search, "conversations": [{**search["conversations"][0], "hits": [{**search_hit, "entry_key": "../x"}]}]})
must_reject("search.schema.json", {**search, "index": {"state": "stale", "indexed": 1, "total": 1}})
must_reject("search.schema.json", {k: v for k, v in search.items() if k != "terms"})
must_reject("search.schema.json", {**search, "schema_version": 2})
machines = json.loads((BASE / "examples" / "own-machines.json").read_text())
must_reject("own-machines.schema.json", {**machines, "tailscale": {"state": "login", "auth_url": "https://evil.example/a/x"}})
must_reject("own-machines.schema.json", {**machines, "tailscale": {"state": "login", "auth_url": "https://login.tailscale.com/a/x?next=https://evil.example"}})
must_reject("own-machines.schema.json", {**machines, "machines": [{**machines["machines"][0], "address": "192.168.1.10"}]})
must_reject("own-machines.schema.json", {**machines, "account_key": {"file": "~/.ssh/id_ed25519", "fingerprint": machines["account_key"]["fingerprint"], "private_key": "x"}})
must_reject("own-machines.schema.json", {**machines, "grant": {**machines["grant"], "line": machines["grant"]["line"].replace("restrict,", "")}})
# A line without an end is the default; a dated one names its day.
dated = machines["grant"]["line"].replace('" ssh-ed25519', '",expiry-time="20261128" ssh-ed25519', 1)
Draft202012Validator(schemas["own-machines.schema.json"], registry=registry, format_checker=format_checker).validate({**machines, "grant": {**machines["grant"], "expires": "2026-11-28", "line": dated}})
must_reject("own-machines.schema.json", {**machines, "grant": {**machines["grant"], "line": dated.replace('expiry-time="20261128"', 'expiry-time="2026"')}})
must_reject("own-machines.schema.json", {**machines, "machines": [{**machines["machines"][0], "expires": "never"}]})
machines_request = Draft202012Validator({"$ref": schemas["own-machines.schema.json"]["$id"] + "#/$defs/request"}, registry=registry)
for good in ({"action": "connect"}, {"action": "grant", "peer": "alice-macbook", "user": "alice", "days": 30}, {"action": "grant", "peer": "alice-macbook", "user": "alice", "days": 0}, {"action": "extend", "machine": "alice-macbook", "expires": ""}, {"action": "save", "peer": "alice-macbook", "user": "alice", "expires": "2026-11-28", "host_key": machines["account_key"]["fingerprint"]}, {"action": "remove", "machine": "alice-macbook"}):
    machines_request.validate(good)
for bad in ({"action": "grant", "peer": "alice-macbook", "user": "alice", "days": 365}, {"action": "check", "peer": "alice-macbook", "user": "alice", "address": "100.88.14.53"}, {"action": "check", "peer": "100.88.14.53", "user": "alice"}, {"action": "remove", "machine": "../x"}, {"action": "connect", "peer": "x"}):
    assert not machines_request.is_valid(bad), f"own-machines request accepted {bad!r}"

# A turn mark is raised or Ei nyt; only Ei nyt names the reply it was said to.
turn = json.loads((BASE / "examples" / "turn-mark.json").read_text())
for mark in ({"state": "raised", "at": "2026-11-06T09:20:00Z", "reply_id": "a1"}, {"state": "seen", "at": "2026-11-06T09:20:00Z"}, {"state": "raised"}, {"state": "not_now", "at": "2026-11-06T09:20:00Z", "reply_id": ""}):
    must_reject("turn-mark.schema.json", {**turn, "turn_mark": mark})
must_reject("turn-mark.schema.json", {**turn, "agent_id": "ws_example123"})
# The agent's section choice names one of the three rail sections.
section = json.loads((BASE / "examples" / "agent-section.json").read_text())
for choice in ({"section": "hidden", "at": "2026-11-17T09:20:00Z"}, {"section": "quiet"}, {"section": "quiet", "at": "2026-11-17T09:20:00Z", "reply_id": "a1"}):
    must_reject("agent-section.schema.json", {**section, "agent_section": choice})
must_reject("agent-section.schema.json", {k: v for k, v in section.items() if k != "changed"})
runs_reply = json.loads((BASE / "examples" / "agent-runs.json").read_text())
must_reject("agent-runs.schema.json", {**runs_reply, "runs": [{**runs_reply["runs"][0], "outcome": "adopted"}]})
must_reject("agent-runs.schema.json", {**runs_reply, "runs": [{**runs_reply["runs"][0], "run_id": "01m53wnk"}]})
must_reject("agent-runs.schema.json", {k: v for k, v in runs_reply.items() if k != "applied"})
# A scheduled wake names its own id shape, an agent-set note within bounds, and
# a cancel reason only together with when it was cancelled.
wake = json.loads((BASE / "examples" / "agent-wake.json").read_text())
for bad in ({"id": "wk_XYZ"}, {"set_by": "person"}, {"note": ""}, {"note": "x" * 1001}, {"status": "snoozed"}, {"cancel_reason": "archived"}, {"late_seconds": 5}):
    must_reject("agent-wake.schema.json", {**wake, "wake": {**wake["wake"], **bad}})
wake_person = Draft202012Validator({"$ref": schemas["agent-wake.schema.json"]["$id"] + "#/$defs/personRequest"}, registry=registry)
for good in ({"action": "cancel", "wake_id": "wk_0123456789abcdef"}, {"action": "move", "wake_id": "wk_0123456789abcdef", "at": "2026-11-19T07:00:00Z"}):
    wake_person.validate(good)
for bad in ({"action": "move", "wake_id": "wk_0123456789abcdef"}, {"action": "cancel", "wake_id": "wk_0123456789abcdef", "at": "2026-11-19T07:00:00Z"}, {"action": "snooze", "wake_id": "wk_0123456789abcdef"}):
    assert not wake_person.is_valid(bad), f"wake person request accepted {bad!r}"
# A schedule says its cadence in the vocabulary's own fields: weekly with
# days, monthly with a day, nothing finer than daily, and a paused schedule
# has no next run.
sched = json.loads((BASE / "examples" / "agent-schedule-change.json").read_text())
for bad in ({"every": "hourly"}, {"every": "weekly"}, {"on": ["mon"]}, {"day": 29, "every": "monthly"}, {"time": "6:00"}, {"name": "a\"b"}, {"state": "paused"}, {"id": "sch_XYZ"}, {"prompt": ""}):
    must_reject("agent-schedule.schema.json", {**sched, "schedule": {**sched["schedule"], **bad}})
schedule_person = Draft202012Validator({"$ref": schemas["agent-schedule.schema.json"]["$id"] + "#/$defs/personRequest"}, registry=registry)
for good in ({"action": "run_now"}, {"action": "seen"}, {"action": "acknowledge_run", "run": 3}):
    schedule_person.validate(good)
for bad in ({"action": "edit"}, {}, {"action": "pause", "at": "2026-11-19T07:00:00Z"},
            {"action": "seen", "run": 3}, {"action": "acknowledge_run"}, {"action": "acknowledge_run", "run": 0},
            {"action": "acknowledge_run", "run": 3, "model": ""}):
    assert not schedule_person.is_valid(bad), f"schedule person request accepted {bad!r}"
attention_run = {"n": 3, "state": "failed", "reason": "turn_error", "due_at": "2026-12-14T04:00:00Z",
                 "ended_at": "2026-12-14T04:01:00Z", "failure_evidence": {"cause": "provider_usage_limit", "resets_at": "2026-12-15T07:00:00Z"}}
reply_schema = Draft202012Validator(schemas["agent-schedule.schema.json"], registry=registry)
for attention in (None, attention_run):
    reply_schema.validate({"schema_version": 1, "schedules": [{**sched["schedule"], "attention_run": attention}]})
for bad in ({**attention_run, "state": "done"}, {**attention_run, "failure_evidence": {"cause": "provider_access_denied", "resets_at": "2026-12-15T07:00:00Z"}},
            {**attention_run, "failure_evidence": {"cause": "provider_usage_limit", "raw_error": "synthetic payload"}}):
    must_reject("agent-schedule.schema.json", {"schema_version": 1, "schedules": [{**sched["schedule"], "attention_run": bad}]})
scheduled_run = Draft202012Validator({"$ref": schemas["history.schema.json"]["$id"] + "#/$defs/scheduledRun"}, registry=registry)
scheduled_run.validate({"schedule_id": "sch_0123456789abcdef", "name": "README check", "run": 12, "due_at": "2026-11-30T04:00:00Z", "started_at": "2026-11-30T04:00:03Z", "trigger": "schedule", "previous": {"agent_id": "pi:2f1a7c3e-0d4b-4e5f-9a6b-7c8d9e0f1a2b", "state": "done", "due_at": "2026-11-23T04:00:00Z"}})
for bad in ({"schedule_id": "sch_0123456789abcdef", "name": "x", "run": 0, "due_at": "2026-11-30T04:00:00Z", "started_at": "2026-11-30T04:00:03Z", "trigger": "schedule"}, {"schedule_id": "sch_0123456789abcdef", "name": "x", "run": 1, "due_at": "2026-11-30T04:00:00Z", "started_at": "2026-11-30T04:00:03Z", "trigger": "cron"}):
    assert not scheduled_run.is_valid(bad), f"scheduled run accepted {bad!r}"
schedule_change = Draft202012Validator({"$ref": schemas["history.schema.json"]["$id"] + "#/$defs/scheduleChange"}, registry=registry)
schedule_change.validate({"action": "created", "schedule_id": "sch_0123456789abcdef", "name": "README check", "workspace_id": "ws_example123", "every": "weekly", "on": ["mon"], "time": "06:00", "zone": "Europe/Helsinki", "next_run_at": "2026-12-07T04:00:00Z"})
assert not schedule_change.is_valid({"action": "renamed", "schedule_id": "sch_0123456789abcdef", "name": "x", "workspace_id": "ws_example123", "every": "daily", "time": "06:00", "zone": "UTC"})
# A read position is the person's own reading: writes are complete positions guarded by counters, reset is explicit, and only native entry keys are stored.
read_write = Draft202012Validator({"$ref": schemas["read-position.schema.json"]["$id"] + "#/$defs/write"}, registry=registry)
for good in ({"base_rev": 0, "base_put_back": 0}, {"base_rev": 3, "base_put_back": 0, "base_generation": "0123456789abcdef0123456789abcdef", "checkpoint": "entry_0007", "seen": [["row_a", "row_a_end"]], "reply_seen": "entry_0007"}, {"base_rev": 3, "base_put_back": 1, "reset": True, "checkpoint": "entry_0006"}):
    read_write.validate(good)
for bad in ({"base_rev": 0}, {"base_rev": -1, "base_put_back": 0}, {"base_rev": 0, "base_put_back": 0, "base_generation": "../x"}, {"base_rev": 0, "base_put_back": 0, "base_generation": None}, {"base_rev": 0, "base_put_back": 0, "reset": False}, {"base_rev": 0, "base_put_back": 0, "checkpoint": ""}, {"base_rev": 0, "base_put_back": 0, "checkpoint": "../x"}, {"base_rev": 0, "base_put_back": 0, "seen": [["only_one"]]}, {"base_rev": 0, "base_put_back": 0, "seen": [["row_a", "row_a_end"]] * 201}, {"base_rev": 0, "base_put_back": 0, "other": 1}):
    assert not read_write.is_valid(bad), f"read-position write accepted {bad!r}"

turn_request = Draft202012Validator({"$ref": schemas["turn-mark.schema.json"]["$id"] + "#/$defs/request"}, registry=registry)
for good in ({"mark": "raised"}, {"mark": "not_now"}, {"mark": "not_now", "reply_id": "a1b2c3d4"}):
    turn_request.validate(good)
for bad in ({"mark": "raised", "reply_id": "a1"}, {"mark": "none"}, {}, {"mark": "not_now", "at": "2026-11-06T09:20:00Z"}):
    assert not turn_request.is_valid(bad), f"turn-mark request accepted {bad!r}"

# A view names its entry inside the export, never a path outside it or a
# hidden file, and its open URL is the fixed handoff on an HTTPS view host.
view = json.loads((BASE / "examples" / "views.json").read_text())["views"][1]
for entry in ["../index.html", "/index.html", ".hidden/index.html", "site/.x.html", "a//b.html", "report.js", "a\\b.html"]:
    must_reject("view.schema.json", {"schema_version": 1, "views": [{**view, "entry": entry}]})
must_reject("view.schema.json", {"schema_version": 1, "views": [{**view, "path": "/home/x/report.html"}]})
# A recorded source is an absolute path; a page names its next cursor only.
for source in ["reports/sales", "", "/home/x/a\nb"]:
    must_reject("view.schema.json", {"schema_version": 1, "views": [{**view, "source": source}]})
must_reject("view.schema.json", {"schema_version": 1, "views": [view] * 101})
must_reject("view.schema.json", {"schema_version": 1, "views": [], "next_cursor": "vbcdefghijklmnopqrstuvwxyza"})
must_reject("view.schema.json", {"schema_version": 1, "url": "http://oh-view-a.example.invalid/_open-habitat/handoff?token=" + "A" * 43})
must_reject("view.schema.json", {"schema_version": 1, "url": "https://oh-view-a.example.invalid/index.html"})
# An address is reserved for a view, changed by its ID alone, and never
# moved to another view or given a new secret. Its entry URL is the app's
# path under /n/, its content URL only a host and the token, and the
# administrator's list never carries either.
must_reject("view-address.schema.json", {"view_id": "vabcdefghijklmnopqrstuvwxyz", "days": 30})
must_reject("view-address.schema.json", {"view_id": "vabcdefghijklmnopqrstuvwxyz", "offer_id": "fabcdefghijklmnopqrstuvwxyz"})
must_reject("view-address.schema.json", {"offer_id": "vabcdefghijklmnopqrstuvwxyz"})
must_reject("view-address.schema.json", {"address_id": "aabcdefghijklmnopqrstuvwxyz", "view_id": "vabcdefghijklmnopqrstuvwxyz"})
must_reject("view-address.schema.json", {"address_id": "aabcdefghijklmnopqrstuvwxyz", "new_address": True})
must_reject("view-address.schema.json", {"address_id": "aabcdefghijklmnopqrstuvwxyz", "days": 366})
must_reject("view-address.schema.json", {"entry": "https://example.invalid/n/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"})
must_reject("view-address.schema.json", {"entry": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "view_id": "vabcdefghijklmnopqrstuvwxyz"})
must_reject("view-address.schema.json", {"link_id": "labcdefghijklmnopqrstuvwxyz", "days": 30})
address_reply = json.loads((BASE / "examples" / "view-address.json").read_text())
address = address_reply["address"]
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "url": address["content_url"]}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "url": address["url"] + "/index.html"}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "content_url": "http://oh-view-a.example.invalid/" + "A" * 43 + "/"}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "content_url": "https://oh-view-a.example.invalid/" + "A" * 43 + "/index.html"}})
must_reject("view-address.schema.json", {**address_reply, "address": {k: v for k, v in address.items() if k != "public_until"}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "state": "private"}})
must_accept("view-address.schema.json", {**address_reply, "address": {**address, "state": "expired_by_rule"}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "state": "revoked"}})
must_reject("view-address.schema.json", {**address_reply, "address": {**address, "offer_id": "fabcdefghijklmnopqrstuvwxyz"}})
must_reject("view-address.schema.json", {**address_reply, "address": {k: v for k, v in address.items() if k != "view_id"}})
share_id = "aabcdefghijklmnopqrstuvwxyz"
share_change = {"id": share_id, "revision": "", "recipients": ["github:101"]}
must_reject("view-share.schema.json", {**share_change, "private": True})
must_reject("view-share.schema.json", {**share_change, "recipients": ["github:101", "github:101"]})
must_reject("view-share.schema.json", {"id": share_id, "owner": "github:101"})
share_version = {"id": share_id, "item_id": "vabcdefghijklmnopqrstuvwxyz", "follow": False}
must_accept("view-share.schema.json", share_version)
must_reject("view-share.schema.json", {k: v for k, v in share_version.items() if k != "follow"})
must_accept("view-share.schema.json", {**share_change, "follow": True})
share_list = json.loads((BASE / "examples" / "view-shares.json").read_text())
following = share_list["received"][1]
# A recipient is never told which export they read or that others exist.
must_reject("view-share.schema.json", {**share_list, "received": [{**following, "item_id": share_version["item_id"]}]})
must_reject("view-share.schema.json", {**share_list, "received": [{**following, "update": {**following["update"], "versions": []}}]})
must_accept("view-address.schema.json", {"address_id": share_id, "item_id": share_version["item_id"]})
admin_publications = json.loads((BASE / "examples" / "server-view-publications.json").read_text())
for field in ["url", "content_url", "token"]:
    must_reject("view-address.schema.json", {**admin_publications, "publications": [{**admin_publications["publications"][0], field: address.get(field, "A" * 43)}]})

# An offered file is named inside its offer, never by a path outside it, a
# hidden name or a home path, and a notice carries at most one offer.
offer_manifest = json.loads((BASE / "examples" / "file-offer.json").read_text())
item = offer_manifest["items"][0]
for bad in ["../x.md", "/etc/passwd", ".ssh/id", "a/.git/config", "a//b", "a/", "a\\b", "a\nb"]:
    must_reject("file-offer.schema.json", {**offer_manifest, "items": [{**item, "path": bad}]})
must_reject("file-offer.schema.json", {**offer_manifest, "items": [{**item, "kind": "html"}]})
must_reject("file-offer.schema.json", {**offer_manifest, "offer": {**offer_manifest["offer"], "path": "/home/x/out"}})
must_reject("file-offer.schema.json", {**offer_manifest, "offer": {**offer_manifest["offer"], "folder": "a/b"}})
large_offer = {**offer_manifest, "offer": {**offer_manifest["offer"], "bytes": 5 << 30}, "items": [{**item, "bytes": 5 << 30}]}
must_accept("file-offer.schema.json", large_offer)
must_reject("file-offer.schema.json", {**large_offer, "items": [{**item, "bytes": (5 << 30) + 1}]})
offer_limit_details = {"bytes": 700 << 20, "limit_bytes": 512 << 20, "largest_file_bytes": 400 << 20, "files": 2,
                       "storage": {"used_bytes": 19 << 30, "limit_bytes": 20 << 30, "free_bytes": 1 << 30}}
for code in ("file_offer_too_large", "file_offer_storage_full"):
    problem = {"code": code, "message": "Offer refused; nothing was copied.", "retryable": False,
               "correlation_id": "req_00000000", "details": offer_limit_details}
    must_accept("error.schema.json", {"schema_version": 1, "error": problem})
    must_accept("error.schema.json", {"schema_version": 1, "error": {**problem, "details": {**offer_limit_details, "storage": None}}})
    must_reject("error.schema.json", {"schema_version": 1, "error": {k: v for k, v in problem.items() if k != "details"}})
    must_reject("error.schema.json", {"schema_version": 1, "error": {**problem, "details": {**offer_limit_details, "storage": {"free_bytes": 42}}}})
notice_offer = json.loads((BASE / "examples" / "notice-file-offer.json").read_text())
must_reject("notice.schema.json", {**notice_offer, "notice": {**notice_offer["notice"], "view": json.loads((BASE / "examples" / "views.json").read_text())["views"][0]}})

# A deletion request names an entry, never a path.
must_reject("workspace-deletion.schema.json", {"action": "trash_restore", "entry": "../x"})
must_reject("workspace-deletion.schema.json", {"action": "delete", "workspace_id": "ws_example123", "observation_token": "obs_example123", "disposal": "shred"})
archive_request = json.loads((BASE / "examples" / "conversation-archive-request.json").read_text())
stopped_worker = archive_request["stop_workers"][0]
for change in (
    {"stop_processes": [{"id": "preview", "process_token": "pt_1"}]},
    {"stop_processes": [{"id": "proc_a11a", "process_token": "pt_1", "name": "guess"}]},
    {"stop_processes": [{"id": "proc_a11a", "process_token": "pt_1"}] * 2},
    {"stop_workers": [{"run_id": "not-a-run", "round": 0}]},
    {"stop_workers": [{**stopped_worker, "round": -1}]},
    {"stop_workers": [stopped_worker, stopped_worker]},
    {"end_sharing": ["bad-subject"]},
    {"end_sharing": ["github:1001", "github:1001"]},
    {"skip_workers": True},
    {"archived": False},
    {"restore_wakes": True},
):
    must_reject("conversation-archive.schema.json", {**archive_request, **change})
for omit in ("stop_processes", "stop_workers"):
    must_accept("conversation-archive.schema.json", {k: v for k, v in archive_request.items() if k != omit})
must_reject("workspace-deletion.schema.json", {"action": "trash_empty"})
must_reject("editor.schema.json", {"workspace_id": "ws_example123", "path": "a.go", "folder": "/home/x"})
must_reject("editor.schema.json", {"schema_version": 1, "token": "short", "origin": "https://code.example.invalid"})
must_reject("workspace-deletion.schema.json", {"action": "trash_empty", "listing_token": "0" * 64, "entry": "x"})
# An unreadable authored page is distinct from absence, without native details.
must_reject("composer.schema.json", {"schema_version": 1, "answered_by": "helper", "commands": [], "start_page": {"state": "needs_update", "reason": "private native error"}})
for invalid in [
    {"schema_version": 2, "valid": True, "page": {"title": "Example", "body": "", "goals": []}},
    {"schema_version": 1, "valid": False, "problems": []},
    {"schema_version": 1, "valid": False, "problems": [{"code": "native error", "path": ""}]},
    {"schema_version": 1, "valid": False, "problems": [{"code": "invalid_goal_fields", "path": "goals[8].prompt"}]},
    {"schema_version": 1, "workspace_id": "ws_example123", "content": "x" * 32769},
    {"schema_version": 1, "workspace_id": "ws_example123", "content": "", "path": "other.md"},
    {"schema_version": 1, "workspace_id": "ws_example123"},
]:
    must_reject("start-page-check.schema.json", invalid)
# The composer names files relative to the workspace and lists commands
# without their native source paths.
must_reject("composer.schema.json", {"schema_version": 1, "workspace_id": "ws_example123", "path": "../secret", "kind": "text", "text": "", "truncated": False})
must_reject("composer.schema.json", {"schema_version": 1, "workspace_id": "ws_example123", "files": [{"path": "/etc/passwd"}], "truncated": False})
must_reject("composer.schema.json", {"schema_version": 1, "workspace_id": "ws_example123", "files": [{"path": "a/./b"}], "truncated": False})
must_reject("composer.schema.json", {"schema_version": 1, "answered_by": "helper", "commands": [{"name": "review", "description": "", "source": "prompt", "scope": "user", "terminal_only": False, "path": "/home/x/.pi/agent/prompts/review.md"}]})
must_reject("composer.schema.json", {"command": "ls", "command_id": "4f6c2a9e-1d3b-4c8a-9e7f-0a1b2c3d4e5f", "cwd": "/"})
# A worktree removal names a registry entry, never a path, and only a forced
# removal carries the typed name.
must_reject("workspace-worktrees.schema.json", {"action": "worktree_remove", "workspace_id": "ws_example123", "entry": "../x", "observation_token": "wt_" + "A" * 24, "disposal": "remove"})
must_reject("workspace-worktrees.schema.json", {"action": "worktree_remove", "workspace_id": "ws_example123", "entry": "x", "observation_token": "wt_" + "A" * 24, "disposal": "force"})
must_reject("workspace-worktrees.schema.json", {"action": "worktree_remove", "workspace_id": "ws_example123", "entry": "x", "observation_token": "wt_" + "A" * 24, "disposal": "remove", "confirmation": "x"})
must_reject("workspace-worktrees.schema.json", {"action": "worktree_remove", "workspace_id": "ws_example123", "entry": "x", "observation_token": "wt_" + "A" * 24, "disposal": "remove", "path": "/home/x"})
must_reject("workspace-worktrees.schema.json", {"action": "worktree_rule_restore", "entry": "wr_" + "A" * 24, "path": "src/x"})
must_reject("workspace-worktrees.schema.json", {"action": "worktree_rule_enable", "entry": "wr_" + "A" * 24})
must_reject("workspace-worktrees.schema.json", {"schema_version": 1, "state": "rule", "enabled": True, "automatic": True, "preview": False, "complete": True, "rows": []})

ai_settings_schema = "server-ai-settings.schema.json"
for world in ("west", "both"):
    must_reject(ai_settings_schema, {"region": "mainland_china", "world": world})
must_reject(ai_settings_schema, {"region": "global", "world": "both", "key": "not part of settings"})

# Runtime route eligibility and both wire allowlists must change together.
provider_routes = json.loads((ROOT / "runtime/core/providerregistry/routes.json").read_text())
onboarding_defs = json.loads((BASE / "server-onboarding.schema.json").read_text())["$defs"]
assert set(onboarding_defs["suggested_route"]["enum"]) == {
    r["provider"] for r in provider_routes if not r.get("interactive_only") and not r.get("existing_only")
}
assert set(onboarding_defs["key_provider"]["enum"]) == {
    r["provider"] for r in provider_routes if r["payment"] == "api_key" and not r.get("interactive_only") and not r.get("existing_only")
}
for provider in ("kimi-coding", "qwen-token-plan-cn", "zai-coding-cn", "openai-codex"):
    must_reject("server-onboarding.schema.json", {"provider": provider, "key": "sk-" + "a" * 32})

# The person-side onboarding read never carries the site's default
# repositories or their number; the administrator's read and change are
# bounded by GitHub's name grammar and at most 20 defaults.
site_onboarding = json.loads((BASE / "examples" / "site-onboarding.json").read_text())
must_reject("site-onboarding.schema.json", {**site_onboarding, "repositories": {"mode": "auto", "defaults": ["example-org/infra"]}})
must_reject("site-onboarding.schema.json", {**site_onboarding, "repositories": {"mode": "auto", "default_count": 2}})
must_reject("site-onboarding.schema.json", {**site_onboarding, "defaults": ["example-org/infra"]})
# The site's note instruction is plain text with a bound, and only Habitat's
# own questions can be hidden.
for bad in ({"text": "a\u001b[31m", "hidden": []}, {"text": "a" * 4001, "hidden": []}, {"text": "", "hidden": ["team"]}, {"text": "", "hidden": ["own", "own"]}, {"text": "a\u2028b", "hidden": []}, {"text": "a\u202eb", "hidden": []}, {"text": "a\u200bb", "hidden": []}, {"text": "a\U000e0049", "hidden": []}):
    must_reject("site-onboarding.schema.json", {**site_onboarding, "instructions": bad})
must_reject("site-onboarding.schema.json", {k: v for k, v in site_onboarding.items() if k != "instructions"})
# The site AI key is read back only as provider, suffix and time, is set
# only as one literal key, and delete names the replacement offer.
site_key = json.loads((BASE / "examples" / "server-onboarding-site-key.json").read_text())
must_reject("server-onboarding.schema.json", {**site_key, "site_key": {**site_key["site_key"], "key": "sk-" + "a" * 30}})
must_reject("server-onboarding.schema.json", {**site_key, "site_key": {**site_key["site_key"], "suffix": "sk-ant-a"}})
must_reject("server-onboarding.schema.json", {"provider": "openai", "key": "!cat ~/.ssh/id_ed25519"})
must_reject("server-onboarding.schema.json", {"provider": "openai", "key": "$OPENAI_API_KEY"})
must_reject("server-onboarding.schema.json", {"offer": "site_key"})
must_reject("site-onboarding.schema.json", {**site_onboarding, "site_key": site_key["site_key"]})
# Giving the key to joined people: the administrator sees one word about a
# person's Pi, never the kind or a part of their own credential; the copies
# record and every reply name a given key only as provider and suffix; a
# write names the reviewed key, never carries one.
copies = json.loads((BASE / "examples" / "server-onboarding-site-key-copies.json").read_text())
given = copies["people"][1]
must_reject("server-onboarding.schema.json", {**copies, "people": [{**given, "copy": {**given["copy"], "fingerprint": "0" * 64}}]})
must_reject("server-onboarding.schema.json", {**copies, "people": [{**given, "credential": "subscription"}]})
must_reject("server-onboarding.schema.json", {"schema_version": 1, "subject": "1002", "state": "subscription"})
must_reject("server-onboarding.schema.json", {"schema_version": 1, "subject": "1002", "state": "own", "suffix": "k9Lw"})
must_reject("server-onboarding.schema.json", {"subject": "1002", "provider": "anthropic", "suffix": "Xa1b", "set_at": "2026-10-24T09:00:00Z", "key": "sk-ant-" + "a" * 30})
must_reject("server-onboarding.schema.json", {"subject": "1002", "provider": "anthropic", "key": "sk-ant-" + "a" * 30})
must_reject("server-onboarding.schema.json", {"subject": "example-person"})
must_reject("server-onboarding.schema.json", {"schema_version": 1, "subject": "1002", "outcome": "overwritten"})
must_reject("site-onboarding.schema.json", {**site_onboarding, "site_key_copy": {**given["copy"], "key": "sk-ant-" + "a" * 30}})
# The seed is a fact of the creating sign-in, never a negative or a value to choose.
must_reject("site-onboarding.schema.json", {**site_onboarding, "ai_key_seeded": False})
must_reject("site-onboarding.schema.json", {**site_onboarding, "ai_key_seeded": "seeded"})
# The storage breakdown names places below home only, and carries no delete.
usage = json.loads((BASE / "examples" / "subscription-usage.json").read_text())
subscription = usage["subscriptions"][0]
usage_validator = Draft202012Validator(schemas["subscription-usage.schema.json"], registry=registry)
for state, reason in (("unknown", {"reason": "no_report"}), ("signed_out", {})):
    usage_validator.validate({**usage, "subscriptions": [{"provider": "claude", "state": state, **reason, "meters": []}]})
    must_reject("subscription-usage.schema.json", {**usage, "subscriptions": [{**subscription, "state": state}]})
# An unknown row always says why.
must_reject("subscription-usage.schema.json", {**usage, "subscriptions": [{"provider": "claude", "state": "unknown", "meters": []}]})
usage_validator.validate({**usage, "subscriptions": [{**subscription, "state": "stale"}]})
must_reject("subscription-usage.schema.json", {**usage, "subscriptions": [{**subscription, "meters": [{"kind": "session", "percent": 101}]}]})

breakdown = json.loads((BASE / "examples" / "account-storage-breakdown.json").read_text())
must_reject("account-storage-breakdown.schema.json", {**breakdown, "items": [{**breakdown["items"][0], "path": "/home/someone/.cache/go-build"}]})
must_reject("account-storage-breakdown.schema.json", {**breakdown, "items": [{**breakdown["items"][0], "group": "other"}]})
must_reject("account-storage-breakdown.schema.json", {**breakdown, "items": [{**breakdown["items"][0], "action": "delete"}]})
breakdown_measure = Draft202012Validator({"$ref": schemas["account-storage-breakdown.schema.json"]["$id"] + "#/$defs/measure"}, registry=registry)
breakdown_measure.validate({"measure": True})
try:
    breakdown_measure.validate({"measure": True, "path": "~/.cache"})
    raise AssertionError("a measurement request names no path")
except ValidationError:
    pass

# The first-route mark is only ever finished, and names no path or other person.
must_reject("first-route.schema.json", {"schema_version": 1, "web_identity_id": "wid_example-a", "finished": True, "path": "/home/x"})
# The active-device reply says only whether this tab plays: never which other tab or device does.
must_reject("active-device.schema.json", {"schema_version": 1, "play": False, "active_tab": "11111111-1111-4111-8111-111111111111"})
# The instructions write never names a path, and an absent file has no version or text.
instructions_write = {**schemas["agent-instructions.schema.json"], "$ref": "#/$defs/write"}
schemas["agent-instructions-write"] = instructions_write
must_reject("agent-instructions-write", {"create": True, "content": "x", "path": "/home/x/.bashrc"})
must_reject("agent-instructions-write", {"create": True, "base_version": "sha256:v1:" + "0" * 64, "content": "x"})
must_reject("agent-instructions-write", {"create": False, "content": "x"})
must_reject("agent-instructions.schema.json", {"schema_version": 1, "web_identity_id": "wid_example-a", "exists": False, "version": "sha256:v1:" + "0" * 64, "content": "", "modified": None, "claude": "none"})
must_reject("agent-instructions.schema.json", {"schema_version": 1, "web_identity_id": "wid_example-a", "exists": False, "version": None, "content": "left over", "modified": None, "claude": "none"})
must_reject("server-access.schema.json", {"id": "43", "login": "example-person"})
must_reject("server-access.schema.json", {"login": "-bad"})
must_reject("server-access.schema.json", {"subject": "43", "administrator": True})
must_reject("server-access.schema.json", {"id": "43", "administrator": "yes"})
# A folder read stays inside a synced folder under ~/cloud and names plain entries.
must_reject("integration-files.schema.json", {"schema_version": 1, "roots": [{"provider": "microsoft", "address": "person@work.example.test", "service": "onedrive", "directory": "~/.ssh"}]})
must_reject("integration-files.schema.json", {"schema_version": 1, "directory": "~/cloud/onedrive/person@work.example.test", "folder": "a/../../.ssh", "entries": [], "truncated": False})
must_reject("integration-files.schema.json", {"schema_version": 1, "directory": "~/cloud/onedrive/person@work.example.test", "entries": [{"name": "a/b", "kind": "file", "modified_at": "2026-11-06T08:42:00Z"}], "truncated": False})
must_reject("integration-files.schema.json", {"schema_version": 1, "directory": "~/cloud/onedrive/person@work.example.test", "entries": [{"name": "..", "kind": "folder", "modified_at": "2026-11-06T08:42:00Z"}], "truncated": False})
must_reject("integration-files.schema.json", {"schema_version": 1, "roots": [], "entries": [], "truncated": False})
# A secret never comes back in a list, and a set names only its provider's fields.
must_reject("server-integrations.schema.json", {"schema_version": 1, "browser_setup": True, "apps": [{"provider": "google", "client_id": "1-a.apps.googleusercontent.com", "client_secret": "x", "usable": True, "source": "operator"}]})
must_reject("server-integrations.schema.json", {"provider": "google", "fields": {"client_id": "a", "client_secret": "b", "tenant_id": "c"}})
must_reject("server-integrations.schema.json", {"provider": "imap"})
# The allowed list names organisations by GUID only, never an audience keyword or a domain, with a bounded printable label.
must_reject("server-integrations.schema.json", {"tenant_id": "organizations", "label": "Everyone"})
must_reject("server-integrations.schema.json", {"tenant_id": "contoso.onmicrosoft.com", "label": "Contoso"})
must_reject("server-integrations.schema.json", {"tenant_id": "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903", "label": " Client"})
must_reject("server-integrations.schema.json", {"tenant_id": "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903", "label": "Client\nOne"})
must_reject("server-integrations.schema.json", {"tenant_id": "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903", "label": "x" * 65})
must_reject("server-integrations.schema.json", {"schema_version": 1, "browser_setup": True, "apps": []})
# A Microsoft connection's organisation is a GUID, never an audience keyword or a domain.
must_reject("integration-login-control.schema.json", {"action": "start", "provider": "microsoft", "tenant_id": "organizations"})
must_reject("integration-account.schema.json", {"action": "remove", "provider": "microsoft", "address": "person@example.test", "tenant_id": "contoso.onmicrosoft.com", "delete_directories": False})
must_reject("server-administration-change.schema.json", {"subject": "43", "administrator": True})
must_reject("server-administration-change.schema.json", {"default_language": "sv"})
release_schema = "server-release.schema.json"
release_reply = json.loads((BASE / "examples" / "server-release.json").read_text())
release = release_reply["release"]
must_reject(release_schema, {**release_reply, "release": {**release, "url": "https://example.invalid/"}})
must_reject(release_schema, {**release_reply, "release": {**release, "tag": "v9.8.4/.."}})
must_reject(release_schema, {**release_reply, "release": {**release, "published_at": "yesterday"}})
must_reject(release_schema, {**release_reply, "status": "unavailable"})
must_reject(release_schema, {"schema_version": 1, "status": "no_newer"})
must_reject(release_schema, {"schema_version": 1, "status": "newer", "checked_at": release_reply["checked_at"]})
must_reject("server-administration-change.schema.json", {"default_language": "fi", "name": "Example"})
must_reject("site-onboarding.schema.json", {**site_onboarding, "repositories": {"mode": "auto", "imports": [f"example-org/r{i}" for i in range(21)]}})
onboarding_change = json.loads((BASE / "examples" / "server-onboarding-change.json").read_text())
must_reject("server-onboarding.schema.json", {**onboarding_change, "repositories": {"mode": "skip", "defaults": [f"example-org/r{i}" for i in range(21)]}})
must_reject("server-onboarding.schema.json", {**onboarding_change, "repositories": {"mode": "skip", "defaults": ["example-org/.."]}})
must_reject("server-onboarding.schema.json", {**onboarding_change, "repositories": {"mode": "skip", "defaults": ["https://github.com/example-org/x"]}})
must_reject("server-onboarding.schema.json", {**onboarding_change, "integrations": [{"provider": "slack", "required": False}]})
must_reject("server-onboarding.schema.json", {**onboarding_change, "ai_account": {"offer": "gemini"}})
must_reject("server-onboarding.schema.json", {k: v for k, v in onboarding_change.items() if k != "expected_version"})

# Speech input: the person's key is read back as presence, region, source
# and suffix only, saved as one literal key, and the only token that
# crosses is one dictation's temporary key with the fixed ceiling.
speech_key = json.loads((BASE / "examples" / "speech-key.json").read_text())
must_reject("speech.schema.json", {**speech_key, "key": "example0000000000000000000000Ab12"})
must_reject("speech.schema.json", {**speech_key, "suffix": "example0000000000000000000000Ab12"})
must_reject("speech.schema.json", {"key": "$SONIOX_API_KEY"})
# The region is found from Soniox, never chosen by the browser.
must_reject("speech.schema.json", {"key": "example0000000000000000000000Ab12", "region": "eu"})
# A project key is dot-joined runs; no empty run, no run shorter than the
# shown suffix at the end, at most four runs, at most 256 characters.
for bad in ["snx_proj_0000000000000000.", ".snx_proj_0000000000000000", "snx_proj_00000000..0000000000",
            "snx_proj_0000000000000000000.ab", "a.b.c.d.e0000000000000", "snx_proj_" + "A" * 248]:
    must_reject("speech.schema.json", {"key": bad})
    must_reject("server-speech-key.schema.json", {"key": bad})
must_reject("speech.schema.json", {"key": "example0000000000000000000000Ab12", "source": "site"})
speech_session = json.loads((BASE / "examples" / "speech-session.json").read_text())
must_reject("speech.schema.json", {**speech_session, "max_session_seconds": 1800})
must_reject("speech.schema.json", {**speech_session, "websocket_url": "https://stt-rt.soniox.com/transcribe-websocket"})
must_reject("speech.schema.json", {**speech_session, "websocket_url": "wss://user:key@stt-rt.soniox.com/x"})
must_reject("speech.schema.json", {**speech_session, "region_key": "example0000000000000000000000Ab12"})
# The site Soniox key reads back as region and suffix; a set reply counts
# answers and names nobody.
server_speech = json.loads((BASE / "examples" / "server-speech-key.json").read_text())
must_reject("server-speech-key.schema.json", {**server_speech, "site_key": {**server_speech["site_key"], "key": "example0000000000000000000000Kq7Z"}})
must_reject("server-speech-key.schema.json", {**server_speech, "given": {"seeded": 1, "people": ["43"]}})
must_reject("server-speech-key.schema.json", {**server_speech, "given": {"own": 1}})
must_reject("server-speech-key.schema.json", {"region": "eu", "key": "example0000000000000000000000Kq7Z"})
slack = json.loads((BASE / "examples" / "slack-settings.json").read_text())
must_reject("slack-settings.schema.json", {**slack, "token": "xoxp-SYNTHETIC"})
must_reject("slack-settings.schema.json", {"action": "save", "team_id": "TDEMO", "token": "xoxp-SYNTHETIC"})
web_search_key = json.loads((BASE / "examples" / "web-search-key.json").read_text())
must_reject("web-search-key.schema.json", {**web_search_key, "key": "example0000000000000000000000Ab12"})
must_reject("web-search-key.schema.json", {**web_search_key, "suffix": "example0000000000000000000000Ab12"})
must_reject("web-search-key.schema.json", {**web_search_key, "native_providers": ["../openai"]})
must_reject("web-search-key.schema.json", {"backend": "staan", "key": "example0000000000000000000000Ab12"})
must_reject("web-search-key.schema.json", {"backend": "brave", "key": "$BRAVE_API_KEY"})
must_reject("web-search-key.schema.json", {"backend": "brave", "key": "example0000000000000000000000Ab12", "source": "site"})
server_search = json.loads((BASE / "examples" / "server-search-key.json").read_text())
must_reject("server-search-key.schema.json", {**server_search, "site_key": {**server_search["site_key"], "key": "example0000000000000000000000Kq7Z"}})
must_reject("server-search-key.schema.json", {**server_search, "given": {"seeded": 1, "people": ["43"]}})
must_reject("server-search-key.schema.json", {"key": "example0000000000000000000000Kq7Z"})
must_reject("server-search-key.schema.json", {"backend": "staan", "key": "example0000000000000000000000Kq7Z"})

terminal_validator = Draft202012Validator(schemas["terminal.schema.json"], registry=registry, format_checker=format_checker)
for message in json.loads((BASE / "examples" / "terminal-messages.json").read_text()):
    terminal_validator.validate(message)
# A shell is named by its number and a Taskfleet window by its token, never
# by a path, socket or session; a listed shell carries no directory.
must_reject("terminal.schema.json", {"workspace_id": "ws_example123", "shell": "../x"})
must_reject("terminal.schema.json", {"workspace_id": "ws_example123", "shell": "0"})
must_reject("terminal.schema.json", {"type": "ready", "taskfleet": "/run/user/1000/taskfleet/tmux-0.sock", "read_only": True, "survives_restart": False})
bad_terminals = json.loads((BASE / "examples" / "terminal-list.json").read_text())
bad_terminals["shells"][0]["cwd"] = "/home/x/src/monorepo"
must_reject("terminal.schema.json", bad_terminals)

bad_snapshot = json.loads((BASE / "examples" / "snapshot.json").read_text())
del bad_snapshot["workspaces"][0]["observation_token"]
must_reject("snapshot.schema.json", bad_snapshot)

# A queued open-question answer is a plain fact, never answer text: the
# later field appears only as true and only to a page that opted into it.
good_snapshot = json.loads((BASE / "examples" / "snapshot.json").read_text())
question = {"entry_key": "q_answer", "opened_at": "2026-12-17T10:00:00Z", "text": "Which day?", "answer_pending": True}
good_snapshot["agents"][0]["open_questions"] = [question]
must_accept("snapshot.schema.json", good_snapshot)
for bad in (
    {**question, "answer_pending": False},
    {**question, "answer_pending": "yes"},
    {**question, "answer_pending": None},
):
    bad_snapshot = json.loads((BASE / "examples" / "snapshot.json").read_text())
    bad_snapshot["agents"][0]["open_questions"] = [bad]
    must_reject("snapshot.schema.json", bad_snapshot)

# A base comparison names its source; an unknown rule is not a base.
bad_git = json.loads((BASE / "examples" / "workspace-git.json").read_text())
bad_git["base"]["source"] = "guessed"
must_reject("workspace-git.schema.json", bad_git)

# A failed suggestion carries no suggestions, and done carries no reason.
bad_icons = json.loads((BASE / "examples" / "workspace-icon-suggestions.json").read_text())
bad_icons["state"] = "failed"
bad_icons["reason"] = "model_timeout"
must_reject("workspace-icon-suggestions.schema.json", bad_icons)

bad_event = dict(events[0])
bad_event["emitted_at"] = "not-a-date"
must_reject("event.schema.json", bad_event)

bad_create = json.loads((BASE / "examples" / "command-request.json").read_text())
bad_create.update({"kind": "workspace.create", "target": {"workspace_id": "ws_example123"}, "arguments": {"name": "-unsafe", "git": False}})
must_reject("command.schema.json", bad_create)

bad_clone_progress = dict(clone_progress[2])
bad_clone_progress["message"] = "untrusted native stderr"
must_reject("github-clone-progress.schema.json", bad_clone_progress)
bad_clone_progress = dict(clone_progress[-1])
bad_clone_progress["schema_version"] = 2
must_reject("github-clone-progress.schema.json", bad_clone_progress)

# A clone action names a repository or job, never a path; a failed job says
# what happened to its directory.
must_reject("github-clone.schema.json", {"action": "remove", "full_name": "example-org/../x"})
must_reject("github-clone.schema.json", {"action": "remove", "full_name": "example-org/monorepo", "path": "/home/x/src/monorepo"})
must_reject("github-clone.schema.json", {"action": "start", "full_name": "example-org/monorepo", "mode": "shallow"})
bad_clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
del bad_clones["jobs"][1]["leftover"]
must_reject("github-clone.schema.json", bad_clones)
# A planned default says why its start was refused, and only then.
bad_clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
del bad_clones["planned"][1]["reason"]
must_reject("github-clone.schema.json", bad_clones)
bad_clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
bad_clones["planned"][0]["reason"] = "quota_full"
must_reject("github-clone.schema.json", bad_clones)
bad_repos = json.loads((BASE / "examples" / "github-repos.json").read_text())
bad_repos["repositories"][0]["default"] = "forced"
must_reject("github-repos.schema.json", bad_repos)
bad_clone_progress = dict(clone_progress[-1])
bad_clone_progress.update({"outcome": "failed", "reason": "native_failure"})
must_reject("github-clone-progress.schema.json", bad_clone_progress)
must_reject("github-checkout.schema.json", {"schema_version": 1, "full_name": "example-org/monorepo", "state": "interrupted"})
must_reject("github-repository.schema.json", {"schema_version": 1, "full_name": "example-org/monorepo", "state": "found"})

bad_content = {"media_type": "text/plain", "text": "partial", "complete": False}
try:
    Draft202012Validator(
        {"$ref": "https://open-habitat.invalid/contracts/v1/common.schema.json#/$defs/content"},
        registry=registry,
        format_checker=format_checker,
    ).validate(bad_content)
except ValidationError:
    pass
else:
    raise AssertionError("content schema accepted an incomplete, non-truncated value without continuation")


rewind_request = json.loads((BASE / "examples" / "rewind-request.json").read_text())
must_reject("rewind.schema.json", {**rewind_request, "conversation": False, "files": False})
must_reject("rewind.schema.json", {**rewind_request, "entry_key": "../x"})
rewind_turn = json.loads((BASE / "examples" / "rewind-turn-changes.json").read_text())
must_reject("rewind.schema.json", {**rewind_turn, "files": [{"path": "a", "change": "edited"}]})
must_reject("compaction.schema.json", {"instructions": "x" * 2001})
must_reject("compaction.schema.json", {"instructions": "x", "keep_recent_tokens": 1})
must_reject("side-answer.schema.json", {"question": ""})
must_reject("side-answer.schema.json", {"question": "x" * 4001})
must_reject("side-answer.schema.json", {"question": "x", "extra": True})
show = json.loads((BASE / "examples" / "agent-show-delivery.json").read_text())
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "target": "#selector"}})
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "press": True}})
must_reject("agent-show.schema.json", {"prompts": ["duplicate", "duplicate"]})
must_reject("agent-show.schema.json", {"prompts": ["active"], "tasks": None})
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "target": "send-attachment", "steps": ["press"]}})
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "target": "share-output"}})
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "item_id": "f" + "a" * 26}})
must_reject("agent-show.schema.json", {**show, "offer": {**show["offer"], "target": "share-output", "item_id": "../other"}})
must_reject("agent-show.schema.json", {"prompts": ["active"], "share_output": False})
must_reject("reload.schema.json", {"confirm_jobs": "true"})
must_reject("reload.schema.json", {"workspace_id": "ws_example123"})
experimental = json.loads((BASE / "examples" / "experimental-features.json").read_text())
for update in ({"id": "explain-mode", "enabled": None}, {"id": "explain-mode", "enabled": "true"}, {"id": "explain-mode", "enabled": True, "uid": 1234}, {"id": "unknown--id", "enabled": False}):
    must_reject("experimental-features.schema.json", update)
must_reject("experimental-features.schema.json", {**experimental, "schema_version": 2})
for field in ("title", "description", "enabled"):
    row = dict(experimental["features"][0])
    del row[field]
    must_reject("experimental-features.schema.json", {**experimental, "features": [row]})
# Validate the actual shared catalog's wire projection as well as the example.
catalog = json.loads((BASE.parent.parent / "internal/experimental/catalog.json").read_text())
rows = [{**f, "enabled": False, "title": {lang: catalog[lang]["features"][f["id"]]["name"] for lang in ("fi", "en")}, "description": {lang: catalog[lang]["features"][f["id"]]["desc"] for lang in ("fi", "en")}} for f in catalog["features"]]
assert len({r["id"] for r in rows}) == len(rows)
Draft202012Validator(schemas["experimental-features.schema.json"], registry=registry).validate({"schema_version": 1, "features": rows})

recap_settings = json.loads((BASE / "examples" / "recap-settings.json").read_text())
must_reject("recap-settings.schema.json", {**recap_settings, "settings": {**recap_settings["settings"], "delay_seconds": 30}})
must_reject("recap-settings.schema.json", {**recap_settings, "settings": {**recap_settings["settings"], "mode": "manual"}})
must_reject("recap-settings.schema.json", {**recap_settings["settings"], "model": "fixture//fake"})
must_reject("recap-settings.schema.json", {**recap_settings["settings"], "words": 200})
must_reject("pi-models.schema.json", {"schema_version":1,"default_provider":None,"default_model":None,"models":[{"id":"example","name":"Example","outcome":"entitled"}]})
route_catalog = json.loads((BASE / "examples/pi-models-registered-routes.json").read_text())
route = route_catalog["routes"][1]
for change in ({"host": "provider.example"}, {"key_shape": None}, {"exclusive_group": "example"}, {"region": "example"}):
    must_reject("pi-models.schema.json", {**route_catalog, "routes": [{**route, **change}]})
key_catalog = json.loads((BASE / "examples/pi-credentials-registered-routes.json").read_text())
must_reject("pi-credentials.schema.json", {**key_catalog, "keys": {"xai": {"present": True, "suffix": "A123", "key": "never-serialized"}}})
must_reject("pi-conversation-create.schema.json", {"workspace_id":"ws_example123","thinking":"high"})
must_reject("pi-conversation-create.schema.json", {"workspace_id":"ws_example123","new_worktree":{"name":"../escape"}})
bad_place = json.loads((BASE / "examples" / "snapshot.json").read_text())
bad_place["workspaces"][0]["worktrees"][0]["path"] = "relative/place"
must_reject("snapshot.schema.json", bad_place)
must_reject("pi-model-update.schema.json", {"model":"example","thinking":"unlimited"})
must_reject("pi-model-update.schema.json", {"default_update":"accept", "notice":"a"*64, "model":"example"})
must_reject("pi-model-update.schema.json", {"default_update":"undo", "notice":"a"*64+"\n"})

model_list = json.loads((BASE / "examples/pi-model-list.json").read_text())
list_write = Draft202012Validator({"$ref": schemas["pi-model-list.schema.json"]["$id"] + "#/$defs/list_write"}, registry=registry)
action_write = Draft202012Validator({"$ref": schemas["pi-model-list.schema.json"]["$id"] + "#/$defs/action_write"}, registry=registry)
list_write.validate({"revision": model_list["revision"], "entries": [{"provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "high"}]})
action_write.validate({"action": "keep_old", "provider": "claude-bridge", "model": "claude-opus-5-5"})
for bad in (
    {"entries": []},
    {"entries": [{"provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "high"}]},
    {"revision": "not-a-revision", "entries": [{"provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "high"}]},
    {"revision": model_list["revision"], "entries": []},
    {"revision": model_list["revision"], "entries": [{"provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "extreme"}]},
    {"revision": model_list["revision"], "entries": [{"provider": "OpenAI", "model": "x", "thinking": "high"}]},
):
    assert not list_write.is_valid(bad), f"pi-model-list write accepted {bad!r}"
for bad in ({"action": "forget", "provider": "openai-codex", "model": "x"}, {"action": "keep_old", "provider": "openai-codex"}, {"action": "keep_old", "provider": "openai-codex", "model": "x", "thinking": "high"}):
    assert not action_write.is_valid(bad), f"pi-model-list action accepted {bad!r}"
for change in ({"chosen": "yes"}, {"entries": [{"provider": "openai-codex", "model": "x", "thinking": "high"}]}, {"kept_old": ["no-slash"]}, {"has_unrepresented_patterns": "yes"}, {"entries": [{**model_list["entries"][0], "update": {"provider": "claude-bridge", "model": "x", "name": "X", "extra": True}}]}):
    must_reject("pi-model-list.schema.json", {**model_list, **change})

must_reject("pi-startup-choice.schema.json", {"model":"example","thinking":"unlimited"})



claude_login = json.loads((BASE / "examples" / "claude-login.json").read_text())
claude_short_prefix = "https://claude.ai/oauth/authorize?"
claude_short_token = "synthetic_Short-Link_Token_0123456789abcdef"
claude_login_schema = "claude-login.schema.json"
Draft202012Validator(schemas[claude_login_schema], registry=registry).validate(
    {**claude_login, "verification_uri": claude_short_prefix + claude_short_token}
)
for uri in (
    "https://elsewhere.invalid/",
    claude_short_prefix + "a" * 15,
    claude_short_prefix + "a" * 257,
    claude_short_prefix + claude_short_token + "#",
    claude_short_prefix + claude_short_token + "\n",
    claude_short_prefix + claude_short_token + "&code=true",
):
    must_reject(claude_login_schema, {**claude_login, "verification_uri": uri})
must_reject("claude-login-code.schema.json", {"attempt_id":"20261016T120000.000000001","code":"line1\nline2"})
must_reject("antigravity-login.schema.json", {"schema_version":1,"state":"code","attempt_id":"aabbccdd-1111-4111-8111-001122334455","verification_uri":"https://elsewhere.invalid/"})
must_reject("antigravity-login.schema.json", {"schema_version":1,"state":"signed_in","code":"not-echoed"})
must_reject("antigravity-login-code.schema.json", {"attempt_id":"aabbccdd-1111-4111-8111-001122334455","code":"line1\nline2"})
must_reject("google-login.schema.json", {"schema_version":1,"state":"code","attempt_id":"20261210T120000.000000001","verification_uri":"https://accounts.google.com.evil.invalid/o/oauth2/v2/auth?x=1"})
must_reject("google-login.schema.json", {"schema_version":1,"state":"pending","verification_uri":"https://accounts.google.com/o/oauth2/v2/auth?x=1"})
must_reject("google-login-code.schema.json", {"attempt_id":"20261210T120000.000000001","callback_url":"http://127.0.0.1:41000/oauth2callback?code=abc&state=def\nx"})
must_reject("google-login-code.schema.json", {"attempt_id":"20261210T120000.000000001","callback_url":"http://evil.invalid:41000/oauth2callback?code=abcdefgh&state=def"})
must_reject("google-login-code.schema.json", {"attempt_id":"20261210T120000.000000001","callback_url":"http://127.0.0.1:41000/oauth2callback?code=abcdefgh#fragment"})

# Integrations: a synced directory is home-relative under ~/cloud, a pasted
# redirect is only a loopback address, and a password cannot carry a newline
# into the tool's configuration.
bad_integrations = json.loads((BASE / "examples" / "integrations.json").read_text())
bad_integrations["accounts"][1]["services"][1]["directory"] = "/home/person/cloud/x"
must_reject("integrations.schema.json", bad_integrations)
bad_integrations["accounts"][1]["services"][1]["directory"] = "~/cloud/google-drive/../../.ssh"
must_reject("integrations.schema.json", bad_integrations)
# A grant's scope is the provider's name, never markup or free text.
bad_grant = json.loads((BASE / "examples" / "integrations.json").read_text())
bad_grant["accounts"][2]["grant"]["granted"].append("<img src=x>")
must_reject("integrations.schema.json", bad_grant)
# A native MCP connection is one of the host's own server names, never a
# free-form Pi entry the person or another tool configured.
for name in ("open_habitat_trello_1", "open_habitat_trello_10", "open_habitat_trello_02", "open_habitat_jira", "mcp__open_habitat_trello", "open_habitat_iprally_2", "mcp__open_habitat_iprally"):
    bad_mcp = json.loads((BASE / "examples" / "integrations.json").read_text())
    bad_mcp["accounts"][-1]["address"] = name
    must_reject("integrations.schema.json", bad_mcp)
# A sign-in's expiry is a time and whether Pi can renew it, nothing else.
bad_sign_in = json.loads((BASE / "examples" / "integrations.json").read_text())
bad_sign_in["accounts"][-1]["sign_in"]["token"] = "x"
must_reject("integrations.schema.json", bad_sign_in)
must_reject("integration-login-control.schema.json", {"action":"redirect","attempt_id":"20261019T094000.000000002","redirect_url":"https://gateway.example.test/callback?code=x"})
# A level is one of the provider's named levels, and only a start chooses it.
must_reject("integration-login-control.schema.json", {"action":"start","provider":"microsoft","level":"admin"})
must_reject("integration-login-control.schema.json", {"action":"cancel","attempt_id":"20261019T094000.000000002","level":"read"})
must_reject("integration-login-control.schema.json", {"action":"skip_folders","attempt_id":"20261019T094000.000000002","folders":["all"]})
bad_connect = json.loads((BASE / "examples" / "integration-connect.json").read_text())
bad_connect["password"] = "secret\n[accounts.x]"
must_reject("integration-account.schema.json", bad_connect)
# The browser never sends a password to reuse, and an Apple write carries no server.
must_reject("integration-account.schema.json", {"action": "add", "provider": "apple", "address": "person@example.test", "services": ["calendar"], "password": "x"})
must_reject("integration-account.schema.json", {"action": "connect", "provider": "apple", "address": "person@example.test", "services": ["contacts"], "password": "x", "url": "https://elsewhere.example.test/"})
must_reject("integration-account.schema.json", {"action": "connect", "provider": "apple", "address": "person@example.test", "services": [], "password": "x"})
must_reject("integration-login.schema.json", {"schema_version":1,"state":"failed","attempt_id":"20261019T094000.000000001","provider":"microsoft","failure":"tool_failed","consent_url":"https://login.example.test/adminconsent"})
login_device = json.loads((BASE / "examples" / "integration-login-device.json").read_text())
approval_facts = {"schema_version":1,"provider":"microsoft","level":"read","level_name":"Read only","possible":True,"allows":"Agents can read.","unverified":"Unverified.","personal_account":"A personal account cannot be approved.","organisation":{"tenant_id":"00000000-0000-4000-8000-000000000001","own":True},"client_id":"00000000-0000-4000-8000-000000000002","consent_url":"https://login.microsoftonline.com/00000000-0000-4000-8000-000000000001/v2.0/adminconsent?client_id=00000000-0000-4000-8000-000000000002"}
good_approval_login = dict(login_device, approval=approval_facts)
must_accept("integration-login.schema.json", good_approval_login)
must_reject("integration-login.schema.json", dict(login_device, approval={**approval_facts, "client_id": None}))
must_reject("integration-login.schema.json", dict(login_device, approval={**approval_facts, "possible": False}))
must_reject("integration-login.schema.json", dict(login_device, provider="google", approval=approval_facts))


# Microsoft subphases cannot contradict the grant/presentation state.
for state, phase, provider in [("completed", "files", "microsoft"), ("completing", "outlook", "microsoft"), ("completing", "files_discovery", "google")]:
    must_reject("integration-login.schema.json", {"schema_version": 1, "state": state, "attempt_id": "20261023T120000.000000001", "provider": provider, "login_phase": phase})
must_reject("integration-login.schema.json", {"schema_version": 1, "state": "device_code", "attempt_id": "20261023T120000.000000001", "provider": "microsoft", "login_phase": "files_discovery", "verification_uri": "https://login.microsoft.com/device", "user_code": "FIRST1234", "expires_at": "2026-10-23T12:15:00Z"})

# Gitea: the token travels only in connect and replace and never in a reply;
# a connection is named by the daemon's derived id, never by URL or user; a
# failed source is never an empty success; a GitHub start keeps GitHub's names.
must_reject("gitea-connection.schema.json", {"action": "check", "connection_id": "gitea_0123456789abcdef01234567", "token": "x"})
must_reject("gitea-connection.schema.json", {"action": "disconnect", "base_url": "https://git.example.test", "user": "example-person"})
must_reject("gitea-connection.schema.json", {"action": "connect", "base_url": "https://git.example.test", "token": "has space"})
must_reject("gitea-connection.schema.json", {"action": "replace", "connection_id": "gitea_0123456789abcdef01234567", "token": "x", "base_url": "https://elsewhere.example.test"})
bad_gitea = json.loads((BASE / "examples" / "gitea-connected.json").read_text())
bad_gitea["connection"]["token"] = "x"
must_reject("gitea-connection-change.schema.json", bad_gitea)
bad_gitea = json.loads((BASE / "examples" / "gitea-connected.json").read_text())
bad_gitea["connection"]["base_url"] = "https://person:secret@git.example.test"
must_reject("gitea-connection-change.schema.json", bad_gitea)
must_reject("gitea-connection-change.schema.json", {"schema_version": 1, "outcome": "written", "removed": {"id": "gitea_0123456789abcdef01234567"}, "api": "ok"})
bad_gitea = json.loads((BASE / "examples" / "gitea-connected.json").read_text())
bad_gitea["api"] = "token_rejected"
must_reject("gitea-connection-change.schema.json", bad_gitea)
bad_gitea = json.loads((BASE / "examples" / "gitea-repos.json").read_text())
bad_gitea["sources"][2]["repositories"] = bad_gitea["sources"][0]["repositories"]
must_reject("gitea-repos.schema.json", bad_gitea)
bad_gitea = json.loads((BASE / "examples" / "gitea-repos.json").read_text())
del bad_gitea["sources"][2]["failure"]
must_reject("gitea-repos.schema.json", bad_gitea)
# An incomplete list says why; a complete or failed one carries no reason.
bad_gitea = json.loads((BASE / "examples" / "gitea-repos.json").read_text())
del bad_gitea["sources"][1]["incomplete"]
must_reject("gitea-repos.schema.json", bad_gitea)
bad_gitea = json.loads((BASE / "examples" / "gitea-repos.json").read_text())
bad_gitea["sources"][0]["incomplete"] = "limit"
must_reject("gitea-repos.schema.json", bad_gitea)
bad_gitea = json.loads((BASE / "examples" / "gitea-repos.json").read_text())
bad_gitea["sources"][2]["incomplete"] = "interrupted"
must_reject("gitea-repos.schema.json", bad_gitea)
# A workspace's Gitea origin is a base and owner/name, never the address.
for origin in ({"base_url": "https://person:secret@git.example.test", "full_name": "example-person/notes"}, {"base_url": "https://git.example.test", "full_name": "example-person/notes", "url": "https://git.example.test/example-person/notes.git"}):
    bad_snapshot = json.loads((BASE / "examples" / "snapshot.json").read_text())
    bad_snapshot["workspaces"][0]["gitea_origin"] = origin
    must_reject("snapshot.schema.json", bad_snapshot)
must_reject("github-clone.schema.json", {"action": "start", "source": "gitea", "connection_id": "gitea_0123456789abcdef01234567", "repository_id": 42, "mode": "blobless"})
# A Gitea restart is the same full start of one repository id; a Gitea
# remove names only the owner/name the directory records, never a
# connection, id or path, and a GitHub interrupted clone keeps GitHub's names.
must_reject("github-clone.schema.json", {"action": "restart", "source": "gitea", "connection_id": "gitea_0123456789abcdef01234567", "repository_id": 42, "mode": "blobless"})
must_reject("github-clone.schema.json", {"action": "remove", "source": "gitea", "full_name": "example_person/notes", "connection_id": "gitea_0123456789abcdef01234567"})
must_reject("github-clone.schema.json", {"action": "remove", "source": "gitea", "full_name": "example_person/.."})
must_reject("github-clone.schema.json", {"action": "remove", "source": "gitea", "full_name": "../notes"})
must_reject("github-clone.schema.json", {"action": "dismiss", "source": "gitea", "job_id": "0123456789abcdef0123456789abcdef"})
bad_clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
bad_clones["interrupted"][0]["full_name"] = "example_org/monorepo"
must_reject("github-clone.schema.json", bad_clones)
bad_clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
bad_clones["interrupted"][1]["source"]["repository_id"] = 42
must_reject("github-clone.schema.json", bad_clones)
must_reject("github-clone.schema.json", {"action": "start", "source": "gitea", "connection_id": "gitea_0123456789abcdef01234567", "full_name": "example-person/notes", "mode": "full"})
must_reject("github-clone.schema.json", {"action": "start", "full_name": "example_person/notes", "mode": "full"})

# A personal Gemini key is not an sk- key, a command, or an env reference.
credential_update = "pi-credential-update.schema.json"
sk = "sk-" + "x" * 32
for key in ("AIza" + "z" * 35, "AQ." + "a" * 40):
    must_accept(credential_update, {"provider": "google", "key": key})
    must_reject(credential_update, {"provider": "google", "key": key + "\n"})
    must_reject(credential_update, {"provider": "openai", "key": key})
for key in (sk, "AQ.x", "$GEMINI_API_KEY", "!printf test"):
    must_reject(credential_update, {"provider": "google", "key": key})
for provider in ("openai", "anthropic", "deepseek"):
    must_accept(credential_update, {"provider": provider, "key": sk})

# The address Google redirects the browser to carries the one-time authorization code.
must_accept("google-login-code.schema.json", {"attempt_id": "20261210T120000.000000001", "callback_url": "http://127.0.0.1:41000/oauth2callback?state=abcdefgh&code=4%2F0AbC-d_e&scope=openid+email"})
# Google leaves "/" and ":" unencoded in the code and the scope it redirects with.
must_accept("google-login-code.schema.json", {"attempt_id": "20261210T120000.000000001", "callback_url": "http://127.0.0.1:41000/oauth2callback?state=abcdefgh&code=4/0AbC-d_e&scope=email%20openid%20https://www.googleapis.com/auth/generative-language.peruserquota&authuser=0&prompt=consent"})

# Every provider of the integrations catalog can be a step at once, as the
# gateway stores it; a narrower schema would make every reply unreadable.
must_accept("site-onboarding.schema.json", {**site_onboarding, "integrations": [{"provider": p, "required": False} for p in ("google", "microsoft", "apple", "imap", "caldav", "carddav", "dropbox")]})
# Zero-width joiners stay legal in the site's note instruction.
must_accept("site-onboarding.schema.json", {**site_onboarding, "instructions": {"text": "Tiimi \U0001F469\u200d\U0001F4BB", "hidden": []}})

# The announcement's reach: counts only, never an account or conversation.
for change in ({"schedule_id": "x"}, {"revision": 0}, {"told": -1}, {"agent_id": "pi:00000000-0000-4000-8000-000000000001"}):
    must_reject("agent-work.schema.json", {**work, "upgrade_notice": {**work["upgrade_notice"], **change}})
must_accept("agent-work.schema.json", {k: v for k, v in work.items() if k != "upgrade_notice"})
# The installation banner: a schedule and its status, never "complete".
good = json.loads((BASE / "examples" / "snapshot.json").read_text())
good["upgrade"] = {"schedule_id": "0123456789abcdef0123456789abcdef", "revision": 1, "target_version": "0.9.0", "announced_at": "2026-11-23T12:00:00Z", "deadline": "2026-11-23T12:02:00Z", "status": "countdown"}
for status in ("countdown", "starting", "withdrawn", "unknown"):
    must_accept("snapshot.schema.json", {**good, "upgrade": {**good["upgrade"], "status": status}})
for change in ({"status": "complete"}, {"target_version": "../x"}, {"account": "example"}, {"deadline": "soon"}):
    must_reject("snapshot.schema.json", {**good, "upgrade": {**good["upgrade"], **change}})

# Only an explicit no-guide goal may omit guide fields; the daemon strips
# ignored authored copy before returning it.
no_guide_goal = {"title": "Continue", "prompt": "Continue the work.", "guide": "none", "start": "immediate"}
def goal_reply(goal):
    return {"schema_version": 1, "valid": True, "page": {"title": "Example", "body": "", "goals": [goal]}}
must_accept("start-page-check.schema.json", goal_reply(no_guide_goal))
must_accept("composer.schema.json", {"schema_version": 1, "start_page": goal_reply(no_guide_goal)["page"]})
for invalid_goal in [
    {k: v for k, v in no_guide_goal.items() if k != "guide"},
    {**no_guide_goal, "guide": "hidden"},
    {**no_guide_goal, "when": "Ignored copy must not travel"},
    {**no_guide_goal, "prompt": ""},
]:
    must_reject("start-page-check.schema.json", goal_reply(invalid_goal))

# A worker's pull request travels exactly when GitHub named one, and its
# link can only be a github.com pull request page.
work_run = {"run_id": "01m521vczarx5bkx086n64t1t2", "git": "available", "pull_request_state": "found", "pull_request": {"number": 4, "state": "open", "url": "https://github.com/o/r/pull/4", "checks": {"passed": 0, "failed": 0, "pending": 0}}}
must_accept("spinoff-work.schema.json", {"schema_version": 1, "parent_id": "pi:11111111-1111-4111-8111-111111111111", "availability": "available", "runs": [work_run]})
must_reject("spinoff-work.schema.json", {"schema_version": 1, "parent_id": "pi:11111111-1111-4111-8111-111111111111", "availability": "available", "runs": [{**work_run, "pull_request_state": "unknown"}]})
must_reject("spinoff-work.schema.json", {"schema_version": 1, "parent_id": "pi:11111111-1111-4111-8111-111111111111", "availability": "available", "runs": [{k: v for k, v in work_run.items() if k != "pull_request"}]})
must_reject("spinoff-work.schema.json", {"schema_version": 1, "parent_id": "pi:11111111-1111-4111-8111-111111111111", "availability": "available", "runs": [{**work_run, "pull_request": {**work_run["pull_request"], "url": "https://evil.example/o/r/pull/4"}}]})

# A provider whose own files cannot be read says so on its tile; the rest of
# the list still travels.
unread_integrations = json.loads((BASE / "examples" / "integrations.json").read_text())
unread_integrations["providers"][3]["accounts_unreadable"] = True
unread_integrations["accounts"] = [a for a in unread_integrations["accounts"] if a["provider"] != "dropbox"]
unread_integrations["skill"] = "failed"
must_accept("integrations.schema.json", unread_integrations)
unread_integrations["providers"][3]["accounts_unreadable"] = False
must_reject("integrations.schema.json", unread_integrations)

# A preferences write names exactly one change.
preferences_write = Draft202012Validator({"$ref": schemas["account-preferences.schema.json"]["$id"] + "#/$defs/write"}, registry=registry)
for ok in ({"quiet_sort": "newest"}, {"quiet_sort": "workspace"}, {"quiet_sort": "name"}, {"quiet_workspace": "ws_example123"}, {"quiet_workspace": None}, {"yours_workspace": "ws_example123"}, {"running_workspace": None}, {"engine": "vscode"}, {"language": "en"}, {"language": "system"}, {"experimental": {"worker-row-sentence": True}}, {"experimental": {"next-waiting-row": False}}, {"github_workflow": True}, {"github_workflow": False}, {"sound": {"enabled": False}}, {"sound": {"default": "jaapuikot"}}, {"sound": {"length": "long"}}, {"sound": {"in_view": "play"}}, {"sound": {"night": True}}, {"workspace_sound": {"ws_example123": "pisara"}}, {"workspace_sound": {"ws_example123": None}}, {"risky": {"conversation-links": True}}, {"risky": {"conversation-links": False}}):
    preferences_write.validate(ok)
for bad in ({"recent_count": 5}, {"quiet_sort": "oldest"}, {"quiet_sort": None}, {"quiet_workspace": "../x"}, {"quiet_workspace": "ws_short"}, {"quiet_workspace": 5}, {"yours_workspace": "ws_short"}, {"running_workspace": 5}, {"yours_workspace": None, "running_workspace": None}, {"quiet_sort": "name", "quiet_workspace": None}, {"quiet_sort": "name", "engine": "vscode"}, {}, {"engine": "vscode", "experimental": {"worker-row-sentence": True}}, {"language": "sv"}, {"language": "en", "engine": "vscode"}, {"experimental": {}}, {"experimental": {"a": True, "b": True}}, {"experimental": {"Terminal": True}}, {"github_workflow": None}, {"github_workflow": True, "engine": "vscode"}, {"sound": {}}, {"sound": None}, {"sound": {"enabled": True, "night": True}}, {"sound": {"volume": 50}}, {"sound": {"default": "harppu"}}, {"sound": {"enabled": None}}, {"workspace_sound": {}}, {"workspace_sound": {"ws_short": "pisara"}}, {"workspace_sound": {"ws_example123": "harppu"}}, {"workspace_sound": {"ws_example123": "pisara", "ws_example456": "lasit"}}, {"sound": {"enabled": True}, "engine": "vscode"}, {"risky": {}}, {"risky": {"unknown-feature": True}}, {"risky": {"conversation-links": None}}, {"risky": {"conversation-links": True}, "engine": "vscode"}):
    assert not preferences_write.is_valid(bad), f"preferences write accepted {bad!r}"

workspace_choice = {"provider": "openai-codex", "model": "fixture", "thinking": "high"}
preferences_write.validate({"workspace_model": {"ws_example123": workspace_choice}})
preferences_write.validate({"workspace_model": {"ws_example123": None}})
for invalid_choice in ({**workspace_choice, "thinking": "unknown"}, {**workspace_choice, "model": "--flag"}, {**workspace_choice, "source": "workspace"}):
    assert not preferences_write.is_valid({"workspace_model": {"ws_example123": invalid_choice}})
must_accept("account-preferences.schema.json", {**preferences_reply, "workspace_models": {"ws_example123": workspace_choice}})

# Quick choices: one saved list of one to five workspace ids, or one offer
# answer. Null clears the list; empty and duplicate lists are refused.
quick_choices_write = Draft202012Validator({"$ref": schemas["workspace-quick-choices.schema.json"]["$id"] + "#/$defs/write"}, registry=registry)
for ok in ({"list": ["ws_example123"]}, {"list": ["ws_example123", "ws_example456"]}, {"list": None}, {"offer": {"workspace_id": "ws_example789", "answer": "add"}}, {"offer": {"workspace_id": "ws_example789", "answer": "no"}}):
    quick_choices_write.validate(ok)
for bad in ({}, {"list": []}, {"list": ["ws_example123"] * 6}, {"list": ["ws_example123", "ws_example123"]}, {"list": ["ws_short"]}, {"list": ["ws_example123", "ws_example456", "ws_example789", "ws_example000", "ws_example111", "ws_example222"]}, {"list": None, "offer": {"workspace_id": "ws_example789", "answer": "no"}}, {"offer": {"workspace_id": "ws_example789", "answer": "yes"}}, {"offer": {"workspace_id": "ws_example789"}}, {"offer": {"workspace_id": "ws_short", "answer": "no"}}, {"list": ["ws_example123"], "unknown": 1}):
    assert not quick_choices_write.is_valid(bad), f"quick choices write accepted {bad!r}"

quick_reply = json.loads((BASE / "examples" / "workspace-quick-choices.json").read_text())
must_accept("workspace-quick-choices.schema.json", {**quick_reply, "list": None, "quick": [], "default": None, "offer": None})
for invalid_quick in ({**quick_reply, "quick": ["ws_example123"] * 6}, {**quick_reply, "usage": {"ws_example123": {"days_used": 29}}}, {**quick_reply, "extra": True}, {**quick_reply, "answered": ["ws_example789", "ws_example789"]}):
    must_reject("workspace-quick-choices.schema.json", invalid_quick)

# GitLab: the token travels only in connect and replace and never in a
# reply; a token description is GitLab's answer of an ok read only; project
# paths are nested group paths shown whole, never one that could mean
# another path; clone requests name a connection and GitLab's id.
must_reject("gitlab-connection.schema.json", {"action": "check", "connection_id": "gitlab_0123456789abcdef01234567", "token": "x"})
must_reject("gitlab-connection.schema.json", {"action": "connect", "base_url": "https://gitlab.example.test", "token": "has space"})
must_reject("gitlab-connection.schema.json", {"action": "replace", "connection_id": "gitea_0123456789abcdef01234567", "token": "x"})
bad_gitlab = json.loads((BASE / "examples" / "gitlab-connected.json").read_text())
bad_gitlab["connection"]["token"] = "x"
must_reject("gitlab-connection-change.schema.json", bad_gitlab)
bad_gitlab = json.loads((BASE / "examples" / "gitlab-connected.json").read_text())
bad_gitlab["api"] = "token_expired"
must_reject("gitlab-connection-change.schema.json", bad_gitlab)
bad_gitlab = json.loads((BASE / "examples" / "gitlab-connected.json").read_text())
del bad_gitlab["token"]["expires_at"]
must_reject("gitlab-connection-change.schema.json", bad_gitlab)
bad_gitlab = json.loads((BASE / "examples" / "gitlab-tokens.json").read_text())
bad_gitlab["connections"][2]["token"] = {"push": "unknown"}
must_reject("gitlab-tokens.schema.json", bad_gitlab)
for path in ["notes", "a/../b", "a/-/b", "a/b.git", "a/./b", "a//b", "/a/b", "a/b.atom", "/".join(["g"] * 22), "a/" + "x" * 256]:
    bad_gitlab = json.loads((BASE / "examples" / "gitlab-repos.json").read_text())
    bad_gitlab["sources"][0]["repositories"][0]["full_name"] = path
    must_reject("gitlab-repos.schema.json", bad_gitlab)
deep = json.loads((BASE / "examples" / "gitlab-repos.json").read_text())
deep["sources"][0]["repositories"][0]["full_name"] = "/".join(["g"] * 20) + "/project"
must_accept("gitlab-repos.schema.json", deep)
bad_gitlab = json.loads((BASE / "examples" / "gitlab-repos.json").read_text())
bad_gitlab["sources"][2]["elsewhere"] = {"count": 1}
must_reject("gitlab-repos.schema.json", bad_gitlab)
bad_gitlab = json.loads((BASE / "examples" / "gitlab-repos.json").read_text())
bad_gitlab["sources"][1]["elsewhere"]["origin"] = "http://person:secret@gitlab.internal"
must_reject("gitlab-repos.schema.json", bad_gitlab)
# The host's own GitHub classification: an outage with its retry, and an
# organisation that keeps the person's token out.
good = json.loads((BASE / "examples" / "snapshot.json").read_text())
good["auth"]["native_github"] = {"state": "unreachable", "retry": {"attempt": 2, "attempts": 4, "since": "2026-10-28T10:00:00Z", "next_at": "2026-10-28T10:01:00Z"}, "restricted_orgs": [{"owner": "example-org", "restriction": "oauth_app"}]}
must_accept("snapshot.schema.json", good)
good["auth"]["native_github"]["restricted_orgs"][0]["owner"] = "example-org/monorepo"
must_reject("snapshot.schema.json", good)
good["auth"]["native_github"]["restricted_orgs"] = []
del good["auth"]["native_github"]["retry"]["next_at"]
must_reject("snapshot.schema.json", good)
# The token's scopes: a sorted list of scope names, or null when unread.
good = json.loads((BASE / "examples" / "snapshot.json").read_text())
good["auth"]["native_github"]["scopes"] = None
must_accept("snapshot.schema.json", good)
for scopes in (["repo", "repo"], ["Repo"], ["repo, workflow"], "repo"):
    good["auth"]["native_github"]["scopes"] = scopes
    must_reject("snapshot.schema.json", good)
must_accept("github-repository.schema.json", {"schema_version": 1, "full_name": "example-org/monorepo", "state": "restricted", "restriction": "saml"})
must_reject("github-repository.schema.json", {"schema_version": 1, "full_name": "example-org/monorepo", "state": "restricted"})
for origin in ({"base_url": "https://gitlab.example.test", "full_name": "example-group/infra/terraform"},):
    good = json.loads((BASE / "examples" / "snapshot.json").read_text())
    del good["workspaces"][0]["gitea_origin"]
    good["workspaces"][0]["gitlab_origin"] = origin
    must_accept("snapshot.schema.json", good)
    good["workspaces"][0]["gitlab_origin"] = {**origin, "full_name": "single"}
    must_reject("snapshot.schema.json", good)
must_accept("github-clone.schema.json", {"action": "start", "source": "gitlab", "connection_id": "gitlab_0123456789abcdef01234567", "repository_id": 42, "mode": "full"})
must_accept("github-clone.schema.json", {"action": "remove", "source": "gitlab", "full_name": "example-group/infra/terraform"})
must_reject("github-clone.schema.json", {"action": "start", "source": "gitlab", "connection_id": "gitea_0123456789abcdef01234567", "repository_id": 42, "mode": "full"})
must_reject("github-clone.schema.json", {"action": "start", "source": "gitlab", "connection_id": "gitlab_0123456789abcdef01234567", "repository_id": 42, "mode": "blobless"})
must_reject("github-clone.schema.json", {"action": "remove", "source": "gitlab", "full_name": "example-group/../terraform"})
clones = json.loads((BASE / "examples" / "github-clones.json").read_text())
clones["jobs"].append({"job_id": "aabbccddeeff00112233445566778899", "full_name": "example-group/infra/terraform", "source": {"provider": "gitlab", "connection_id": "gitlab_0123456789abcdef01234567", "repository_id": 43}, "mode": "full", "state": "failed", "reason": "auth_refused", "leftover": "removed", "started_at": "2026-10-17T11:55:00Z", "finished_at": "2026-10-17T11:56:00Z"})
clones["interrupted"].append({"full_name": "example-group/infra/terraform", "size_bytes": 4096, "source": {"provider": "gitlab", "connection_id": "gitlab_0123456789abcdef01234567"}})
must_accept("github-clone.schema.json", clones)
clones["interrupted"][-1]["source"] = {"provider": "gitea"}
must_reject("github-clone.schema.json", clones)
clones["interrupted"][-1]["source"] = {"provider": "gitlab", "connection_id": "gitea_0123456789abcdef01234567"}
must_reject("github-clone.schema.json", clones)

# Server resources: every reading is independently nullable, timestamps are
# exactly millisecond UTC, the warning carries its episode and closes every
# object to unknown fields.
resources = json.loads((BASE / "examples" / "server-resources.json").read_text())
for reading in ("memory", "cpu", "memory_pressure", "cpu_pressure", "disk"):
    must_accept("server-resources.schema.json", {**resources, reading: None})
for change in (
    {"schema_version": 2},
    {"sampled_at": "2026-01-01T10:00:02Z"},
    {"sampled_at": "2026-01-01T10:00:02.000+00:00"},
    {"sampled_at": "2026-01-01T10:00:02.0000Z"},
    {"extra": True},
    {"memory": {**resources["memory"], "total_bytes": 0}},
    {"memory": {**resources["memory"], "available_bytes": -1}},
    {"memory": {**resources["memory"], "observed_at": "2026-01-01T10:00:02Z"}},
    {"memory": {k: v for k, v in resources["memory"].items() if k != "observed_at"}},
    {"cpu": {**resources["cpu"], "busy_bp": 10001}},
    {"cpu": {**resources["cpu"], "logical_cpus": 0}},
    {"cpu": {**resources["cpu"], "per_cpu_bp": [5000] * 257}},
    {"cpu": {**resources["cpu"], "per_cpu_bp": [-1, 1]}},
    {"memory_pressure": {**resources["memory_pressure"], "some_avg10_bp": 10001}},
    {"cpu_pressure": {**resources["cpu_pressure"], "some_avg10_bp": 1.5}},
    {"disk": {**resources["disk"], "capacity_bytes": 0}},
    {"disk": {**resources["disk"], "free_bytes": 9007199254740992}},
    {"warning": {"since": None, "reasons": ["memory_low"]}},
    {"warning": {"since": "2026-01-01T10:00:02.000Z", "reasons": []}},
    {"warning": {"since": "2026-01-01T10:00:02.000Z", "reasons": ["memory_low", "memory_low"]}},
    {"warning": {"since": "2026-01-01T10:00:02.000Z", "reasons": ["memory_low", "gpu_hot"]}},
    {"warning": {"since": "2026-01-01T10:00:02.000Z", "reasons": ["memory_low"], "extra": True}},
):
    must_reject("server-resources.schema.json", {**resources, **change})

# Machine history: the two ranges have distinct closed bucket shapes, gaps
# name only the three causes, and no account or process field may appear.
census = json.loads((BASE / "examples" / "server-processes.json").read_text())
account = census["accounts"][0]
row = account["rows"][0]
for field in ("pid", "uid", "title", "command", "path", "stop_target", "conversation_id"):
    must_reject("server-processes.schema.json", {**census, "accounts": [{**account, "rows": [{**row, field: "canary"}]}]})
must_reject("server-processes.schema.json", {**census, "state": "off"})
must_reject("server-processes.schema.json", {**census, "accounts": [{**account, "rows": [{**row, "program": "private-canary"}]}]})

history_hour = json.loads((BASE / "examples" / "server-resources-history-hour.json").read_text())
history_day = json.loads((BASE / "examples" / "server-resources-history-day.json").read_text())
must_accept("server-resources-history.schema.json", history_day)
for change in (
    {"schema_version": 2},
    {"range": "week"},
    {"resolution_seconds": 60},
    {"from": "2026-01-01T12:00:00Z"},
    {"to": "2026-01-01T13:00:00.000+00:00"},
    {"collection": "unknown"},
    {"extra": True},
    {"account": "alice"},
    {"buckets": history_day["buckets"]},
    {"buckets": [{**history_hour["buckets"][0], "samples": 2}]},
    {"buckets": [{**history_hour["buckets"][0], "memory": {**history_hour["buckets"][0]["memory"], "total_bytes": 0}}]},
    {"buckets": [{**history_hour["buckets"][0], "cpu": {**history_hour["buckets"][0]["cpu"], "busy_bp": 10001}}]},
    {"buckets": [{**history_hour["buckets"][0], "extra": True}]},
    {"gaps": [{**history_hour["gaps"][0], "reason": "explicit"}]},
    {"warnings": [{"at": "2026-01-01T12:40:00.000Z", "since": None, "reasons": ["memory_low"]}]},
    {"warnings": [{"at": "2026-01-01T12:40:00.000Z", "since": "2026-01-01T12:40:00.000Z", "reasons": []}]},
    {"warnings": [{"at": "2026-01-01T12:40:00.000Z", "since": "2026-01-01T12:40:00.000Z", "reasons": ["memory_low"], "extra": True}]},
):
    must_reject("server-resources-history.schema.json", {**history_hour, **change})
for change in (
    {"resolution_seconds": 2},
    {"buckets": history_hour["buckets"]},
    {"buckets": [{**history_day["buckets"][0], "samples": 31}]},
    {"buckets": [{**history_day["buckets"][0], "cpu": {**history_day["buckets"][0]["cpu"], "max": 10001}}]},
    {"buckets": [{**history_day["buckets"][0], "disk_capacity_bytes": 0}]},
    {"buckets": [{**history_day["buckets"][0], "extra": True}]},
):
    must_reject("server-resources-history.schema.json", {**history_day, **change})
must_reject("server-resources-history.schema.json", {k: v for k, v in history_hour.items() if k != "warnings"})

# Account resources: every process measurement is independently nullable,
# the remainder is null or a multiple of 64 MiB, groups are tied to work only
# through known identifiers, and program is the bounded safe kernel comm text
# (not a fixed dictionary, no control characters or path separator).
account_resources = json.loads((BASE / "examples" / "account-resources.json").read_text())
account_partial = json.loads((BASE / "examples" / "account-resources-partial.json").read_text())
must_accept("account-resources.schema.json", account_partial)
must_accept("account-resources.schema.json", {**account_resources, "groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "program": "image-worker"}]}]})
worker = account_resources["groups"][2]
unassociated = account_resources["groups"][3]
stop_request = json.loads((BASE / "examples" / "account-resource-stop-request.json").read_text())
stop_reply = json.loads((BASE / "examples" / "account-resource-stop.json").read_text())
for outcome in ("pending", "already_ended", "refused", "unknown"):
    must_accept("account-resource-stop.schema.json", {**stop_reply, "result": outcome})
must_reject("account-resource-stop.schema.json", {**stop_reply, "result": "signal_sent"})
remaining = {**stop_reply, "result": "remaining"}
must_accept("account-resource-stop.schema.json", {**remaining, "programs": ["test-runner"]})
must_reject("account-resource-stop.schema.json", remaining)
must_reject("account-resource-stop.schema.json", {**remaining, "programs": ["/bin/runner"]})
must_reject("account-resource-stop.schema.json", {**stop_reply, "programs": ["test-runner"]})
must_reject("account-resource-stop-request.schema.json", {**stop_request, "pid": 3412})
for group, validate in ((account_resources["groups"][0], must_accept), (worker, must_reject), (unassociated, must_reject)):
    row = {**group["processes"][0], "stop_target": stop_request["target"]}
    validate("account-resources.schema.json", {**account_resources, "groups": [{**group, "processes": [row]}]})
for change in (
    {"schema_version": 2},
    {"sampled_at": "2026-01-01T10:00:02Z"},
    {"extra": True},
    {"coverage": "unknown"},
    {"remainder_bytes": 67108865},
    {"remainder_bytes": -67108864},
    {"remainder_bytes": 9007199254740992},
    {"truncated": None},
    {"groups": [{**account_resources["groups"][0], "agent_id": None}]},
    {"groups": [{**account_resources["groups"][0], "run_id": worker["run_id"]}]},
    {"groups": [{**worker, "run_id": None}]},
    {"groups": [{**unassociated, "agent_id": account_resources["groups"][0]["agent_id"]}]},
    {"groups": [{**unassociated, "run_id": worker["run_id"]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "pid": 0}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "pid": 4194305}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "program": ""}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "program": "bad\nname"}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "program": "x" * 65}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "program": "/bin/sh"}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "age_seconds": -1}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "memory_bytes": -1}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "cpu_bp": 655360001}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "disk_bytes_per_second": 9007199254740992}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{**account_resources["groups"][0]["processes"][0], "command": "must not appear"}]}]},
    {"groups": [{**account_resources["groups"][0], "processes": [{k: v for k, v in account_resources["groups"][0]["processes"][0].items() if k != "program"}]}]},
):
    must_reject("account-resources.schema.json", {**account_resources, **change})

print(f"Host contracts valid: {len(SCHEMA_FILES)} schemas, {len(checks) + 2} fixture files, {len(scenarios)} scenarios, negative checks including Microsoft login phases.")
