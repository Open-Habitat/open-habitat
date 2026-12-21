#!/usr/bin/env python3
"""Cleanup's deletion boundary, evidence retention and real shell failure exit."""
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile
import time
import unittest

SOURCE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('gate_storage', SOURCE / 'gate-storage.py')
storage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(storage)


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR', '/var/tmp'))
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.repo = self.root / 'checkout'
        self.repo.mkdir()
        self.env = os.environ.copy()
        for name in subprocess.check_output(['git', 'rev-parse', '--local-env-vars'], text=True).split():
            self.env.pop(name, None)
        subprocess.run(['git', 'init', '-q', str(self.repo)], env=self.env, check=True)
        shutil.copy(SOURCE.parent / '.gitignore', self.repo)
        (self.repo / 'scripts').mkdir()
        for name in ('ci-local.sh', 'gate-storage.py', 'gate-receipt.py', 'gate-podman.sh',
                     'scratch.sh', 'issue-doctor.sh'):
            shutil.copy(SOURCE / name, self.repo / 'scripts' / name)
        (self.repo / 'scripts/browser-hosts.py').write_text('print("synthetic host diagnostic")\n')
        for name in storage.OUTPUTS + storage.CACHES + storage.BROWSER_EVIDENCE:
            self.put(name + '/sentinel')
        self.put('.cache/unrelated/keep')
        self.put('notes.txt')
        self.put('.git/open-habitat-gate-receipts/tree.json')
        self.put('.git/open-habitat-gate-failure/old.log')
        self.shared = self.root / 'shared-cache'
        self.shared.mkdir()
        (self.shared / 'keep').write_text('shared')

    def put(self, name):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text('evidence')
        return path

    def run_gate(self, *args, **env):
        return subprocess.run(['bash', 'scripts/ci-local.sh', *args], cwd=self.repo,
                              env={**self.env, **env}, text=True, capture_output=True, timeout=30)

    def test_finished_clone_cleanup_is_narrow_and_repeatable(self):
        result = self.run_gate('--cleanup', '--json', '--dry-run')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(json.loads(result.stdout)['data']['dry_run'])
        self.assertTrue((self.repo / 'web/node_modules/sentinel').exists())
        for _ in range(2):
            result = self.run_gate('--cleanup', '--json')
            self.assertEqual(result.returncode, 0, result.stderr)
        for name in storage.OUTPUTS + storage.CACHES:
            self.assertFalse((self.repo / name).exists(), name)
        for name in storage.BROWSER_EVIDENCE + ('.cache/unrelated', 'notes.txt',
                '.git/open-habitat-gate-receipts/tree.json', '.git/open-habitat-gate-failure/old.log'):
            self.assertTrue((self.repo / name).exists(), name)
        self.assertEqual((self.shared / 'keep').read_text(), 'shared')

    def test_success_removes_browser_evidence_but_can_keep_development_caches(self):
        storage.remove(storage.plan(self.repo, keep_caches=True, success=True))
        for name in storage.OUTPUTS + storage.BROWSER_EVIDENCE:
            self.assertFalse((self.repo / name).exists(), name)
        for name in storage.CACHES:
            self.assertTrue((self.repo / name / 'sentinel').exists())

    def test_refuses_symlink_target_or_ancestor_before_any_deletion(self):
        for name in ('web/node_modules', '.cache'):
            with self.subTest(name=name):
                path = self.repo / name
                shutil.rmtree(path)
                path.symlink_to(self.shared, target_is_directory=True)
                result = self.run_gate('--cleanup', '--json')
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('symlink', result.stderr)
                self.assertTrue((self.repo / 'dist/sentinel').exists())
                self.assertTrue((self.shared / 'keep').exists())
                path.unlink()
                path.mkdir()

    def test_tracked_output_refuses_entire_plan(self):
        subprocess.run(['git', 'add', '-f', 'dist/sentinel'], cwd=self.repo, env=self.env, check=True)
        result = self.run_gate('--cleanup')
        self.assertNotEqual(result.returncode, 0)
        self.assertTrue((self.repo / 'web/node_modules/sentinel').exists())
        self.assertTrue((self.repo / 'dist/sentinel').exists())

    def test_nested_symlink_and_readonly_module_do_not_touch_shared_cache(self):
        path = self.repo / '.cache/ci-local'
        (path / 'external').symlink_to(self.shared, target_is_directory=True)
        (path / 'module').mkdir(mode=0o500)
        storage.remove(storage.plan(self.repo))
        self.assertTrue((self.shared / 'keep').exists())
        self.assertFalse(path.exists())

    def test_running_gate_lock_refuses_cleanup(self):
        with (self.repo / '.git/open-habitat-gate.lock').open('w') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            result = self.run_gate('--cleanup')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('already using', result.stderr)
        self.assertTrue((self.repo / 'web/node_modules/sentinel').exists())

    def prepare_synthetic_gate(self):
        # Tiny stand-ins exercise the real shell without downloads or suites.
        shutil.copy(SOURCE / 'gate-receipt.py', self.repo / 'scripts')
        bins = self.root / 'bin'
        bins.mkdir()

        def executable(path, text):
            path.write_text('#!/usr/bin/env bash\nset -eu\n' + text)
            path.chmod(0o755)

        for name in ('go', 'node'):
            executable(bins / name, 'exit 0\n')
        # The stubbed Node tests need neither the Pi SDK nor its bridge patch.
        executable(self.repo / 'scripts/prepare-pi-test-deps.sh', 'exit 0\n')
        # The gate pipes the expected checksum into `sha256sum -c -`, which
        # reads it. A stand-in that left unread would end the writer with
        # SIGPIPE whenever it exits first, and pipefail turns that into 141.
        executable(bins / 'sha256sum', 'cat >/dev/null\n')
        executable(bins / 'npm', '''mkdir -p web/dist/assets; echo fixture >web/dist/index.html
if [[ -n ${INJECT_BAD_OUTPUT:-} && ! -L web/node_modules ]];then
  ln -s "$INJECT_BAD_OUTPUT" web/node_modules
fi
''')
        executable(bins / 'tar', '''while [[ $1 != -C ]];do shift;done
shift
mkdir -p "$1/issuectl-aarch64-unknown-linux-musl" "$1/issuectl-x86_64-unknown-linux-musl"
for triple in aarch64 x86_64;do
  printf '#!/bin/sh\\necho "issuectl 0.21.0"\\n' >"$1/issuectl-$triple-unknown-linux-musl/issuectl"
  chmod +x "$1/issuectl-$triple-unknown-linux-musl/issuectl"
done
''')
        (self.repo / 'scripts/ci-python.sh').write_text('''oh_ci_venv(){
mkdir -p "$1/bin"
ln -s "$(command -v python3)" "$1/bin/python3"
ln -s "$(command -v python3)" "$1/bin/python"
}
''')
        executable(self.repo / 'scripts/native-fixture.sh', '''mkdir -p "$3/home/.pi/agent/sessions"
seq 2500 >"$3/home/.pi/agent/sessions/fixture.jsonl"
''')
        guide = self.repo / 'docs/operations.md'
        guide.parent.mkdir()
        guide.write_text('# Synthetic operator guide\n')
        executable(self.repo / 'scripts/package-release.sh', '''mkdir -p "$8"
echo archive >"$8/open-habitat-$2-$4.tar.gz"
cp docs/operations.md "$8/operations.md"
''')
        executable(self.repo / 'scripts/iron-build.sh', '''
if [[ -n ${PODMAN_MARKER:-} ]]; then
  printf '%s' "$OH_GATE_SCRATCH" >"$PODMAN_MARKER"
  podman build --network=none --pull=never -q -t localhost/gate-synthetic:latest "$BUILD_CONTEXT" >&2
fi
echo "$1/iron-synthetic"
''')
        executable(self.repo / 'scripts/verify-release.sh', '! grep -q tampered "$2"\n')
        for name in ('test-package-socket.sh', 'test-package-fixture-guard.sh'):
            executable(self.repo / 'scripts' / name, 'exit 0\n')
        subprocess.run(['git', 'add', '.'], cwd=self.repo, env=self.env, check=True)
        subprocess.run(['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                        'commit', '-qm', 'fixture'], cwd=self.repo, env=self.env, check=True)
        return bins

    def test_successful_shell_cleans_before_recording_receipt(self):
        bins = self.prepare_synthetic_gate()
        subprocess.run(['python3', 'scripts/gate-receipt.py', 'record'], cwd=self.repo,
                       env=self.env, check=True, capture_output=True)
        result = self.run_gate('--clean', '--json', PATH=f'{bins}:{self.env["PATH"]}',
                               OH_SCRATCH_ROOT=str(self.root))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(json.loads(result.stdout.splitlines()[-1])['data']['status'], 'passed')
        for name in storage.OUTPUTS + storage.CACHES + storage.BROWSER_EVIDENCE:
            self.assertFalse((self.repo / name).exists(), name)
        receipt = subprocess.run(['python3', 'scripts/gate-receipt.py', 'check'], cwd=self.repo,
                                 env=self.env, capture_output=True, text=True)
        self.assertEqual(receipt.returncode, 0, receipt.stderr)
        receipt_path = Path(receipt.stdout.strip())
        before = receipt_path.read_bytes()
        self.assertEqual(json.loads(before)['reused_phases'], ['browser', 'go-and-contracts'])
        # A phase replacing an output with a shared-cache link must fail cleanup
        # without deleting the cache or refreshing the earlier passing receipt.
        result = self.run_gate('--clean', '--json', PATH=f'{bins}:{self.env["PATH"]}',
                               OH_SCRATCH_ROOT=str(self.root), INJECT_BAD_OUTPUT=str(self.shared))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('symlink', result.stderr)
        self.assertNotIn('"status":"passed"', result.stdout)
        self.assertEqual(receipt_path.read_bytes(), before)
        failure_path = Path(json.loads(result.stdout.splitlines()[-1])['data']['failure_receipt'])
        failure = json.loads(failure_path.read_text())
        self.assertEqual(failure['status'], 'failed')
        self.assertEqual(failure['phases']['cleanup']['status'], 'failed')
        self.assertNotIn('browser', failure['phases'])
        self.assertTrue((self.shared / 'keep').exists())

    def run_synthetic_podman_gate(self, bins, **env):
        marker = self.root / 'scratch-path'
        subprocess.run(['python3', 'scripts/gate-receipt.py', 'record'], cwd=self.repo,
                       env=self.env, check=True, capture_output=True)
        checked = subprocess.check_output(['python3', 'scripts/gate-receipt.py', 'check'],
                                          cwd=self.repo, env=self.env, text=True)
        receipt = Path(checked.strip())
        before = receipt.read_bytes()
        result = self.run_gate('--clean', '--json', PATH=f'{bins}:{self.env["PATH"]}',
                               OH_SCRATCH_ROOT=str(self.root), PODMAN_MARKER=str(marker),
                               CONTAINER_HOST='unix:///invalid-remote.sock',
                               CONTAINERS_CONF=str(self.shared / 'keep'),
                               CONTAINERS_STORAGE_CONF=str(self.shared / 'keep'), **env)
        return result, Path(marker.read_text()), receipt, before

    @unittest.skipIf(os.geteuid() == 0, 'the gate rejects rootful Podman')
    def test_podman_cleanup_failure_retains_scratch_and_refuses_passing_receipt(self):
        bins = self.prepare_synthetic_gate()
        podman = bins / 'podman'
        podman.write_text('''#!/bin/bash
set -eu
[[ $1 == --remote=false && $2 == --root && $3 == "$OH_GATE_SCRATCH/podman-graph" ]]
[[ $4 == --runroot && $5 == "$OH_GATE_SCRATCH/podman-run" ]]
[[ ! -v CONTAINER_HOST && $CONTAINERS_CONF == /dev/null && $CONTAINERS_STORAGE_CONF == /dev/null ]]
case "$6" in
  build) mkdir "$3"; echo layer >"$3/mapped-layer";;
  unshare)
    if [[ -v FOREIGN_STORE ]]; then
      export CONTAINERS_GRAPHROOT=$FOREIGN_STORE CONTAINERS_RUNROOT=$5
      shift 6
      exec "$@"
    fi
    echo 'synthetic namespace cleanup failure' >&2; exit 76;;
  *) exit 99;;
esac
''')
        podman.chmod(0o755)
        for code, message, env in (
                ('76', 'synthetic namespace cleanup failure', {}),
                ('1', 'Podman reported different storage roots', {'FOREIGN_STORE': str(self.shared)})):
            with self.subTest(message=message):
                result, scratch, receipt, before = self.run_synthetic_podman_gate(
                    bins, BUILD_CONTEXT='unused', **env)
                self.addCleanup(shutil.rmtree, scratch, ignore_errors=True)
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertTrue((scratch / 'podman-graph/mapped-layer').exists())
                self.assertEqual(receipt.read_bytes(), before)
                data = json.loads(result.stdout.splitlines()[-1])['data']
                self.assertEqual(data['status'], 'failed')
                failure = json.loads(Path(data['failure_receipt']).read_text())
                self.assertEqual(failure['phases']['packaging']['status'], 'passed')
                self.assertEqual(failure['phases']['cleanup']['status'], 'failed')
                logs = self.repo / '.git/open-habitat-gate-failure'
                self.assertEqual((logs / 'cleanup.exit').read_text().strip(), code)
                self.assertIn(message, (logs / 'gate.stderr.log').read_text())
                self.assertTrue((self.shared / 'keep').exists())

    @unittest.skipUnless(os.environ.get('OH_TEST_ROOTLESS_PODMAN') == '1',
                         'opt-in: requires rootless Podman with a subordinate UID range')
    def test_real_mapped_podman_layer_is_removed_before_passing_receipt(self):
        bins = self.prepare_synthetic_gate()
        home = self.root / 'mapped-home'
        home.mkdir(mode=0o700)
        (home / 'file').write_text('mapped layer contents')
        context = self.root / 'context'
        context.mkdir()
        (context / 'Containerfile').write_text('FROM scratch\nADD layer.tar /\n')
        subprocess.run(['tar', '--owner=1000', '--group=1000', '-C', str(self.root),
                        '-cf', str(context / 'layer.tar'), home.name], check=True)
        # Prove the host really cannot traverse the image layer. The spy
        # defers every operation (including cleanup) to the installed Podman.
        real = shutil.which('podman')
        self.assertIsNotNone(real)
        podman = bins / 'podman'
        podman.write_text('''#!/bin/bash
set -eu
"$REAL_PODMAN" "$@"
if [[ $6 == build ]]; then
  set -- "$3"/overlay/*/diff/mapped-home
  [[ $# == 1 && -d $1 && ! -O $1 && ! -x $1 ]]
fi
''')
        podman.chmod(0o755)
        result, scratch, receipt, before = self.run_synthetic_podman_gate(
            bins, BUILD_CONTEXT=str(context), REAL_PODMAN=real)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(json.loads(result.stdout.splitlines()[-1])['data']['status'], 'passed')
        self.assertNotEqual(receipt.read_bytes(), before)
        self.assertFalse(scratch.exists())
        self.assertTrue((self.shared / 'keep').exists())

    def test_failed_heavy_phases_produce_structured_receipt(self):
        bins = self.prepare_synthetic_gate()
        go = bins / 'go'
        go.write_text('''#!/bin/sh
case "$*" in
  'list -race ./...')
    printf '%s\\n' example.invalid/fixture github.com/open-habitat/open-habitat/internal/daemon example.invalid/another
    ;;
  'test -json -race -failfast=false -timeout 20m example.invalid/fixture example.invalid/another')
    echo '{"Action":"fail","Package":"example.invalid/fixture","Test":"TestFailure"}'
    exit 1;;
  'test -json -race -failfast=false -timeout 40m ./internal/daemon')
    printf '%s\\n' \\
      '{"Action":"run","Package":"github.com/open-habitat/open-habitat/internal/daemon","Test":"TestWaiting"}' \\
      '{"Action":"output","Package":"github.com/open-habitat/open-habitat/internal/daemon","Output":"panic: test timed out after 40m0s"}' \\
      '{"Action":"fail","Package":"github.com/open-habitat/open-habitat/internal/daemon"}'
    exit 1;;
  'test -json -failfast=false ./internal/daemon -run ^TestLargeSession') exit 0;;
  test*|list*) echo "unexpected go invocation: $*" >&2; exit 99;;
esac
''')
        npx = bins / 'npx'
        npx.write_text('''#!/bin/sh
case "$PLAYWRIGHT_JSON_OUTPUT_FILE" in
  *ordinary.json)
    printf '%s\\n' '{"suites":[{"title":"fixture.spec.ts","specs":[{"title":"fails","file":"fixture.spec.ts","line":8,"tests":[{"status":"unexpected","projectName":"chromium"}]}]}]}' >"$PLAYWRIGHT_JSON_OUTPUT_FILE"
    echo synthetic-browser-failure
    exit 1;;
  *) echo '{"suites":[]}' >"$PLAYWRIGHT_JSON_OUTPUT_FILE";;
esac
''')
        npx.chmod(0o755)
        (self.repo / 'scripts/check-generated.sh').write_text('#!/bin/sh\nexit 0\n')
        (self.repo / 'scripts/check-generated.sh').chmod(0o755)
        shutil.copy(SOURCE / 'browser-suite-lock.py', self.repo / 'scripts')
        subprocess.run(['git', 'add', '.'], cwd=self.repo, env=self.env, check=True)
        subprocess.run(['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                        'commit', '-qm', 'heavy fixtures'], cwd=self.repo, env=self.env, check=True)
        result = self.run_gate('--clean', '--json', PATH=f'{bins}:{self.env["PATH"]}',
                               OH_SCRATCH_ROOT=str(self.root),
                               OH_BROWSER_SUITE_LOCK=str(self.root / 'suite.lock'))
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout.splitlines()[-1])['data']
        failed = json.loads(Path(data['failure_receipt']).read_text())
        self.assertEqual(failed['phases']['browser']['status'], 'failed')
        self.assertEqual(failed['phases']['browser-lab']['status'], 'passed')
        self.assertEqual(failed['phases']['go-and-contracts']['status'], 'failed')
        self.assertEqual(failed['phases']['packaging']['status'], 'passed')
        daemon = 'github.com/open-habitat/open-habitat/internal/daemon'
        self.assertEqual({test['title'] for test in failed['failed_tests']},
                         {'fixture.spec.ts › fails', 'TestFailure', daemon})
        go_steps = {step['name']: step['status'] for step in failed['go_and_contracts_steps']}
        self.assertEqual(go_steps['go-race'], 'failed')
        self.assertEqual(go_steps['go-daemon-race'], 'failed')
        self.assertEqual(go_steps['go-large-session'], 'passed')
        go_runs = {run['name']: run for run in failed['go_test_runs']}
        self.assertEqual(go_runs['go-daemon-race']['failed_packages'], [{
            'package': daemon, 'failed_tests': [], 'build_failed': False,
            'orderly_exit': False, 'unfinished_tests': ['TestWaiting'],
        }])
        self.assertEqual(len(failed['phases']['browser-ordinary']['log_sha256']), 64)
        self.assertEqual(failed['report_errors'], [])
        check = subprocess.run(['python3', 'scripts/gate-receipt.py', 'check'], cwd=self.repo,
                               env=self.env, capture_output=True)
        self.assertNotEqual(check.returncode, 0)

    def test_termination_keeps_logs_and_reclaims_own_scratch(self):
        bins = self.root / 'bin'
        bins.mkdir()
        marker = self.root / 'ready'
        curl = bins / 'curl'
        curl.write_text('#!/bin/sh\nprintf "%s" "$TMPDIR" >"$READY"\nsleep 30\n')
        curl.chmod(0o755)
        proc = subprocess.Popen(['bash', 'scripts/ci-local.sh'], cwd=self.repo,
                                env={**self.env, 'PATH': f'{bins}:{self.env["PATH"]}',
                                     'READY': str(marker)}, start_new_session=True,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        try:
            deadline = time.monotonic() + 10
            while not marker.exists() and time.monotonic() < deadline:
                time.sleep(0.02)
            self.assertTrue(marker.exists())
            run_tmp = Path(marker.read_text())
            os.killpg(proc.pid, signal.SIGTERM)
            stdout, stderr = proc.communicate(timeout=10)
            self.assertEqual(proc.returncode, 143, stdout + stderr)
            self.assertFalse(run_tmp.exists())
            self.assertFalse((self.repo / 'web/node_modules').exists())
            self.assertTrue((self.repo / '.git/open-habitat-gate-failure/status').exists())
        finally:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.communicate()

    def test_failed_gate_keeps_logs_receipts_and_failure_evidence(self):
        # Reach the real EXIT trap without downloading tools or running a suite.
        bins = self.root / 'bin'
        bins.mkdir()
        curl = bins / 'curl'
        curl.write_text('#!/bin/sh\necho synthetic-download-failure >&2\nexit 42\n')
        curl.chmod(0o755)
        subprocess.run(['git', 'add', '.'], cwd=self.repo, env=self.env, check=True)
        subprocess.run(['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                        'commit', '-qm', 'fixture'], cwd=self.repo, env=self.env, check=True)
        result = self.run_gate('--clean', '--no-reuse', '--json', PATH=f'{bins}:{self.env["PATH"]}',
                               OH_SCRATCH_ROOT=str(self.root))
        self.assertEqual(result.returncode, 42, result.stderr)
        data = json.loads(result.stdout.splitlines()[-1])['data']
        self.assertEqual(data['status'], 'failed')
        failure = json.loads(Path(data['failure_receipt']).read_text())
        self.assertEqual(failure['phases']['setup']['status'], 'failed')
        self.assertEqual(failure['failed_tests'], [])
        self.assertEqual(failure['source_commit'], subprocess.check_output(
            ['git', 'rev-parse', 'HEAD'], cwd=self.repo, env=self.env, text=True).strip())
        logs = self.repo / '.git/open-habitat-gate-failure'
        self.assertIn('synthetic-download-failure', (logs / 'gate.stderr.log').read_text())
        self.assertFalse((logs / 'old.log').exists())
        self.assertTrue((self.repo / '.git/open-habitat-gate-receipts/tree.json').exists())
        self.assertTrue((self.repo / 'web/test-results/sentinel').exists())
        for name in storage.OUTPUTS + storage.CACHES:
            self.assertFalse((self.repo / name).exists(), name)
        self.assertEqual(list(self.root.glob('ohc.*')), [])


if __name__ == '__main__':
    unittest.main()
