#!/usr/bin/env python3
"""Offline tree-keyed gate receipt regression tests."""
import json
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name('gate-receipt.py')

# `git bisect run` and hooks export GIT_DIR; a scratch `git init` inheriting it
# rewrites the caller's repository (bare, from a linked worktree) instead.
for _name in subprocess.run(['git', 'rev-parse', '--local-env-vars'],
                            capture_output=True, text=True, check=True).stdout.split():
    os.environ.pop(_name, None)


class ReceiptTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR', '/var/tmp'))
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name)
        (self.repo / 'scripts').mkdir()
        shutil.copy2(SCRIPT, self.repo / 'scripts' / SCRIPT.name)
        self.git('init', '-q')
        self.git('config', 'user.email', 'test@example.invalid')
        self.git('config', 'user.name', 'Test')
        (self.repo / '.gitignore').write_text('.cache/\n')
        (self.repo / 'input').write_text('first')
        self.git('add', 'input', '.gitignore', 'scripts/gate-receipt.py')
        self.git('commit', '-qm', 'first')

    def git(self, *args):
        return subprocess.check_output(['git', '-C', str(self.repo), *args], text=True).strip()

    def run_receipt(self, action, *extra):
        return subprocess.run(['python3', str(self.repo / 'scripts' / SCRIPT.name), action, *extra],
                              capture_output=True, text=True)

    def test_same_tree_and_different_tree(self):
        self.assertEqual(self.run_receipt('record').returncode, 0)
        self.assertEqual(self.run_receipt('check').returncode, 0)
        tree = self.git('rev-parse', 'HEAD^{tree}')
        receipt = self.repo / '.git/open-habitat-gate-receipts' / (tree + '.json')
        self.assertEqual(json.loads(receipt.read_text())['gate_inputs'], {'committed_tree': tree})
        (self.repo / 'input').write_text('second')
        self.git('add', 'input')
        self.git('commit', '-qm', 'second')
        self.assertNotEqual(self.run_receipt('check').returncode, 0)
        self.git('checkout', '-q', 'HEAD^')
        self.assertEqual(self.run_receipt('check').returncode, 0)

    def test_reused_phase_still_requires_current_tree(self):
        self.assertNotEqual(self.run_receipt('record', '--reused-phase', 'browser').returncode, 0)
        self.assertEqual(self.run_receipt('record').returncode, 0)
        self.assertEqual(self.run_receipt('record', '--reused-phase', 'browser', '--reused-phase', 'go-and-contracts').returncode, 0)
        tree = self.git('rev-parse', 'HEAD^{tree}')
        receipt = self.repo / '.git/open-habitat-gate-receipts' / (tree + '.json')
        reused = json.loads(receipt.read_text())
        self.assertEqual(reused['reused_phases'], ['browser', 'go-and-contracts'])
        self.assertEqual(self.run_receipt('record', '--reused-phase', 'browser').returncode, 0)
        self.assertEqual(json.loads(receipt.read_text())['phase_evidence_completed_at'],
                         reused['phase_evidence_completed_at'])
        self.assertEqual(self.run_receipt('check').returncode, 0)
        (self.repo / 'input').write_text('changed')
        self.git('add', 'input')
        self.git('commit', '-qm', 'change')
        self.assertNotEqual(self.run_receipt('check').returncode, 0)

    def test_linked_worktree_reuses_same_tree(self):
        self.assertEqual(self.run_receipt('record').returncode, 0)
        linked = self.repo.parent / ('linked-' + self.repo.name)
        self.git('worktree', 'add', '--detach', '-q', str(linked), 'HEAD')
        self.addCleanup(lambda: self.git('worktree', 'remove', '--force', str(linked)))
        result = subprocess.run(['python3', str(linked / 'scripts/gate-receipt.py'), 'check'],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_failed_receipt_identity_tests_and_pass_isolation(self):
        evidence = self.repo / '.cache/failure'
        evidence.mkdir(parents=True)
        for phase in ('browser', 'browser-ordinary', 'go-and-contracts'):
            (evidence / (phase + '.exit')).write_text('1')
            (evidence / (phase + '.log')).write_text('synthetic failure\n')
        (evidence / 'browser-lab.exit').write_text('0')
        (evidence / 'packaging.exit').write_text('reused')
        (evidence / 'browser-ordinary.json').write_text(json.dumps({'suites': [
            {'title': 'failure.spec.ts', 'suites': [{'title': 'nested', 'specs': [
                {'title': 'loses connection', 'file': 'failure.spec.ts', 'line': 17,
                 'tests': [{'projectName': 'chromium', 'status': 'unexpected'},
                           {'projectName': 'retry', 'status': 'flaky'},
                           {'projectName': 'expected-failure', 'status': 'expected'}]}
            ]}]}]}))
        (evidence / 'go-race.jsonl').write_text('\n'.join(json.dumps(event) for event in [
            {'Action': 'fail', 'Package': 'example.invalid/product/host', 'Test': 'TestSocket'},
            {'Action': 'fail', 'Package': 'example.invalid/product/host'},
            {'Action': 'pass', 'Package': 'example.invalid/product/other'}]))
        commit = self.git('rev-parse', 'HEAD')
        tree = self.git('rev-parse', 'HEAD^{tree}')
        args = ('--source-commit', commit, '--evidence-dir', str(evidence))
        result = self.run_receipt('record-failure', *args)
        self.assertEqual(result.returncode, 0, result.stderr)
        path = Path(result.stdout.strip())
        self.assertEqual(path.name, tree + '.failed.json')
        failed = json.loads(path.read_text())
        self.assertEqual(failed['status'], 'failed')
        self.assertEqual(failed['source_commit'], commit)
        self.assertEqual(failed['tree'], tree)
        self.assertEqual(failed['gate_inputs'], {'committed_tree': tree})
        self.assertTrue(failed['checkout_unchanged'])
        self.assertEqual(failed['phases']['browser-ordinary'], {
            'status': 'failed', 'log_sha256': hashlib.sha256(b'synthetic failure\n').hexdigest()})
        self.assertEqual(failed['phases']['browser-lab'], {'status': 'passed', 'log_sha256': None})
        self.assertNotIn('setup', failed['phases'])
        self.assertNotIn('packaging', failed['phases'])
        self.assertEqual(failed['failed_tests'], [
            {'phase': 'browser-ordinary', 'file': 'failure.spec.ts', 'line': 17,
             'title': 'failure.spec.ts › nested › loses connection', 'project': 'chromium'},
            {'phase': 'go-and-contracts', 'file': 'example.invalid/product/host', 'line': None,
             'title': 'TestSocket', 'project': 'go'},
            {'phase': 'go-and-contracts', 'file': 'example.invalid/product/host', 'line': None,
             'title': 'example.invalid/product/host', 'project': 'go'}])
        self.assertNotEqual(self.run_receipt('check').returncode, 0)
        self.assertNotEqual(self.run_receipt('record', '--reused-phase', 'browser').returncode, 0)
        # Even a failed receipt misnamed as a passing one is rejected.
        pass_path = path.with_name(tree + '.json')
        pass_path.write_bytes(path.read_bytes())
        self.assertNotEqual(self.run_receipt('check').returncode, 0)
        self.assertEqual(self.run_receipt('record').returncode, 0)
        passed = pass_path.read_bytes()
        self.assertEqual(self.run_receipt('record-failure', *args).returncode, 0)
        self.assertEqual(pass_path.read_bytes(), passed)
        self.assertEqual(self.run_receipt('check').returncode, 0)
        self.assertEqual(self.run_receipt('record', '--reused-phase', 'browser').returncode, 0)
        # Formatting edits during a failed gate do not lose the entry identity,
        # but are explicitly disclosed rather than claiming an unchanged tree.
        (self.repo / 'input').write_text('formatter changed it')
        self.assertEqual(self.run_receipt('record-failure', *args).returncode, 0)
        self.assertFalse(json.loads(path.read_text())['checkout_unchanged'])

    def test_incomplete_report_is_disclosed(self):
        evidence = self.repo / '.cache/failure'
        evidence.mkdir(parents=True)
        (evidence / 'browser-ordinary.exit').write_text('1')
        (evidence / 'browser-lab.exit').write_text('1')
        (evidence / 'browser-lab.json').write_text('{incomplete')
        result = self.run_receipt('record-failure', '--source-commit', self.git('rev-parse', 'HEAD'),
                                  '--evidence-dir', str(evidence))
        self.assertEqual(result.returncode, 0, result.stderr)
        failed = json.loads(Path(result.stdout.strip()).read_text())
        self.assertEqual(failed['failed_tests'], [])
        self.assertEqual({e['phase'] for e in failed['report_errors']}, {'browser-ordinary', 'browser-lab'})

    def test_dirty_and_corrupt(self):
        self.assertEqual(self.run_receipt('record').returncode, 0)
        (self.repo / 'untracked').write_text('dirty')
        self.assertNotEqual(self.run_receipt('check').returncode, 0)
        (self.repo / 'untracked').unlink()
        tree = self.git('rev-parse', 'HEAD^{tree}')
        receipt = self.repo / '.git/open-habitat-gate-receipts' / (tree + '.json')
        receipt.write_text('{"status":"passed"}')
        self.assertNotEqual(self.run_receipt('check').returncode, 0)


if __name__ == '__main__':
    unittest.main()
