#!/usr/bin/env python3
"""Capture real shipped Pi requests under two synthetic Unix users."""

import argparse
import http.server
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

SITE = 'synthetic site text "quoted"\nsecond line: otsikko'
PRIVATE = 'first user workspace instructions only'
OPT = Path('/opt')
ROOT = OPT / 'open-habitat'


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def fixture_user(name, uid, project_text, port):
    home = ROOT / name
    workspace = home / 'src/example'
    agent = home / '.pi/agent'
    workspace.mkdir(parents=True)
    agent.mkdir(parents=True)
    (agent / 'models.json').write_text(json.dumps({'providers': {'openai': {
        'baseUrl': f'http://127.0.0.1:{port}/v1', 'api': 'openai-completions',
        'models': [{'id': 'fake', 'name': 'Fake'}],
    }}}))
    (agent / 'AGENTS.md').write_text(f'{name} personal instructions')
    (agent / 'APPEND_SYSTEM.md').write_text(f'{name} personal addendum')
    (workspace / 'AGENTS.md').write_text(project_text)
    for path in [home, *home.rglob('*')]:
        os.chown(path, uid, uid)
        path.chmod(0o700 if path.is_dir() else 0o600)
    return home, workspace


def verify(binary, core):
    # Bind mounts never leave the private namespace. The native reader uses
    # its real fixed path, ownership checks and release executable selector.
    run('mount', '--make-rprivate', '/')
    run('ip', 'link', 'set', 'lo', 'up')
    seen = []

    class Capture(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            seen.append('\n'.join(m['content'] for m in request['messages']
                                  if m['role'] in ('system', 'developer')))
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.end_headers()
            for delta, reason in [({'role': 'assistant', 'content': 'fixture reply'}, None), ({}, 'stop')]:
                chunk = dict(id='synthetic', object='chat.completion.chunk', created=0, model='fake',
                             choices=[dict(index=0, delta=delta, finish_reason=reason)])
                self.wfile.write(f'data: {json.dumps(chunk)}\n\n'.encode())
            self.wfile.write(b'data: [DONE]\n\n')

        def log_message(self, *_):
            pass

    with tempfile.TemporaryDirectory(prefix='native-site-text-') as scratch, \
            http.server.ThreadingHTTPServer(('127.0.0.1', 0), Capture) as server:
        scratch = Path(scratch)
        site = scratch / ROOT.name
        current = site / 'current'
        current.mkdir(parents=True)
        for path in (scratch, site, current):
            path.chmod(0o755)
        shutil.copyfile(binary, current / 'open-habitat').chmod(0o755)
        (site / 'core').mkdir()
        run('mount', '--bind', core, site / 'core')
        try:
            run('mount', '-o', 'remount,bind,ro', site / 'core')
            # Overlay /opt so the lab also works on hosts without Habitat.
            run('mount', '--rbind', scratch, OPT)
            try:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                verify_requests(seen, server.server_port)
            finally:
                server.shutdown()
                run('umount', '--recursive', OPT)
        finally:
            run('umount', site / 'core')


def verify_requests(seen, port):
    snapshot = ROOT / 'site-rules.json'
    snapshot.write_text(json.dumps(dict(version=1, revision=1, site_text=SITE, entries=[
        {'for': 'everyone', 'id': key, 'value': value, 'source': 'default'}
        for key, value in [('editor.extensions', 'gallery'), ('file_offers.max_bytes', 512 << 20),
                           ('public_links', 0), ('scheduled_runs', 20)]
    ])))
    snapshot.chmod(0o644)
    first_uid, second_uid = 61021, 61022
    first, first_work = fixture_user('first', first_uid, PRIVATE, port)
    second, second_work = fixture_user('second', second_uid, 'second user workspace instructions', port)

    def as_user(uid, home, workspace, *args, **kwargs):
        return subprocess.run(args, user=uid, group=uid, extra_groups=[], cwd=workspace,
                              env={'HOME': str(home), 'PATH': '/usr/bin:/bin', 'TMPDIR': str(home),
                                   'OPENAI_API_KEY': 'synthetic-only', 'PI_SKIP_VERSION_CHECK': '1'},
                              capture_output=True, text=True, timeout=30, **kwargs)

    denied = as_user(second_uid, second, second_work, '/usr/bin/test', '-r', first_work / 'AGENTS.md')
    assert denied.returncode == 1, 'second user must not be able to read the first workspace'

    def request(uid, home, workspace, *flags):
        before = len(seen)
        result = as_user(uid, home, workspace, ROOT / 'core/agent-bin/pi', *flags,
                         '--provider', 'openai', '--model', 'fake', '--thinking', 'off',
                         '--print', 'synthetic request')
        assert result.returncode == 0, (result.stdout, result.stderr)
        assert len(seen) == before + 1 and 'fixture reply' in result.stdout, (result.stdout, result.stderr)
        return seen[-1]

    # Same --session shape as a Taskfleet worker, then an ordinary terminal run.
    a = request(first_uid, first, first_work, '--session', first / 'worker.jsonl')
    b = request(second_uid, second, second_work, '--no-session')
    for who, prompt, project in [('first', a, PRIVATE), ('second', b, 'second user workspace instructions')]:
        layers = ['# Open Habitat environment', SITE, f'{who} personal addendum', f'{who} personal instructions', project]
        offsets = [prompt.index(layer) for layer in layers]
        assert offsets == sorted(offsets) and prompt.count(SITE) == 1, prompt
    assert PRIVATE not in b and 'first personal' not in b, b

    snapshot.chmod(0o666)
    untrusted = request(second_uid, second, second_work, '--no-session')
    assert SITE not in untrusted and 'second user workspace instructions' in untrusted, untrusted
    print('Verified native request order, distinct Unix homes and refusal of a writable snapshot.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('binary', type=Path, help='built open-habitat executable')
    parser.add_argument('core', type=Path, help='built core archive’s extracted runtime directory')
    args = parser.parse_args()
    # Always enter a new mount and network namespace before replacing any path.
    script = Path(__file__).resolve()
    code = ('import runpy, sys; from pathlib import Path; '
            'runpy.run_path(sys.argv[1])["verify"](Path(sys.argv[2]), Path(sys.argv[3]))')
    os.execvp('unshare', ['unshare', '--mount', '--net', '--propagation', 'private',
                         '/usr/bin/python3', '-c', code, str(script),
                         str(args.binary.resolve(strict=True)), str(args.core.resolve(strict=True))])
