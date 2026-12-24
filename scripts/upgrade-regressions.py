#!/usr/bin/env python3
"""Internal report for test-focused.sh --area go --upgrade-regressions."""

import json
import subprocess
import sys


GROUPS = {
    'selector': ('TestUpgradeNamedAddsOptionalBrowserRuntime',),
    'iron': ('TestUpgradeIronMigrationOwnership',),
    'taskfleet': ('TestTaskfleetUpgradeReleasedProbes', 'TestTaskfleetUpgradeReleasedGates'),
    'named-source': ('TestUpgradeReleaseAuthentication', 'TestTaskfleetUpgradeEdge'),
}


def main(selection):
    groups = GROUPS if selection == 'all' else {selection: GROUPS[selection]}
    names = {name for tests in groups.values() for name in tests}
    package = './internal/host'
    pattern = '^(' + '|'.join(sorted(names)) + ')$'
    result = subprocess.run(['go', 'test', '-race', '-timeout', '20m', '-count=1',
                             '-json', '-run', pattern, package], stdout=subprocess.PIPE, text=True)
    status = {name: 'MISSING' for name in names}
    skipped = set()
    valid = True
    log = []
    for line in result.stdout.splitlines():
        try:
            event = json.loads(line)
            action = event['Action']
            test = event.get('Test', '')
            output = event.get('Output', '')
            if not all(isinstance(field, str) for field in (action, test, output)):
                raise ValueError('invalid Go event')
        except (ValueError, KeyError, TypeError):
            valid = False
            log.append(line + '\n')
            continue
        log.append(output)
        root, sep, _ = test.partition('/')
        if root not in names:
            continue
        if action == 'skip':
            skipped.add(root)
        if not sep and action in ('run', 'pass', 'fail', 'skip'):
            status[root] = {'run': 'INCOMPLETE', 'pass': 'PASS', 'fail': 'FAIL', 'skip': 'SKIP'}[action]
    for name in skipped:
        if status[name] == 'PASS':
            status[name] = 'SKIP'

    print('Advisory upgrade regression evidence (no gate receipt)')
    for group, tests in groups.items():
        # Failure takes precedence; a skip must not hide a missing test.
        outcome = next(s for s in ('FAIL', 'INCOMPLETE', 'MISSING', 'SKIP', 'PASS')
                       if any(status[name] == s for name in tests))
        print(f'{group}: {outcome}')
        for name in tests:
            print(f'  {name}: {status[name]}')
        if outcome != 'PASS':
            print(f'  Rerun: (umask 077; ./scripts/test-focused.sh --area go --upgrade-regressions {group})')
        if group == 'iron' and outcome == 'SKIP':
            print('  Distinct UIDs: rerun only in a disposable isolated root fixture; do not elevate this runner.')
    if result.returncode or not valid:
        print(f'Go runner did not complete successfully (exit {result.returncode}, valid JSON: {valid}).', file=sys.stderr)
        print(f'Rerun: (umask 077; ./scripts/test-focused.sh --area go --upgrade-regressions {selection})', file=sys.stderr)
    if result.returncode or not valid or any(s != 'PASS' for s in status.values()):
        sys.stderr.writelines(log)
    return int(bool(result.returncode or not valid or any(s in ('FAIL', 'INCOMPLETE', 'MISSING') for s in status.values())))


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
