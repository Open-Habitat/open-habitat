"""A Taskfleet-like launch: a launcher prepares a worktree and run metadata,
then starts a detached worker in its own session (double fork, setsid), as a
supervisor does. The worker inherits only the launcher's non-secret proxy
environment, runs an ordinary CLI (curl) and writes its result and its own
environment into the worktree."""

import json
import os
import subprocess
import sys
import time

wt = sys.argv[1]
os.makedirs(wt, exist_ok=True)
json.dump({"run": "synthetic-run", "env_keys": sorted(k for k in os.environ if k.startswith(("HTTPS_PROXY", "ALPHA", "CURL")))},
          open(os.path.join(wt, "run.json"), "w"))
if os.fork() == 0:
    os.setsid()
    if os.fork() == 0:
        r = subprocess.run(["curl", "-sS", "--max-time", "10", "-H", "Authorization: Bearer " + os.environ["ALPHA_API_KEY"],
                            "https://api.alpha.test/v1/whoami"], capture_output=True, text=True)
        direct = subprocess.run(["curl", "-sS", "--max-time", "10", "--noproxy", "*", "https://unrelated.test/"],
                                capture_output=True, text=True)
        json.dump({"api": r.stdout, "err": r.stderr, "direct_unrelated": direct.stdout, "sid": os.getsid(0),
                   "environ": dict(os.environ)}, open(os.path.join(wt, "result.tmp"), "w"))
        os.rename(os.path.join(wt, "result.tmp"), os.path.join(wt, "result.json"))
    os._exit(0)
for _ in range(200):
    if os.path.exists(os.path.join(wt, "result.json")):
        break
    time.sleep(0.05)
print(open(os.path.join(wt, "result.json")).read())
