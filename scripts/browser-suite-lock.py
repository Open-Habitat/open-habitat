#!/usr/bin/env python3
"""Run a command under kernel flock locks, defaulting to the host browser lock.

Browser runs share ports and a Chromium CPU budget, including named specs.
Focused tests also use this wrapper for checkout locks.
An empty companion file queues waiters with kernel locks, not PID records.
The original flock still excludes older worktrees. Its descriptor is passed
to the command so killing only this wrapper cannot unlock a live test.
"""
import argparse
from datetime import datetime
import fcntl
import math
import os
import signal
import struct
import subprocess
import sys
import time

DEFAULT_LOCK = '/var/tmp/open-habitat-browser-suite.lock'
POLL_SECONDS = 0.25
STATUS_SECONDS = 30


def open_lock(path):
    # Another user's existing file in sticky /var/tmp refuses O_CREAT
    # (fs.protected_regular), so open an existing file without it first.
    # Read-only is enough for flock; it only loses the holder description.
    flags = os.O_NOFOLLOW | os.O_CLOEXEC
    while True:
        try:
            try:
                return os.open(path, os.O_RDWR | flags), True
            except PermissionError:
                return os.open(path, os.O_RDONLY | flags), False
        except FileNotFoundError:
            # Publish readable permissions at creation, not after a second
            # syscall: another owner's waiter may open the file immediately.
            mask = os.umask(0o022)
            try:
                return os.open(path, os.O_RDWR | os.O_CREAT | os.O_EXCL | flags, 0o644), True
            except FileExistsError:
                continue
            finally:
                os.umask(mask)


def holder(fd):
    try:
        return os.pread(fd, 4096, 0).decode(errors='replace').strip() or 'an unknown run'
    except OSError:
        return 'an unknown run'


def conflicting_ticket(fd, start, length):
    # struct flock on 64-bit Linux. A hypothetical write lock finds an
    # overlapping read lock even if this descriptor is itself read-only.
    layout = struct.Struct('@hh4xqqi4x')
    args = layout.pack(fcntl.F_WRLCK, os.SEEK_SET, start, length, 0)
    kind, whence, offset, span, _ = layout.unpack(fcntl.fcntl(fd, fcntl.F_GETLK, args))
    if kind == fcntl.F_UNLCK:
        return None
    if kind != fcntl.F_RDLCK or whence != os.SEEK_SET or offset < start or span != 1:
        raise OSError('unexpected record lock on the test queue; expected a one-byte ticket')
    return offset


def try_join_queue(fd):
    # On Linux flock and POSIX byte locks are separate. The short flock
    # serializes ticket allocation; a shared byte lock registers each waiter.
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return None
    try:
        ticket = 0
        while (occupied := conflicting_ticket(fd, ticket, 0)) is not None:
            ticket = occupied + 1
        fcntl.lockf(fd, fcntl.LOCK_SH | fcntl.LOCK_NB, 1, ticket)
        return ticket
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)


def acquire(fd, queue_fd, status, deadline):
    seen = None
    started = time.monotonic()
    next_status = started
    ticket = None
    while True:
        if seen is not None and time.monotonic() >= deadline:
            raise TimeoutError(f'timed out waiting for {holder(fd)}')
        if queue_fd is not None and ticket is None:
            ticket = try_join_queue(queue_fd)
        first = queue_fd is None or (ticket is not None and (
            ticket == 0 or conflicting_ticket(queue_fd, 0, ticket) is None))
        if first:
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
        # The admission flock only lasts for a few syscalls. Do not lose a
        # whole poll interval before registering a waiter there.
        delay = 0.01 if queue_fd is not None and ticket is None else POLL_SECONDS
        time.sleep(min(delay, remaining))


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
            # Keep the existing flock protocol on other developer platforms.
            # Ticket locking uses the supported Linux hosts' 64-bit flock ABI.
            queue_fd = (open_lock(path + '.queue')[0]
                        if sys.platform == 'linux' and sys.maxsize > 2**32 else None)
            try:
                acquire(fd, queue_fd, status, deadline)
            finally:
                if queue_fd is not None:
                    os.close(queue_fd)  # only pending waiters own tickets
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
