#!/usr/bin/env python3
"""Synthetic browser archive boundary regressions; no native-browser claim."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
import zipfile

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('browser', HERE / 'browser-runtime-build.py')
browser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(browser)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


class BrowserBuild(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir='/var/tmp')
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.inputs = self.base / 'inputs'
        self.inputs.mkdir()
        self.common_notice = b'notice'
        self.records = []
        for name in ['playwright', 'greenlet', 'chromium-headless-shell']:
            is_browser = name == 'chromium-headless-shell'
            p = dict(name=name, version='1', kind='browser' if is_browser else 'wheel', filename=name + '.zip', prefix='shell', revision='123')
            members = {'shell/chrome-headless-shell': b'native', 'shell/LICENSE.headless_shell': b'notice', 'shell/ABOUT': b'terms reference'} if is_browser else {name + '-1.dist-info/METADATA': b'Version: 1\n', name + '-1.dist-info/licenses/LICENSE': b'notice'}
            if name == 'playwright':
                members['playwright/driver/package/browsers.json'] = json.dumps(dict(browsers=[dict(name='chromium-headless-shell', revision='123', browserVersion='1')])).encode()
            self.write_zip(p, members)
            self.records.append(p)

    def write_zip(self, p, members):
        with zipfile.ZipFile(self.inputs / p['filename'], 'w') as z:
            for name, data in members.items():
                z.writestr(name, data)
        p['sha256'] = digest(self.inputs / p['filename'])

    def build(self, target='linux-amd64'):
        """The profile carries both the wheelhouse and matching shell."""
        wheels = [p for p in self.records if p['kind'] == 'wheel']
        shell = [p for p in self.records if p['kind'] != 'wheel']
        lock = self.inputs / 'artifact-lock.json'
        lock.write_text(json.dumps(dict(inputs=wheels, common_license_sha256={'MIT': hashlib.sha256(b'notice').hexdigest()})))
        (self.inputs / 'shell-lock.json').write_text(json.dumps(dict(inputs=shell)))
        root = self.base / 'payload'
        (root / 'licenses/common').mkdir(parents=True)
        (root / 'licenses/common/MIT').write_bytes(self.common_notice)
        owners, components = {'licenses/common/MIT': 'common-licenses'}, []
        browser.add_browser(lock, self.inputs, root, owners, components, digest, target)
        return root, owners, components

    def test_complete_notice_inventory_and_modes(self):
        old = os.umask(0o077)
        try:
            root, owners, components = self.build()
        finally:
            os.umask(old)
        self.assertEqual(len(components), 3)
        shell = 'runtime/browsers/chromium_headless_shell-123/shell/'
        self.assertEqual(owners['shell-lock.json'], 'chromium-headless-shell')
        self.assertEqual(owners[shell + 'chrome-headless-shell'], 'chromium-headless-shell')
        self.assertIn(shell + 'ABOUT', components[-1]['license_files'])
        self.assertEqual((root / shell / 'chrome-headless-shell').stat().st_mode & 0o777, 0o755)
        self.assertTrue(all((root / f).is_file() for c in components for f in c['license_files']))
        self.assertEqual(set(owners), {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()})

    def test_builder_notice_drift(self):
        self.common_notice = b'different builder OS'
        with self.assertRaisesRegex(ValueError, 'common licence bytes differ'):
            self.build()

    def test_missing_dependency(self):
        self.records.pop(1)
        with self.assertRaisesRegex(ValueError, 'incomplete'):
            self.build()

    def test_tampered_bytes(self):
        (self.inputs / self.records[0]['filename']).write_bytes(b'tamper')
        with self.assertRaisesRegex(ValueError, 'digest'):
            self.build()

    def test_browser_version_mismatch(self):
        self.records[-1]['revision'] = '124'
        with self.assertRaisesRegex(ValueError, 'version mismatch'):
            self.build()

    def test_escaping_zip(self):
        self.write_zip(self.records[0], {'../escape': b'bad'})
        with self.assertRaisesRegex(ValueError, 'unsafe ZIP'):
            self.build()

    def test_no_browser_notice(self):
        self.write_zip(self.records[-1], {'shell/chrome-headless-shell': b'native', 'shell/ABOUT': b'terms reference'})
        with self.assertRaisesRegex(ValueError, 'license_unverified'):
            self.build()

    def test_arm64_selects_its_own_inputs_and_notice(self):
        for p in self.records:
            p['target'] = 'linux-amd64'
        arm = dict(name='chromium-headless-shell', version='1', kind='browser', filename='arm.zip', prefix='shell-arm64', revision='123', target='linux-arm64')
        self.write_zip(arm, {'shell-arm64/chrome-headless-shell': b'arm browser', 'shell-arm64/LICENSE.headless_shell': b'arm notice'})
        self.records += [dict(p, target='linux-arm64') for p in self.records if p['kind'] == 'wheel'] + [arm]
        root, owners, components = self.build('linux-arm64')
        shell = 'runtime/browsers/chromium_headless_shell-123/shell-arm64/'
        self.assertEqual((root / shell / 'chrome-headless-shell').read_bytes(), b'arm browser')
        self.assertEqual((root / shell / 'LICENSE.headless_shell').read_bytes(), b'arm notice')
        self.assertIn(shell + 'LICENSE.headless_shell', components[-1]['license_files'])
        self.assertFalse(any('/shell/' in p for p in owners))

    def test_unknown_target(self):
        with self.assertRaisesRegex(ValueError, 'unsupported target'):
            self.build('linux-armhf')

if __name__ == '__main__':
    unittest.main()
