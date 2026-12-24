#!/usr/bin/python3
"""Daemon stop under the shipped unit: real systemd, product binary and pinned Pi; synthetic account and model."""
import datetime
import http.client
import http.server
import json
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import tarfile
import threading
import time

NAME, UID, GATEWAY = 'agent-a', 21001, 21003
RUNTIME = pathlib.Path('/opt/open-habitat/fixture-pi')
PKG = RUNTIME / 'node_modules/@earendil-works/pi-coding-agent'
SOCKET = f'/run/open-habitat/users/{NAME}/daemon.sock'
SERVICE = f'open-habitat-daemon@{NAME}.service'
SOCKETS = [f'open-habitat-{kind}@{NAME}.socket' for kind in ('daemon', 'agent', 'guest')]
COMMAND = 'sleep 987'

def check(ok, message):
    if not ok:
        raise RuntimeError(message)

def put(path, data, mode=0o644, owner=0, group=0):
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data if isinstance(data, str) else json.dumps(data))
    os.chown(path, owner, group)
    path.chmod(mode)

def run(*args, **kw):
    return subprocess.run(args, capture_output=True, text=True, **kw)

def wait(condition, label, seconds):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if condition():
            return
        time.sleep(.2)
    raise RuntimeError('timed out: ' + label)

# The gateway's side of the daemon socket: only its UID is a trusted peer.
CLIENT = '''import http.client,json,socket,sys
class C(http.client.HTTPConnection):
    def connect(self):
        self.sock=socket.socket(socket.AF_UNIX); self.sock.settimeout(20); self.sock.connect(sys.argv[1])
c=C('unix'); body=sys.argv[4].encode() if len(sys.argv)>4 else None
c.request(sys.argv[2],sys.argv[3],body,{'Content-Type':'application/json'} if body else {})
r=c.getresponse(); print(json.dumps([r.status,r.read().decode()]))'''

def gateway(method, path, body=None):
    def drop():
        os.setgroups([]); os.setgid(GATEWAY); os.setuid(GATEWAY)
    args = ['/usr/bin/python3', '-c', CLIENT, SOCKET, method, path] + ([json.dumps(body)] if body is not None else [])
    p = subprocess.run(args, preexec_fn=drop, capture_output=True, text=True, timeout=30)
    check(p.returncode == 0, f'{method} {path}: {p.stderr[-300:]}')
    status, text = json.loads(p.stdout)
    return status, text

# The model asks for one long foreground command, then answers in text.
class Model(http.server.BaseHTTPRequestHandler):
    calls = []
    def log_message(self, *args): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', '0'))))
        self.calls.append(body)
        n = len(self.calls)
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.end_headers()
        def chunk(delta, finish):
            self.wfile.write(b'data: ' + json.dumps({'id': 'fixture', 'object': 'chat.completion.chunk', 'created': 0, 'model': 'fake', 'choices': [{'index': 0, 'delta': delta, 'finish_reason': finish}]}).encode() + b'\n\n')
        if n == 1:
            chunk({'role': 'assistant', 'tool_calls': [{'index': 0, 'id': 'call1', 'type': 'function', 'function': {'name': 'bash', 'arguments': json.dumps({'command': COMMAND})}}]}, None)
            chunk({}, 'tool_calls')
        else:
            chunk({'role': 'assistant', 'content': 'Fixture answer'}, None)
            chunk({}, 'stop')
        self.wfile.write(b'data: [DONE]\n\n')

def journal(since):
    return run('journalctl', '--no-pager', '-o', 'short-precise', '--since', since, '-u', SERVICE).stdout

def native():
    files = list(pathlib.Path('/home', NAME, '.pi/agent/sessions').glob('*/*.jsonl'))
    return [json.loads(line) for f in files for line in f.read_text().splitlines() if line.strip()]

# Requests of open browser windows while the daemon is down: more than it
# serves at a time, all waiting in the listener systemd keeps open, and none
# after them.
BURST = """import os,socket,sys,time
held=[]
for _ in range(100):
    s=socket.socket(socket.AF_UNIX); s.settimeout(20); s.connect(sys.argv[1])
    s.sendall(b'GET /api/v1/snapshot HTTP/1.1\\r\\nHost: unix\\r\\n\\r\\n'); held.append(s)
print(len(held),flush=True); sys.stdin.read()"""

def show(unit, name):
    return run('systemctl', 'show', '--value', '--property=' + name, unit).stdout.strip()

def restarts():
    """A restart and a hard kill, each with a slow stop and a full queue,
    end with the person's daemon serving and nobody having repaired it."""
    slow = pathlib.Path('/etc/systemd/system', SERVICE + '.d/slow-stop.conf')
    def drop():
        os.setgroups([]); os.setgid(GATEWAY); os.setuid(GATEWAY)
    rounds = []
    for how, command in (('restart', ('restart', '--no-block', SERVICE)), ('kill', ('kill', '--signal=KILL', '--kill-whom=main', SERVICE))):
        put(slow, '[Service]\nExecStopPost=/bin/sleep 6\n')
        check(run('systemctl', 'daemon-reload').returncode == 0, 'daemon-reload')
        since = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')
        before = show(SERVICE, 'MainPID')
        check(run('systemctl', *command).returncode == 0, how)
        wait(lambda: show(SERVICE, 'SubState') == 'stop-post', how + ': the slow part of the stop', 60)
        burst = subprocess.Popen(['/usr/bin/python3', '-c', BURST, SOCKET], preexec_fn=drop, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        check(burst.stdout.readline().strip() == '100', how + ': requests queued')
        check(show(SERVICE, 'SubState') == 'stop-post', how + ': requests queued while the daemon is down')
        # Only this stop is slow: a daemon that refuses to start then fails
        # as fast as an installed one and reaches systemd's start limit.
        slow.unlink()
        check(run('systemctl', 'daemon-reload').returncode == 0, 'daemon-reload')
        end = time.monotonic() + 60
        while time.monotonic() < end and show(SERVICE, 'ActiveState') != 'failed':
            if show(SERVICE, 'SubState') == 'running' and '"service_ready"' in journal(since):
                break
            time.sleep(.2)
        burst.stdin.close(); burst.wait(timeout=20)
        refused = journal(since).count('"activation_failed"')
        states = {unit: show(unit, 'ActiveState') for unit in [SERVICE] + SOCKETS}
        # The first requests may still hold every slot; a browser retries too.
        def answers():
            try:
                return gateway('GET', '/api/v1/snapshot')[0] == 200
            except RuntimeError:
                return False
        served = False
        if set(states.values()) == {'active'}:
            wait(answers, how + ': an answer after the start', 20)
            served = show(SERVICE, 'MainPID') != before
        rounds.append({'how': how, 'refused_starts': refused, 'states': states, 'serving': served})
        if not served:
            break
    ok = len(rounds) == 2 and all(r['serving'] and r['refused_starts'] == 0 for r in rounds)
    print('DAEMON_RESTART_PROOF ' + json.dumps({'scope': 'daemon-stop-units', 'pid1': 'systemd', 'rounds': rounds, 'status': 'passed' if ok else 'failed'}, sort_keys=True))
    sys.exit(0 if ok else 1)

def command_running():
    return run('pgrep', '-u', str(UID), '-x', '-a', 'sleep').stdout.count(COMMAND.split()[1]) > 0

def main():
    expect = sys.argv[1]
    check(expect in ('marked', 'unmarked', 'restart'), 'usage: proof.py marked|unmarked|restart')
    check(pathlib.Path('/proc/1/comm').read_text().strip() == 'systemd', 'requires systemd as PID 1')
    for name, uid, home in ((NAME, UID, '/home/' + NAME), ('open-habitat-gateway', GATEWAY, '/var/empty/open-habitat-gateway')):
        with open('/etc/passwd', 'a') as f: f.write(f'{name}:x:{uid}:{uid}::{home}:/bin/sh\n')
        with open('/etc/group', 'a') as f: f.write(f'{name}:x:{uid}:\n')
    home = pathlib.Path('/home', NAME)
    (home / 'src/project').mkdir(parents=True)
    agent = home / '.pi/agent'
    agent.mkdir(parents=True)
    put(agent / 'auth.json', {'openai-codex': {'type': 'oauth', 'access': 'synthetic', 'refresh': 'synthetic', 'expires': 4102444800000}}, 0o600)
    put(agent / 'models.json', {'providers': {'fixture': {'baseUrl': 'http://127.0.0.1:18743/v1', 'api': 'openai-completions', 'apiKey': 'synthetic', 'authHeader': True, 'models': [{'id': 'fake', 'name': 'Fake', 'reasoning': False}]}}}, 0o600)
    put(agent / 'settings.json', {'defaultProvider': 'fixture', 'defaultModel': 'fake'}, 0o600)
    subprocess.run(['chown', '-R', f'{UID}:{UID}', str(home)], check=True)
    home.chmod(0o700)
    # The pinned runtime, root-owned and read-only to the account.
    (RUNTIME / 'bin').mkdir()
    with tarfile.open('/fixture/node.tar.xz') as archive:
        with (RUNTIME / 'bin/node').open('wb') as f:
            shutil.copyfileobj(archive.extractfile('node-v22.24.0-linux-x64/bin/node'), f)
    (RUNTIME / 'bin/node').chmod(0o755)
    put('/opt/open-habitat/pi-runtime.json', {'node': str(RUNTIME / 'bin/node'), 'entry': str(PKG / 'dist/index.js'), 'manifest': str(PKG / 'package.json')})
    pathlib.Path('/opt/open-habitat/current').mkdir()
    shutil.copyfile('/fixture/product', '/opt/open-habitat/current/open-habitat')
    os.chmod('/opt/open-habitat/current/open-habitat', 0o755)
    binding = f'/etc/open-habitat-daemon/daemon/user-mappings/daemon-{NAME}.json'
    put(binding, {'component': 'daemon', 'handoff': {'gateway_uid': GATEWAY, 'uid': UID, 'username': NAME, 'home': str(home), 'socket': SOCKET, 'provider': 'github', 'subject': '31001', 'binding_file': binding}}, 0o640, 0, UID)
    for parent in ('/etc/open-habitat-daemon', '/etc/open-habitat-daemon/daemon', '/etc/open-habitat-daemon/daemon/user-mappings'):
        os.chmod(parent, 0o711)
    runtime = pathlib.Path('/run/open-habitat')
    users = runtime / 'users'
    directory = users / NAME
    directory.mkdir(parents=True)
    os.chown(runtime, 0, GATEWAY); runtime.chmod(0o750)
    os.chown(users, 0, GATEWAY); users.chmod(0o710)
    directory.chmod(0o710)
    subprocess.run(['setfacl', '-n', '-m', f'u:{UID}:--x,m::r-x', str(runtime)], check=True)
    subprocess.run(['setfacl', '-m', f'u:{UID}:--x', str(users)], check=True)
    for allowed in (GATEWAY, UID):
        subprocess.run(['setfacl', '-m', f'u:{allowed}:--x', str(directory)], check=True)
    subprocess.run(['setfacl', '-m', 'g::---', str(directory)], check=True)
    # The daemon service and its three listeners are the shipped templates,
    # unchanged. What they require from the rest of the host (the /proc
    # remount, storage and the root broker's binding gate) is stood in for:
    # none of it takes part in a stop.
    units = pathlib.Path('/etc/systemd/system')
    for template in ('open-habitat-daemon@.service', 'open-habitat-daemon@.socket', 'open-habitat-agent@.socket', 'open-habitat-guest@.socket'):
        shutil.copyfile('/fixture/systemd/' + template, units / template)
    for stand_in in ('open-habitat-proc.service', 'open-habitat-storage.service', 'open-habitat-binding@.service'):
        put(units / stand_in, '[Unit]\nDescription=Fixture stand-in\n[Service]\nType=oneshot\nExecStart=/bin/true\nRemainAfterExit=yes\n')
    check(run('systemctl', 'daemon-reload').returncode == 0, 'daemon-reload')
    model = http.server.ThreadingHTTPServer(('127.0.0.1', 18743), Model)
    threading.Thread(target=model.serve_forever, daemon=True).start()

    since = time.strftime('%Y-%m-%d %H:%M:%S')
    p = run('systemctl', 'start', *SOCKETS, SERVICE)
    check(p.returncode == 0, 'start: ' + p.stderr[-300:] + journal(since)[-600:])
    def snapshot():
        status, text = gateway('GET', '/api/v1/snapshot')
        return json.loads(text) if status == 200 and json.loads(text).get('workspaces') else None
    wait(lambda: snapshot() is not None, 'snapshot with the workspace', 40)
    workspace = snapshot()['workspaces'][0]['workspace_id']
    status, text = gateway('POST', '/api/v1/conversations', {'workspace_id': workspace})
    check(status == 200, f'create {status} {text[:200]}')
    conversation = json.loads(text)['agent_id'][3:]
    route = '/api/v1/conversations/' + conversation
    def send():
        status, text = gateway('POST', route + '/send', {'message': 'Run the long command.', 'command_id': 'aabbccdd-0000-4000-8000-000000000001'})
        check(status == 200, f'send {status} {text[:200]}')
        return True
    send()
    wait(lambda: len(Model.calls) >= 1 and command_running(), 'the agent runs its long foreground command', 90)
    time.sleep(1)

    if expect == 'restart':
        restarts()

    # The upgrade's stop (internal/host quiesce): the gateway is already down,
    # so no connection is open, and the service and its listeners stop in one
    # call.
    began = time.monotonic()
    p = run('systemctl', 'stop', SERVICE, *SOCKETS)
    stop_seconds = round(time.monotonic() - began, 3)
    check(p.returncode == 0, 'stop: ' + p.stderr[-300:])
    stopped = journal(since)
    killed = [line.split(': ', 1)[-1] for line in stopped.splitlines() if 'Killing process' in line]
    marked = any(e.get('type') == 'custom' and e.get('customType') == 'oh-restart-stop' for e in native())
    check(not command_running(), 'the command outlived the unit')

    restarted = time.strftime('%Y-%m-%d %H:%M:%S')
    p = run('systemctl', 'start', *SOCKETS, SERVICE)
    check(p.returncode == 0, 'second start: ' + p.stderr[-300:])
    def woken():
        return any('"conversation_wake"' in line and '"outcome":"woken"' in line and '"trigger":"turn_cut"' in line for line in journal(restarted).splitlines())
    # The daemon looks for cut turns once a minute.
    try:
        wait(woken, 'wake', 100 if expect == 'marked' else 80)
        woke = True
    except RuntimeError:
        woke = False
    told = False
    if woke:
        def catch_up():
            return any(e.get('customType') == 'oh-resume-catch-up' and (e.get('details') or {}).get('woke') == 'turn_cut' for e in native())
        wait(lambda: catch_up() and len(Model.calls) >= 2, 'the woken turn reaches the model', 40)
        told = True
        # Woken once: nothing asks the model again within the next check.
        calls = len(Model.calls)
        time.sleep(70)
        check(len(Model.calls) == calls, 'the conversation was woken again')
        check(sum(1 for line in journal(restarted).splitlines() if '"outcome":"woken"' in line) == 1, 'more than one wake')
    run('systemctl', 'stop', SERVICE, *SOCKETS)
    result = {'scope': 'daemon-stop-units', 'pid1': 'systemd', 'stop_seconds': stop_seconds, 'killed_by_systemd': killed, 'restart_mark': marked, 'woken': woke, 'agent_told': told, 'model_calls': len(Model.calls)}
    ok = marked and woke and told and not any('(node)' in k or '(pi)' in k for k in killed) if expect == 'marked' else not marked and not woke
    result['status'] = 'passed' if ok else 'failed'
    result['expected'] = expect
    print('DAEMON_STOP_PROOF ' + json.dumps(result, sort_keys=True))
    sys.exit(0 if ok else 1)

try:
    main()
except Exception as e:
    print('DAEMON_STOP_PROOF ' + json.dumps({'status': 'failed', 'reason': str(e)[:1500]}))
    sys.exit(1)
