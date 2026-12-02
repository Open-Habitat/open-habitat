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

    # The streams below are `go test -json` output of Go 1.27 for each way a
    # package fails, reduced to the events that tell the ways apart.
    PKG = 'example.invalid/product/host'

    def stream(self, *events, package=PKG):
        """Events of one package; a string is that test's whole passing run."""
        out = [{'Action': 'start', 'Package': package}]
        for event in events:
            if isinstance(event, str):
                out += [{'Action': 'run', 'Test': event}, {'Action': 'output', 'Test': event, 'Output': f'=== RUN   {event}\n'},
                        {'Action': 'pass', 'Test': event, 'Elapsed': 0}]
            else:
                out.append(event)
        return [e if 'ImportPath' in e else {'Package': package, **e} for e in out]

    def go_receipt(self, events, *, outcomes=None, planned=('storybook', 'go-vet', 'go-race', 'go-large-session', 'contracts'),
                   text=None):
        """The failed receipt of a gate whose race run wrote these events."""
        evidence = self.repo / '.cache/failure'
        evidence.mkdir(parents=True)
        (evidence / 'go-and-contracts.exit').write_text('1\n')
        if planned is not None:
            (evidence / 'go-and-contracts-planned.steps').write_text(''.join(n + '\n' for n in planned))
        if outcomes is None:
            outcomes = {n: int(n == 'go-race') for n in planned or ()}
        (evidence / 'go-and-contracts.steps').write_text(''.join(f'{n} {rc}\n' for n, rc in outcomes.items()))
        race = ''.join(json.dumps(e) + '\n' for e in events) if text is None else text
        (evidence / 'go-race.jsonl').write_text(race)
        (evidence / 'go-large-session.jsonl').write_text(
            ''.join(json.dumps(e) + '\n' for e in self.stream('TestLargeSession', {'Action': 'output', 'Output': 'PASS\n'},
                                                             {'Action': 'pass', 'Elapsed': 1})))
        result = self.run_receipt('record-failure', '--source-commit', self.git('rev-parse', 'HEAD'),
                                  '--evidence-dir', str(evidence))
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(Path(result.stdout.strip()).read_text())
        large, race_run = receipt['go_test_runs']
        self.assertEqual(race_run['name'], 'go-race')
        self.assertEqual(race_run['events_sha256'], hashlib.sha256(race.encode()).hexdigest())
        self.assertEqual({k: v for k, v in large.items() if k != 'events_sha256'},
                         {'name': 'go-large-session', 'invalid_events': 0, 'unfinished_packages': [], 'failed_packages': []})
        return receipt, race_run

    def test_go_tests_failed_and_binary_finished_in_order(self):
        other = 'example.invalid/product/other'
        receipt, run = self.go_receipt([
            *self.stream('TestA', {'Action': 'run', 'Test': 'TestB'}, {'Action': 'run', 'Test': 'TestB/sub'},
                         {'Action': 'output', 'Test': 'TestB/sub', 'Output': '--- FAIL: TestB/sub (0.00s)\n'},
                         {'Action': 'fail', 'Test': 'TestB/sub', 'Elapsed': 0},
                         {'Action': 'fail', 'Test': 'TestB', 'Elapsed': 0},
                         {'Action': 'run', 'Test': 'TestC'}, {'Action': 'pause', 'Test': 'TestC'}, 'TestD',
                         {'Action': 'cont', 'Test': 'TestC'}, {'Action': 'fail', 'Test': 'TestC', 'Elapsed': 0},
                         {'Action': 'run', 'Test': 'TestSkipped'}, {'Action': 'skip', 'Test': 'TestSkipped', 'Elapsed': 0},
                         {'Action': 'output', 'Output': 'FAIL\n'},
                         {'Action': 'output', 'Output': f'FAIL\t{self.PKG}\t0.003s\n'}, {'Action': 'fail', 'Elapsed': 0.007}),
            *self.stream('TestOK', {'Action': 'output', 'Output': 'PASS\n'}, {'Action': 'pass', 'Elapsed': 0.004},
                         package=other),
            {'Action': 'start', 'Package': 'example.invalid/product/empty'},
            {'Action': 'skip', 'Package': 'example.invalid/product/empty', 'Elapsed': 0}])
        self.assertEqual({k: v for k, v in run.items() if k not in ('name', 'events_sha256')}, {
            'invalid_events': 0, 'unfinished_packages': [], 'failed_packages': [
                {'package': self.PKG, 'failed_tests': ['TestB/sub', 'TestB', 'TestC'], 'build_failed': False,
                 'orderly_exit': True, 'unfinished_tests': []}]})
        self.assertEqual(receipt['go_and_contracts_steps'], [
            {'name': 'storybook', 'status': 'passed', 'exit_code': 0}, {'name': 'go-vet', 'status': 'passed', 'exit_code': 0},
            {'name': 'go-race', 'status': 'failed', 'exit_code': 1},
            {'name': 'go-large-session', 'status': 'passed', 'exit_code': 0},
            {'name': 'contracts', 'status': 'passed', 'exit_code': 0}])
        # failed_tests keeps its shape and names the same failures.
        self.assertEqual([(t['file'], t['title']) for t in receipt['failed_tests']],
                         [(self.PKG, t) for t in ('TestB/sub', 'TestB', 'TestC', self.PKG)])
        self.assertEqual(receipt['report_errors'], [])

    def test_go_build_and_vet_failure(self):
        target = f'{self.PKG} [{self.PKG}.test]'
        _, run = self.go_receipt([
            {'ImportPath': target, 'Action': 'build-output', 'Output': 'host/x.go:2:23: cannot use "x" as int value\n'},
            {'ImportPath': target, 'Action': 'build-fail'},
            *self.stream({'Action': 'output', 'Output': f'FAIL\t{self.PKG} [build failed]\n'},
                         {'Action': 'fail', 'Elapsed': 0, 'FailedBuild': target})])
        self.assertEqual(run['invalid_events'], 0)
        self.assertEqual(run['failed_packages'], [
            {'package': self.PKG, 'failed_tests': [], 'build_failed': True, 'orderly_exit': False, 'unfinished_tests': []}])

    def test_go_panic_in_a_test(self):
        # The panicking test is reported failed and has no unfinished test:
        # only the missing bare FAIL says that TestC never ran.
        _, run = self.go_receipt(self.stream(
            'TestA', {'Action': 'run', 'Test': 'TestB'},
            {'Action': 'output', 'Test': 'TestB', 'Output': '--- FAIL: TestB (0.00s)\n'},
            {'Action': 'output', 'Test': 'TestB', 'Output': 'panic: assignment to entry in nil map [recovered, repanicked]\n'},
            {'Action': 'fail', 'Test': 'TestB', 'Elapsed': 0},
            {'Action': 'output', 'Output': f'FAIL\t{self.PKG}\t0.009s\n'}, {'Action': 'fail', 'Elapsed': 0.009}))
        self.assertEqual(run['failed_packages'], [
            {'package': self.PKG, 'failed_tests': ['TestB'], 'build_failed': False, 'orderly_exit': False,
             'unfinished_tests': []}])

    def test_go_timeout_goroutine_panic_and_exit_leave_a_test_unfinished(self):
        for last in ('panic: test timed out after 20m0s\n', 'panic: background\n', None):
            with self.subTest(last=last):
                shutil.rmtree(self.repo / '.cache', ignore_errors=True)
                _, run = self.go_receipt(self.stream(
                    'TestA', {'Action': 'run', 'Test': 'TestB'},
                    *([{'Action': 'output', 'Test': 'TestB', 'Output': last}] if last else []),
                    {'Action': 'output', 'Output': f'FAIL\t{self.PKG}\t5.009s\n'}, {'Action': 'fail', 'Elapsed': 5.009}))
                self.assertEqual(run['failed_packages'], [
                    {'package': self.PKG, 'failed_tests': [], 'build_failed': False, 'orderly_exit': False,
                     'unfinished_tests': ['TestB']}])

    def test_go_test_main_exits_non_zero_after_passing_tests(self):
        _, run = self.go_receipt(self.stream(
            'TestA', {'Action': 'output', 'Output': 'PASS\n'},
            {'Action': 'output', 'Output': f'FAIL\t{self.PKG}\t0.002s\n'}, {'Action': 'fail', 'Elapsed': 0.002}))
        self.assertEqual(run['failed_packages'], [
            {'package': self.PKG, 'failed_tests': [], 'build_failed': False, 'orderly_exit': False, 'unfinished_tests': []}])

    def test_go_truncated_stream(self):
        events = self.stream('TestA', {'Action': 'run', 'Test': 'TestB'})
        text = ''.join(json.dumps(e) + '\n' for e in events) + '{"Action":"output","Package":"exam'
        receipt, run = self.go_receipt(None, text=text)
        self.assertEqual({k: v for k, v in run.items() if k not in ('name', 'events_sha256')},
                         {'invalid_events': 1, 'unfinished_packages': [self.PKG], 'failed_packages': []})
        self.assertIn({'phase': 'go-and-contracts', 'error': 'invalid Go JSON event'}, receipt['report_errors'])

    def test_go_line_that_is_not_an_event(self):
        text = 'go: warning\n[1, 2]\n{"Action": "output"}\n'
        _, run = self.go_receipt(None, text=text)
        self.assertEqual(run['invalid_events'], 3)

    def test_step_that_did_not_run_is_not_reported_as_passed(self):
        receipt, _ = self.go_receipt([], outcomes={'storybook': 0, 'go-vet': 2})
        self.assertEqual([s['status'] for s in receipt['go_and_contracts_steps']],
                         ['passed', 'failed', 'not_run', 'not_run', 'not_run'])
        self.assertEqual(receipt['go_and_contracts_steps'][2], {'name': 'go-race', 'status': 'not_run'})

    def test_killed_go_test_is_not_an_ordinary_failure(self):
        # The driver was killed while later packages were still building: the
        # events alone look like one package that failed in order.
        receipt, run = self.go_receipt(
            self.stream('TestA', {'Action': 'run', 'Test': 'TestB'}, {'Action': 'fail', 'Test': 'TestB', 'Elapsed': 0},
                        {'Action': 'output', 'Output': 'FAIL\n'}, {'Action': 'fail', 'Elapsed': 0.1}),
            outcomes={'storybook': 0, 'go-vet': 0, 'go-race': 137, 'go-large-session': 0, 'contracts': 0})
        self.assertTrue(run['failed_packages'][0]['orderly_exit'])
        self.assertEqual(run['unfinished_packages'], [])
        self.assertEqual(receipt['go_and_contracts_steps'][2], {'name': 'go-race', 'status': 'killed', 'exit_code': 137})

    def test_unreadable_step_record_gives_no_step_account(self):
        for case in ({'planned': None, 'outcomes': {'go-race': 1}}, {'outcomes': {'unplanned': 0}},
                     {'planned': ('go-race', 'go-race')}, {'planned': ()}):
            with self.subTest(case=case):
                shutil.rmtree(self.repo / '.cache', ignore_errors=True)
                receipt, _ = self.go_receipt([], **case)
                self.assertNotIn('go_and_contracts_steps', receipt)
        shutil.rmtree(self.repo / '.cache')
        evidence = self.repo / '.cache/failure'
        evidence.mkdir(parents=True)
        for name, text in (('go-and-contracts.exit', '1'), ('go-and-contracts-planned.steps', 'go-race\n'),
                           ('go-and-contracts.steps', 'go-race 1\ngo-race 0\n'), ('go-race.jsonl', '')):
            (evidence / name).write_text(text)
        result = self.run_receipt('record-failure', '--source-commit', self.git('rev-parse', 'HEAD'),
                                  '--evidence-dir', str(evidence))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn('go_and_contracts_steps', json.loads(Path(result.stdout.strip()).read_text()))

    def test_reused_go_phase_and_passing_receipt_carry_no_go_account(self):
        evidence = self.repo / '.cache/failure'
        evidence.mkdir(parents=True)
        (evidence / 'go-and-contracts.exit').write_text('reused')
        (evidence / 'browser-lab.exit').write_text('1')
        result = self.run_receipt('record-failure', '--source-commit', self.git('rev-parse', 'HEAD'),
                                  '--evidence-dir', str(evidence))
        self.assertEqual(result.returncode, 0, result.stderr)
        failed = json.loads(Path(result.stdout.strip()).read_text())
        self.assertFalse({'go_and_contracts_steps', 'go_test_runs'} & failed.keys())
        result = self.run_receipt('record')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(set(json.loads(Path(result.stdout.strip()).read_text())), {
            'schema_version', 'status', 'gate', 'tree', 'gate_inputs', 'source_commit', 'completed_at', 'reused_phases'})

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
