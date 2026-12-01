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
    return {'phases': phases, 'phase_log_sha256': logs, 'failed_tests': failed_tests,
            'report_errors': errors, 'reused_phases': reused}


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
