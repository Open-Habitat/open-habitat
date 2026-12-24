#!/usr/bin/env python3
"""Run a command under kernel flock locks, defaulting to the host browser lock.

Browser runs share ports and a Chromium CPU budget, including named specs.
Focused tests also use this wrapper for checkout locks.
Descriptors are passed to the command so killing only this wrapper cannot
unlock a still-running test. No pid file or stale-record recovery is needed;
the kernel releases the lock when its last live descriptor closes.
"""
import argparse
from datetime import datetime
import fcntl
import math
import os
import signal
import subprocess
import sys
import time

DEFAULT_LOCK = '/var/tmp/open-habitat-browser-suite.lock'
POLL_SECONDS = 2
STATUS_SECONDS = 30


def open_lock(path):
    # Another user's existing file in sticky /var/tmp refuses O_CREAT
    # (fs.protected_regular), so open an existing file without it first.
    # Read-only is enough for flock; it only loses the holder description.
    for flags in (os.O_RDWR, os.O_RDONLY):
        try:
            return os.open(path, flags | os.O_NOFOLLOW | os.O_CLOEXEC), flags == os.O_RDWR
        except FileNotFoundError:
            break
        except PermissionError:
            continue
    fd = os.open(path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_CLOEXEC, 0o644)
    os.fchmod(fd, 0o644)  # the caller's umask 077 would hide the holder from others
    return fd, True


def holder(fd):
    try:
        return os.pread(fd, 4096, 0).decode(errors='replace').strip() or 'an unknown run'
    except OSError:
        return 'an unknown run'


def acquire(fd, status, deadline):
    seen = None
    started = time.monotonic()
    next_status = started
    while True:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if seen is not None:
                print(f'test run lock acquired after {time.monotonic() - started:.0f}s',
                      file=status, flush=True)
            return
        except BlockingIOError:
            pass
        current = holder(fd)
        now = time.monotonic()
        remaining = deadline - now
        if current != seen or now >= next_status:
            print(f'waiting for {current} (lock wait bounded to '
                  f'{max(0, remaining):.1f}s remaining)', file=status, flush=True)
            seen = current
            next_status = now + STATUS_SECONDS
        if remaining <= 0:
            raise TimeoutError(f'timed out waiting for {current}')
        time.sleep(min(POLL_SECONDS, remaining))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--lock-file', action='append',
                        help='lock path (repeat to acquire in order)')
    parser.add_argument('--label', default=os.getcwd(),
                        help='who holds the lock, shown to waiters (default: working directory)')
    parser.add_argument('--status-fd', type=int, default=2,
                        help='descriptor for waiting messages (default: stderr)')
    parser.add_argument('--interrupt-main', action='store_true',
                        help='cancel with one SIGINT to the command, which owns child cleanup')
    parser.add_argument('command', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = args.command[1:] if args.command[:1] == ['--'] else args.command
    if not command:
        parser.error('a command is required after --')
    try:
        wait = float(os.environ.get('OH_TEST_LOCK_TIMEOUT', '1200'))
        if not math.isfinite(wait) or wait <= 0:
            raise ValueError()
    except ValueError:
        parser.error('OH_TEST_LOCK_TIMEOUT must be a finite positive number of seconds')
    status = os.fdopen(os.dup(args.status_fd), 'w')
    paths = args.lock_file or [os.environ.get('OH_BROWSER_SUITE_LOCK', DEFAULT_LOCK)]
    descriptors = []
    deadline = time.monotonic() + wait
    try:
        for path in dict.fromkeys(paths):
            fd, writable = open_lock(path)
            descriptors.append(fd)
            acquire(fd, status, deadline)
            if writable:
                started = datetime.now().astimezone().isoformat(timespec='seconds')
                description = f'{args.label} (pid {os.getpid()}, since {started})'
                os.ftruncate(fd, 0)
                os.pwrite(fd, description.encode() + b'\n', 0)
        status.close()
        # Retain locks until the command exits, including its teardown. Most
        # commands need a signal to their whole group. Playwright instead owns
        # detached processes (notably Vite) and tears them down on SIGINT.
        child = None
        cancelled = 0
        interrupted = False

        def cancel(signum, _frame):
            nonlocal cancelled, interrupted
            cancelled = cancelled or signum
            if child is None:
                return
            if args.interrupt_main:
                if not interrupted:
                    interrupted = True
                    child.send_signal(signal.SIGINT)
            else:
                try:
                    os.killpg(child.pid, signum)
                except ProcessLookupError:
                    pass

        for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP, signal.SIGQUIT):
            signal.signal(sig, cancel)
        child = subprocess.Popen(command, start_new_session=True, pass_fds=descriptors,
                                 env={**os.environ, 'OH_TEST_LOCK_FDS':
                                      ' '.join(map(str, descriptors))})
        if cancelled:
            cancel(cancelled, None)
        rc = child.wait()
        return 128 + cancelled if cancelled else (128 - rc if rc < 0 else rc)
    except TimeoutError as error:
        print(str(error), file=status, flush=True)
        return 124
    finally:
        for fd in reversed(descriptors):
            os.close(fd)


if __name__ == '__main__':
    sys.exit(main())
