#!/usr/bin/env python3
"""Exercise the doctor invocation at fixed instants, without changing host time."""
from datetime import date, timedelta
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("issue-doctor.sh")


class DoctorTimezoneTest(unittest.TestCase):
    def test_calendar_boundary_and_failure_propagation(self):
        with tempfile.TemporaryDirectory() as directory:
            doctor = Path(directory) / "issuectl"
            # Stand in for issuectl's local-calendar comparison, not its checks.
            doctor.write_text('''#!/usr/bin/env python3
import datetime, os, sys, time
assert sys.argv[1:] == ["doctor", "--json"]
time.tzset()
instant = datetime.datetime.fromisoformat(os.environ["FIXED_NOW"])
today = time.strftime("%Y-%m-%d", time.localtime(instant.timestamp()))
print(today)
sys.exit(1 if os.environ["ISSUE_DATE"] > today else int(os.environ["OTHER_FAILURE"]))
''')
            doctor.chmod(0o700)
            for zone in ("UTC0", "UTC+12", "UTC-14", "Europe/Helsinki"):
                for instant, today in (
                    ("2026-12-01T23:30:00+00:00", "2026-12-02"),
                    ("2026-12-02T00:30:00+00:00", "2026-12-02"),
                    ("2026-12-01T09:59:59+00:00", "2026-12-01"),
                    ("2026-12-01T10:00:00+00:00", "2026-12-02"),
                ):
                    tomorrow = str(date.fromisoformat(today) + timedelta(days=1))
                    for issue_date, other, expected in ((today, 0, 0), (tomorrow, 0, 1), (today, 7, 7)):
                        with self.subTest(zone=zone, instant=instant, date=issue_date, other=other):
                            result = subprocess.run(
                                ["bash", str(SCRIPT)], capture_output=True, text=True,
                                env={**os.environ, "PATH": directory + os.pathsep + os.environ["PATH"],
                                     "TZ": zone, "FIXED_NOW": instant, "ISSUE_DATE": issue_date,
                                     "OTHER_FAILURE": str(other)}, check=False,
                            )
                            self.assertEqual(result.returncode, expected, result.stderr)
                            self.assertEqual(result.stdout.strip(), today)


if __name__ == "__main__":
    unittest.main()
