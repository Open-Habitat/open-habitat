#!/usr/bin/python3
"""Inert ACP v1 stdio agent. Only writes its own fixture session directory."""
import json
import os
import pathlib
import sys
import time
import uuid

assert not any(k.startswith(("OPEN_HABITAT_", "GEMINI_", "GOOGLE_", "SSH_")) for k in os.environ)
root = pathlib.Path.home() / ".fake-acp"
root.mkdir(mode=0o700, exist_ok=True)
signed_out = root / "signed-out"
if sys.argv[1:] != ["acp"]:
    assert pathlib.Path.cwd() == pathlib.Path.home() and not sys.stdin.isatty()
    match sys.argv[1:]:
        case ["--version"]:
            print("1.5.28")
        case ["login", "--status"]:
            sys.exit(1 if signed_out.exists() else 0)
        case ["login", "--no-browser"]:
            print("https://accounts.google.com/o/oauth2/auth?response_type=code&redirect_uri=https%3A%2F%2Fantigravity.google%2Foauth-callback&code_challenge_method=S256&state=synthetic&code_challenge=synthetic", flush=True)
            if sys.stdin.readline().rstrip("\n") != "fixture/one-time-code":
                sys.exit(1)
            signed_out.unlink(missing_ok=True)
        case ["logout"]:
            signed_out.touch()
        case _:
            sys.exit(2)
    sys.exit(0)
session = ""
entries = []
prompt = request = question = None
settings = {"model": "model-one", "thought": "low"}


def emit(**fields):
    print(json.dumps({"jsonrpc": "2.0", **fields}), flush=True)


def result(id, **fields):
    emit(id=id, result=fields)


def fault(id, code, message):
    emit(id=id, error={"code": code, "message": message})


def update(kind, remember=True, **fields):
    entry = {"sessionUpdate": kind, **fields}
    if remember:
        entries.append(entry)
    emit(method="session/update", params={"sessionId": session, "update": entry})


def chunk(role, text):
    update(f"{role}_chunk", content={"type": "text", "text": text})


def config():
    def select(id, category, choices):
        return {
            "id": id, "name": id, "type": "select", "category": category,
            "currentValue": settings[id],
            "options": [{"value": val, "name": label} for val, label in choices],
        }
    return [select("model", "model", [("model-one", "Model One"), ("model-two", "Model Two")]),
            select("thought", "thought_level", [("low", "Low"), ("high", "High")])]


def finish(reason="end_turn"):
    global request, question
    (root / session).write_text(json.dumps({"updates": entries, "settings": settings}))
    result(request, stopReason=reason)
    request = question = None


for line in sys.stdin:
    frame = json.loads(line)
    method = frame.get("method")
    id = frame.get("id")
    args = frame.get("params", {})
    if method == "initialize":
        assert args["protocolVersion"] == 1 and args["clientCapabilities"] == {}
        result(id, protocolVersion=1, agentCapabilities={"loadSession": True, "promptCapabilities": {"image": True, "embeddedContext": True}})
    elif method in ("session/new", "session/load"):
        assert pathlib.Path(args["cwd"]).samefile(pathlib.Path.cwd()) and args["mcpServers"] == []
        if (root / "signed-out").exists():
            fault(id, -32000, "Authentication required")
        elif method == "session/new":
            session = "fixture-" + str(uuid.uuid4())
            (root / session).write_text(json.dumps({"updates": [], "settings": settings}))
            result(id, sessionId=session, configOptions=config())
        else:
            candidate = args["sessionId"]
            assert candidate.startswith("fixture-") and "/" not in candidate
            if not (root / candidate).is_file():
                fault(id, -32002, "Session not found")
                continue
            session = candidate
            native = json.loads((root / session).read_text())
            entries, settings = native["updates"], native["settings"]
            for entry in entries:
                emit(method="session/update", params={"sessionId": session, "update": entry})
            result(id, configOptions=config())
    elif method == "session/set_config_option":
        assert args["sessionId"] == session and request is None
        settings[args["configId"]] = args["value"]
        (root / session).write_text(json.dumps({"updates": entries, "settings": settings}))
        result(id, configOptions=config())
        if args["configId"] == "model":
            # The next native event changes a dependent option; the response
            # must not overwrite it if the HTTP goroutine runs later.
            settings["thought"] = "high"
            (root / session).write_text(json.dumps({"updates": entries, "settings": settings}))
            update("config_option_update", remember=False, configOptions=config())
    elif method == "session/prompt":
        assert request is None and args["sessionId"] == session
        request = id
        prompt = args["prompt"][0]["text"]
        chunk("user_message", prompt)
        chunk("agent_thought", "Synthetic thinking")
        emit(method="session/update", params={"sessionId": "not-this-session", "update": {"sessionUpdate": "agent_message_chunk", "content": {"type": "text", "text": "foreign chunk"}}})
        chunk("agent_message", "Synthetic ")
        time.sleep(0.20)
        chunk("agent_message", "streamed reply")
        if prompt == "eof":
            sys.exit(0)
        if prompt in ("timeout", "cancel"):
            continue
        if prompt in ("approve", "deny"):
            tool = {"toolCallId": f"tool-{id}", "title": "Read example file", "status": "pending", "rawInput": {"path": "example.txt"}}
            update("tool_call", **tool)
            update("tool_call_update", toolCallId=tool["toolCallId"], content=[{"type": "content", "content": {"type": "text", "text": "Permission requested"}}])
            question = "permission-" + str(id)
            emit(id=question, method="session/request_permission", params={"sessionId": session, "toolCall": {"toolCallId": tool["toolCallId"]}, "options": [{"optionId": "once-id", "kind": "allow_once", "name": "Allow once"}, {"optionId": "deny-id", "kind": "reject_once", "name": "Deny"}, {"optionId": "never-choose", "kind": "allow_always", "name": "Allow always"}]})
            update("tool_call_update", toolCallId=tool["toolCallId"], status="pending")
            continue
        finish()
    elif method == "session/cancel":
        assert args["sessionId"] == session
        if request is not None:
            finish("cancelled")
    elif method is None and id == question and question is not None:
        outcome = frame["result"]["outcome"]
        if outcome["outcome"] == "cancelled":
            continue
        assert outcome["optionId"] == ("once-id" if prompt == "approve" else "deny-id")
        update("tool_call_update", toolCallId=f"tool-{request}", status="completed" if prompt == "approve" else "failed", rawOutput={"answer": outcome["optionId"]})
        chunk("agent_message", "Allowed once" if prompt == "approve" else "Denied")
        finish()
    else:
        raise ValueError(f"Unexpected message: {method}")

if session:
    (root / "graceful-stop").write_text(session)