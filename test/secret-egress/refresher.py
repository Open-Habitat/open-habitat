"""Companion-owned OAuth refresh owner (the adapter beside iron-proxy).

Runs as <person>-secrets. It alone holds the refresh token. Under an
exclusive flock it re-reads the persisted state, refreshes only if the access
token is near expiry, persists the rotated refresh token atomically (write,
fsync, rename, fsync dir) *before* publishing the new access token, and
publishes the access token to a 0600 file that iron-proxy reads with a short
ttl and injects. Requests never trigger a refresh, so concurrent requests
cannot race the rotation. invalid_grant marks reauth_required and withdraws
the access token: fail closed, no retry loop.

Usage: refresher.py once|loop|disconnect STATE_DIR ISSUER_URL CLIENT_ID
OH_FAULT=after_issuer simulates a crash after the issuer rotated the token
but before it was persisted."""

import fcntl
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

mode, state_dir, issuer, client_id = sys.argv[1:5]
state_p = os.path.join(state_dir, "state.json")
token_p = os.path.join(state_dir, "access-token")
lock_p = os.path.join(state_dir, "lock")
MARGIN = 5
ctx = ssl.create_default_context()  # SSL_CERT_FILE names the trusted CA
# iron-proxy's file source keeps serving its last good value when a re-read
# fails, so withdrawing a token means overwriting it with a non-credential.
TOMBSTONE = "oh-disconnected"


def atomic_write(path, data):
    tmp = path + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)
    dfd = os.open(os.path.dirname(path), os.O_RDONLY)
    os.fsync(dfd)
    os.close(dfd)


def post(path, form):
    req = urllib.request.Request(issuer + path, data=urllib.parse.urlencode(form).encode(), method="POST")
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=10) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def step():
    with open(lock_p, "a") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        st = json.load(open(state_p))
        if st.get("status") != "connected":
            return st.get("status")
        published = os.path.exists(token_p) and open(token_p).read() != TOMBSTONE
        if st.get("access_expires_at", 0) - MARGIN > time.time() and published:
            return "fresh"
        code, body = post("/token", {"grant_type": "refresh_token", "client_id": client_id,
                                     "refresh_token": st["refresh_token"]})
        if code != 200:
            st["status"] = "reauth_required" if body.get("error") == "invalid_grant" else "unavailable"
            st["last_error"] = body.get("error")
            if st["status"] == "reauth_required":
                st.pop("refresh_token", None)
                atomic_write(token_p, TOMBSTONE)
            atomic_write(state_p, json.dumps(st))
            return st["status"]
        if os.environ.get("OH_FAULT") == "after_issuer":
            os._exit(9)
        st["refresh_token"] = body.get("refresh_token", st["refresh_token"])
        st["generation"] = st.get("generation", 0) + 1
        st["access_expires_at"] = time.time() + int(body["expires_in"])
        atomic_write(state_p, json.dumps(st))       # durable rotation first
        atomic_write(token_p, body["access_token"])  # then publish
        return "refreshed"


if mode == "once":
    print(step())
elif mode == "loop":
    while True:
        r = step()
        if r in ("reauth_required", "disconnected"):
            print(r, flush=True)
            break
        time.sleep(0.5)
elif mode == "disconnect":
    with open(lock_p, "a") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        st = json.load(open(state_p))
        rt = st.pop("refresh_token", None)
        st["status"] = "disconnected"
        atomic_write(state_p, json.dumps(st))  # fence first
        atomic_write(token_p, TOMBSTONE)
        if rt:  # best-effort provider revocation; local fencing does not depend on it
            post("/revoke", {"client_id": client_id, "token": rt})
    print("disconnected")
