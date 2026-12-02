#!/usr/bin/env python3
"""Local evidence of a clean gate outcome for a committed product tree."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

REPO = Path(__file__).resolve().parent.parent


def git(*args):
    return subprocess.check_output(['git', '-C', str(REPO), *args], text=True).strip()


def identity():
    if git('status', '--porcelain'):
        raise ValueError('checkout is not clean')
    return git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')


def receipt_path(tree):
    # Linked worktrees share a git common directory, but not ignored .cache trees.
    # A worker gate must remain visible to main when the merged tree is identical.
    common = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir'))
    return common / 'open-habitat-gate-receipts' / (tree + '.json')


def failure_evidence(directory):
    if not directory.is_dir():
        raise ValueError('failure evidence directory does not exist')
    phases = {}
    reused = []
    failed_tests = []
    errors = []
    for name in ('setup', 'dependencies', 'web-checks', 'go-and-contracts',
                 'packaging', 'browser', 'browser-ordinary', 'browser-lab',
                 'browser-go-contracts-and-packaging', 'final-checks', 'cleanup'):
        outcome = directory / (name + '.exit')
        if not outcome.exists():
            continue
        if outcome.read_text().strip() == 'reused':
            reused.append(name)
            continue
        rc = int(outcome.read_text())
        log = directory / (name + '.log')
        phases[name] = {'status': 'passed' if rc == 0 else 'failed',
                        'log_sha256': hashlib.sha256(log.read_bytes()).hexdigest() if log.exists() else None}
    logs = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(directory.glob('*.log'))}

    def suite_tests(suite, phase, parents=()):
        titles = (*parents, suite.get('title', ''))
        for spec in suite.get('specs', []):
            for test in spec.get('tests', []):
                # Final unexpected outcomes only: expected failures and retries
                # that eventually pass must not be presented as gate failures.
                if phase not in phases or test.get('status') != 'unexpected':
                    continue
                failed_tests.append({'phase': phase, 'file': spec.get('file'),
                                     'line': spec.get('line'),
                                     'title': ' › '.join(t for t in (*titles, spec['title']) if t),
                                     'project': test.get('projectName', '')})
        for child in suite.get('suites', []):
            suite_tests(child, phase, titles)

    for name in ('ordinary', 'lab'):
        path = directory / ('browser-' + name + '.json')
        if path.exists():
            try:
                report = json.loads(path.read_text())
                for suite in report.get('suites', []):
                    suite_tests(suite, 'browser-' + name)
                if report.get('errors'):
                    errors.append({'phase': 'browser-' + name, 'error': 'Playwright reported global errors; inspect phase log'})
            except (ValueError, KeyError, TypeError, AttributeError) as exc:
                errors.append({'phase': 'browser-' + name, 'error': str(exc)})
        elif phases.get('browser-' + name, {}).get('status') == 'failed':
            errors.append({'phase': 'browser-' + name, 'error': 'Playwright JSON report missing'})
    for path in sorted(directory.glob('go-*.jsonl')):
        for line in path.read_text().splitlines():
            try:
                event = json.loads(line)
                if 'go-and-contracts' in phases and event.get('Action') == 'fail':
                    failed_tests.append({'phase': 'go-and-contracts', 'file': event.get('Package'),
                                         'line': None, 'title': event.get('Test') or event.get('Package'),
                                         'project': 'go'})
            except (ValueError, AttributeError):
                errors.append({'phase': 'go-and-contracts', 'error': 'invalid Go JSON event'})
    evidence = {'phases': phases, 'phase_log_sha256': logs, 'failed_tests': failed_tests,
                'report_errors': errors, 'reused_phases': reused}
    if 'go-and-contracts' in phases:
        steps = go_and_contracts_steps(directory)
        if steps is not None:
            evidence['go_and_contracts_steps'] = steps
        evidence['go_test_runs'] = [go_test_run(path) for path in sorted(directory.glob('go-*.jsonl'))]
    return evidence


def go_and_contracts_steps(directory):
    """Every planned step of the Go/contracts phase with its outcome, in order.

    The gate writes the planned names before the first step and each outcome
    as its step ends. A planned step without an outcome did not run, and is
    reported as `not_run`, not left out: a reader must be able to tell a
    whole account from one that merely lists no failure. A step ended by a
    signal is `killed`, not `failed`: a killed `go test` leaves the packages
    it had not started out of its events, so those events cannot show that
    everything else ran. Evidence this cannot read as such an account gives
    no field at all.
    """
    planned, outcomes = directory / 'go-and-contracts-planned.steps', directory / 'go-and-contracts.steps'
    if not planned.exists() or not outcomes.exists():
        return None
    names = planned.read_text().split()
    codes = {}
    for line in outcomes.read_text().splitlines():
        name, _, code = line.partition(' ')
        if name not in names or name in codes or not code.isdecimal():
            return None
        codes[name] = int(code)
    if not names or len(set(names)) != len(names):
        return None

    def outcome(name):
        if name not in codes:
            return {'name': name, 'status': 'not_run'}
        code = codes[name]
        # The shell reports a command ended by signal N as 128 + N.
        return {'name': name, 'status': 'passed' if code == 0 else 'killed' if code > 128 else 'failed',
                'exit_code': code}
    return [outcome(name) for name in names]


def go_test_run(path):
    """Why each failed package of one `go test -json` run failed.

    A package fails when a test fails, and also when it does not build or
    vet, when a test panics or the run times out, and when the binary exits
    by itself. Only in the first case did every other test of the package
    run, and the events tell the cases apart: a binary that ran its tests to
    the end prints a bare `FAIL` line of its own, and every test it started
    has a terminal event.
    """
    data = path.read_bytes()
    invalid = 0
    started, ended, failed, orderly, build_failed = [], set(), [], set(), set()
    tests = {}
    for line in data.decode(errors='replace').splitlines():
        try:
            event = json.loads(line)
            action, package, test = event.get('Action'), event.get('Package'), event.get('Test')
        except (ValueError, AttributeError):
            invalid += 1
            continue
        if not isinstance(package, str):
            # Build output is keyed by ImportPath; its package's own fail
            # event carries FailedBuild.
            if not isinstance(event.get('ImportPath'), str):
                invalid += 1
            continue
        if package not in tests:
            started.append(package)
            tests[package] = {'run': [], 'ended': set(), 'failed': []}
        if isinstance(test, str):
            seen = tests[package]
            if action == 'run' and test not in seen['run']:
                seen['run'].append(test)
            elif action in ('pass', 'fail', 'skip'):
                seen['ended'].add(test)
                if action == 'fail' and test not in seen['failed']:
                    seen['failed'].append(test)
        elif action in ('pass', 'fail', 'skip'):
            ended.add(package)
            if action == 'fail':
                if package not in failed:
                    failed.append(package)
                if event.get('FailedBuild'):
                    build_failed.add(package)
        elif action == 'output' and event.get('Output') == 'FAIL\n':
            orderly.add(package)
    return {'name': path.stem, 'events_sha256': hashlib.sha256(data).hexdigest(), 'invalid_events': invalid,
            'unfinished_packages': [p for p in started if p not in ended],
            'failed_packages': [{'package': p, 'failed_tests': tests[p]['failed'],
                                 'build_failed': p in build_failed, 'orderly_exit': p in orderly,
                                 'unfinished_tests': [t for t in tests[p]['run'] if t not in tests[p]['ended']]}
                                for p in failed]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['record', 'record-failure', 'check'])
    parser.add_argument('--reused-phase', action='append', choices=['browser', 'go-and-contracts'], default=[])
    parser.add_argument('--evidence-dir', type=Path)
    parser.add_argument('--source-commit')
    args = parser.parse_args()
    try:
        failed = args.action == 'record-failure'
        if failed:
            if not args.evidence_dir or not args.source_commit or args.reused_phase:
                raise ValueError('record-failure requires --evidence-dir and --source-commit, without --reused-phase')
            commit = git('rev-parse', '--verify', args.source_commit + '^{commit}')
            tree = git('rev-parse', commit + '^{tree}')
        else:
            if args.evidence_dir or args.source_commit:
                raise ValueError('failure evidence arguments require record-failure')
            commit, tree = identity()
        path = receipt_path(tree)
        if failed:
            path = path.with_suffix('.failed.json')
        previous = None
        if args.action == 'check' or args.reused_phase:
            previous = json.loads(path.read_text())
            if (previous.get('schema_version') != 1 or previous.get('status') != 'passed' or
                previous.get('gate') != 'scripts/ci-local.sh --clean --json' or
                previous.get('tree') != tree or
                previous.get('gate_inputs') != {'committed_tree': tree}):
                raise ValueError('receipt does not cover the current committed tree and gate inputs')
        if args.action in ('record', 'record-failure'):
            path.parent.mkdir(parents=True, exist_ok=True)
            payload = {'schema_version': 1, 'status': 'passed', 'gate': 'scripts/ci-local.sh --clean --json',
                       'tree': tree, 'gate_inputs': {'committed_tree': tree}, 'source_commit': commit,
                       'completed_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
                       'reused_phases': args.reused_phase}
            if failed:
                payload.update(failure_evidence(args.evidence_dir))
                payload['status'] = 'failed'
                payload['checkout_unchanged'] = (git('rev-parse', 'HEAD') == commit and not git('status', '--porcelain'))
            if args.reused_phase:
                payload['phase_evidence_completed_at'] = previous.get('phase_evidence_completed_at',
                                                                      previous['completed_at'])
            fd, tmp = tempfile.mkstemp(dir=path.parent, prefix='.receipt-')
            try:
                with os.fdopen(fd, 'w') as f:
                    json.dump(payload, f, sort_keys=True)
                    f.write('\n')
                    f.flush()
                    os.fsync(f.fileno())
                os.replace(tmp, path)
            finally:
                if os.path.exists(tmp):
                    os.unlink(tmp)
            print(path)
        else:
            # A different commit with identical tree is safe: the gate covers content,
            # while the release separately pins and embeds the selected source commit.
            print(path)
    except (ValueError, OSError, subprocess.CalledProcessError, json.JSONDecodeError) as exc:
        print(f'error: clean gate receipt unavailable or invalid: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
