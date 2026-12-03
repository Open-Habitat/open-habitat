#!/usr/bin/env python3
"""Offline cache identity, repair and concurrent publication regressions."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("ci-python.sh").resolve()


class CacheTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name)
        self.env = os.environ.copy()
        for name in subprocess.check_output(
            ["git", "rev-parse", "--local-env-vars"], text=True
        ).splitlines():
            self.env.pop(name, None)
        subprocess.run(["git", "init", "-q", str(self.repo)], env=self.env, check=True)
        (self.repo / "requirements-ci.txt").write_text("synthetic==1\n")
        self.prefix = f'repo={str(self.repo)!r}; source {str(SCRIPT)!r}\n'
        self.builder = r'''
oh_ci_venv(){
  echo build >> "$repo/builds"
  mkdir "$1/bin"
  printf '#!/bin/bash\n[[ ! -f ${0%%/bin/python}/broken ]]\n' > "$1/bin/python"
  chmod +x "$1/bin/python"
  if [[ -f $repo/fail ]]; then touch "$1/broken"; fi
}
'''

    def run_shell(self, body, check=True):
        return subprocess.run(["bash", "-euc", self.prefix + body], env=self.env,
                              text=True, capture_output=True, check=check)

    def interpreter(self):
        return self.run_shell(self.builder + 'oh_ci_python PYTHON; echo "$PYTHON"').stdout.strip()

    def test_identity_changes(self):
        original = self.run_shell("oh_ci_python_key").stdout
        # Execute the real identity code with one interpreter fact changed at a time.
        for patch in [
            'platform.machine = lambda: "other-machine"',
            'sysconfig.get_platform = lambda: "other-platform"',
            'sys.implementation.name = "other-python"',
            'sys.version = "other-version"',
            'sys.implementation.cache_tag = "other-tag"',
            'sys.executable = "/other/python"',
            'sysconfig.get_config_var = lambda name: "other-abi"',
        ]:
            with self.subTest(patch=patch):
                wrapper = ('python3(){ command python3 -c '
                           + repr('import platform, sys, sysconfig; ' + patch
                                  + '; code=sys.argv.pop(1); exec(code)')
                           + ' "$2" "${@:3}"; }\noh_ci_python_key')
                self.assertNotEqual(original, self.run_shell(wrapper).stdout)
        self.assertEqual(original, self.run_shell("oh_ci_python_key").stdout)
        (self.repo / "requirements-ci.txt").write_text("synthetic==2\n")
        self.assertNotEqual(original, self.run_shell("oh_ci_python_key").stdout)

    def test_reuse_and_repair_preserves_old_generation_and_other_keys(self):
        first = self.interpreter()
        self.assertEqual(first, self.interpreter())
        old = Path(first).parent.parent
        (old / "broken").touch()
        other = self.repo / ".git/oh-ci-python/old-architecture"
        other.mkdir()
        second = self.interpreter()
        self.assertNotEqual(first, second)
        self.assertTrue(old.exists())
        self.assertTrue(other.exists())
        self.assertEqual(second, self.interpreter())
        self.assertEqual((self.repo / "builds").read_text().splitlines(), ["build", "build"])

    def test_failed_validation_is_not_published(self):
        first = self.interpreter()
        (Path(first).parent.parent / "broken").touch()
        (self.repo / "fail").touch()
        result = self.run_shell(self.builder + 'oh_ci_python PYTHON', check=False)
        self.assertNotEqual(result.returncode, 0)
        key = self.run_shell("oh_ci_python_key").stdout.strip()
        self.assertEqual((self.repo / ".git/oh-ci-python" / key).resolve(), Path(first).parent.parent)
        (self.repo / "fail").unlink()
        self.assertNotEqual(first, self.interpreter())

    def test_import_check_rejects_missing_native_submodule(self):
        venv = self.repo / "probe"
        subprocess.run([sys.executable, "-m", "venv", "--without-pip", str(venv)],
                       check=True, env=self.env)
        (venv / ".complete").touch()
        site = Path(subprocess.check_output(
            [str(venv / "bin/python"), "-I", "-c",
             'import sysconfig; print(sysconfig.get_path("purelib"))'], text=True).strip())
        for module in ("attrs", "jsonschema", "jsonschema_specifications", "referencing"):
            (site / f"{module}.py").touch()
        (site / "rpds").mkdir()
        (site / "rpds/__init__.py").touch()
        self.assertNotEqual(self.run_shell('oh_ci_python_check "$repo/probe"',
                                           check=False).returncode, 0)
        (site / "rpds/rpds.py").touch()
        self.run_shell('oh_ci_python_check "$repo/probe"')

    def test_concurrent_repair_publishes_once(self):
        first = self.interpreter()
        (Path(first).parent.parent / "broken").touch()
        result = self.run_shell(self.builder + '''
for n in 1 2 3 4; do
  (oh_ci_python PYTHON; echo "$PYTHON" > "$repo/result.$n") &
done
wait
''')
        self.assertEqual(result.returncode, 0)
        paths = {(self.repo / f"result.{n}").read_text() for n in range(1, 5)}
        self.assertEqual(len(paths), 1)
        self.assertNotEqual(paths.pop().strip(), first)
        self.assertEqual(len((self.repo / "builds").read_text().splitlines()), 2)


if __name__ == "__main__":
    unittest.main()
