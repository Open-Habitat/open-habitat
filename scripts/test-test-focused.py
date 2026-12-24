#!/usr/bin/env python3
"""Exercise the focused shell/Python entrypoint without building or launching browsers."""
import fcntl
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest

REPO = Path(__file__).resolve().parent.parent


class FocusedTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='oh-focused-test-', dir=os.environ.get('TMPDIR', '/var/tmp'))
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.log = self.root / 'calls.jsonl'
        node = self.root / 'node'
        node.write_text('''#!/usr/bin/env python3
import json, os, signal, socket, subprocess, sys, time
if os.environ.get('FOCUSED_IGNORE_SIGNALS'):
    for sig in (signal.SIGTERM, signal.SIGHUP, signal.SIGQUIT):
        signal.signal(sig, signal.SIG_IGN)
with open(os.environ['FOCUSED_CALLS'], 'a') as out:
    out.write(json.dumps(sys.argv[1:]) + '\\n')
with open(os.environ['FOCUSED_ENV'], 'w') as out:
    json.dump({key: os.environ.get(key) for key in ('OH_REPLY_DELAY_MS', 'OH_REPLY_SEED', 'TMPDIR', 'PYTHON', 'PATH')}, out)
with open(os.path.join(os.environ['TMPDIR'], 'left-behind'), 'w') as out:
    out.write('a killed child leaves this\\n')
if os.environ.get('FOCUSED_DETACH'):
    child = subprocess.Popen(['sleep', '30'], start_new_session=True, close_fds=False,
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL)
    with open(os.environ['FOCUSED_DETACH'], 'w') as out:
        out.write(str(child.pid))
if os.environ.get('FOCUSED_LISTEN'):
    # Like Playwright's Vite, the listener has its own process group and
    # must be reaped by the runner. Terminating the runner cannot close it.
    port = int(os.environ['FOCUSED_LISTEN'])
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', port))
        listener.listen()
        port = listener.getsockname()[1]
        worker = (subprocess.Popen(['sleep', '15'], start_new_session=True,
                                   pass_fds=(listener.fileno(),))
                  if os.environ.get('FOCUSED_RELEASE') else None)
    if worker is not None:
        def interrupt(_signum, _frame):
            with open(os.environ['FOCUSED_INTERRUPTED'], 'w'):
                pass
        signal.signal(signal.SIGINT, interrupt)
        ready = os.environ['FOCUSED_READY']
        with open(ready + '.tmp', 'w') as out:
            out.write(str(port))
        os.replace(ready + '.tmp', ready)
        try:
            deadline = time.monotonic() + 8
            while not (os.path.exists(os.environ['FOCUSED_INTERRUPTED']) and
                       os.path.exists(os.environ['FOCUSED_RELEASE'])):
                if time.monotonic() > deadline:
                    sys.exit(99)
                time.sleep(0.02)
        finally:
            worker.terminate()
            worker.wait(timeout=2)
        sys.exit(130)
if os.environ.get('FOCUSED_RELEASE'):
    deadline = time.monotonic() + 8
    while not os.path.exists(os.environ['FOCUSED_RELEASE']):
        if time.monotonic() > deadline:
            sys.exit(99)
        time.sleep(0.02)
if os.environ.get('FOCUSED_HANG'):
    import time
    time.sleep(float(os.environ['FOCUSED_HANG']))
print(os.environ.get('FOCUSED_STDOUT', ''), end='')
sys.exit(int(os.environ.get('FOCUSED_EXIT', '0')))
''')
        node.chmod(0o700)
        # Keep the same stand-in under npx so the cancellation regression also
        # reaches its listener on the old command path.
        (self.root / 'npx').symlink_to(node)
        (self.root / 'go').write_text(node.read_text())
        (self.root / 'go').chmod(0o700)
        self.scratch = self.root / 'scratch'
        self.scratch.mkdir()
        (self.scratch / '.lease').touch()
        self.env = {**os.environ, 'PATH': str(self.root) + os.pathsep + os.environ['PATH'],
                    'FOCUSED_CALLS': str(self.log),
                    'FOCUSED_ENV': str(self.root / 'env.json'),
                    'OH_BROWSER_SUITE_LOCK': str(self.root / 'suite.lock'),
                    'OH_FOCUSED_LOCK': str(self.root / 'focused.lock'),
                    'OH_TEST_LOCK_TIMEOUT': '5',
                    'OH_SCRATCH_ROOT': str(self.scratch),
                    # A given interpreter skips building the pinned venv.
                    'PYTHON': '/oh-test/bin/python'}
        self.env.pop('OH_REPLY_DELAY_MS', None)
        self.env.pop('OH_REPLY_SEED', None)
        self.env.pop('OH_BROWSER_NATIVE', None)
        self.env.pop('OH_BROWSER_ACTION_CHROME', None)

    def run_focused(self, *args, status=0):
        result = subprocess.run([str(REPO / 'scripts/test-focused.sh'), '--area', 'browser', *args],
                                env=self.env, text=True, capture_output=True, timeout=10)
        self.assertEqual(result.returncode, status, result.stderr)
        return [json.loads(line) for line in self.log.read_text().splitlines()] if self.log.exists() else []

    def test_repeated_specs_and_tag(self):
        self.assertEqual(self.run_focused('--spec', 'github-first-onboarding.spec.ts',
                                         '--spec', 'host-lifetime.spec.ts', '--tag', '@focused'),
                         [['node_modules/@playwright/test/cli.js', 'test', 'tests/github-first-onboarding.spec.ts',
                           'tests/host-lifetime.spec.ts', '--grep', '@focused']])

    def test_every_spec_validated_before_launch(self):
        for invalid in ('../escape.spec.ts', '', 'nonexistent-focused.spec.ts', 'synthetic-demo.spec.ts'):
            with self.subTest(invalid=invalid):
                self.assertEqual(self.run_focused('--spec', invalid, '--spec', 'host-lifetime.spec.ts',
                                                 status=2), [])

    def test_mixed_configs_continue_after_failure(self):
        self.env['FOCUSED_EXIT'] = '7'
        self.assertEqual(self.run_focused('--spec', 'host-lifetime.spec.ts',
                                         '--spec', 'lab-conversation.spec.ts', status=7),
                         [['node_modules/@playwright/test/cli.js', 'test', 'tests/host-lifetime.spec.ts'],
                          ['node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.lab.config.ts',
                           'tests/lab-conversation.spec.ts']])

    def test_lab_specs_together(self):
        self.assertEqual(self.run_focused('--lab', '--spec', 'lab-conversation.spec.ts',
                                         '--spec', 'lab-foundation.spec.ts'),
                         [['node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.lab.config.ts',
                           'tests/lab-conversation.spec.ts', 'tests/lab-foundation.spec.ts']])

    def test_single_spec(self):
        self.assertEqual(self.run_focused('--spec', 'host-lifetime.spec.ts'),
                         [['node_modules/@playwright/test/cli.js', 'test', 'tests/host-lifetime.spec.ts']])

    def test_tag_only(self):
        self.assertEqual(self.run_focused('--tag', '@focused'),
                         [['node_modules/@playwright/test/cli.js', 'test', '--grep', '@focused']])

    def test_focused_jitter_default_and_overrides(self):
        for selection in (('--spec', 'host-lifetime.spec.ts'), ('--tag', '@focused')):
            for override in (None, '0', '250'):
                with self.subTest(selection=selection, override=override):
                    self.env.pop('OH_REPLY_DELAY_MS', None)
                    if override is not None:
                        self.env['OH_REPLY_DELAY_MS'] = override
                    self.env['OH_REPLY_SEED'] = 'focused-replay'
                    self.run_focused(*selection)
                    observed = json.loads((self.root / 'env.json').read_text())
                    observed = {k: observed[k] for k in ('OH_REPLY_DELAY_MS', 'OH_REPLY_SEED')}
                    self.assertEqual(observed, {'OH_REPLY_DELAY_MS': override or '60',
                                                'OH_REPLY_SEED': 'focused-replay'})

    def observed_tmp(self):
        return Path(json.loads((self.root / 'env.json').read_text())['TMPDIR'])

    def assert_scratch_removed(self, prefix):
        run_tmp = self.observed_tmp()
        # Go's sockets need a TMPDIR of at most 21 bytes, which this fixture's
        # scratch root is too long to give; that run falls back to /var/tmp.
        self.assertEqual(run_tmp.parent, self.scratch if prefix == 'ohb' else Path('/var/tmp'))
        self.assertLessEqual(len(str(run_tmp)), 21 if prefix == 'ohf' else 4096)
        self.assertTrue(run_tmp.name.startswith(prefix + '.'), run_tmp)
        self.assertFalse(run_tmp.exists(), f'{run_tmp} survived the run')
        self.assertEqual(sorted(p.name for p in self.scratch.iterdir()), ['.lease'])

    def run_area(self, area, *args):
        return subprocess.run([str(REPO / 'scripts/test-focused.sh'), '--area', area, *args],
                              env=self.env, text=True, capture_output=True, timeout=10)

    def test_private_tmpdir_removed_on_success_and_failure(self):
        for area, args, prefix in (('browser', ('--tag', '@focused'), 'ohb'),
                                   ('go', ('--go-package', './internal/host'), 'ohf')):
            for code in (0, 7):
                with self.subTest(area=area, code=code):
                    self.env['FOCUSED_EXIT'] = str(code)
                    result = self.run_area(area, *args)
                    self.assertEqual(result.returncode, code, result.stderr)
                    self.assert_scratch_removed(prefix)

    def test_go_command_package_and_unsafe_selectors(self):
        result = self.run_area('go', '--go-package', './cmd/runtime-release')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.log.read_text()),
                         ['test', '-race', '-timeout', '20m', '-count=1', './cmd/runtime-release'])
        self.assert_scratch_removed('ohf')
        for package in ('./cmd/../internal/host', './cmd/...', '-exec=bad', './other/pkg'):
            result = self.run_area('go', '--go-package', package)
            self.assertEqual(result.returncode, 2, result.stderr)

    def test_upgrade_regressions_report_distinct_outcomes(self):
        names = ('TestUpgradeNamedAddsOptionalBrowserRuntime', 'TestUpgradeIronMigrationOwnership',
                 'TestTaskfleetUpgradeReleasedProbes', 'TestTaskfleetUpgradeReleasedGates',
                 'TestUpgradeReleaseAuthentication', 'TestTaskfleetUpgradeEdge')
        for iron, gates, code, want in (('pass', 'pass', 0, 'PASS'), ('skip', 'pass', 0, 'PASS'),
                                       ('skip', None, 1, 'MISSING'), ('skip', 'fail', 1, 'FAIL')):
            with self.subTest(iron=iron, gates=gates):
                events = [{'Action': action, 'Test': test}
                          for test, action in zip(names, ('pass', iron, 'pass', gates, 'pass', 'pass'))
                          if action is not None]
                self.env['FOCUSED_STDOUT'] = '\n'.join(map(json.dumps, events))
                self.env['FOCUSED_EXIT'] = '1' if gates == 'fail' else '0'
                result = self.run_area('go', '--upgrade-regressions', 'all')
                self.assertEqual(result.returncode, code, result.stderr)
                self.assertIn('selector: PASS', result.stdout)
                self.assertIn(f'iron: {iron.upper()}', result.stdout)
                self.assertIn(f'taskfleet: {want}', result.stdout)
                self.assertIn('named-source: PASS', result.stdout)
                if iron == 'skip':
                    self.assertIn('--upgrade-regressions iron)', result.stdout)
                if code:
                    self.assertIn('--upgrade-regressions taskfleet)', result.stdout)
        result = self.run_area('go', '--upgrade-regressions', 'taskfleet')
        argv = json.loads(self.log.read_text().splitlines()[-1])
        self.assertEqual(argv, ['test', '-race', '-timeout', '20m', '-count=1', '-json', '-run',
                                '^(TestTaskfleetUpgradeReleasedGates|TestTaskfleetUpgradeReleasedProbes)$',
                                './internal/host'])
        self.assertNotIn('iron:', result.stdout)

    def test_upgrade_regressions_reject_invalid_selectors(self):
        for area, args in (('web', ('all',)), ('go', ('unknown',)),
                           ('go', ('all', '--go-package', './internal/gateway'))):
            with self.subTest(area=area, args=args):
                self.assertEqual(self.run_area(area, '--upgrade-regressions', *args).returncode, 2)
        self.assertFalse(self.log.exists())

    def test_go_area_gets_the_validator_python(self):
        result = self.run_area('go', '--go-package', './internal/host')
        self.assertEqual(result.returncode, 0, result.stderr)
        seen = json.loads((self.root / 'env.json').read_text())
        self.assertEqual(seen['PYTHON'], '/oh-test/bin/python')
        # Fixtures that run python3 directly find the same interpreter first.
        self.assertEqual(seen['PATH'].split(os.pathsep)[0], '/oh-test/bin')

    def test_private_tmpdir_removed_when_terminated(self):
        # Outlive the signal briefly, as a test child finishing its cleanup does.
        self.env['FOCUSED_HANG'] = '2'
        for area, args, prefix in (('browser', ('--tag', '@focused'), 'ohb'),
                                   ('go', ('--go-package', './internal/host'), 'ohf')):
            with self.subTest(area=area):
                (self.root / 'env.json').unlink(missing_ok=True)
                proc = subprocess.Popen([str(REPO / 'scripts/test-focused.sh'), '--area', area, *args],
                                        env=self.env, stdout=subprocess.DEVNULL,
                                        stderr=subprocess.DEVNULL, start_new_session=True)
                deadline = time.monotonic() + 10
                while not (self.root / 'env.json').exists() and time.monotonic() < deadline:
                    time.sleep(0.05)
                self.assertTrue((self.observed_tmp() / 'left-behind').exists())
                # `timeout` signals only the entry script, not its children.
                proc.send_signal(signal.SIGTERM)
                try:
                    self.assertNotEqual(proc.wait(timeout=10), 0)
                    time.sleep(0.2)
                    self.assert_scratch_removed(prefix)
                finally:
                    try:
                        os.killpg(proc.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass

    def test_browser_interrupt_reaps_listener_before_unlocking(self):
        ready, interrupted, release = (self.root / name for name in ('ready', 'interrupted', 'release'))
        first, _ = self.start_run('browser', {**self.env, 'FOCUSED_LISTEN': '0',
                                              'FOCUSED_READY': str(ready),
                                              'FOCUSED_INTERRUPTED': str(interrupted),
                                              'FOCUSED_RELEASE': str(release)}, 'cancel')
        self.addCleanup(release.touch)
        self.wait_for(ready.exists)
        port = int(ready.read_text())
        first.terminate()
        self.wait_for(interrupted.exists)
        with socket.create_connection(('127.0.0.1', port), timeout=1):
            pass  # The runner has received the cancel but still owns the listener.
        for path in (self.env['OH_FOCUSED_LOCK'], self.env['OH_BROWSER_SUITE_LOCK']):
            with open(path) as lock, self.assertRaises(BlockingIOError):
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        release.touch()
        self.assertEqual(first.wait(timeout=10), 143)
        self.env['FOCUSED_LISTEN'] = str(port)
        second = self.run_area('browser')
        self.assertEqual(second.returncode, 0, second.stderr)

    def test_scratch_root_selection_and_lease(self):
        helper = REPO / 'scripts/scratch.sh'
        probe = (f'set -euo pipefail; source {helper}; oh_scratch_dir d ohx; echo "$d"; '
                 f'if flock -n -x "$(oh_scratch_root)/.lease" true; then echo unleased; fi; rmdir "$d"')
        result = subprocess.run(['bash', '-c', probe], env=self.env, text=True,
                                capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)
        made = Path(result.stdout.splitlines()[0])
        self.assertEqual(made.parent, self.scratch)
        self.assertNotIn('unleased', result.stdout)
        short = subprocess.run(['bash', '-c', probe.replace('oh_scratch_dir d', 'oh_short_scratch_dir d')],
                               env={**self.env, 'OH_SCRATCH_ROOT': '/var/tmp'}, text=True,
                               capture_output=True, timeout=10)
        self.assertEqual(short.returncode, 0, short.stderr)
        self.assertRegex(short.stdout.splitlines()[0], r'^/var/tmp/ohx\.[^/]{6}$')
        for bad in ('relative', str(self.root / 'missing')):
            with self.subTest(bad=bad):
                result = subprocess.run(['bash', '-c', probe], env={**self.env, 'OH_SCRATCH_ROOT': bad},
                                        text=True, capture_output=True, timeout=10)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('OH_SCRATCH_ROOT', result.stderr)

    def wait_for(self, predicate):
        deadline = time.monotonic() + 8
        while not predicate() and time.monotonic() < deadline:
            time.sleep(0.02)
        self.assertTrue(predicate())

    def start_run(self, area, env, name, *args):
        output = self.root / (name + '.stderr')
        stream = output.open('w')
        self.addCleanup(stream.close)
        proc = subprocess.Popen([str(REPO / 'scripts/test-focused.sh'), '--area', area, *args],
                                env=env, stdout=subprocess.DEVNULL, stderr=stream)
        def stop():
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=10)
        self.addCleanup(stop)
        return proc, output

    def test_concurrent_areas_queue_and_identify_holder(self):
        release = self.root / 'release'
        first, _ = self.start_run('go', {**self.env, 'FOCUSED_RELEASE': str(release)},
                                  'first', '--go-package', './internal/gateway')
        self.addCleanup(release.touch)
        self.wait_for(self.log.exists)
        second, output = self.start_run('browser', self.env, 'second')
        self.wait_for(lambda: 'waiting for ' in output.read_text())
        self.assertIn(f': go ./internal/gateway (pid {first.pid}, since ', output.read_text())
        self.assertRegex(output.read_text(), r'since \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}\)')
        self.assertIn('bounded', output.read_text())
        self.assertEqual(len(self.log.read_text().splitlines()), 1)
        self.assertIsNone(second.poll())
        release.touch()
        self.assertEqual(first.wait(timeout=10), 0)
        self.assertEqual(second.wait(timeout=10), 0)
        self.assertEqual(len(self.log.read_text().splitlines()), 2)

    def test_go_packages_overlap_with_separate_checkout_locks(self):
        release = self.root / 'release'
        # Distinct checkout locks model two worktrees; a shared legacy override
        # makes reintroducing the global Go lock fail without using host state.
        env = {**self.env, 'OH_GO_TEST_LOCK': str(self.root / 'legacy-go.lock'),
               'OH_BROWSER_NATIVE': '/synthetic/Xvnc:/synthetic/chrome'}
        first, _ = self.start_run('go', {**env, 'FOCUSED_RELEASE': str(release)},
                                  'holder', '--go-package', './internal/gateway')
        self.addCleanup(release.touch)
        self.wait_for(self.log.exists)
        second, output = self.start_run('go', {**env, 'OH_FOCUSED_LOCK': str(self.root / 'other.lock'),
                                              'FOCUSED_ENV': str(self.root / 'other-env.json'),
                                              'OH_TEST_LOCK_TIMEOUT': '0.1'},
                                        'different', '--go-package', './internal/transport')
        self.assertEqual(second.wait(timeout=5), 0, output.read_text())
        self.assertIsNone(first.poll())
        self.assertEqual([json.loads(line)[-1] for line in self.log.read_text().splitlines()],
                         ['./internal/gateway', './internal/transport'])
        release.touch()
        self.assertEqual(first.wait(timeout=10), 0)

    def start_suite_lock(self, name, release=None):
        output = self.root / (name + '.stderr')
        env = {**self.env, 'OH_TEST_LOCK_TIMEOUT': '20'}
        mark = ('import sys, time; from pathlib import Path\n'
                'with open(sys.argv[1], "a") as out: print(sys.argv[2], file=out)\n'
                'while len(sys.argv) > 3 and not Path(sys.argv[3]).exists(): time.sleep(0.02)\n')
        command = [sys.executable, '-c', mark, str(self.log), name]
        if release is not None:
            command.append(str(release))
        with output.open('w') as stream:
            proc = subprocess.Popen([sys.executable, str(REPO / 'scripts/browser-suite-lock.py'),
                                     '--label', name, '--', *command], env=env, stderr=stream)

        def stop():
            if proc.poll() is None:
                proc.send_signal(signal.SIGCONT)
                proc.terminate()
            proc.wait(timeout=10)
        self.addCleanup(stop)
        return proc, output

    @unittest.skipUnless(sys.platform == 'linux' and sys.maxsize > 2**32, 'Linux ticket locks')
    def test_suite_lock_serves_three_waiters_before_the_previous_runner(self):
        release = self.root / 'release'
        holder, _ = self.start_suite_lock('capture', release)
        self.wait_for(self.log.exists)
        # An older copy still uses only the original flock.
        with open(self.env['OH_BROWSER_SUITE_LOCK'], 'rb') as legacy, self.assertRaises(BlockingIOError):
            fcntl.flock(legacy, fcntl.LOCK_EX | fcntl.LOCK_NB)
        waiters = []
        for name in ('first', 'second', 'third'):
            proc, output = self.start_suite_lock(name)
            self.wait_for(lambda: 'waiting for capture ' in output.read_text())
            proc.send_signal(signal.SIGSTOP)
            os.waitpid(proc.pid, os.WUNTRACED)
            waiters.append(proc)
        release.touch()
        self.assertEqual(holder.wait(timeout=10), 0)

        # All older waiters are parked and the original flock is free. The
        # previous runner's next batch cannot take it just because it polls now.
        repeat, output = self.start_suite_lock('capture-again')
        self.wait_for(lambda: 'waiting for ' in output.read_text() or repeat.poll() is not None)
        self.assertIsNone(repeat.poll(), 'the next batch passed the queued waiters')
        self.assertEqual(self.log.read_text().splitlines(), ['capture'])
        for proc in reversed(waiters):
            proc.send_signal(signal.SIGCONT)
        for proc in [*waiters, repeat]:
            self.assertEqual(proc.wait(timeout=15), 0)
        self.assertEqual(self.log.read_text().splitlines(),
                         ['capture', 'first', 'second', 'third', 'capture-again'])

    @unittest.skipUnless(sys.platform == 'linux' and sys.maxsize > 2**32, 'Linux ticket locks')
    def test_dead_waiter_does_not_block_waiter_behind_it(self):
        path = Path(self.env['OH_BROWSER_SUITE_LOCK'])
        queue = path.with_suffix(path.suffix + '.queue')
        queue.touch(mode=0o444)
        with path.open('w+') as legacy:
            legacy.write('legacy capture (flock only)')
            legacy.flush()
            path.chmod(0o444)  # as with a host lock owned by another user
            fcntl.flock(legacy, fcntl.LOCK_EX)
            first, output = self.start_suite_lock('killed')
            self.wait_for(lambda: 'waiting for legacy capture' in output.read_text())
            second, output = self.start_suite_lock('survivor')
            self.wait_for(lambda: 'waiting for legacy capture' in output.read_text())
            first.kill()
            self.assertEqual(first.wait(timeout=10), -signal.SIGKILL)
            self.assertFalse(self.log.exists())
        self.assertEqual(second.wait(timeout=10), 0)
        self.assertEqual(self.log.read_text().splitlines(), ['survivor'])
        self.assertEqual(queue.read_bytes(), b'')

    def test_browser_consumers_bound_host_lock_wait_and_do_not_launch(self):
        cases = [('browser', {}, ()),
                 ('go', {'OH_BROWSER_NATIVE': '/synthetic/Xvnc:/synthetic/chrome'},
                  ('--go-package', './internal/browserhost')),
                 ('go', {'OH_BROWSER_ACTION_CHROME': '/synthetic/chrome'},
                  ('--go-package', './internal/cli')),
                 ('go', {'OH_BROWSER_NATIVE': '/synthetic/Xvnc:/synthetic/chrome'}, ())]
        for area, opt_in, args in cases:
            with self.subTest(area=area, opt_in=opt_in, args=args), open(self.env['OH_BROWSER_SUITE_LOCK'], 'w+') as lock:
                lock.write('synthetic competing checkout')
                lock.flush()
                fcntl.flock(lock, fcntl.LOCK_EX)
                proc, output = self.start_run(area, {**self.env, **opt_in, 'OH_TEST_LOCK_TIMEOUT': '0.1'},
                                              'blocked', *args)
                self.assertEqual(proc.wait(timeout=10), 124)
                self.assertIn('waiting for synthetic competing checkout', output.read_text())
                self.assertIn('timed out', output.read_text())
                self.assertFalse(self.log.exists())
        # Persistent holder text is not a pid lock: releasing the kernel
        # lock suffices; no removal or stale-record recovery is needed.
        result = self.run_area('browser')
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_hup_waits_for_child_cleanup(self):
        release = self.root / 'release'
        first, _ = self.start_run('go', {**self.env, 'FOCUSED_RELEASE': str(release),
                                        'FOCUSED_IGNORE_SIGNALS': '1'}, 'hup')
        self.addCleanup(release.touch)
        self.wait_for(self.log.exists)
        first.send_signal(signal.SIGHUP)
        second, _ = self.start_run('go', {**self.env, 'OH_TEST_LOCK_TIMEOUT': '0.1'}, 'waiter')
        self.assertEqual(second.wait(timeout=10), 124)
        self.assertTrue(self.observed_tmp().exists())
        self.assertIsNone(first.poll())
        release.touch()
        self.assertEqual(first.wait(timeout=10), 129)
        self.assert_scratch_removed('ohf')

    def test_killed_wrapper_does_not_unlock_live_command(self):
        release = self.root / 'release'
        first, _ = self.start_run('go', {**self.env, 'FOCUSED_RELEASE': str(release)}, 'killed')
        self.addCleanup(release.touch)
        self.wait_for(self.log.exists)
        first.kill()
        first.wait(timeout=10)
        second, output = self.start_run('go', {**self.env, 'OH_TEST_LOCK_TIMEOUT': '0.1'}, 'waiter')
        self.assertEqual(second.wait(timeout=10), 124)
        self.assertIn('waiting for ', output.read_text())
        self.assertEqual(len(self.log.read_text().splitlines()), 1)
        release.touch()
        self.wait_for(lambda: not self.observed_tmp().exists())
        self.assertEqual(self.run_area('go').returncode, 0)

    def test_detached_fixture_cannot_keep_queue_locked(self):
        pid_file = self.root / 'detached.pid'
        self.env['FOCUSED_DETACH'] = str(pid_file)
        try:
            self.assertEqual(self.run_area('go').returncode, 0)
            self.env.pop('FOCUSED_DETACH')
            self.env['OH_TEST_LOCK_TIMEOUT'] = '0.1'
            self.assertEqual(self.run_area('go').returncode, 0)
        finally:
            if pid_file.exists():
                os.kill(int(pid_file.read_text()), signal.SIGKILL)

    def test_invalid_wait_limits(self):
        for value in ('0', '-1', 'nan', 'inf', 'oops'):
            self.env['OH_TEST_LOCK_TIMEOUT'] = value
            self.assertEqual(self.run_area('go').returncode, 2)
        self.assertFalse(self.log.exists())

    def test_whole_suite(self):
        self.assertEqual(self.run_focused(), [['node_modules/@playwright/test/cli.js', 'test']])
        observed = json.loads((self.root / 'env.json').read_text())
        self.assertIsNone(observed['OH_REPLY_DELAY_MS'])


if __name__ == '__main__':
    unittest.main()
