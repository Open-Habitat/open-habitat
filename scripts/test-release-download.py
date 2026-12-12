#!/usr/bin/env python3
"""Exercise the actual operator-guide Bash recipe against synthetic HTTPS releases."""

import functools
import hashlib
import http.server
import io
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import ssl
import subprocess
import tarfile
import tempfile
import threading
import unittest


GUIDE = Path(__file__).resolve().parents[1] / 'docs/operations.md'
OLD, NEW = 'v1.2.0', 'v1.2.3'
MANIFEST = 'release-linux-amd64.json'
CORE = 'core-linux-amd64.tar.gz'
INTEGRATIONS = 'integrations-linux-amd64.tar.gz'


def package(tag):
    return f'open-habitat-{tag[1:]}-linux-amd64.tar.gz'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def product(tag):
    executable = b'#!/bin/sh\n[ "$*" = "skill print operator" ] || exit 2\necho synthetic-skill\n'
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:gz') as archive:
        entry = tarfile.TarInfo(f'{package(tag).removesuffix(".tar.gz")}/bin/open-habitat')
        entry.mode = 0o755
        entry.size = len(executable)
        archive.addfile(entry, io.BytesIO(executable))
    return buf.getvalue()


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        self.server.requests.append(self.path)
        if self.path == self.server.redirect:
            # Even a redirect carrying the right bytes must be refused.
            data = Path(self.directory, self.path.lstrip('/')).read_bytes()
            self.send_response(302)
            self.send_header('Location', self.path + '?followed')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()


class DownloadRecipe(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix='release-download-')
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.served = self.root / 'served'
        self.assets = self.served / 'mirror'
        self.api = self.served / 'api'
        self.api.mkdir(parents=True)
        self.trusted = self.root / 'trusted'
        self.trusted.mkdir(mode=0o700)
        self.incoming = self.root / 'incoming'
        self.bin = self.root / 'bin'
        self.bin.mkdir()
        for tag in (OLD, NEW):
            (self.assets / tag).mkdir(parents=True)
            (self.assets / tag / package(tag)).write_bytes(product(tag))
            (self.assets / tag / CORE).write_bytes(f'{tag} core bytes'.encode())
        (self.assets / OLD / INTEGRATIONS).write_bytes(b'shared integrations bytes')
        for tag in (OLD, NEW):
            self.make_manifest(tag)
            self.make_metadata(tag)
        self.server = http.server.ThreadingHTTPServer(
            ('127.0.0.1', 0), functools.partial(Handler, directory=self.served))
        self.addCleanup(self.server.server_close)
        self.server.requests = []
        self.server.redirect = None
        self.origin = f'https://127.0.0.1:{self.server.server_port}'
        cert, key = self.root / 'cert.pem', self.root / 'key.pem'
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                        '-days', '1', '-subj', '/CN=127.0.0.1', '-addext',
                        'subjectAltName=IP:127.0.0.1', '-out', cert, '-keyout', key],
                       check=True, capture_output=True, timeout=10)
        self.cert = cert
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert, key)
        self.server.socket = tls.wrap_socket(self.server.socket, server_side=True)
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(self.server.shutdown)
        self.make_shims()

    def make_manifest(self, tag):
        artifacts = []
        for archive, source in ((CORE, tag), (INTEGRATIONS, OLD)):
            data = (self.assets / source / archive).read_bytes()
            artifact = dict(profile=archive.split('-')[0], archive=archive,
                            sha256=digest(data), size=len(data))
            if source != tag:
                artifact['archive_release'] = source
            artifacts.append(artifact)
        (self.assets / tag / MANIFEST).write_text(json.dumps({
            'version': tag[1:], 'platform': 'ubuntu-24.04-amd64', 'artifacts': artifacts,
        }) + '\n')

    def make_metadata(self, tag):
        assets = []
        for path in sorted((self.assets / tag).iterdir()):
            data = path.read_bytes()
            assets.append(dict(name=path.name, digest=f'sha256:{digest(data)}', size=len(data)))
        metadata = json.dumps(dict(tag_name=tag, draft=False, immutable=True,
                                   published_at='2026-01-01T00:00:00Z', assets=assets))
        (self.api / tag).write_text(metadata)
        (self.trusted / f'{tag}.json').write_text(metadata)

    def make_shims(self):
        # Only the connected-machine simulation translates the two official
        # GitHub URLs. The mirror test sends no GitHub request, even on failure.
        curl = self.bin / 'curl'
        curl.write_text(f'''#!/usr/bin/env python3
import os, sys
args = sys.argv[1:]
for i, arg in enumerate(args):
    if not arg.startswith(('https://', 'http://', 'file://')):
        continue
    if arg.startswith({self.origin + '/'!r}):
        continue
    routes = {{
        'https://api.github.com/repos/Open-Habitat/open-habitat/releases/tags/': '/api/',
        'https://github.com/Open-Habitat/open-habitat/releases/download/': '/mirror/',
    }}
    for prefix, route in routes.items():
        if os.environ['FIXTURE_CONNECTED'] == '1' and arg.startswith(prefix):
            args[i] = {self.origin!r} + route + arg[len(prefix):]
            break
    else:
        with open(os.environ['FIXTURE_DENIED'], 'a') as log:
            print(arg, file=log)
        sys.exit('fixture blocked outbound request')
os.execv({shutil.which('curl')!r}, ['curl', *args])
''')
        tar = self.bin / 'tar'
        tar.write_text('#!/bin/sh\n: > "$FIXTURE_UNPACKED"\n'
                       f'exec {shlex.quote(shutil.which("tar"))} "$@"\n')
        for shim in (tar, curl):
            shim.chmod(0o700)

    def run_recipe(self, tag=NEW, *, github=False, stage_only=False, base=None, trusted=None):
        home = Path(tempfile.mkdtemp(dir=self.root))
        anchor = GUIDE.read_text().split('\n## Download and verify a release\n', 1)[1]
        block = anchor.split('```bash\n', 1)[1].split('\n```', 1)[0]
        settings = {
            'tag': tag, 'arch': 'amd64', 'incoming': self.incoming,
            'stage_only': 'yes' if stage_only else 'no',
            'asset_base': ('' if github else self.origin + '/mirror') if base is None else base,
            'trusted_metadata_dir': ('' if github else self.trusted) if trusted is None else trusted,
        }
        for name, value in settings.items():
            block, replaced = re.subn(rf'^{name}=.*$', f'{name}={shlex.quote(str(value))}',
                                      block, flags=re.MULTILINE)
            self.assertEqual(replaced, 1, name)
        # Redirect only the guide's root-owned paths into the fixture.
        block, replaced = re.subn(r'^  stage_parent=/var/lib/open-habitat-install$',
                                  '  stage_parent="$HOME/install"', block, flags=re.MULTILINE)
        self.assertEqual(replaced, 1)
        # No proxy inherited and no direct egress even if a curl redirect is
        # accidentally followed. Use the certificate, never disable TLS checks.
        env = dict(PATH=f'{self.bin}:{os.defpath}', HOME=str(home), LC_ALL='C',
                   CURL_CA_BUNDLE=str(self.cert), HTTPS_PROXY='http://127.0.0.1:0',
                   ALL_PROXY='http://127.0.0.1:0', NO_PROXY='127.0.0.1',
                   FIXTURE_CONNECTED=str(int(github)), FIXTURE_DENIED=str(home / 'denied'),
                   FIXTURE_UNPACKED=str(home / 'unpacked'))
        self.server.requests.clear()
        result = subprocess.run(['bash', '-c', block],
                                cwd=home, env=env, text=True, capture_output=True, timeout=25)
        self.assertFalse((home / 'denied').exists(), result.stderr)
        return result, home

    def assert_published(self, tag):
        expected = {'release.json': (self.assets / tag / MANIFEST).read_bytes(),
                    CORE: (self.assets / tag / CORE).read_bytes(),
                    INTEGRATIONS: (self.assets / OLD / INTEGRATIONS).read_bytes()}
        self.assertEqual({p.name: p.read_bytes() for p in self.incoming.iterdir()}, expected)

    def assert_refused(self, message, **kwargs):
        self.incoming.mkdir(exist_ok=True)
        for filename in ('release.json', CORE, INTEGRATIONS):
            (self.incoming / filename).write_bytes(b'predecessor bytes')
        before = {p.name: (p.stat().st_ino, p.stat().st_mtime_ns, p.read_bytes())
                  for p in self.incoming.iterdir()}
        result, home = self.run_recipe(**kwargs)
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assertIn(message, result.stderr)
        self.assertFalse((home / 'unpacked').exists(), result.stdout)
        self.assertEqual({p.name: (p.stat().st_ino, p.stat().st_mtime_ns, p.read_bytes())
                          for p in self.incoming.iterdir()}, before)

    def assert_ready(self, result, home, tag):
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((home / 'unpacked').exists())
        self.assertIn('synthetic-skill', result.stdout)
        self.assertIn(f'version={tag[1:]}\n', result.stdout)
        self.assertIn(f'manifest_sha256={digest((self.assets / tag / MANIFEST).read_bytes())}\n',
                      result.stdout)
        staged, = (home / 'install').glob('download.*')
        binary = staged / package(tag).removesuffix('.tar.gz') / 'bin/open-habitat'
        self.assertIn(f'operator_binary={binary}\n', result.stdout)
        self.assertTrue(binary.is_file())
        self.assert_published(tag)

    def test_default_direct_install(self):
        result, home = self.run_recipe(OLD, github=True)
        self.assert_ready(result, home, OLD)
        self.assertEqual(self.server.requests, [f'/api/{OLD}', *(f'/mirror/{OLD}/{name}'
                         for name in (MANIFEST, package(OLD), CORE, INTEGRATIONS))])

    def test_connected_handoff_then_mirrored_install_and_upgrade(self):
        for tag in (OLD, NEW):
            staged, home = self.run_recipe(tag, github=True, stage_only=True)
            self.assertEqual(staged.returncode, 0, staged.stderr)
            self.assertFalse((home / 'unpacked').exists())
            stage, = home.glob('download.*')
            expected_metadata = {tag: (self.api / tag).read_bytes(), OLD: (self.api / OLD).read_bytes()}
            self.assertEqual({p.stem: p.read_bytes() for p in (stage / 'metadata').iterdir()},
                             expected_metadata)
            files = [f'{tag}/{name}' for name in (MANIFEST, package(tag), CORE)]
            files.append(f'{OLD}/{INTEGRATIONS}')
            self.assertEqual({str(p.relative_to(stage / 'assets')): p.read_bytes()
                              for p in (stage / 'assets').rglob('*') if p.is_file()},
                             {name: (self.assets / name).read_bytes() for name in files})
            # Use only what the connected route staged for the two handoffs.
            if tag == OLD:
                self.assertFalse(self.incoming.exists())
            else:
                self.assert_published(OLD)
            offline_mirror = self.served / 'offline'
            offline_mirror.symlink_to(stage / 'assets', target_is_directory=True)
            try:
                result, home = self.run_recipe(tag, base=self.origin + '/offline/',
                                               trusted=stage / 'metadata')
                self.assert_ready(result, home, tag)
                self.assertEqual(self.server.requests, [f'/offline/{name}' for name in files])
            finally:
                offline_mirror.unlink()

    def test_missing_trusted_metadata(self):
        (self.trusted / f'{NEW}.json').unlink()
        self.assert_refused(f'Missing or unreadable trusted metadata for {NEW}')
        self.assertEqual(self.server.requests, [])

    def test_missing_reused_archive_metadata(self):
        (self.trusted / f'{OLD}.json').unlink()
        self.assert_refused(f'Missing or unreadable trusted metadata for {OLD}')
        self.assertNotIn(f'/mirror/{OLD}/{INTEGRATIONS}', self.server.requests)

    def test_metadata_must_match_exact_immutable_release_and_unique_asset(self):
        path = self.trusted / f'{NEW}.json'
        original = path.read_text()
        for change in (dict(tag_name=OLD), dict(draft=True), dict(immutable=False), dict(published_at=None)):
            with self.subTest(change=change):
                path.write_text(json.dumps(json.loads(original) | change))
                self.assert_refused('Invalid published release metadata')
                self.assertEqual(self.server.requests, [])
        metadata = json.loads(original)
        metadata['assets'].append(next(a for a in metadata['assets'] if a['name'] == package(NEW)))
        path.write_text(json.dumps(metadata))
        self.assert_refused('Missing, duplicate or invalid asset metadata')

    def test_tampered_manifest_product_and_reused_archive_never_unpack_or_publish(self):
        for tag, name in ((NEW, MANIFEST), (NEW, package(NEW)), (OLD, INTEGRATIONS)):
            with self.subTest(tag=tag, name=name):
                path = self.assets / tag / name
                original = path.read_bytes()
                # Preserve the size so only the digest catches this mutation.
                path.write_bytes(original[:-1] + bytes([original[-1] ^ 1]))
                try:
                    self.assert_refused('computed checksum did NOT match')
                finally:
                    path.write_bytes(original)

    def test_pinned_manifest_must_agree_with_reused_archive_metadata(self):
        path = self.assets / NEW / MANIFEST
        manifest = json.loads(path.read_text())
        manifest['artifacts'][1]['sha256'] = '0' * 64
        path.write_text(json.dumps(manifest))
        self.make_metadata(NEW)
        self.assert_refused('Manifest and GitHub asset metadata disagree')
        self.assertNotIn(f'/mirror/{OLD}/{INTEGRATIONS}', self.server.requests)

    def test_manifest_paths_and_platform_must_match(self):
        path = self.assets / NEW / MANIFEST
        original = path.read_text()
        for field, value, reason in (
            ('platform', 'ubuntu-24.04-arm64', 'Release version or platform does not match'),
            ('version', OLD[1:], 'Release version or platform does not match'),
            ('archive_release', '../v1.2.0', 'Invalid archive source tag'),
            ('archive', '../' + INTEGRATIONS, 'Wrong archive name'),
        ):
            with self.subTest(field=field):
                manifest = json.loads(original)
                entry = manifest if field in ('platform', 'version') else manifest['artifacts'][1]
                entry[field] = value
                path.write_text(json.dumps(manifest))
                self.make_metadata(NEW)
                self.assert_refused(reason)
                self.assertNotIn(f'/mirror/{OLD}/{INTEGRATIONS}', self.server.requests)
        self.assert_refused('Invalid release tag', tag='../v1.2.3')
        self.assertEqual(self.server.requests, [])

    def test_mirror_requires_https_and_separate_metadata(self):
        for settings in (dict(base='http://127.0.0.1'), dict(base='', trusted=self.trusted),
                         dict(trusted='')):
            with self.subTest(settings=settings):
                self.assert_refused('Mirror mode requires', **settings)
                self.assertEqual(self.server.requests, [])

    def test_mirror_refuses_redirect_even_with_valid_bytes(self):
        self.server.redirect = f'/mirror/{NEW}/{MANIFEST}'
        self.assert_refused('Expected HTTP 200 without redirects')
        self.assertEqual(self.server.requests, [self.server.redirect])


if __name__ == '__main__':
    unittest.main()
